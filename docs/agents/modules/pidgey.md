# Module — Pidgey

A second outbound-email method for the Mail module. `backend/src/pidgey/` registers an
`EmailMethod` named `pidgey` with `MailService` (through `registerMethod`, in `PidgeyModule`'s
`onModuleInit`), which delivers mail through the Pidgey HTTP service instead of SMTP. It has **no
routes and no entities**, and exports nothing: the method is reached only through `MailService`.
See [`mail.md`](mail.md) for the registry and the send path.

Select it with `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`, or for a single call with
`SendEmailParams.method`. `native` stays the default, so existing setups are unaffected: a `.env`
without the Pidgey variables keeps working exactly as before.

## Configuration

Four variables, resolved once at boot by `pidgey.config.ts`'s `buildPidgeyConfig`. The exact rules
live in [`environment-variables.md`](../environment-variables.md).

- `CITADEL_PLACEHOLDER_PIDGEY_BASE_URL` (required): an absolute `https://` URL; no `http://`, not even
  for loopback.
- `CITADEL_PLACEHOLDER_PIDGEY_TOKEN` (required): any non-blank value; a secret.
- `CITADEL_PLACEHOLDER_PIDGEY_TIMEOUT_MS` (optional, default `10000`): an integer from `1` to
  `2147483647`.
- `CITADEL_PLACEHOLDER_PIDGEY_MAX_RETRIES` (optional, default `1`): an integer from `0` to `5`.

They are read only when `CITADEL_PLACEHOLDER_EMAILS_ENABLED=true` and the method is `pidgey`;
otherwise they are ignored. Blank counts as unset. An invalid value makes boot throw, naming every
offending variable (never the values).

## Sending

`to`, `subject`, `text` and `html` (when present) are passed to the Pidgey client. `from` is
dropped: the sender (`From:`) is decided by the Pidgey SMTP connection, so
`CITADEL_PLACEHOLDER_EMAIL_FROM` and `SendEmailParams.from` have no effect with this method. A
successful send resolves to `{}`: Pidgey promises no message id.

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

## References

- [Mail module](mail.md)
- [Environment variables](../environment-variables.md)
- Pidgey client guide: [`../external/pidgey-nodejs/README.md`](../external/pidgey-nodejs/README.md)
