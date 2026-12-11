# Module — Pidgey

A second outbound-email method for the Mail module. `backend/src/pidgey/` registers an
`EmailMethod` named `pidgey` with `MailService` (through `registerMethod`, in `PidgeyModule`'s
`onModuleInit`), which delivers mail through the Pidgey HTTP service instead of SMTP. It has **no
routes and no entities**, and exports nothing: the method is reached only through `MailService`.
See [`mail.md`](mail.md) for the registry and the send path.

Select it with `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`, or for a single call with
`SendEmailParams.method`. `native` stays the default, so existing setups are unaffected: a `.env`
without the Pidgey variables keeps working exactly as before.

## Design

Pidgey is an additional `EmailMethod`, not a replacement: both `native` and `pidgey` are always
registered, the configured one is the default and a per-call `method` can pick the other.
`pidgey/` registers itself through `MailService.registerMethod('pidgey', …)` in
`PidgeyModule`'s `onModuleInit`, and `mail/` never imports `pidgey/` (see
[Modular pattern](../architecture/modular-pattern.md#self-registering-provider-modules)).

Rejected alternatives:

- **Splitting the mail module** (`email` / `smtp-email` / `pidgey`): needless churn for one extra
  method.
- **Pidgey as an SMTP relay behind `native`**: hides the provider and loses idempotency and the
  structured failure codes.
- **Hand-written `fetch` calls**: reimplements the retries, idempotency keys and token redaction
  that `pidgey-client` already provides.
- **A token shared by several providers** (one variable for all of them): couples unrelated
  credentials.
- **`mail/` importing the provider**: inverts the dependency; the provider must register itself.

## Boot states

| State | SMTP variables | `PIDGEY_*` variables | Clients built |
|---|---|---|---|
| Email disabled, any method | not read | not read | none |
| Enabled, `native` | read and validated | not read | nodemailer transporter only |
| Enabled, `pidgey` | not read | read and validated | Pidgey client only |

- Both methods are registered in every state.
- A per-call `method` override to the method that has no client or transporter throws that
  method's own error when email is enabled (`mail: pidgey method is not configured` or
  `mail: native method is not configured`). When email is disabled the send is skipped like any
  other, with no error.
- An unknown method name is fatal in every state: at boot when it is the configured
  `CITADEL_PLACEHOLDER_EMAIL_METHOD`, and on the call when it is a per-call override.

## Registration failure

