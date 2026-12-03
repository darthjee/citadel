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
| `CITADEL_PLACEHOLDER_PIDGEY_BASE_URL` | required; absolute `https://` URL |
| `CITADEL_PLACEHOLDER_PIDGEY_TOKEN` | required; non-blank |
| `CITADEL_PLACEHOLDER_PIDGEY_TIMEOUT_MS` | positive integer; default `10000` |
| `CITADEL_PLACEHOLDER_PIDGEY_MAX_RETRIES` | integer `0` to `5`; default `1` |

- Errors name the offending variables (never their values) in the `mail:` shape: `mail: CITADEL_PLACEHOLDER_EMAILS_ENABLED is true but the following are missing/invalid: <names>`.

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

- `<code>` is `PidgeyError.code`, or `UNKNOWN` for any other error.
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
- the thrown message contains none of the original message, details, body or cause.

Module wiring spec: the method is registered under `pidgey`, a second registration throws, and `AppModule` boots in each state of the matrix in [README.md](README.md).
