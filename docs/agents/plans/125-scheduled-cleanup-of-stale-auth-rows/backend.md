# Backend Plan: Scheduled cleanup of stale auth rows

Main plan: [plan.md](plan.md)

## Overview
Add the scheduling setup (`@nestjs/schedule`) and one auth-module service, `AuthCleanupService`. On a cron it runs five idempotent `DELETE ... WHERE` statements, one per auth table, and logs how many rows each one deleted. Retentions and the cron expression come from optional `CITADEL_PLACEHOLDER_*` env vars, read with `getNumberConfig` and `ConfigService`.

## Context
The auth tables `auth_password_recovery_requests`, `auth_password_reset_tokens`, `auth_authorization_requests`, `auth_refresh_tokens` and `auth_account_edit_lockouts` only ever grow. The rate-limit guards (`PasswordRecoveryAbuseGuardService`, `AuthorizationRequestAbuseGuardService`) count rows by `created_at` inside a sliding window, so a cleanup must never delete a row still inside that window. There is no scheduler in the project yet, and only one backend container runs (`citadel_placeholder_app`). Even so, every delete must be safe to run concurrently.

## Steps

- [01 — Add the scheduler](backend/01-add-scheduler.md)
- [02 — Add AuthCleanupService](backend/02-add-auth-cleanup-service.md)
- [03 — Tests](backend/03-tests.md)
- [04 — Document the env vars](backend/04-document-env-vars.md)

## CI Checks
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn test` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes
- Never run `yarn` on the host. Install the dependency and run the tests through `docker-compose`.
- No migration and no new indexes. Every table is small in this template, and the deletes filter on columns that already exist. If an index ever turns out to be needed (for example on `expires_at`), add it in a later issue.
- `auth_refresh_tokens` is pruned by `expires_at` only, not by `revoked_at`. A rotated or revoked row inside a still-valid session's lifetime keeps the session's history intact. Once a row is expired past retention, nothing reads it any more (`SessionService#findActiveSessionUser` requires `expiresAt > now`).
- Deleting an `auth_account_edit_lockouts` row resets that user's failed-attempt counter. This is accepted after a full retention period with no updates, and the issue says so.
- Admin-triggered cleanup, metrics and the todo tables are out of scope.
- Cache, Navi and proxy are untouched: no endpoint changes.
