# Tests
Unit spec `backend/src/auth/tests/auth-cleanup.service.spec.ts`, with mocked repositories and `ConfigService`:
- The default retentions and windows are used when the env vars are unset or non-numeric.
- For each table, the cutoffs passed to the delete are correct, including the `max(retention, window)` rule for recovery and authorization requests, where a window larger than the retention wins.
- One table's delete throwing still runs the others and is logged.
- The cron is registered with the default expression, a custom one is respected, and `off` registers nothing.

Integration spec `backend/src/auth/tests/integration/auth-cleanup.service.integration-spec.ts`, against the test MySQL database like `token-rotation.integration-spec.ts`. Seed rows on both sides of every boundary and call `run(now)` with a fixed `now`. Assert that only stale rows are gone, and that these rows survive: an `open` authorization request that has not expired, an active lockout, an unexpired refresh token (revoked or not), and recovery requests inside the window. Also assert the returned counts.

Make sure no existing e2e boot (`AppModule`) breaks because of the scheduler. Set `CITADEL_PLACEHOLDER_AUTH_CLEANUP_CRON=off` in the test env if a running timer keeps Jest open.

## Files to Change
- `backend/src/auth/tests/auth-cleanup.service.spec.ts`: new unit spec.
- `backend/src/auth/tests/integration/auth-cleanup.service.integration-spec.ts`: new integration spec.
- Test env or e2e support files, only if the scheduler timer needs disabling there.
