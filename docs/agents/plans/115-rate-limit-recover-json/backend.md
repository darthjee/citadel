# Backend Plan: Rate-limit recover.json

Main plan: [plan.md](plan.md)

## Overview
Throttle `POST /auth/recover.json` per client IP and per normalized email, using a DB-backed request log. The design is modelled on `AuthorizationRequestAbuseGuardService#isOverCreateLimit`. The response contract (`200 { sent: true }`) does not change.

## Context
- `PasswordResetService#recover` already defers token creation and the `password-recovery.requested` event with `setImmediate` (from #113).
- The `auth_password_reset_tokens` rows can't carry the counts:
  - they store only `userId`, with no IP and no email;
  - they exist only for approved or pending users;
  - admin-issued tokens share the table.
- The client IP comes from `extractClientRequestInfo` (`backend/src/core/client-request.ts`), with `CITADEL_PLACEHOLDER_TRUSTED_PROXY_HOPS`, exactly as `AuthorizationRequestController#create` does.
- Config is read with `getNumberConfig` (`backend/src/core/numeric-config.ts`).

## Steps

- [01 — Add the recovery-request entity and migration](backend/01-entity-and-migration.md)
- [02 — Add PasswordRecoveryAbuseGuardService](backend/02-abuse-guard-service.md)
- [03 — Wire the guard into the recover flow](backend/03-wire-recover-flow.md)
- [04 — E2E coverage for throttling](backend/04-e2e-coverage.md)
- [05 — Document the limit and env vars](backend/05-docs.md)

## CI Checks
- `backend/`: `docker-compose run citadel_placeholder_tests yarn coverage` and `docker-compose run citadel_placeholder_tests yarn lint` (CI jobs: `backend_tests`, `backend_checks`)

## Notes
- Throttled requests are **not** recorded, the same as with `create`. A blocked caller therefore regains access as old rows leave the window.
- Count-then-insert is not atomic, so a burst may overshoot the limit by a few requests. This is accepted, as it is for `create`.
- The new table is never pruned. Retention is out of scope and tracked in #125.
- Neither the cache/Navi config nor the proxy changes: `recover.json` is already a never-cached POST.
- Keep every file under the 300-line budget (`docs/agents/contributing.md`). If `password-reset.service.ts` grows past it, extract the throttle check into a small private helper.
