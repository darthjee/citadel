# Split the auth-cleanup spec by concern

Replace `auth-cleanup.service.spec.ts` with three specs that use the harness from step 01. Follow the
`<subject>.<concern>.spec.ts` naming already used in `auth/tests` (e.g. `admin.service.*.spec.ts`):

- `auth-cleanup.service.run.spec.ts`: the `run` describe (deleted-row counts and logging,
  `affected` undefined → 0, default `now`, failure isolation, non-Error rejection logging).
- `auth-cleanup.service.retention.spec.ts`: the five per-table blocks
  (`auth_password_recovery_requests`, `auth_password_reset_tokens`, `auth_authorization_requests`,
  `auth_refresh_tokens`, `auth_account_edit_lockouts`) and `non-positive retentions`. If this file
  ends up near 300 lines, move `non-positive retentions` and the lockout minimum-retention
  cases into `auth-cleanup.service.retention-fallbacks.spec.ts`.
- `auth-cleanup.service.schedule.spec.ts`: the `onModuleInit` describe (hourly default, blank env,
  custom cron, `off` variants, tick runs a cleanup, a failing run never escapes).

Delete the original `auth-cleanup.service.spec.ts` once every case has moved. Keep the top-level
`describe('AuthCleanupService', ...)` name in each file, plus a nested `describe` matching the
original block, so test names stay the same. Each new file must be < 300 lines.

## Files to Change
- `backend/src/auth/tests/auth-cleanup.service.spec.ts`: removed (contents moved out).
- `backend/src/auth/tests/auth-cleanup.service.run.spec.ts`: new.
- `backend/src/auth/tests/auth-cleanup.service.retention.spec.ts`: new.
- `backend/src/auth/tests/auth-cleanup.service.schedule.spec.ts`: new.
- `backend/src/auth/tests/auth-cleanup.service.retention-fallbacks.spec.ts`: new, only if needed (see above).
