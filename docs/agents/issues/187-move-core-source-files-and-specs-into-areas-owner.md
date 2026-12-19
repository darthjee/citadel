# Issue: Move core source files and specs into areas: owner

## Description

Part of #182 (5 of 5, the last one). Depends on #186 (`access/`), which must be merged first. #183, #184 and #185 are already merged.

## Problem

`backend/src/core/` and `backend/tests/core/` still keep some files flat in the root, so the files of one concern are hard to find. `core/` is being grouped into area folders, as was done for `auth/`. This issue creates `owner/` and completes the layout.

## Expected Behavior

- [ ] The files are in their new folders with unchanged names, and Git shows them as renames.
- [ ] No reference to an old path remains in code, docs or configuration.
- [ ] `backend/src/core/` and `backend/tests/core/` hold only the eight area folders: `access/`, `owner/`, `cache/`, `logging/`, `errors/`, `validation/`, `origin/` and `shared/`.
- [ ] The guard registration order in `app.module.ts` is unchanged.
- [ ] The layout docs describe the final `core/` layout, with no note left about core files or core specs moving later.
- [ ] Through `docker-compose`, `yarn build`, `yarn lint`, `yarn test` and `yarn test:integration` pass, with the same number of specs as before.

## Solution

Move these 8 source files with `git mv`, keeping their names:

| File in `backend/src/core/` | New folder under `backend/src/core/` |
| --- | --- |
| `current-owner.decorator.ts` | `owner/` |
| `min-org-role.decorator.ts` | `owner/` |
| `org-role.ts` | `owner/` |
| `organization-membership-lookup.ts` | `owner/` |
| `owner-context.guard.ts` | `owner/` |
| `owner-context.ts` | `owner/` |
| `owner-scoped.decorator.ts` | `owner/` |
| `parse-org-id.ts` | `owner/` |

Move their 9 specs along with them:

| File in `backend/tests/core/` | New folder under `backend/tests/core/` |
| --- | --- |
| `current-owner.decorator.spec.ts` | `owner/` |
| `min-org-role.coverage.spec.ts` | `owner/` |
| `org-role.spec.ts` | `owner/` |
| `owner-context.guard.spec.ts` | `owner/` |
| `owner-context.spec.ts` | `owner/` |
| `owner-scoped.coverage.spec.ts` | `owner/` |
| `owner-scoped.decorator.spec.ts` | `owner/` |
| `owner-scoped.module.e2e-spec.ts` | `owner/` |
| `parse-org-id.spec.ts` | `owner/` |

Also move `backend/tests/core/app.module.spec.ts` to `backend/tests/app.module.spec.ts`: it tests `src/app.module.ts`, not a core file.

Then update every import and path reference to them.

### Rules

- Pure move: only import specifiers, import order (where lint requires it) and path references change. No renames, no behaviour change, no file split.
- Area folders are not Nest modules and have no barrel (`index.ts`) files.
- Spec assertions do not change. Core files of other areas do not move here.
- The global guard order in `app.module.ts` (`OriginGuard`, `JwtGuard`, `OwnerContextGuard`, `AdminGuard`) must not change; `app.module.spec.ts` pins it.

### References to update

Checked against `main` after #185 was merged. #186 changes some of the same files, so search again for each filename before finishing.

- **Moved source files:** only `owner-context.guard.ts` (`shared/`), `owner-scoped.decorator.ts` (`cache/`) and `parse-org-id.ts` (`validation/`, an import and a re-export) refer to other areas; `./<area>/` becomes `../<area>/`. Imports between the moved files stay as `./`.
- **Moved specs:** the relative imports of the 9 owner specs are one level deeper; those of `app.module.spec.ts` are one level shallower (`../../src/` becomes `../src/`).
- **Source:** `backend/src/app.module.ts`, `types/express.d.ts`, `todo/todo.controller.ts`, `todo/todo.service.ts`, and under `auth/`: `auth.module.ts`, `organization-invalidation.ts`, `organization.controller.ts`, `organization.service.ts`, `entities/organization-membership.entity.ts`.
- **Tests in `backend/tests/core/cache/`:** `cache-invalidation.coverage.spec.ts` and `cache-invalidation.interceptor.spec.ts`.
- **Other tests in `backend/tests/`:** `auth/organization/organization.service.spec.ts`, `support/auth/apps/build-auth-test-app.ts`, `support/auth/apps/owner-scoped.e2e-test-support.ts`, `support/core/discovery/route-discovery.ts`, `todo/org-roles.e2e-spec.ts`, `todo/todo.service.spec.ts`, `todo/support/build-todo-test-app.ts` and `todo/support/owner-matrix.ts`.
- **`docs/agents/architecture/owner-context.md`:** "All in `backend/src/core/`" becomes `backend/src/core/owner/`, and the path of `app.module.spec.ts`.
- **`docs/agents/architecture/backend/guards.md`:** the paths of `owner-context.guard.ts`, `organization-membership-lookup.ts` and `app.module.spec.ts`.
- **`docs/agents/architecture/backend/source-layout.md`:** group the 8 files under an `owner/` entry in the tree, and remove the note about core files that move in follow-up issues.
- **`docs/agents/architecture/backend/testing.md`:** remove the note about core specs that stay flat in `backend/tests/core/`.
- **`.claude/agents/backend.md`:** add `owner/` to the `core/` areas named in its sentence on spec folders.

`docs/agents/architecture/caching.md` and `docs/agents/modules/todo.md` cite these specs by filename only, so they need no change. The `tests/core/**/*.coverage.spec.ts` globs in the docs still match.

### Out of scope

The notes about auth files and auth specs in `source-layout.md` and `testing.md` stay as they are.

### Responsible agent

`backend`.
