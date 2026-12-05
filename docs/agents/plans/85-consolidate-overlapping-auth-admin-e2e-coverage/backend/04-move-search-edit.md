# Move status-specific search/edit tests into the admin e2e
Move the review e2e's `POST /admin/users/search.json` and `POST /admin/users/:id/edit.json` tests into `admin.controller.e2e-spec.ts`, under `when the caller is an admin`.

**search.json.** Inside the existing `describe('POST /admin/users/search.json')`, add a nested `describe('by status')`. Its own `beforeEach` seeds the extra users with `seedUser` from `./support/admin-review.js`: `darth-pending` (pending), `darth-denied` (denied) and `luke-pending` (pending). `seedUser` works here because the outer `beforeEach` already registers the `obi-wan` admin. Keeping the seeding local leaves the existing `filters by q against username/email` test (which expects exactly one `darth` match) untouched. Move these tests in with the same titles and assertions:
- the `filters by status %s` `it.each`;
- `ANDs q with status`;
- `returns users of every status when status is omitted`;
- `rejects an unknown status with 400 VALIDATION_FAILED`;
- the `the response` describe, with `carries the calling admin id as currentUserId` and `carries the status of every item`.

Fixture note: the outer `beforeEach` of the admin e2e also registers `darthjee` (approved). Expected username lists must therefore include it:
- the APPROVED row becomes `['darthjee', 'obi-wan']`;
- "every status" becomes all five users, sorted.

This adapts the data to the fixture. It does not weaken any assertion. `currentUserId` is the `obi-wan` row id. Bring the `usernames()` helper along, and a local `post()`/id-lookup helper if that keeps it short.

**edit.json.** Inside the existing `describe('POST /admin/users/:id/edit.json')`, add `carries the status of the edited user`: seed `darth-denied` (denied), edit it to `vader`, and assert `objectContaining({ username: 'vader', status: UserStatus.DENIED })`.

**Literal duplicates.** Before moving each test, compare it with the existing admin e2e tests. Drop a test only if it asserts exactly what an existing test already asserts. None is expected to qualify: `returns every user` and `returns users of every status when status is omitted` assert different things. List anything you drop in the PR as a consolidated duplicate.

Then delete both blocks from `admin.controller.review.e2e-spec.ts`. Prune its now-unused imports and helpers (e.g. `expectValidationErrorBody`, `adminId`), but keep whatever approve/deny still uses. Do not create `review.search` or `review.edit` files.

## Files to Change
- `backend/src/auth/tests/admin.controller.e2e-spec.ts` — add the `by status` search tests and the edit status test, plus the needed imports (`seedUser`, `expectValidationErrorBody`, `UserStatus`).
- `backend/src/auth/tests/admin.controller.review.e2e-spec.ts` — remove the `search.json` and `edit.json` blocks; prune imports and helpers.
