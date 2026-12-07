# E2E coverage for throttling

Cover the throttled path end to end through the HTTP layer.

**Test harness.** Register an in-memory `PasswordRecoveryRequest` repo in `build-auth-test-app.ts`, overriding `getRepositoryToken(PasswordRecoveryRequest)` the same way as the other auth repos, and expose it on the returned app handle. `in-memory-repo.ts` already supports `count` with `MoreThan`. Confirm it also matches `MoreThan` on `createdAt` for the new entity, and extend it if it doesn't.

**Tests in `auth.controller.recovery.e2e-spec.ts`.** Set a small limit through config, or seed rows directly, then check:
- After `limit` requests for the same registered email, the next request still returns `200 { sent: true }`, but no new `PasswordResetToken` row is created and no `password-recovery.requested` event fires.
- After `limit` requests from one IP (same `X-Forwarded-For`) with different emails, the next request is throttled the same way.
- A throttled request returns an identical status and body for a registered and an unregistered email.
- Requests under the limit behave as before (existing tests keep passing).

## Files to Change
- `backend/src/auth/tests/support/build-auth-test-app.ts` — register the in-memory `PasswordRecoveryRequest` repo.
- `backend/src/auth/tests/support/in-memory-repo.ts` — only if `MoreThan` support needs extending.
- `backend/src/auth/tests/auth.controller.recovery.e2e-spec.ts` — throttling scenarios.
