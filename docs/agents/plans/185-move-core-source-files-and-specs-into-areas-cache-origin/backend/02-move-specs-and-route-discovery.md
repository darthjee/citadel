# Move the specs and the route discovery helper

`git mv` the 7 specs into `backend/tests/core/cache/` and `backend/tests/core/origin/`, and `backend/tests/core/support/route-discovery.ts` to `backend/tests/support/core/discovery/route-discovery.ts`. `backend/tests/core/support/` ends up empty and disappears.

**Moved specs:** every relative import gets one more `../`, including those to files that did not move (`owner-context`, `org-role`, `organization-invalidation`, …). The coverage specs import the helper from `../../support/core/discovery/route-discovery.js`.

**`route-discovery.ts`:**

- Its source imports start with `../../../../src/`.
- The source root gets one more `'..'`:

  ```ts
  const SRC_ROOT = resolve(__dirname, '..', '..', '..', '..', 'src');
  ```

- Its header comment says "the coverage specs in `tests/core/`". Change it to `tests/core/**/`.

**Coverage specs that stay in the root** import the helper from `../support/core/discovery/route-discovery.js`.

After this step, run all the checks in [backend.md](../backend.md#ci-checks). The coverage specs compare the discovered controllers with `KNOWN_CONTROLLERS`, so a wrong `SRC_ROOT` fails them.

## Files to Change
- `backend/tests/core/cache-invalidation.coverage.spec.ts` — move to `cache/`, imports
- `backend/tests/core/cache-invalidation.decorator.spec.ts` — move to `cache/`, imports
- `backend/tests/core/cache-invalidation.interceptor.spec.ts` — move to `cache/`, imports
- `backend/tests/core/cache-policy.coverage.spec.ts` — move to `cache/`, imports
- `backend/tests/core/cache-policy.interceptor.spec.ts` — move to `cache/`, imports
- `backend/tests/core/cors-config.spec.ts` — move to `origin/`, imports
- `backend/tests/core/origin.guard.spec.ts` — move to `origin/`, imports
- `backend/tests/core/support/route-discovery.ts` — move to `backend/tests/support/core/discovery/`, imports, `SRC_ROOT`, comment
- `backend/tests/core/app.module.spec.ts` — imports
- `backend/tests/core/min-org-role.coverage.spec.ts` — helper import
- `backend/tests/core/owner-scoped.coverage.spec.ts` — helper and cache imports
- `backend/tests/core/owner-scoped.decorator.spec.ts` — cache imports
- `backend/tests/core/owner-scoped.module.e2e-spec.ts` — interceptor imports
- `backend/tests/health/health.controller.spec.ts` — interceptor import
- `backend/tests/support/auth/apps/build-auth-test-app.ts` — interceptor and guard imports
