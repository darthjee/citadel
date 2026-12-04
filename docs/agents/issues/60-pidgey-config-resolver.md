## Description
Create the config resolver of the new `backend/src/pidgey/` module.

Context: the backend sends email through the `EmailMethod` seam in `backend/src/mail/`, with `native` (SMTP) as the only method. A new always-on `pidgey/` module will add a `pidgey` method backed by the `pidgey-client` package, selected by `CITADEL_PLACEHOLDER_EMAIL_METHOD`. This issue adds only its configuration.

Part of #53.

## Spec
- [pidgey-module.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/pidgey-module.md) (section "Config resolver")
- [security.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/security.md) (sections "Token", "HTTPS only", "Timeouts")

## Expected Behavior
- `buildPidgeyConfig(configService: ConfigService, mailConfig: MailConfig): PidgeyConfig | null` in `backend/src/pidgey/pidgey.config.ts`, with `PidgeyConfig = { baseUrl, token, timeoutMs, maxRetries }`. It is pure apart from `ConfigService` reads and returns a frozen object.
- It returns `null`, without reading any `CITADEL_PLACEHOLDER_PIDGEY_*` variable, when email is disabled or the configured method is not `pidgey`.
- Variables: `CITADEL_PLACEHOLDER_PIDGEY_BASE_URL` (required, absolute `https://` URL; any `http://` URL is rejected, loopback included), `CITADEL_PLACEHOLDER_PIDGEY_TOKEN` (required, non-blank), `CITADEL_PLACEHOLDER_PIDGEY_TIMEOUT_MS` (positive integer, default `10000`), `CITADEL_PLACEHOLDER_PIDGEY_MAX_RETRIES` (integer `0` to `5`, default `1`).
- Errors name the offending variables, never their values: `mail: CITADEL_PLACEHOLDER_EMAILS_ENABLED is true but the following are missing/invalid: <names>`.
- `MAIL_METHOD_NAMES` is not widened here (specs pass a fake `MailConfig` with `method: 'pidgey'`).

## Validation details
Refinements of the spec table, decided while enhancing this issue. They go into `docs/agents/specs/pidgey/pidgey-module.md` in the same PR.

- **Trimming and blanks.** Every variable is trimmed before validation. An unset or blank optional variable takes its default, the same as `CITADEL_PLACEHOLDER_EMAIL_TIMEOUT_MS` in `mail.config.ts`.
- **Base URL.** Parsed with `new URL(...)`. Accepted only when all of these hold:
  - the protocol is `https:` (the parser lowercases the scheme, so `HTTPS://` is accepted);
  - the host is non-empty;
  - there are no credentials (no `username` or `password`, so a secret never sits in the URL);
  - there is no query string or fragment (the client appends `/v1/messages`, so either would produce a broken request URL).
  
  A path prefix is allowed. A trailing slash is left alone because the client already strips it. The stored `baseUrl` is the trimmed value as given.
- **Integers.** Strict digits only: the trimmed value must match `^\d+$`, then `Number(...)`. That rejects `1e4`, `0x10`, `10.0`, `-1` and `+5`, which plain `Number()` would accept. `timeoutMs` must be `> 0`. `maxRetries` must be between `0` and `5` inclusive. The core `getNumberConfig` helper is **not** used, because it silently falls back on bad input.
- **No upper bound on `TIMEOUT_MS`.** The value is the operator's choice, as with the SMTP timeout. `security.md` already documents the worst-case duration.
- **Error aggregation.** Every offending variable is collected and reported in one error, in table order: base URL, token, timeout, retries.

## Implementation notes
- Reuse the error shape from mail rather than copying it. Export `readTrimmed` and `throwIfInvalid` from `backend/src/mail/mail.config.ts`; their behaviour does not change. `pidgey.config.ts` then imports them, so both methods are guaranteed the same `mail: ... missing/invalid: <names>` message.
- `pidgey.config.ts` only holds the resolver, its `PidgeyConfig` type and private validators. It does not import `pidgey-client`.

## Required tests
`backend/src/pidgey/tests/pidgey.config.spec.ts`, following the module's `tests/` layout:
- returns `null` when disabled or when the method is `native`, without reading `PIDGEY_*`;
- requires base URL and token when enabled and `pidgey`, naming both when missing;
- defaults `timeoutMs` to `10000` and `maxRetries` to `1`;
- rejects non-integer or non-positive timeouts and retries outside `0` to `5`;
- rejects `http://` base URLs (including `http://localhost`), non-URLs and a blank token;
- the error message names variables, never values. When the token is set but other variables are invalid, the token value does not appear in the message;
- rejects base URLs with credentials (`https://user:pass@host`), a query string or a fragment; accepts a path prefix and an uppercase `HTTPS://` scheme;
- rejects non-strict integers (`1e4`, `0x10`, `10.0`, `-1`) and treats blank optional variables as their defaults;
- reports every invalid variable in a single error;
- returns a frozen object.

The remaining tests listed in those two spec files belong to the email method and wiring issues.

## Review
Needs the read-only `security` agent review.

## Out of Scope
The email method, the Nest module wiring and `MAIL_METHOD_NAMES`. The environment-variable docs, `.env.dev.sample` and the module docs belong to #63.

No backward-compatibility concern: `native` and disabled setups never read any `PIDGEY_*` variable, and the only change to `mail.config.ts` is exporting two existing helpers.

## Blocked by
#58 (closed: `pidgey-client` and the Jest configuration are already on `main`)

## Owner
`backend`

A change to a spec decision updates the spec (`docs/agents/specs/pidgey/`) in the same PR.
