# Extract the status.json contract spec
Create `backend/src/auth/tests/auth.controller.status.e2e-spec.ts`. It has `describe('AuthController (e2e)')` with `const ctx = useTestApp();`, then a nested `describe('status check')` that contains these six tests, moved verbatim (titles and bodies) from the top-level `status check` block of the refresh-logout file:

- `resolves loggedIn: true for an active refresh token`
- `resolves loggedIn: false for an unknown refresh token, without a 401`
- `resolves loggedIn: false for a revoked refresh token, without revoking the token family`
- `resolves isAdmin: true for an active refresh token belonging to an admin`
- `does not set or clear the access-token cookie`
- `is reachable without an access-token cookie, being @Public()`

Because the outer and inner describe titles are identical, every full name is unchanged.

Imports needed:
- `loginAs`, `useTestApp` from `./auth.controller.e2e-test-support.js`;
- `logout`, `status` from `./support/session-requests.js`.

Then, in `auth.controller.refresh-logout.e2e-spec.ts`:
- delete the whole top-level `status check` block (lines ~102–155): the six moved tests plus `sets the X-Skip-Cache header`, which is a consolidated duplicate owned by `auth.controller.skip-cache.e2e-spec.ts`;
- leave `by account status` and its nested `status check` untouched;
- drop any import that becomes unused. `status` and `logout` are most likely still used, so let lint decide.

## Files to Change
- `backend/src/auth/tests/auth.controller.status.e2e-spec.ts` — new file, the single owner of the pure `status.json` contract.
- `backend/src/auth/tests/auth.controller.refresh-logout.e2e-spec.ts` — remove the top-level `status check` block; prune imports.
