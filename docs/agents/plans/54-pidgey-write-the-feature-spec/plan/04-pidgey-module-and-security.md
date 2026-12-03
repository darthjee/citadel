# Write pidgey-module.md and security.md
Create `docs/agents/specs/pidgey/pidgey-module.md`:

- Always-on module imported into `AppModule`; imports `MailModule`; no HTTP surface, entities or migrations.
- `pidgey.config.ts`: a pure `buildPidgeyConfig(configService)` returning a frozen config. Variables: `CITADEL_PLACEHOLDER_PIDGEY_BASE_URL` and `CITADEL_PLACEHOLDER_PIDGEY_TOKEN` (required), `CITADEL_PLACEHOLDER_PIDGEY_TIMEOUT_MS` (positive integer, default `10000`), `CITADEL_PLACEHOLDER_PIDGEY_MAX_RETRIES` (integer `0`–`5`, default `1`). Read and validated only when email is enabled and the configured method is `pidgey`; errors name the offending variables using the `mail:`-style message shape. Fix the signature and the disabled/unused representation.
- `pidgey-email.method.ts`: `PidgeyEmailMethod implements EmailMethod`, constructed with an injected client (so specs can pass a fake). Maps `to`, `subject`, `text`, `html` to `send`; drops `from`; resolves `{}` (no `messageId`); `replayed: true` counts as sent; one client instance per process.
- Failure mapping: `mail: pidgey send failed: <code> (status <statusCode>, possiblySent <bool>)`, status omitted without an HTTP response, code `UNKNOWN` for non-`PidgeyError`; no message, details, body or cause carried over.
- Env documentation: the four variables go into `docs/agents/environment-variables.md` and `.env.dev.sample` (implementation issue, not this one).
- Required tests: `pidgey.config.spec.ts` and `pidgey-email.method.spec.ts` cases from #53, plus the module wiring spec.

Create `docs/agents/specs/pidgey/security.md`:

- Token: read once at boot, never logged, never in a thrown message; the module never logs the client.
- `https` only: any `http://` base URL rejected at boot, loopback included; `allowInsecureHttp` never set.
- Retries: `retryAmbiguous` never enabled; the client's per-call idempotency key is used; `possiblySent: true` is reported as a failure (a user retry may duplicate).
- Timeouts: per-attempt `timeoutMs`; worst case with defaults about 20.5 s, relevant because the admin recovery email is sent synchronously.
- Redaction: why server text is dropped (it may contain the recipient address and callers log `reason`).
- Required tests: the redaction and https cases.

## Files to Change
- `docs/agents/specs/pidgey/pidgey-module.md` — new.
- `docs/agents/specs/pidgey/security.md` — new.
