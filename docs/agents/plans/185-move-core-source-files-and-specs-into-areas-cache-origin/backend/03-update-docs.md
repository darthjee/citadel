# Update the docs

Replace every old path with the new one. Change paths only, not the surrounding text. Bare filenames, such as those in the spec table of `owner-context.md`, stay as they are.

- `tests/core/support/route-discovery.ts` becomes `tests/support/core/discovery/route-discovery.ts`.
- The glob `tests/core/*.coverage.spec.ts` becomes `tests/core/**/*.coverage.spec.ts`.
- In the `source-layout.md` tree, remove the three root entries (`origin.guard.ts`, `cache-invalidation.decorator.ts`, `cache-invalidation.interceptor.ts`) and add `cache/` (5 files) and `origin/` (2 files), in the style of the existing areas. `cache-class.ts`, `cache-policy.decorator.ts`, `cache-policy.interceptor.ts` and `cors-config.ts` are new entries. The last root entry must end with `└──`.

Finish with the `git grep` check in [backend.md](../backend.md#notes).

## Files to Change
- `docs/agents/architecture/backend/source-layout.md` — file tree
- `docs/agents/architecture/backend/guards.md` — `origin.guard.ts` and `cors-config.ts` paths
- `docs/agents/architecture/backend/testing.md` — glob and helper path
- `docs/agents/architecture/caching.md` — cache source and coverage spec paths
- `docs/agents/architecture/owner-context.md` — glob and helper path
- `docs/agents/architecture/security/csrf.md` — `cors-config.ts` and `origin.guard.ts` paths
- `docs/agents/environment-variables.md` — three `cors-config.ts` paths
- `docs/agents/modules/auth/organizations/testing.md` — helper path
- `docs/agents/modules/todo.md` — helper path
