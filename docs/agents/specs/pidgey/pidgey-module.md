# The pidgey module

`backend/src/pidgey/`: an always-on module imported into `AppModule`. It imports `MailModule`, has no HTTP surface, no entities and no migrations.

## Config resolver

```ts
interface PidgeyConfig {
  baseUrl: string;
  token: string;
  timeoutMs: number;
  maxRetries: number;
}

function buildPidgeyConfig(configService: ConfigService, mailConfig: MailConfig): PidgeyConfig | null
```

- Pure apart from `ConfigService` reads; returns a frozen object.
- Returns `null` when email is disabled or the configured method is not `pidgey`; in that case no `CITADEL_PLACEHOLDER_PIDGEY_*` variable is read and no client is built.
- Variables:

| Variable | Rule |
|---|---|
| `CITADEL_PLACEHOLDER_PIDGEY_BASE_URL` | required; absolute `https://` URL (any `http://` URL is rejected, loopback included) |
| `CITADEL_PLACEHOLDER_PIDGEY_TOKEN` | required; non-blank |
| `CITADEL_PLACEHOLDER_PIDGEY_TIMEOUT_MS` | positive integer, at most `2147483647`; default `10000` |
| `CITADEL_PLACEHOLDER_PIDGEY_MAX_RETRIES` | integer `0` to `5`; default `1` |

- Every variable is trimmed before validation. An unset or blank optional variable takes its default, like `CITADEL_PLACEHOLDER_EMAIL_TIMEOUT_MS`.
- Base URL: the raw (trimmed) value is validated and stored as given, not a normalised parse. It must match `^https://` (case-insensitive) and contain no `?`, `#` or `@` and no whitespace or control characters (so `https://host/?`, `https://@host`, `https:host` and values with embedded tabs are rejected, even though `new URL(...)` would normalise them). It is also parsed with `new URL(...)`. Accepted only when the protocol is `https:` (the scheme is case-insensitive, so `HTTPS://` is accepted), the host is non-empty, there are no credentials (`username`/`password`) and there is no query string or fragment (the client appends `/v1/messages`). A path prefix is allowed and a trailing slash is left alone. The stored `baseUrl` is the trimmed value as given.
- Integers: strict digits only (`^\d+$`, then `Number(...)`). `1e4`, `0x10`, `10.0`, `-1` and `+5` are rejected, as is any value that is not a safe integer (`Number.isSafeInteger`). `TIMEOUT_MS` is capped at `2147483647` (larger values overflow Node timers); otherwise it has no upper bound. The core `getNumberConfig` helper is not used, because it silently falls back on bad input.
- `TIMEOUT_MS` has no practical limit below the `2147483647` cap: the value is the operator's choice, as with the SMTP timeout (`security.md` documents the worst-case duration).
- Errors name the offending variables (never their values) in the `mail:` shape: `mail: CITADEL_PLACEHOLDER_EMAILS_ENABLED is true but the following are missing/invalid: <names>`. Every invalid variable is collected and reported in one error, in table order (base URL, token, timeout, retries).
- `readTrimmed` and `throwIfInvalid` are exported from `backend/src/mail/mail.config.ts` and shared with `pidgey.config.ts`, so both methods produce the same error message shape.

## Email method

```ts
class PidgeyEmailMethod implements EmailMethod {
  constructor(client: Pick<PidgeyClient, 'send'> | null);
  deliver(message: EmailMethodMessage): Promise<EmailMethodResult>;
}
```

- The client is injected so specs pass a fake. One `PidgeyClient` instance per process, built from `PidgeyConfig` (`allowInsecureHttp` and `retryAmbiguous` are never set).
- Maps `to`, `subject`, `text` and `html` to `client.send`. `from` is dropped: the sender is decided by the Pidgey SMTP connection.
- Resolves `{}`: no `messageId` is returned. A `replayed: true` result counts as sent.
- When the client is `null` (config resolved to `null`), the method is still registered; `deliver` throws `mail: pidgey method is not configured`.
- `PidgeyModule.onModuleInit` calls `mailService.registerMethod('pidgey', method)`.

## Failure mapping

Any failure from the client throws:

```text
mail: pidgey send failed: <code> (status <statusCode>, possiblySent <bool>)
```

- `<code>` is `PidgeyError.code` when it matches `^[A-Z][A-Z0-9_]{0,63}$`, or `UNKNOWN` for any other error or for a missing or malformed code.
- Without an HTTP response the status part is omitted: `mail: pidgey send failed: <code> (possiblySent <bool>)`.
- No message, details, body, `smtp` reply or `cause` of the original error is carried over. See [security.md](security.md).

## Documentation (implementation issue)

The four variables go into `docs/agents/environment-variables.md` and `.env.dev.sample`, and the module docs gain a `pidgey` page, in the implementation issues, not in the spec issue.

## Reference

- Client guide: https://github.com/darthjee/citadel/blob/main/docs/agents/external/pidgey-nodejs/README.md
- Sending: https://github.com/darthjee/citadel/blob/main/docs/agents/external/pidgey-nodejs/sending.md
- Errors: https://github.com/darthjee/citadel/blob/main/docs/agents/external/pidgey-nodejs/errors.md
- Idempotency: https://github.com/darthjee/citadel/blob/main/docs/agents/external/pidgey-nodejs/idempotency.md
- The client guide links to a `pidgey-api` guide that is not in the repository.

## Required tests

`pidgey.config.spec.ts`:

- returns `null` when disabled or when the method is `native`, without reading `PIDGEY_*`;
- requires base URL and token when enabled and `pidgey`, naming both when missing;
- defaults `timeoutMs` to `10000` and `maxRetries` to `1`;
- rejects non-integer or non-positive timeouts and retries outside `0` to `5`;
- rejects `http://` base URLs and non-URLs.

`pidgey-email.method.spec.ts` (with a fake client):

- sends `to`, `subject`, `text` and `html` and drops `from`;
- resolves with no `messageId`; a replayed result resolves normally;
- a `PidgeyError` maps to the documented message with and without `statusCode`;
- a non-`PidgeyError` maps to `UNKNOWN`;
- a missing or non-code-shaped `code` maps to `UNKNOWN`;
- a `null` client throws `mail: pidgey method is not configured` without sending;
- the thrown message contains none of the original message, details, body or cause.

Module wiring spec: the method is registered under `pidgey`, a second registration throws, and `AppModule` boots in each state of the matrix in [README.md](README.md).