`PidgeyModule.onModuleInit` catches a `registerMethod` throw (a duplicate registration), logs
`pidgey method registration failed` with the reason and lets boot continue.
`MailService.onApplicationBootstrap()` still decides whether the configured method is registered
(see [`mail.md`](mail.md#send-methods)).

## Backward compatibility and rollback

`native` is unchanged: same SMTP variables, same transporter, same `messageId`. Rolling back is
only an environment change: set `CITADEL_PLACEHOLDER_EMAIL_METHOD=native` (with email enabled, the
SMTP variables must then be set). The `pidgey` name in `MAIL_METHOD_NAMES` and the module ship
together, so no release accepts a method it cannot register.

## Configuration

Five variables, resolved once at boot by `pidgey.config.ts`'s `buildPidgeyConfig`. The exact rules
live in [`environment-variables.md`](../environment-variables.md).

- `CITADEL_PLACEHOLDER_PIDGEY_BASE_URL` (required): an absolute `https://` URL; no `http://`, not even
  for loopback.
- `CITADEL_PLACEHOLDER_PIDGEY_TOKEN` (required): any non-blank value; a secret.
- `CITADEL_PLACEHOLDER_PIDGEY_TIMEOUT_MS` (optional, default `10000`): an integer from `1` to
  `2147483647`.
- `CITADEL_PLACEHOLDER_PIDGEY_MAX_RETRIES` (optional, default `1`): an integer from `0` to `5`.
- `CITADEL_PLACEHOLDER_PIDGEY_INTEGRATION` (optional): the slug of the Pidgey integration to send
  through. Trimmed, blank is unset, and it is not format-checked locally.

They are read only when `CITADEL_PLACEHOLDER_EMAILS_ENABLED=true` and the method is `pidgey`;
otherwise they are ignored. Blank counts as unset. An invalid value makes boot throw, naming every
offending variable (never the values).

## Sending

`to`, `subject`, `text` and `html` (when present) are passed to the Pidgey client, plus
`integration` when `CITADEL_PLACEHOLDER_PIDGEY_INTEGRATION` is set (the key is absent otherwise,
so Pidgey picks the usable integration with the lowest id). `integration` is a per-send field, not a
client option. Pidgey is the only validator of the slug: a malformed one fails with
`VALIDATION_FAILED` (400) and one the token is not linked to with `UNKNOWN_INTEGRATION` (422),
which the client never retries; both surface through the redacted failure message below. `from` is
dropped: the sender (`From:`) is decided by the Pidgey SMTP connection, so
`CITADEL_PLACEHOLDER_EMAIL_FROM` and `SendEmailParams.from` have no effect with this method. A
successful send resolves to `{}`: Pidgey promises no message id. A replayed answer
(`replayed: true`) counts as sent. One client instance, built at boot, serves every send.

When the method is registered but no client was built (email disabled, or another method
configured), `deliver` throws `mail: pidgey method is not configured`.

## Failures

A failing send is re-thrown as a fresh `Error` with a redacted message:

```text
mail: pidgey send failed: <code> (status <statusCode>, possiblySent <bool>)
```

- The `status <statusCode>, ` part is omitted when there is no HTTP response.
- `<code>` is `PidgeyError.code` when it matches `^[A-Z][A-Z0-9_]{0,63}$`, otherwise `UNKNOWN`.
- An error that is not a `PidgeyError` is reported as
  `mail: pidgey send failed: UNKNOWN (possiblySent true)`.
- No message, body, details, SMTP reply or `cause` is carried over, and the token never appears in
  errors or logs.

## Security

Mail content can carry recovery links, so both a leak and a duplicate have real impact. On top of
the redaction described in **Failures**:

- **HTTPS only**: any `http://` base URL is rejected at boot, loopback included. The client is
  built without `allowInsecureHttp` and without `retryAmbiguous`.
- **Idempotency**: only the client's automatic per-call idempotency key is used; callers cannot
  supply one.
- **Possible duplicates**: a failure with `possiblySent true` is still reported as a failure, so a
  retry by the user may send the email twice.
- **Timeouts**: `CITADEL_PLACEHOLDER_PIDGEY_TIMEOUT_MS` applies to each attempt, not to the whole
  call. With the defaults (10 s per attempt, one retry after the client's default 0.5 s wait, see
  [Timeouts](../external/pidgey-nodejs/sending.md#timeouts)) the worst case is about 20.5 s. This
  matters because the admin recovery email is sent synchronously.
- **Redaction**: server text may contain the recipient address and callers log the failure
  `reason`, so `PidgeyError.body` is never read.
- **Logging**: neither the client nor the config object is ever logged.

## Dependency

- `pidgey-client` is pinned to exactly `0.2.0` in
  [`backend/package.json`](../../../backend/package.json) and imported only under
  `backend/src/pidgey/`.
- It is ESM-only, so [`backend/jest.config.mjs`](../../../backend/jest.config.mjs) adds a `.js`
  `@swc/jest` transform and a `transformIgnorePatterns` exception for it. The smoke spec
  `backend/src/pidgey/tests/pidgey-client.spec.ts` checks that it loads under Jest.
- It needs Node.js 22.12 or later.

## References

- [Mail module](mail.md)
- [Environment variables](../environment-variables.md)
- Pidgey client guide: [`../external/pidgey-nodejs/README.md`](../external/pidgey-nodejs/README.md)
