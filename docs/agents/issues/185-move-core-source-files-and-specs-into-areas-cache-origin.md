# Issue: Move core source files and specs into areas: cache, origin

## Description

Part of #182 (3 of 5). Its dependency, #184 (`validation/` and `shared/`), is already merged, so this issue can start.

It groups the cache and origin files of `backend/src/core/`, and their specs, into the area folders `cache/` and `origin/`. It also moves the shared route discovery helper to `backend/tests/support/core/discovery/`.

## Problem

`backend/src/core/` and `backend/tests/core/` still keep many files flat in the root, so the files of one concern are hard to find. `core/` is being grouped into area folders, as was done for `auth/`. The `logging/`, `errors/`, `validation/` and `shared/` areas exist; the cache and origin files are still in the root.

## Expected Behavior

- [ ] The files are in their new folders with unchanged names, and Git shows them as renames.
- [ ] No reference to an old path remains in code, docs or configuration.
- [ ] The coverage specs still discover every controller in `KNOWN_CONTROLLERS`.
- [ ] Through `docker-compose`, `yarn build`, `yarn lint`, `yarn test` and `yarn test:integration` pass, with the same number of specs as before.

## Solution

Move these 7 source files with `git mv`, keeping their names:

| File in `backend/src/core/` | New folder under `backend/src/core/` |
| --- | --- |
| `cache-class.ts` | `cache/` |
| `cache-invalidation.decorator.ts` | `cache/` |
| `cache-invalidation.interceptor.ts` | `cache/` |
| `cache-policy.decorator.ts` | `cache/` |
| `cache-policy.interceptor.ts` | `cache/` |
| `cors-config.ts` | `origin/` |
| `origin.guard.ts` | `origin/` |

Move their 7 specs along with them:

| File in `backend/tests/core/` | New folder under `backend/tests/core/` |
| --- | --- |
| `cache-invalidation.coverage.spec.ts` | `cache/` |
| `cache-invalidation.decorator.spec.ts` | `cache/` |
| `cache-invalidation.interceptor.spec.ts` | `cache/` |
| `cache-policy.coverage.spec.ts` | `cache/` |
| `cache-policy.interceptor.spec.ts` | `cache/` |
| `cors-config.spec.ts` | `origin/` |
| `origin.guard.spec.ts` | `origin/` |

Also move `backend/tests/core/support/route-discovery.ts` to `backend/tests/support/core/discovery/` (used by the four `*.coverage.spec.ts` files).

Then update every import and path reference to them.

### Rules

- Pure move: only import specifiers, import order (where lint requires it) and path references change. No renames, no behaviour change, no file split. The one exception is `SRC_ROOT` (see [Controller discovery](#controller-discovery)).
- Area folders are not Nest modules and have no barrel (`index.ts`) files.
- Spec assertions do not change. Core files of other areas do not move here.

### References to update

- **Moved source files:** their relative imports only point to files of the same area (`./…`), so they do not change.
- **Moved specs and `route-discovery.ts`:** their relative imports are one level deeper.
- **Source importers:** `backend/src/main.ts`, `backend/src/app.module.ts`, and the controllers of `auth/` and `health/`.
- **Core file still in the root:** `owner-scoped.decorator.ts` imports three cache files.
- **Test importers that do not move:**
  - in `backend/tests/core/`: `app.module.spec.ts`, `min-org-role.coverage.spec.ts`, `owner-scoped.coverage.spec.ts`, `owner-scoped.decorator.spec.ts` and `owner-scoped.module.e2e-spec.ts`. The two coverage specs also import `route-discovery.ts`;
  - `backend/tests/health/health.controller.spec.ts`;
  - `backend/tests/support/auth/apps/build-auth-test-app.ts`.
- **Proxy:** `proxy/dev_configuration/rules/backend.php` and `proxy/prod_configuration/rules/backend.php` cite `backend/src/core/cache-class.ts` in a comment.
- **Docs:** `docs/agents/architecture/caching.md`, `docs/agents/architecture/owner-context.md`, `docs/agents/architecture/backend/guards.md`, `docs/agents/architecture/backend/testing.md`, `docs/agents/architecture/security/csrf.md`, `docs/agents/environment-variables.md`, `docs/agents/modules/auth/organizations/testing.md`, `docs/agents/modules/todo.md`.
- **Glob in docs:** `owner-context.md` and `testing.md` cite `tests/core/*.coverage.spec.ts`. Change it to `tests/core/**/*.coverage.spec.ts`, which stays right after the last sub-issue.
- **File tree:** in `docs/agents/architecture/backend/source-layout.md`, add `cache/` and `origin/` with all 7 files. The tree currently omits `cache-class.ts`, `cache-policy.decorator.ts`, `cache-policy.interceptor.ts` and `cors-config.ts`.

Search again for each filename before finishing: this list reflects `main` at `dcb719f`.

### Controller discovery

`route-discovery.ts` finds `src/` by a path relative to itself:

```ts
const SRC_ROOT = resolve(__dirname, '..', '..', '..', 'src');
```

Its new folder is one level deeper, so this line needs one more `'..'`. It is the only line of code, besides imports, that changes. Also update its comment, which cites `tests/core/`. The coverage specs must still discover every controller in `KNOWN_CONTROLLERS`.

### Responsible agents

`backend`; the comments under `proxy/` go to `proxy`.
