# Backend Plan: Move core source files and specs into areas: access

Main plan: [plan.md](plan.md)

## Overview
Create `backend/src/core/access/` and `backend/tests/core/access/` with `git mv`, then fix imports, the one path comment, and the docs.

## Context
Part 4 of 5 of #182. The `logging/`, `errors/`, `validation/`, `shared/`, `cache/` and `origin/` areas already exist on `main`. The owner files and `backend/tests/core/app.module.spec.ts` stay in place until #187.

Only import specifiers, import order and path references change. No renames, no barrel files, no Nest module for the area, no change to spec assertions.

## Steps

- [01 — Move the source files](backend/01-move-source-files.md)
- [02 — Move the specs](backend/02-move-specs.md)
- [03 — Update docs and verify](backend/03-update-docs-and-verify.md)

## CI Checks
Run from the repository root:
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn build`
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn test` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn test:integration` (CI job: `backend_integration`)

## Notes
- Record the spec counts of `yarn test` and `yarn test:integration` before the move; they must match afterwards.
- `import/order` may fail once paths change, as it did in the earlier sub-issues. Run `yarn lint_fix` and check that it only reorders imports.
- The order of the `APP_GUARD` providers in `app.module.ts` must not change. Only the import lines of that file move.
- Steps 1 and 2 may be committed separately, but the build and tests only pass once both are done.
