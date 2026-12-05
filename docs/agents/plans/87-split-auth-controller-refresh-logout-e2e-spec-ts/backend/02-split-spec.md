# Split the spec
Create the three new files from the existing one, then delete it.

- `auth.controller.refresh.e2e-spec.ts`: outer `describe('AuthController (e2e)')` containing the `refresh token rotation` block verbatim. Imports: `loginAs`, `useTestApp` from `./auth.controller.e2e-test-support.js`; `refresh` from `./support/session-requests.js`; `activeTokenRowsOf`, `tokenRowOf` from `./support/token-rows.js`.
- `auth.controller.logout.e2e-spec.ts`: outer `describe('AuthController (e2e)')` containing the `logout` and `session-wide logout` blocks verbatim. Imports: `request` from `supertest`, plus `loginAs`, `useTestApp`, `logout`, `refresh`, `activeTokenRowsOf`, `tokenRowOf` as used.
- `auth.controller.account-state.e2e-spec.ts`: outer `describe('AuthController (e2e)')` containing the entire `by account status` block verbatim, including its local `setStatus()`. Imports: `request` from `supertest`, `UserStatus` from `../entities/user.entity.js`, `loginAs`, `useTestApp`, `refresh`, `status`, `tokenRowOf` as used.
- Delete `auth.controller.refresh-logout.e2e-spec.ts` (`git rm`).
- Call `useTestApp()` synchronously in each file's `describe` body (`const ctx = useTestApp();`) and read `ctx.app`, `ctx.userRepo`, `ctx.refreshTokenRepo` through the getters.
- Keep each file's imports minimal (no unused imports; lint must pass). Keep the explanatory comment in the expired-token test.
- Only add a `support/` module if a helper ends up used by more than one new file; if so, list it in `docs/agents/architecture/backend.md` under "Shared auth test modules".

## Files to Change
- `backend/src/auth/tests/auth.controller.refresh.e2e-spec.ts` — new
- `backend/src/auth/tests/auth.controller.logout.e2e-spec.ts` — new
- `backend/src/auth/tests/auth.controller.account-state.e2e-spec.ts` — new
- `backend/src/auth/tests/auth.controller.refresh-logout.e2e-spec.ts` — deleted
- `docs/agents/architecture/backend.md` — only if a new support helper is added
