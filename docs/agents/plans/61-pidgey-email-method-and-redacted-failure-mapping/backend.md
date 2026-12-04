# Backend Plan: Pidgey: email method and redacted failure mapping

Main plan: [plan.md](plan.md)

## Overview

One new class plus its unit spec under `backend/src/pidgey/`, and three wording fixes in the Pidgey feature spec. No existing source file under `backend/src/mail/` changes.

## Context

- `EmailMethod`, `EmailMethodMessage` and `EmailMethodResult` live in `backend/src/mail/mail.method.ts`; `NativeEmailMethod` there is the pattern to mirror (constructor storing a nullable dependency, JSDoc on members, `mail: native method is not configured` thrown inside `deliver`).
- `MailService.#send` logs `err.message` as `reason` and rethrows, so the thrown message is the only thing that must be redacted.
- `pidgey-client@0.1.0` is installed and already loads under Jest (#58, see `backend/src/pidgey/tests/pidgey-client.spec.ts`). `PidgeyError` constructor: `new PidgeyError(message, { code, statusCode, details, smtp, possiblySent = false, body, bodyTruncated })`; optional fields are set only when given; `body`/`bodyTruncated` are non-enumerable.
- A server-sourced `code` is only checked to be a string by the client, hence the shape check `^[A-Z][A-Z0-9_]{0,63}$`.
- Registration (`registerMethod('pidgey', ...)`) and `MAIL_METHOD_NAMES` widening belong to #62; config helpers to #60.

## Steps

- [01 — Add PidgeyEmailMethod](backend/01-add-pidgey-email-method.md)
- [02 — Add the unit spec](backend/02-add-pidgey-email-method-spec.md)
- [03 — Reconcile the Pidgey spec docs](backend/03-reconcile-spec-docs.md)

## CI Checks

- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn test` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes

- Do not modify `mail.service.ts`, `mail.method.ts`, `mail.config.ts` or `mail.tokens.ts`.
- Do not log anything from the class.
- Logging of `to`/`subject` in `MailService.#send` is out of scope (tracked in #68).
- `messageId` becomes `undefined` for pidgey sends; its only external consumer (`src/auth/events/password-recovery-requested.listener.ts`) uses it in a debug log and is left unchanged.
