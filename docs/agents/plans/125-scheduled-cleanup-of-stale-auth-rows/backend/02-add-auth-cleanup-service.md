# Add AuthCleanupService
Create `backend/src/auth/auth-cleanup.service.ts`, an internal `@Injectable()` that is not exported from `AuthModule`. Inject the five repositories (`PasswordRecoveryRequest`, `PasswordResetToken`, `AuthorizationRequest`, `RefreshToken`, `AccountEditLockout`), `ConfigService` and the project logger, following the DI rule in `docs/agents/contributing.md`: never read `process.env` directly.

Config, all optional and read with `getNumberConfig` (fallbacks as module-level `DEFAULT_*` constants with comments, matching the abuse-guard services):
- `CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_REQUEST_RETENTION_MS`, default `604800000`
- `CITADEL_PLACEHOLDER_PASSWORD_RESET_TOKEN_RETENTION_MS`, default `604800000`
- `CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_RETENTION_MS`, default `604800000`
- `CITADEL_PLACEHOLDER_REFRESH_TOKEN_RETENTION_MS`, default `604800000`
- `CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCKOUT_RETENTION_MS`, default `604800000`
- `CITADEL_PLACEHOLDER_AUTH_CLEANUP_CRON`, a cron expression, default `CronExpression.EVERY_HOUR`. Register the job dynamically through `SchedulerRegistry` in `onModuleInit`, because the `@Cron()` decorator cannot read `ConfigService`. Do not register it when the value is `off`, so tests and anyone who opts out can disable it.

Public method `async run(now = new Date()): Promise<Record<string, number>>`. It runs the five deletes one after another, each as a single query-builder `DELETE` (or `repository.delete` with `LessThan`), and returns and logs the affected-row count per table (`auth cleanup` with counts as context). A failure in one table is logged and does not stop the others. The cron callback calls `run()` and catches every error, so an exception never escapes into the scheduler.

Delete conditions (`cutoff(x) = now - x`):
- `auth_password_recovery_requests`: `created_at < cutoff(max(retention, CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_WINDOW_MS))`. Read the window with the same key and default as `PasswordRecoveryAbuseGuardService` (`900000`). Export the default constant from there rather than duplicating it.
- `auth_password_reset_tokens`: `expires_at < cutoff(retention)` OR `used_at < cutoff(retention)`.
- `auth_authorization_requests`: (`status IN ('denied','logged','expired')` OR `expires_at < now`) AND `created_at < cutoff(max(retention, CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_CREATE_WINDOW_MS))`. Use the guard's default window (`60000`), exported the same way. `open` or `approved` rows that have not expired are never deleted.
- `auth_refresh_tokens`: `expires_at < cutoff(retention)` (see the notes in backend.md for why this table does not use `revoked_at`).
- `auth_account_edit_lockouts`: (`locked_until IS NULL` OR `locked_until < now`) AND `updated_at < cutoff(retention)`.

Register the service in `AuthModule`'s `providers`.

## Files to Change
- `backend/src/auth/auth-cleanup.service.ts`: new service.
- `backend/src/auth/auth.module.ts`: add it to `providers`.
- `backend/src/auth/password-recovery-abuse-guard.service.ts`, `backend/src/auth/authorization-request-abuse-guard.service.ts`: export the default window constants so they are not duplicated.
