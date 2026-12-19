# Update the docs

Update the paths of the moved files, and document the convention that the other sub-issues of #182 follow:

- a new core source file or spec goes into its area folder, not into the root;
- a file used by several areas goes to the one that owns the concept;
- `shared/` is only for standalone utilities with no owning concern;
- the areas are `access/`, `owner/`, `cache/`, `logging/`, `errors/`, `validation/`, `origin/` and `shared/`;
- the remaining core files move in follow-up issues. Do not cite issue numbers in permanent docs.

## Files to Change

- `docs/agents/architecture/backend/source-layout.md` — show `logging/` (5 files) and `errors/` (3 files) in the tree, with the existing comments for the error files; extend the "Area folders (auth)" section to cover `core/`, and correct its statement that other modules stay flat
- `docs/agents/architecture/backend/testing.md` — in "Test layout", core specs go to `tests/core/<area>/` and core helpers to `tests/support/core/<kind>/`, with the remaining core specs still flat
- `docs/agents/folder-structure.md` — the `src/core/` row: grouped into area folders, linking to `source-layout.md`
- `.claude/agents/backend.md` — the `src/core/` row of "Module classification", and the spec layout note in the testing section
- `docs/agents/architecture/backend/error-responses.md` — `core/errors/http-exception.filter.ts`, `core/errors/error-codes.ts` (twice), `core/errors/locked.exception.ts`
- `docs/agents/backend/routes/admin.md` — `core/errors/error-codes.ts`
- `docs/agents/backend/routes/auth/shared-behavior.md` — `core/errors/error-codes.ts`
- `docs/agents/environment-variables.md` — the `CITADEL_PLACEHOLDER_LOG_LEVEL` row: `backend/src/core/logging/logger.service.ts`
- `docs/agents/modules/todo.md` — `core/errors/error-codes.ts`
