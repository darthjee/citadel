# Move approve/deny access control into the admin e2e
In `admin.controller.e2e-spec.ts`, add per-route tests that match the file's existing style. Do not introduce `it.each`, and do not rename the existing tests.

- In `when the caller is unauthenticated`, add `rejects approve.json with 401` and `rejects deny.json with 401`. Each POSTs `/admin/users/1/<route>` with no cookie and expects 401, like the existing `recovery-link.json` test.
- In `when the caller is authenticated but not an admin`, add `rejects approve.json with 403, changing nothing` and `rejects deny.json with 403, changing nothing`. Each needs a pending target user so the "changing nothing" assertion survives:
  - register one, for example `darth-pending` through `registerUser`, then set its row's `status` to `UserStatus.PENDING`;
  - POST `/admin/users/<its id>/<route>` with the non-admin cookie and expect 403;
  - assert that the row's status is still `UserStatus.PENDING`.

  Seed the target inside each test, or in a `beforeEach` local to these two tests, so the existing 403 tests are not affected.

Then delete the `access control` block from `admin.controller.review.e2e-spec.ts`, and drop imports that become unused there (`loginCookie` is likely one).

## Files to Change
- `backend/src/auth/tests/admin.controller.e2e-spec.ts` — add the four approve/deny 401/403 tests (import `UserStatus` from `../entities/user.entity.js` if needed).
- `backend/src/auth/tests/admin.controller.review.e2e-spec.ts` — remove the `access control` block; prune imports.
