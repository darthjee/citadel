# Backend Plan: Pidgey: config resolver

Main plan: [plan.md](plan.md)

## Overview
Implement the config resolver of the `pidgey` module, with no Nest wiring and no email method, and cover it with unit specs.

## Context
- `backend/src/mail/mail.config.ts` already resolves `CITADEL_PLACEHOLDER_EMAIL_*` with private helpers `readTrimmed` and `throwIfInvalid`. The second one builds the shared `mail: CITADEL_PLACEHOLDER_EMAILS_ENABLED is true but the following are missing/invalid: <names>` error.
- `MailConfig` (`enabled`, `from`, `transport`, `method`) is the second input. `MAIL_METHOD_NAMES` still contains only `native`, so the specs build a fake `MailConfig` with `method: 'pidgey'` rather than going through `buildMailConfig`.
- `backend/src/pidgey/` has only `tests/pidgey-client.spec.ts` so far, from #58.
- The spec is `docs/agents/specs/pidgey/pidgey-module.md` (section "Config resolver") and `security.md` (sections "Token", "HTTPS only", "Timeouts").

## Steps

- [01 — Export the shared mail config helpers](backend/01-export-mail-helpers.md)
- [02 — Add the Pidgey config resolver](backend/02-add-pidgey-config.md)
- [03 — Add the resolver specs](backend/03-add-pidgey-config-spec.md)
- [04 — Record the validation refinements in the spec](backend/04-update-spec.md)

## CI Checks
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes
- Needs a review by the read-only `security` agent: token handling, HTTPS-only, and no values in error messages.
- Never call `ConfigService.get` for a `PIDGEY_*` key on the `null` path. The specs assert this through the `jest.fn` fake.
- Do not import `pidgey-client` in `pidgey.config.ts`; building the client belongs to the email-method issue.
- No upper bound on `TIMEOUT_MS` (a decision taken during refinement).
