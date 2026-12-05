# Issue: Split admin.controller.e2e-spec.ts

## Description

Part of Epic #78 (reduce the size of backend spec files). This issue was retargeted during refinement. It first targeted `admin.controller.review.e2e-spec.ts` (13457 bytes when #78 was written). After #84 (support-module extraction) and #85 (e2e consolidation), that file is **8192 bytes**, already under the 12 KB target, so it stays as it is. The consolidation moved the `access control`, `search.json` and `edit.json` blocks into `admin.controller.e2e-spec.ts`, which grew to **13523 bytes**. No other sub-issue of #78 covers that file, so #88 now splits it.

## Problem

`backend/src/auth/tests/admin.controller.e2e-spec.ts` (13523 bytes, 381 lines) is over the 12 KB orientation target. It holds one outer `describe('AdminController (e2e)')` with three blocks:

| Block | Approx. bytes |
| --- | --- |
| `when the caller is unauthenticated` + `when the caller is authenticated but not an admin` (access control for every admin route) | ~3.9 KB |
| `when the caller is an admin` > `POST /admin/users/search.json` (`when q is omitted`, `filters by q…`, `by status`) | ~4.5 KB |
| `when the caller is an admin` > `recovery-link.json`, `send-recovery-email.json`, `edit.json` | ~4.6 KB |

The `when the caller is an admin` block has a `beforeEach` that registers `darthjee` first (its id becomes `targetUserId`), registers `obi-wan`, promotes it to admin and logs it in (`adminCookie`). The search block depends on that order. Its `when q is omitted` assertion expects `targetUserId` / `darthjee`, and `by status` expects `[darthjee, obi-wan]` for `approved`.

## Expected Behavior

- `POST /admin/users/search.json` lives in a new `backend/src/auth/tests/admin.controller.search.e2e-spec.ts`.
- `admin.controller.e2e-spec.ts` keeps the access-control blocks and the `recovery-link.json`, `send-recovery-email.json` and `edit.json` blocks. It drops to about 9 KB.
- `admin.controller.review.e2e-spec.ts` is **not** touched.
- Every test's full name is preserved verbatim. The moved tests keep the outer wrappers `AdminController (e2e) > when the caller is an admin > POST /admin/users/search.json > …`.
- Neither `*.e2e-spec.ts` touched here exceeds 12 KB.

## Solution

1. Add a support helper to `backend/src/auth/tests/support/admin-review.ts`, for example `adminWithTarget(ctx)`. It registers `darthjee` (`darthjee@example.com`) and then calls the existing `adminCookie(ctx)`, which registers `obi-wan`, promotes it to admin and logs it in. It returns `{ adminCookie, targetUserId }`. Keep the registration order (`darthjee` first) because the search assertions depend on it. Keep the TSDoc style of the module's other helpers. The helper must not register `beforeEach`/`afterEach` at import time.
2. In `admin.controller.e2e-spec.ts`, replace the inline `when the caller is an admin` `beforeEach` body with the helper. Remove the `search.json` block. Drop any import that becomes unused (for example `seedUser`, if only search used it).
3. Create `admin.controller.search.e2e-spec.ts` with `describe('AdminController (e2e)') > describe('when the caller is an admin')`. It calls `useTestApp({ adminGuard: true, registerDefaultUser: false })` synchronously in the outer `describe` body and uses a `beforeEach` that calls the new helper. The `search.json` block moves in unchanged.

### Pitfalls

- `useTestApp` getters must be read lazily. Never capture the repos at describe time.
- `seedUser` reuses the admin's `passwordDigest` to avoid one bcrypt hash per user. This is a deliberate performance choice: preserve it.
- A local `let adminCookie` would shadow the imported `adminCookie` helper. Rename one of them; do not rely on shadowing.

### Verification

Run everything through docker-compose, never on the host:

```
docker-compose run citadel_placeholder_tests yarn coverage
docker-compose run citadel_placeholder_tests yarn lint
```

Prove nothing was lost:

1. **Test names.** Before and after, run `yarn test --json --outputFile=<path>` (through docker-compose) and extract every `fullName` from `testResults[].assertionResults[]`. The sorted lists must be identical. This issue consolidates no duplicates.
2. **Coverage.** Compare `coverage/coverage-summary.json` for the source files under test. Lines, branches and functions must not drop below the baseline recorded by #83.

### Rules shared by every sub-issue of #78

- No production source changes. No assertion is deleted or weakened.
- A `describe` block moved to its own file keeps every test's full name verbatim, including the outer `describe` it was nested in.
- Relative imports use explicit `.js` extensions (NodeNext ESM). Support modules are no exception.
- A support module never registers `beforeEach`/`afterEach` at import time. The only exception is `useTestApp`, which must be called synchronously inside a `describe` body.
- Size target: no `*.spec.ts` or `*.e2e-spec.ts` touched here exceeds 12 KB. This is orientation reviewed in PR, not a build gate. Modules under `tests/support/` are exempt.

## Benefits

- Brings the last oversized admin e2e spec under the 12 KB target, so #90's final size scan won't flag it.
- Search, the largest admin route block, can be reviewed and changed on its own.
- The admin-plus-target arrangement lives in one shared helper instead of an inline `beforeEach`.
