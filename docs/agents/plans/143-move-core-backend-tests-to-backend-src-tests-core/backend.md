# Backend Plan: Move `core` backend tests to `backend/src/tests/core/`

Main plan: [plan.md](plan.md)

## Overview
Move `backend/src/core/tests/` to `backend/src/tests/core/` (part of epic #140, following #141 and
#142). The move is a pure relocation: test count, suite count and coverage totals stay identical.

## Context
- 38 files move: 34 `*.spec.ts` (including the four `*.coverage.spec.ts`), 2 `*.e2e-spec.ts`,
  `console-spies.test-support.ts` (used only by `logger.service.spec.ts` and
  `request-logging.e2e-spec.ts`) and `support/route-discovery.ts`.
- No file outside `core/tests/` imports from it.
- Config already matches the new layout: Jest `testRegex` is location-agnostic, and
  `!**/tests/**` (`jest.config.mjs`), `src/**/tests/**` (`tsconfig.build.json`) and the production
  Dockerfile's `find src -type d -name tests` all cover `src/tests/**`.
- Conventions from #140: plain relative imports (no path alias), no helper refactor, `git mv`.

## Steps

- [01 — Move the folder](backend/01-move-folder.md)
- [02 — Rewrite imports and the route-discovery comment](backend/02-rewrite-imports.md)
- [03 — Update docs](backend/03-update-docs.md)

## CI Checks
- `backend`: `docker-compose run --rm citadel_placeholder_backend yarn coverage` (CI job: `backend_tests`). Compare suite/test counts and `coverage/coverage-summary.json` totals against a run on `main` taken before the move.
- `backend`: `docker-compose run --rm citadel_placeholder_backend yarn lint` (CI job: `backend_checks`).
- `backend`: `yarn test:integration` (CI job: `backend_integration`) is unaffected: no `*.integration-spec.ts` lives in `core/tests`.

(Use the actual backend service name from `docker-compose.yml` if it differs.)

## Notes
- `SRC_ROOT = resolve(__dirname, '..', '..', '..')` in `route-discovery.ts` needs no change: from
  `src/tests/core/support/` it still resolves to `backend/src`. `findControllerFiles` skips any
  directory named `tests`, so `src/tests/` is never scanned as production code. The coverage specs
  must still match `KNOWN_CONTROLLERS` exactly; that is the check that the walker is intact.
- The generic "spec files live in `src/<module>/tests/`" rule in `.claude/agents/backend.md` stays
  as is. It belongs to epic #140's final cleanup.
