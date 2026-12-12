# Backend Plan: Move `database` backend tests to `backend/src/tests/database/`

Main plan: [plan.md](plan.md)

## Overview
Move the 17 files under `backend/src/database/tests/` (7 migration unit specs, `fake-query-runner.ts`,
and 9 files under `integration/`) to `backend/src/tests/database/`, keeping the inner structure.
Then fix every relative path that crosses the moved folder's boundary and update the docs. This is the
same shape as #141 (health/pidgey) and #142 (mail).

## Context
- Epic #140 conventions: plain relative imports (no path alias), pure move (no production code change,
  no helper refactor), `git mv` to keep history.
- Config already accepts `src/tests/**`: Jest `testRegex` is location-agnostic (both
  `jest.config.mjs` and `jest.integration.config.mjs`), `!**/tests/**` in coverage,
  `src/**/tests/**` in `tsconfig.build.json`, and the production Dockerfile's
  `find src -type d -name tests`. No config value changes.
- `backend/src/database/tests/integration/test-data-source.ts` is the shared MySQL harness; the
  `auth` integration specs import it from another module.

## Steps

- [01 — Move the folder and fix imports inside it](backend/01-move-and-fix-internal-imports.md)
- [02 — Fix the `auth` integration specs' harness import](backend/02-fix-auth-consumers.md)
- [03 — Update docs and the integration config comment](backend/03-update-docs.md)

## CI Checks
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI: `backend_checks`, via `yarn_project`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn coverage` (CI: `backend_tests`, via `yarn_project`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn test:integration` (CI: `backend_integration`)

## Notes
- Before the move, record the suite/test counts of `yarn coverage` and `yarn test:integration`,
  plus `coverage/coverage-summary.json` totals. After the move, all three must match exactly.
- Never run `yarn`/`node` on the host. Always go through docker-compose.
- Final check: `grep -rn "database/tests" .` (excluding `node_modules`, `.git`,
  `docs/agents/issues/`, `docs/agents/plans/`) must return nothing.
