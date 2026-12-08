# Issue: Scheduled cleanup of stale auth rows

## Description
Several auth tables only ever grow: nothing removes their rows once they stop being useful. Spun off from #115 (PR #126), which left retention out of scope.

## Problem
- `auth_password_recovery_requests` (added by #115): only rows inside the recovery rate-limit window (`CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_WINDOW_MS`) are ever read.
- `auth_password_reset_tokens`: tokens past `expires_at` or with `used_at` set are dead.
- `auth_authorization_requests`: rows in a final state (`denied`, `logged`, `expired`) or past `expires_at` are dead. The create rate limit (`CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_CREATE_WINDOW_MS`) still counts them by `request_ip` / `username` and `created_at` while they are inside its window.
- `auth_refresh_tokens`: rows with `revoked_at` set or past `expires_at` are dead.
- `auth_account_edit_lockouts`: rows whose `locked_until` is null or in the past and that have not been updated recently are not protecting anything.

The project has no scheduled-job infrastructure yet.

## Expected Behavior
A scheduled job in the backend periodically deletes stale rows from each of the five tables above. Each table's retention can be set with a `CITADEL_PLACEHOLDER_*` env var. The default is 7 days. No row that a rate-limit guard still counts, or that holds an active lock, is ever deleted.

## Solution
- Add `@nestjs/schedule` (installed through docker-compose, never on the host) and register `ScheduleModule.forRoot()`.
- Add a cleanup service in the auth module that runs on a cron. Its interval is set by an env var and defaults to hourly. Each run deletes, per table:
  - `auth_password_recovery_requests`: `created_at` older than the larger of the retention and the recovery window.
  - `auth_password_reset_tokens`: `expires_at` (or `used_at` when set) older than the retention.
  - `auth_authorization_requests`: rows in a final state or past `expires_at`, whose `created_at` is older than the larger of the retention and the create window. Open or approved rows that have not expired are never deleted.
  - `auth_refresh_tokens`: `revoked_at` (or `expires_at`) older than the retention. Active rows are never deleted.
  - `auth_account_edit_lockouts`: `locked_until` null or in the past, and `updated_at` older than the retention. A deleted row means that user's failed-attempt count starts over, which is accepted after a full retention period with no activity.
- Env vars, each optional with a 7-day default (`604800000` ms), plus one for the cron interval. Document them in `docs/agents/environment-variables.md`, following the numeric-config pattern already in `backend/src/core/numeric-config.ts`.
- Every delete is a single idempotent `DELETE ... WHERE` statement, so overlapping or repeated runs (for example with several backend instances) are harmless. Each run logs how many rows it deleted per table.
- Tests: unit specs for the cleanup service, covering the boundaries for each table (rows just inside and just outside retention, active rows kept), and an e2e or integration spec that runs one cleanup against the test database.

## Benefits
- The auth tables stay bounded in size, and rate-limit counts stay fast.
- Hashed emails, IPs and user agents are no longer kept forever.
- Adds the scheduling setup that future periodic jobs can reuse.

## Notes
- Out of scope: admin-triggered cleanup, metrics, and tables in other modules (todo).
