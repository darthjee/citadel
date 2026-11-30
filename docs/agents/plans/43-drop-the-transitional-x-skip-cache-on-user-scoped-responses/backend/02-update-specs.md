# Update the specs

No new spec file. The issue explicitly dropped a dedicated `cache-transition-removal.spec.ts`,
because the exact matrix already guards the regression.

**Unit spec.** In `backend/src/core/tests/cache-policy.interceptor.spec.ts`, change the single
`MATRIX` row `[CacheClass.UserScoped, 'GET', { ...ALLOW, ...SKIP, ...PRIVATE_CONTROL }]` to
`{ ...ALLOW, ...PRIVATE_CONTROL }`. Every other row and the wired-globally block stay as they are.
Rows are asserted with `toEqual` on the full header set plus `toHaveBeenCalledTimes`, so the header
coming back fails as a tight diff.

**e2e specs that assert the transitional header on `user-scoped` GETs.** Each of these must flip to
`expect(response.headers['x-skip-cache']).toBeUndefined()` (keeping its `x-cache-allow` /
`cache-control` assertions), and its test title must drop "and X-Skip-Cache":

- `backend/src/core/tests/owner-scoped.module.e2e-spec.ts` ~line 136: `GET /ledger/owner.json` (an `@OwnerScopedController`, so `user-scoped`). Also add `expect(response.headers['x-cache-allow']).toBe('true')`.
- `backend/src/auth/tests/owner-scoped.e2e-spec.ts` ~lines 66-70 and 86-90: "is user-scoped: X-Cache-Allow and X-Skip-Cache with a private Cache-Control".
- `backend/src/auth/tests/organization.controller.read.e2e-spec.ts` ~lines 59-63 (`GET /orgs.json`) and 91-95 (`GET /orgs/:orgId.json`).
- `backend/src/todo/tests/todo.controller.e2e-spec.ts` ~line 335: "marks reads user-scoped". Also assert `x-cache-allow` is `'true'`.

**Do not change** the assertions that expect `X-Skip-Cache: true` on HEAD
(`organization.controller.read.e2e-spec.ts` ~line 74), on writes (~line 117, `organization.controller.create`,
`owner-scoped.module` POST), on `never` routes (auth, admin, authorization-request, health), or in
`auth.controller.skip-cache.e2e-spec.ts`. Those are still correct.

Before finishing, run `grep -rn "x-skip-cache" backend/src` and confirm every remaining `toBe('true')`
is on a HEAD, a write or a `never` route.

`backend/src/core/tests/cache-policy.coverage.spec.ts`: no change (already describes opt-in).

## Files to Change

- `backend/src/core/tests/cache-policy.interceptor.spec.ts`: one `MATRIX` row.
- `backend/src/core/tests/owner-scoped.module.e2e-spec.ts`: flip the `user-scoped` GET assertion.
- `backend/src/auth/tests/owner-scoped.e2e-spec.ts`: flip two assertions and their titles.
- `backend/src/auth/tests/organization.controller.read.e2e-spec.ts`: flip two GET assertions and their titles.
- `backend/src/todo/tests/todo.controller.e2e-spec.ts`: flip the read cache-header assertion.
