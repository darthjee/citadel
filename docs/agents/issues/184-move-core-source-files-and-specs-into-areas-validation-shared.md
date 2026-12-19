# Issue: Move core source files and specs into areas: validation, shared

## Description

Part of #182 (2 of 5). The sub-issue it depended on, #183 (`logging/` and `errors/`), is merged, so this one is ready to start.

## Problem

`backend/src/core/` and `backend/tests/core/` keep their files flat in the root, mixing guards, caching, logging, errors and small helpers, so the files of one concern are hard to find. `core/` is being grouped into area folders, as was done for `auth/`. This issue creates `validation/` and `shared/`.

## Solution

Move these 9 source files with `git mv`, keeping their names:

| File in `backend/src/core/` | New folder under `backend/src/core/` |
| --- | --- |
| `parse-id.ts` | `validation/` |
| `strict-validation.pipe.ts` | `validation/` |
| `string-validators.ts` | `validation/` |
| `boolean-metadata.ts` | `shared/` |
| `client-request.ts` | `shared/` |
| `lazy-module-loader.service.ts` | `shared/` |
| `lockout-state.ts` | `shared/` |
| `numeric-config.ts` | `shared/` |
| `token-hash.ts` | `shared/` |

Move their 9 specs along with them:

| File in `backend/tests/core/` | New folder under `backend/tests/core/` |
| --- | --- |
| `parse-id.spec.ts` | `validation/` |
| `strict-validation.pipe.spec.ts` | `validation/` |
| `string-validators.spec.ts` | `validation/` |
| `boolean-metadata.spec.ts` | `shared/` |
| `client-request.spec.ts` | `shared/` |
| `lazy-module-loader.spec.ts` | `shared/` |
| `lockout-state.spec.ts` | `shared/` |
| `numeric-config.spec.ts` | `shared/` |
| `token-hash.spec.ts` | `shared/` |

Then update every import and path reference to them.

## Rules

- Pure move: only import specifiers, import order (where lint requires it) and path references change. No renames, no behaviour change, no file split.
- Area folders are not Nest modules and have no barrel (`index.ts`) files.
- Spec assertions do not change, with one exception: `backend/tests/test-layout.spec.ts` asserts that `core/lazy-module-loader.service.ts` exists, so its expected path becomes `join('core', 'shared', 'lazy-module-loader.service.ts')`. The check itself stays the same.
- Core files of other areas do not move here.

## References to update

- **The moved specs' own relative imports**, which are one level deeper. The 9 source files have no relative imports, so their content does not change. The `import('../widget/widget.module.js')` in a comment in `lazy-module-loader.service.ts` is a usage example, not a reference: leave it.
- **Source:** `backend/src/app.module.ts`, and files under `auth/` (controllers, abuse guards, services, DTOs) and `todo/`.
- **Core files still in the root:** `admin.guard.ts`, `jwt.guard.ts` and `owner-context.guard.ts` import `boolean-metadata.ts`; `parse-org-id.ts` imports and re-exports from `parse-id.ts`.
- **Core specs still in the root:** `owner-scoped.coverage.spec.ts` imports `strict-validation.pipe.ts`; `owner-scoped.module.e2e-spec.ts` imports `lazy-module-loader.service.ts`.
- **Tests outside `backend/tests/core/`:** 9 files under `backend/tests/auth/` and `backend/tests/support/auth/`, importing `token-hash.ts` or `strict-validation.pipe.ts`.
- **`backend/tests/test-layout.spec.ts`:** holds the path as a string, not an import, so `yarn build` and `yarn lint` do not catch it; only `yarn test` does.
- **Docs:** `docs/agents/architecture/backend/validation-and-route-ids.md` (also cites `tests/core/strict-validation.pipe.spec.ts`), `docs/agents/architecture/modular-pattern.md`, `docs/agents/modules/auth/organizations/routes.md`, `docs/agents/modules/auth/organizations/testing.md` (also cites `tests/core/string-validators.spec.ts`), `docs/agents/modules/todo.md`, `.claude/agents/backend.md`.
- **File tree in `docs/agents/architecture/backend/source-layout.md`:** add `validation/` and `shared/` listing all 9 files, as #183 did for its areas. Today it shows only 4 of them; `boolean-metadata.ts`, `client-request.ts`, `lockout-state.ts`, `numeric-config.ts` and `token-hash.ts` are missing.

Search again for each filename before finishing: this list reflects `main` when the issue was written.

`parse-org-id.ts` does not move here: it belongs to `owner/`, the last sub-issue.

## Responsible agent

`backend`.

## Acceptance criteria

- [ ] The files are in their new folders with unchanged names, and Git shows them as renames.
- [ ] `source-layout.md` lists all 9 files under `validation/` and `shared/`.
- [ ] No reference to an old path remains in code, docs or configuration.
- [ ] Through `docker-compose`, `yarn build`, `yarn lint`, `yarn test` and `yarn test:integration` pass, with the same number of specs as before.
