# Pidgey module page
Create `docs/agents/modules/pidgey.md`, following the style of `modules/mail.md`. Sections:

- **Purpose**: `backend/src/pidgey/` registers a second `EmailMethod` named `pidgey` with the mail module (through `registerMethod` in `onModuleInit`). It has no routes and no entities. Select it with `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`, or per call with `SendEmailParams.method`. `native` stays the default, so existing setups are unaffected.
- **Configuration**: the four `CITADEL_PLACEHOLDER_PIDGEY_*` variables, in one line each. Link to `../environment-variables.md` for the exact rules. They are read only when email is enabled with method `pidgey`, and boot throws on invalid values.
- **Sending**: `to`, `subject`, `text` and `html` are passed to the Pidgey client. `from` is dropped because the sender (`From:`) is decided by the Pidgey SMTP connection, so `CITADEL_PLACEHOLDER_EMAIL_FROM` and `SendEmailParams.from` have no effect with this method.
- **Failures**:
  - The redacted error message is `mail: pidgey send failed: <code> (status <statusCode>, possiblySent <bool>)`, without the status part when there is no HTTP response.
  - `<code>` is `PidgeyError.code` when it matches `^[A-Z][A-Z0-9_]{0,63}$`, otherwise `UNKNOWN`. An error that is not a `PidgeyError` is reported as `UNKNOWN (possiblySent true)`.
  - No message, body, details, SMTP reply or `cause` is carried over, and the token never appears in errors or logs.
- **References**: links to `mail.md` and to the client guide `../external/pidgey-nodejs/README.md`.

Check every statement against `pidgey.module.ts`, `pidgey.config.ts` and `pidgey-email.method.ts` before writing it.

## Files to Change
- `docs/agents/modules/pidgey.md`: new page.
