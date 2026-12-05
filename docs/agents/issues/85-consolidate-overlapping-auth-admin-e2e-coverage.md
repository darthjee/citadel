# Issue: Consolidate overlapping auth/admin e2e coverage

## Description

Part of Epic #78 (reduce the size of backend spec files). It depended on the coverage-baseline sub-issue of #78 (#83, now merged). It blocks the splits of `auth.controller.refresh-logout.e2e-spec.ts` and `admin.controller.review.e2e-spec.ts`.

All files are in `backend/src/auth/tests/`.

## Problem

Coverage for some routes is already spread across several e2e files. Splitting the large files without resolving this first would multiply the duplication instead of removing it.

- `status.json` is exercised in `auth.controller.refresh-logout.e2e-spec.ts` (a top-level `status check` block, plus a nested one inside `by account status`), in `auth.controller.user-status.e2e-spec.ts` and in `auth.controller.skip-cache.e2e-spec.ts`. The refresh-logout file re-asserts the `X-Skip-Cache` header on an anonymous `status.json` response (`sets the X-Skip-Cache header`). `skip-cache` already owns that assertion, with stronger checks, in `is set on the anonymous status response`.
- `search.json` and `edit.json` are exercised in both `admin.controller.review.e2e-spec.ts` and `admin.controller.e2e-spec.ts`.
- `admin.controller.review.e2e-spec.ts` has an `access control` block (`it.each(['approve.json', 'deny.json'])` for 401 and for 403 "changing nothing"). `admin.controller.e2e-spec.ts` already owns admin 401/403 coverage for `search.json`, `recovery-link.json`, `send-recovery-email.json` and `edit.json`, with one `it` per route in `when the caller is unauthenticated` and `when the caller is authenticated but not an admin`. It lacks `approve.json` and `deny.json`.

## Expected Behavior

- `auth.controller.status.e2e-spec.ts` exists and is the only file asserting the pure `status.json` contract. The refresh-logout file no longer has a top-level `status check` block.
- `admin.controller.e2e-spec.ts` covers 401 and 403 for `approve.json` and `deny.json`, plus the status-specific `search.json`/`edit.json` assertions.
- The review e2e no longer has `access control`, `search.json` or `edit.json` blocks.
- Full test names are unchanged, with two named exceptions, both listed in the PR description:
  - **Consolidated duplicates (removed):** `AuthController (e2e) status check sets the X-Skip-Cache header`, plus any `search.json`/`edit.json` review assertion that literally duplicates a test already in `admin.controller.e2e-spec.ts`.
  - **Moved between files (renamed):** the approve/deny access-control tests and the review `search.json`/`edit.json` tests, whose outer describe changes from `AdminController review (e2e)` to `AdminController (e2e)`. The PR lists an old → new mapping for each.
- Security-relevant assertions (non-disclosure, `X-Skip-Cache`) keep their exact titles in their owning files.
- Size: `admin.controller.e2e-spec.ts` is expected to land slightly above the 12 KB orientation target (estimated ~12.5–13 KB). This is accepted. Note the final size in the PR, and leave any split of that file to a later issue.

### Verification

Run everything through docker-compose, never on the host:

```
docker-compose run citadel_placeholder_tests yarn coverage
docker-compose run citadel_placeholder_tests yarn lint
```

Prove that nothing was lost:

1. **Test names.** Before and after, run `yarn test --json --outputFile=<path>` (through docker-compose) and extract every `fullName` from `testResults[].assertionResults[]`. The sorted lists must be identical, except for the removed duplicates and the old → new renames listed above. The PR lists both.
2. **Coverage.** Compare `coverage/coverage-summary.json` for the source files under test. Lines, branches and functions must not drop below the baseline recorded by #83.

### Rules shared by every sub-issue of #78

- No production source changes. No assertion is deleted or weakened, except for the consolidated duplicates named above.
- A `describe` block moved to its own file keeps every test's full name verbatim, including the outer `describe` it was nested in. Moves into an existing file with a different outer `describe` are the named exception above.
- Relative imports use explicit `.js` extensions (NodeNext ESM). Support modules are no exception.
- A support module never registers `beforeEach`/`afterEach` at import time. The only exception is `useTestApp`, which must be called synchronously inside a `describe` body.
- Size target: no `*.spec.ts` or `*.e2e-spec.ts` touched here exceeds 12 KB. This is orientation reviewed in PR, not a build gate. It is relaxed for `admin.controller.e2e-spec.ts` here, as noted above. Modules under `tests/support/` are exempt.

## Solution

1. Create `auth.controller.status.e2e-spec.ts` as the **single owner of the `status.json` contract**. Move the pure contract tests from the top-level `status check` block of `auth.controller.refresh-logout.e2e-spec.ts` into it, keeping the same `describe('AuthController (e2e)')` > `describe('status check')` nesting so every full test name stays verbatim:
   - `resolves loggedIn: true for an active refresh token`;
   - `resolves loggedIn: false for an unknown refresh token, without a 401`;
   - `resolves loggedIn: false for a revoked refresh token, without revoking the token family`;
   - `resolves isAdmin: true for an active refresh token belonging to an admin`;
   - `does not set or clear the access-token cookie`;
   - `is reachable without an access-token cookie, being @Public()`.
2. Delete `sets the X-Skip-Cache header` from that `status check` block. `auth.controller.skip-cache.e2e-spec.ts` owns it (`is set on the anonymous status response`).
3. Move the `access control` block of `admin.controller.review.e2e-spec.ts` into `admin.controller.e2e-spec.ts` as **per-route `it`s**, matching that file's existing style (it has no `it.each(routes)` matrix):
   - add `rejects approve.json with 401` and `rejects deny.json with 401` to `when the caller is unauthenticated`;
   - add the matching 403 cases for `approve.json` and `deny.json` to `when the caller is authenticated but not an admin`. They keep the "changing nothing" assertion: the target pending user's status is still `pending` after the 403. This needs a seeded pending target user in that block.
   - Do not convert the existing 401/403 tests to `it.each`, and do not rename them.
4. Move the status-specific `search.json` and `edit.json` tests from the review e2e into `admin.controller.e2e-spec.ts`, nested under `when the caller is an admin` > `POST /admin/users/search.json` and `POST /admin/users/:id/edit.json`. Bring the seeding they need (pending and denied users through `support/admin-review.js`) and the `currentUserId` check. Do **not** create `review.search` or `review.edit` files. Drop only the assertions that literally duplicate a test already in `admin.controller.e2e-spec.ts`.

### Boundaries that must not be crossed

- `auth.controller.user-status.e2e-spec.ts` receives nothing and loses nothing. Its header declares it the non-disclosure spec of `docs/agents/modules/auth/user-approval.md`, and merging the state contract into it would break that purpose.
- The `by account status` block of the refresh-logout file, including its nested `status check`, stays where it is, untouched. It is a cross-cutting matrix over `status.json` and `refresh.json` with one fixture set, and it moves whole in a later sub-issue.
- No non-disclosure test is removed or renamed.
- Only `admin.controller.e2e-spec.ts` and `admin.controller.review.e2e-spec.ts` change on the admin side. Splitting `admin.controller.e2e-spec.ts` is out of scope.

## Benefits

- Each route contract has one owning file, so the later splits of the refresh-logout and admin review e2e files move code instead of copying duplicated coverage.
- Admin access control (401/403) for every admin route lives in a single file.
