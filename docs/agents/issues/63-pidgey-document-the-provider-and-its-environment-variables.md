# Issue: Pidgey: document the provider and its environment variables

## Description
Document the Pidgey email method: environment variables, `.env.dev.sample` and a module page.

Context: the backend now has a second outbound-email method, `pidgey`, provided by the `backend/src/pidgey/` module and selected with `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey` (`native` stays the default).

Part of #53.

### Spec
[pidgey-module.md](https://github.com/darthjee/citadel/blob/main/docs/agents/specs/pidgey/pidgey-module.md) (sections "Config resolver", "Email method", "Failure mapping", "Documentation")

## Expected Behavior
### `docs/agents/environment-variables.md`
- Four new rows, sourced from `backend/src/pidgey/pidgey.config.ts`. All four are read **only** when email is enabled and `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`; otherwise they are ignored. Blank values count as unset. Any invalid value makes boot throw, naming every offending variable:
  - `CITADEL_PLACEHOLDER_PIDGEY_BASE_URL` (required): an absolute `https://` URL with a non-empty host. A path prefix is allowed. Credentials (`@`), a query string (`?`), a fragment (`#`), whitespace and control characters are rejected. There is no `http://` escape hatch, not even for loopback.
  - `CITADEL_PLACEHOLDER_PIDGEY_TOKEN` (required): any non-blank value. It is a secret.
  - `CITADEL_PLACEHOLDER_PIDGEY_TIMEOUT_MS` (optional, default `10000`): an integer from `1` to `2147483647`.
  - `CITADEL_PLACEHOLDER_PIDGEY_MAX_RETRIES` (optional, default `1`): an integer from `0` to `5`.
- Fix the existing rows to match the code:
  - `CITADEL_PLACEHOLDER_EMAIL_METHOD` lists `native` (default) and `pidgey` as accepted values.
  - `CITADEL_PLACEHOLDER_EMAIL_HOST` and `CITADEL_PLACEHOLDER_EMAIL_FROM` are "required when enabled with method `native`". The other SMTP rows (`PORT`, `USER`, `PASSWORD`, `USE_TLS`, `TIMEOUT_MS`) say they apply to `native` only.

### `.env.dev.sample`
- `CITADEL_PLACEHOLDER_EMAIL_METHOD=native` stays as is.
- The four Pidgey variables are added below it with a short comment saying they are used only with `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`. `BASE_URL` and `TOKEN` are left empty (no real or realistic-looking token). `TIMEOUT_MS=10000` and `MAX_RETRIES=1` show the defaults.

### `docs/agents/modules/pidgey.md` (new page)
- Purpose: a second `EmailMethod` (`pidgey`) registered with the mail module, selected with `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey`. It has no routes and no entities.
- Configuration: the four variables, with a link to `environment-variables.md` for the exact rules.
- Behavior: it maps `to`, `subject`, `text` and `html` to the Pidgey client. `from` is dropped because the sender (`From:`) is decided by the Pidgey SMTP connection, so `CITADEL_PLACEHOLDER_EMAIL_FROM` and `SendEmailParams.from` have no effect.
- Failures: the redacted error shape `mail: pidgey send failed: <code> (status <statusCode>, possiblySent <bool>)`, without the status part when there is no HTTP response. `<code>` falls back to `UNKNOWN`, and an error that is not a `PidgeyError` is reported as `UNKNOWN (possiblySent true)`. No message, body, details, SMTP reply or `cause` is carried over, and the token never appears in errors or logs.
- Links to the Pidgey client guide (`docs/agents/external/pidgey-nodejs/`) and to `mail.md`.

### `docs/agents/modules/mail.md`
- The **Send methods** section lists `pidgey` next to `native` in one or two lines and links to `pidgey.md`. Folding in the rest of the spec stays in #56.

### Links to the new page
- `docs/agents/index.md`: add `[Pidgey](modules/pidgey.md)` under Modules, right after Mail.
- `docs/agents/summary.md`: add a short Pidgey bullet next to Mail, and add `modules/pidgey.md` to the "one file per module" list.
- `docs/agents/folder-structure.md`: add a `src/pidgey/` row to the backend `src/` table and mention Pidgey in the `modules/` row.

### Backward compatibility
Nothing changes for existing setups: `native` stays the default, and `.env` files without the Pidgey variables keep working. The docs say this explicitly on the Pidgey page and in the `CITADEL_PLACEHOLDER_EMAIL_METHOD` row.

## Solution
Docs-only change. It was blocked by #62, which is now merged, so it can start.

### Required tests
This is a docs-only change, so it adds no automated tests. The "Required tests" of `pidgey-module.md` are covered by the config resolver, email method and wiring issues.

Verification is a manual cross-check, listed in the PR description:
- Every name, default, range and URL rule documented for the Pidgey variables matches `backend/src/pidgey/pidgey.config.ts`.
- The rows saying the SMTP variables apply to `native` only match `backend/src/mail/mail.config.ts`.
- The failure shape matches `backend/src/pidgey/pidgey-email.method.ts`.
- Every new link resolves.

### Out of Scope
- Code changes.
- Folding the spec into the permanent docs, deleting `docs/agents/specs/pidgey/` and the edits to `modular-pattern.md` and `external.md`: these are in #56. Only the short `mail.md` pointer above is done here.

### Owner
`architect`

A change to a spec decision updates the spec (`docs/agents/specs/pidgey/`) in the same PR.
