# Backend Plan: Move `auth` backend tests to `backend/src/tests/auth/`

Main plan: [plan.md](plan.md)

## Overview
Move the ~96 files in `backend/src/auth/tests/` (including `support/`, `integration/` and the `*.e2e-test-support.ts` helpers) to `backend/src/tests/auth/`, keeping the inner structure, following the same pattern as #141/#142/#143/#144. Rewrite only the imports that break, then update path references in comments and docs.

## Context
- Part of epic #140. `health`, `pidgey`, `mail`, `core` and `database` already live under `backend/src/tests/`. **#144 has landed**, so `test-data-source.ts` is at `backend/src/tests/database/integration/test-data-source.ts`.
- Jest `testRegex`, `jest.config.mjs` coverage exclusions (`!**/tests/**`), `tsconfig.build.json` (`src/**/tests/**`) and the production Dockerfile's `find src -type d -name tests` already match `src/tests/**`: **no config change**.
- Conventions: plain relative imports (no path alias), pure move, no helper refactor, `git mv` to keep history.
- Depth is unchanged (`src/auth/tests/…` and `src/tests/auth/…` are both two levels under `src/`). So imports of **other** modules (`../../core/…`, `../../mail/…`, `../../../core/…` from subfolders) stay valid as they are. Only imports into the `auth` module itself, and the cross-test import of `test-data-source`, change.

## Steps

- [01 — Move the folder](backend/01-move-folder.md)
- [02 — Rewrite imports in the moved files](backend/02-rewrite-moved-imports.md)
- [03 — Update the todo consumers](backend/03-update-todo-consumers.md)
- [04 — Update comments and docs](backend/04-update-comments-and-docs.md)

## CI Checks
- `backend`: `docker-compose run --rm citadel_backend yarn lint`, `yarn coverage`, `yarn test:integration` (use the service name and commands documented in AGENTS.md / the backend agent instructions; never run yarn on the host).
- Before the move, record the baseline suite/test counts and `coverage/coverage-summary.json` totals from `yarn coverage`, then compare after. They must be identical.

## Notes
- Keep the move commit (pure `git mv`) separate from the import-rewrite commit, as in #143, so history follows renames cleanly.
- `import/order` lint may reorder rewritten imports: run lint with `--fix` and keep the auto-fix.
- Leave the upstream `citadel_placeholder` GitHub URL in `support/in-memory-session-lookup.ts` unchanged (it points at the template repo).
- The `todo` specs themselves move in #146. Only their imports of `auth` helpers change here.
