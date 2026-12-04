# Environment variable reference
Bring `docs/agents/environment-variables.md` in line with the code for both email methods.

- Add four rows right after `CITADEL_PLACEHOLDER_EMAIL_METHOD`, using the table's existing column shape (name | status | description | source):
  - `CITADEL_PLACEHOLDER_PIDGEY_BASE_URL`: **Consumed** (required when enabled with method `pidgey`). It must be an absolute `https://` URL with a non-empty host. A path prefix is allowed. Credentials (`@`), a query string (`?`), a fragment (`#`), whitespace and control characters are rejected, and there is no `http` escape hatch, not even for loopback.
  - `CITADEL_PLACEHOLDER_PIDGEY_TOKEN`: **Consumed** (required when enabled with method `pidgey`). Any non-blank value. It is a secret and never logged.
  - `CITADEL_PLACEHOLDER_PIDGEY_TIMEOUT_MS`: **Consumed**, optional. Request timeout, an integer from `1` to `2147483647`, default `10000`.
  - `CITADEL_PLACEHOLDER_PIDGEY_MAX_RETRIES`: **Consumed**, optional. An integer from `0` to `5`, default `1`.
  Each row notes that the variable is read only when `CITADEL_PLACEHOLDER_EMAILS_ENABLED=true` and the method is `pidgey`, that blank means unset, and that an invalid value makes boot throw naming the variable. The source column is `backend/src/pidgey/pidgey.config.ts`.
- Update the existing rows:
  - `CITADEL_PLACEHOLDER_EMAIL_METHOD`: accepted values are `native` (default, nodemailer SMTP) and `pidgey` (see `modules/pidgey.md`).
  - `CITADEL_PLACEHOLDER_EMAIL_HOST` and `CITADEL_PLACEHOLDER_EMAIL_FROM`: change "(required when enabled)" to "(required when enabled with method `native`)".
  - `CITADEL_PLACEHOLDER_EMAIL_PORT`, `_USER`, `_PASSWORD`, `_USE_TLS` and `_TIMEOUT_MS`: add "`native` only; ignored for other methods."
  - `CITADEL_PLACEHOLDER_EMAIL_FROM`: also note that `pidgey` ignores it, because the sender is decided by the Pidgey SMTP connection.

## Files to Change
- `docs/agents/environment-variables.md`: four new rows and updates to the existing email rows.
