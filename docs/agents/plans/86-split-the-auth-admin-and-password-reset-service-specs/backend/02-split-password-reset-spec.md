# Add the password-reset harness and split its spec
Create `buildPasswordResetService(overrides)` and a `PasswordResetServiceHarness` type, following the shape of `support/auth-service.ts`: default doubles for the user repo (`repoMock<User>()`), token repo (`repoMock<PasswordResetToken>()`), `eventEmitter`, `configService` (returns `http://localhost:3000` for `FRONTEND_BASE_URL`, otherwise the default value) and `logger`; shallow-merge overrides; return `{ service, mocks }`. It registers no jest hooks.

Then split `password-reset.service.spec.ts` into three files, each opening with `describe('PasswordResetService', …)` and building the service in its own `beforeEach` through the harness:

- `password-reset.service.recover.spec.ts` — the `recover` block.
- `password-reset.service.issue-token.spec.ts` — the `issueToken` block.
- `password-reset.service.reset-password.spec.ts` — the `resetPassword` block, including its local `activeToken`, the `bcrypt.hash` spy and the `afterEach` that restores it (the restore stays in the file that installs the spy).

Delete `password-reset.service.spec.ts`. Move each test body unchanged, only swapping the inline setup for harness `mocks`.

## Files to Change
- `backend/src/auth/tests/support/password-reset-service.ts` — new harness
- `backend/src/auth/tests/password-reset.service.recover.spec.ts` — new
- `backend/src/auth/tests/password-reset.service.issue-token.spec.ts` — new
- `backend/src/auth/tests/password-reset.service.reset-password.spec.ts` — new
- `backend/src/auth/tests/password-reset.service.spec.ts` — deleted
