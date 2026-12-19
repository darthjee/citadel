# Move the specs

`git mv` these files from `backend/tests/core/` to `backend/tests/core/owner/`: `current-owner.decorator.spec.ts`, `min-org-role.coverage.spec.ts`, `org-role.spec.ts`, `owner-context.guard.spec.ts`, `owner-context.spec.ts`, `owner-scoped.coverage.spec.ts`, `owner-scoped.decorator.spec.ts`, `owner-scoped.module.e2e-spec.ts`, `parse-org-id.spec.ts`.

In the moved specs:

- `'../../src/core/<owner file>.js'` becomes `'../../../src/core/owner/<owner file>.js'`;
- `'../../src/core/<area>/...'` (other areas) becomes `'../../../src/core/<area>/...'`;
- `'../support/core/discovery/route-discovery.js'` becomes `'../../support/core/discovery/route-discovery.js'`, in the two coverage specs.

Also `git mv backend/tests/core/app.module.spec.ts backend/tests/app.module.spec.ts`. Its `'../../src/...'` imports become `'../src/...'`, and its `owner-context.guard` and `organization-membership-lookup` imports also gain `owner/`.

Assertions do not change.

## Files to Change
- The 9 moved owner specs — import depth and paths
- `backend/tests/app.module.spec.ts` — import depth and paths
- `backend/tests/core/cache/cache-invalidation.coverage.spec.ts` — `min-org-role.decorator`, `org-role` and `owner-scoped.decorator` imports
- `backend/tests/core/cache/cache-invalidation.interceptor.spec.ts` — `owner-context` import
- `backend/tests/auth/organization/organization.service.spec.ts` — `parse-org-id` import
- `backend/tests/support/auth/apps/build-auth-test-app.ts` — `owner-context.guard` import
- `backend/tests/support/auth/apps/owner-scoped.e2e-test-support.ts` — `current-owner.decorator`, `owner-context` and `owner-scoped.decorator` imports
- `backend/tests/support/core/discovery/route-discovery.ts` — `min-org-role.decorator` and `owner-scoped.decorator` imports; `SRC_ROOT` stays as it is
- `backend/tests/todo/org-roles.e2e-spec.ts`, `backend/tests/todo/support/build-todo-test-app.ts`, `backend/tests/todo/support/owner-matrix.ts` — `org-role` import
- `backend/tests/todo/todo.service.spec.ts` — `owner-context` import
