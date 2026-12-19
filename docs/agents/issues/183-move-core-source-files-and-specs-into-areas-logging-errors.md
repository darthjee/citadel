# Issue: Move core source files and specs into areas: logging, errors

## Description

Part of #182 (1 of 5). Blocked by #176, which moves auth files that import from `core/` and edits the same layout docs; merge that one first. Move the logging and error-handling files of `backend/src/core/`, with their specs, into their own area folders, `logging/` and `errors/`.

## Problem

`backend/src/core/` and `backend/tests/core/` keep their files flat in the root, mixing guards, caching, logging, errors and small helpers, so the files of one concern are hard to find. `core/` is being grouped into area folders, as was done for `auth/`. This issue creates `logging/` and `errors/`.

## Expected Behavior

- [ ] The files are in their new folders with unchanged names, and Git shows them as renames.
- [ ] No reference to an old path remains in code, docs or configuration.
- [ ] The area-folder convention for `core/` is documented in the four files listed under "Document the convention".
- [ ] Through `docker-compose`, `yarn build`, `yarn lint`, `yarn test` and `yarn test:integration` pass, with the same number of specs as before.

## Solution

Move these 8 source files with `git mv`, keeping their names:

| File in `backend/src/core/` | New folder under `backend/src/core/` |
| --- | --- |
| `log-context.ts` | `logging/` |
| `logger.service.ts` | `logging/` |
| `logging.module.ts` | `logging/` |
| `request-context.middleware.ts` | `logging/` |
| `request-context.service.ts` | `logging/` |
| `error-codes.ts` | `errors/` |
| `http-exception.filter.ts` | `errors/` |
| `locked.exception.ts` | `errors/` |

Move their 6 specs along with them:

| File in `backend/tests/core/` | New folder under `backend/tests/core/` |
| --- | --- |
| `log-context.spec.ts` | `logging/` |
| `logger.service.spec.ts` | `logging/` |
| `request-context.middleware.spec.ts` | `logging/` |
| `request-context.service.spec.ts` | `logging/` |
| `request-logging.e2e-spec.ts` | `logging/` |
| `http-exception.filter.spec.ts` | `errors/` |

Also move `backend/tests/core/console-spies.test-support.ts` to `backend/tests/support/core/doubles/` (used by `logger.service.spec.ts` and `request-logging.e2e-spec.ts`).

Then update every import and path reference to them.

### Rules

- Pure move: only import specifiers, import order (where lint requires it) and path references change. No renames, no behaviour change, no file split.
- Area folders are not Nest modules and have no barrel (`index.ts`) files.
- Spec assertions do not change. Core files of other areas do not move here.

### References to update

- The moved files' own relative imports, which are one level deeper.
- **Source:** `backend/src/main.ts`, `app.module.ts`, and files under `auth/`, `health/`, `mail/`, `pidgey/` and `todo/` that import the logger, the error codes or `LockedException`.
- **Tests outside `tests/core/`:** 25 files, mostly importing `error-codes.ts`: specs under `tests/auth/`, `tests/health/` and `tests/pidgey/`, one integration spec (`tests/integration/auth/cleanup/`) and three helpers under `tests/support/auth/`.
- **Tests that stay in `tests/core/`:** `owner-scoped.module.e2e-spec.ts` and `strict-validation.pipe.spec.ts` both import `http-exception.filter.ts` and `logging.module.ts`.
- **`.codacy.yml`:** `backend/src/core/logging.module.ts` is excluded by exact path three times, under three ESLint tool keys. Update all three, or the false positive comes back.
- **Docs:** `docs/agents/architecture/backend/error-responses.md`, `docs/agents/backend/routes/admin.md`, `docs/agents/backend/routes/auth/shared-behavior.md`, `docs/agents/environment-variables.md`, `docs/agents/modules/todo.md`.
- The file tree in `docs/agents/architecture/backend/source-layout.md`.

Search again for each filename before finishing: this list reflects `main` when the issue was written.

### Edge cases

- `http-exception.filter.ts` imports the logger from the other new area: `./logger.service.js` becomes `../logging/logger.service.js`.
- No core file that stays in the root imports a moved file, so the other areas are not touched.
- `request-logging.e2e-spec.ts` also imports `access/` files (guards, `@Public()`, session lookup) that are still in the root; #186 updates those imports later.
- `yarn test` does not run the integration spec, so run `yarn test:integration` too: a stale import there can go unnoticed otherwise.
- The `import/order` lint rule sorts imports alphabetically by path, so the new folder names can change the order of import lines. `yarn lint_fix` reorders them.

### Document the convention

This is the first sub-issue, so it also documents the layout for the ones that follow:

- `docs/agents/architecture/backend/source-layout.md`: it says that only auth has area folders and that other modules stay flat. Describe the `core/` areas too, and show the moved files in the tree.
- `docs/agents/architecture/backend/testing.md`: core specs go to `backend/tests/core/<area>/` and core helpers to `backend/tests/support/core/<kind>/`.
- `docs/agents/folder-structure.md` and `.claude/agents/backend.md`: mention that `src/core/` is grouped into area folders.

The convention to write down: a new core source file or spec goes into its area folder, not into the root; a file used by several areas goes to the one that owns the concept; `shared/` is only for standalone utilities with no owning concern. The areas are `access/`, `owner/`, `cache/`, `logging/`, `errors/`, `validation/`, `origin/` and `shared/`. Say that the remaining files move in follow-up issues.

### Responsible agent

`backend`; `.codacy.yml` is a root-level file, so it goes to `infra` or `architect`.

## Benefits

- The logging and error files are found under the same area names in source and specs.
- The layout convention is documented for the four sub-issues that follow (#184, #185, #186, #187).
