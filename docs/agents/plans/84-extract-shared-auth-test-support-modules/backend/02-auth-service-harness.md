# Auth service harness, fixtures and expectations

Create three modules and rewire `auth.service.spec.ts` (and, where literals overlap, `password-reset.service.spec.ts`) to use them.

**`support/auth-service.ts`** exports `AuthServiceHarness` and `buildAuthService(overrides?)`. Each call builds fresh mocks with the exact defaults the spec's `beforeEach` uses today:

- `issueTokens`/`rotateTokens` resolve `{ user, accessToken: 'signed-access-token', refreshToken: 'new-refresh-token' }`.
- `hashToken` returns `` `hashed:${token}` ``.
- `revokeToken`/`revokeUserTokens` resolve `undefined`.
- `eventEmitter.emit` is a plain `jest.fn()`, and `passwordResetService` has `recover`/`resetPassword` as `jest.fn()`.
- `userApprovalConfig` is `new UserApprovalConfig(false)`.

Overrides are shallow-merged over those defaults. It constructs `AuthService` in the current argument order and returns `{ service, mocks }`.

The spec then calls `({ service, mocks } = buildAuthService())` in its own `beforeEach`. The `beforeEach` stays in the spec; the module registers no hooks. The approval-required test currently reassigns `userApprovalConfig` and calls `buildService()` mid-test. Replace that with `buildAuthService({ userApprovalConfig: new UserApprovalConfig(true) })` scoped to that test or its `describe`, so shared state is no longer mutated.

**`support/auth-fixtures.ts`** exports:

- `userRow`, `pendingUserRow` and `deniedUserRow`, user rows with `over` overrides.
- `ACTIVE_REFRESH_TOKEN`, the current `activeToken`: `{ id: 10, userId: 1, revokedAt: null, expiresAt: now + 60s }`. Because `expiresAt` is computed at import time, prefer a factory or make sure the 60 s window can't expire within a run. If it's a const, freeze it, and have callers spread it.
- `expiredRefreshToken()` and `revokedRefreshToken(reason = RevokedReason.ROTATED)`. These replace `stubExpiredRefreshToken`/`stubRevokedRefreshToken`: the spec now does `mocks.refreshTokenRepository.findOneBy.mockResolvedValue(expiredRefreshToken())`.
- `registrationBody(over?)`.

Derive the default field values from the literals already in the specs, so no assertion changes.

**`support/expectations.ts`** exports `expectUnauthorized(promise, message?)` and `expectHttpError(promise, status, code, message)`. They wrap the repeated `await expect(...).rejects.toThrow(UnauthorizedException)` and HttpException status/code/message checks. Every assertion the original code made must still be made: if a test asserted the message, the helper must assert it too. HTTP response-body checks stay in the existing `support/error-body.ts`.

In `password-reset.service.spec.ts`, only replace literals that now exist under `support/`. Leave the `bcrypt.hash` spy and its `afterEach` restore in the spec.

## Files to Change
- `backend/src/auth/tests/support/auth-service.ts` — new
- `backend/src/auth/tests/support/auth-fixtures.ts` — new
- `backend/src/auth/tests/support/expectations.ts` — new
- `backend/src/auth/tests/auth.service.spec.ts` — drop the file-level harness, `buildService`, `activeToken` and the stub helpers; use the support modules
- `backend/src/auth/tests/password-reset.service.spec.ts` — use the fixtures and expectations where they overlap
