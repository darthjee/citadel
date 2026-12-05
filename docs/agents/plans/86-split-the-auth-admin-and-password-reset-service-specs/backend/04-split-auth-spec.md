# Split the auth service spec
Split `auth.service.spec.ts` into seven files, each opening with `describe('AuthService', …)` and building the service in its own `beforeEach` with `buildAuthService()`:

- `auth.service.login.spec.ts` — username match, wrong password, unknown username, denied (403 `USER_DENIED`), pending.
- `auth.service.register.spec.ts` — happy path, hashed digest, approval required or not, `user.registered` event, username and email taken.
- `auth.service.refresh.spec.ts` — rotation, unknown/expired tokens, replay with `replay_detected`, the `RevokedReason` matrix (kept as one `describe.each`/`it.each`), denied, pending, missing user, expired-then-rotated ordering.
- `auth.service.logout.spec.ts` — session-wide revoke for active, rotated and expired presentations; unknown-token no-op.
- `auth.service.recover.spec.ts` — delegation to `PasswordResetService#recover` (single test, still its own file).
- `auth.service.reset-password.spec.ts` — revoke on a valid token, `BadRequestException` propagation.
- `auth.service.assert-available-for-update.spec.ts` — available, username taken, email taken.

Declare `const activeToken = { ...ACTIVE_REFRESH_TOKEN }` locally in the files that use it (`refresh`, `logout`). Import only the fixtures each file needs. If a file ends up needing more than three unasserted mocks, extend the harness instead. Delete `auth.service.spec.ts`.

## Files to Change
- `backend/src/auth/tests/auth.service.{login,register,refresh,logout,recover,reset-password,assert-available-for-update}.spec.ts` — new
- `backend/src/auth/tests/auth.service.spec.ts` — deleted
