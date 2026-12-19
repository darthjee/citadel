# Backend Plan: Move core source files and specs into areas: owner

Main plan: [plan.md](plan.md)

## Overview
Create `backend/src/core/owner/` and `backend/tests/core/owner/` with `git mv`, move `app.module.spec.ts` to `backend/tests/`, then fix imports and docs and confirm the final layout.

## Context
Part 5 of 5 of #182. **Do not start before #186 (`access/`) is merged into `main`**: it edits several of the same files (`app.module.ts`, `express.d.ts`, `app.module.spec.ts`, `build-auth-test-app.ts`, `guards.md`, `source-layout.md`, `.claude/agents/backend.md`), and the final layout check can only pass once it is in.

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
- The file lists were checked against `main` before #186 was merged. Merge `main` first and search again for each filename.
- Record the spec counts of `yarn test` and `yarn test:integration` before the move; they must match afterwards.
- `import/order` may fail once paths change. Run `yarn lint_fix` and check that it only reorders imports.
- The order of the `APP_GUARD` providers in `app.module.ts` must not change. Only the import lines of that file move.
- Steps 1 and 2 may be committed separately, but the build and tests only pass once both are done.
