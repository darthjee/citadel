# Backend Plan: Send the Pidgey integration slug from the backend

Main plan: [plan.md](plan.md)

## Overview
`pidgey-client` 0.2.0 accepts an optional `integration` slug per `send()` call. The backend reads it from one optional env var, keeps it in the frozen `PidgeyConfig`, hands it to `PidgeyEmailMethod`, and adds it to the send payload only when set. `integration` is a per-send field, not a client constructor option, so `buildPidgeyClientOptions` is unchanged.

## Context
- Unset or blank means the `integration` key is absent from the payload, so behavior is identical to today (Pidgey picks the lowest-id integration).
- No local validation of the slug format and no boot-time existence check: Pidgey is the only validator (`VALIDATION_FAILED` / `UNKNOWN_INTEGRATION` surface at send time through the existing redacted failure message).
- `MailService`, `SendEmailParams`, `EmailMethodMessage` and templates do not change.

## Implementation Steps

### Step 1 — Config, method and module wiring, with specs
- `backend/src/pidgey/pidgey.config.ts`: add `integration: string | null` to `PidgeyConfig`. In `buildPidgeyConfig`, read `CITADEL_PLACEHOLDER_PIDGEY_INTEGRATION` with `readTrimmed`; blank becomes `null`. No validation, never added to `invalid`. Keep it inside the existing early return (`null` config when email is disabled or the method is not `pidgey`), and keep the `Object.freeze`.
- `backend/src/pidgey/pidgey-email.method.ts`: add `integration?: string` to `PidgeySendPayload`. Add a second constructor argument `integration: string | null = null`. In `deliver`, spread `{ integration }` into the payload only when it is not `null`. `from` stays unforwarded. Update the JSDoc.
- `backend/src/pidgey/pidgey.module.ts`: the `PIDGEY_EMAIL_METHOD` factory also injects `PIDGEY_CONFIG` and builds `new PidgeyEmailMethod(client, config?.integration ?? null)`. `buildPidgeyClientOptions` must keep returning exactly `{ token, baseUrl, timeoutMs, maxRetries }`.
- Specs (extend the existing files):
  - `tests/pidgey.config.spec.ts`: `integration` is `null` when unset or blank, trimmed when set, not read when email is disabled or the method is not `pidgey`, and the config stays frozen.
  - `tests/pidgey-email.method.spec.ts`: the payload has `integration` when set and no `integration` key at all when `null` (use `toStrictEqual`); `from` is still not forwarded; an `UNKNOWN_INTEGRATION` `PidgeyError` (422) yields `mail: pidgey send failed: UNKNOWN_INTEGRATION (status 422, possiblySent false)`.
  - `tests/pidgey.module.spec.ts`: the method is built with the configured slug, and `buildPidgeyClientOptions` is unchanged.
  - `core/tests/app.module.spec.ts` only if its config helper needs the new field.

### Step 2 — Docs
- `docs/agents/environment-variables.md`: add the `CITADEL_PLACEHOLDER_PIDGEY_INTEGRATION` row (**Consumed**, optional; trimmed, blank is unset; read only when emails are enabled and the method is `pidgey`; sent as the `integration` field; no local format check, an unknown or malformed slug fails at send time), in the same style as the neighbouring `PIDGEY_*` rows.
- `docs/agents/modules/pidgey.md`: change "Four variables" to five and add the variable to the list; mention the `integration` field in the sending section; change the `pidgey-client` pin from `0.1.0` to `0.2.0`.

## Files to Change
- `backend/src/pidgey/pidgey.config.ts` — new optional `integration` setting.
- `backend/src/pidgey/pidgey-email.method.ts` — forward the slug when set.
- `backend/src/pidgey/pidgey.module.ts` — pass the configured slug to the method.
- `backend/src/pidgey/tests/pidgey.config.spec.ts`, `backend/src/pidgey/tests/pidgey-email.method.spec.ts`, `backend/src/pidgey/tests/pidgey.module.spec.ts` — new cases.
- `docs/agents/environment-variables.md` — new variable.
- `docs/agents/modules/pidgey.md` — variable count and list, `integration`, pin `0.2.0`.

## CI Checks
- `backend`: `docker-compose run` the Jest unit specs (CI job: `backend_tests`)
- `backend`: `docker-compose run` the lint script, which includes the 300-line ceiling (CI job: `backend_checks`)

## Notes
- Never run yarn/npm directly on the host; use `docker-compose`. The local `node_modules` still holds `pidgey-client` 0.1.0, so refresh the install through `docker-compose` before running specs.
- Keep `pidgey-email.method.ts` under the 300-line ESLint ceiling.
- The slug is not a secret, but it must not be added to log lines or error messages beyond the already-redacted error code.
- Deliberately out of scope: per-message or per-template integration, format validation, boot-time existence check.
