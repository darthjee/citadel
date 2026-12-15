# Backend Plan: Move auth source files into areas: session, shared

Main plan: [plan.md](plan.md)

## Overview
A pure move of six files with `git mv`, followed by import, comment and documentation updates.

## Context
First of the four sub-issues of #172. The others (#174, #175, #176) follow the convention documented here and edit the same files, so this one merges first.

Only import statements and path comments may change in `.ts` files. `dto/`, `entities/`, `events/`, `auth.module.ts`, `auth.controller.ts` and `auth.service.ts` stay where they are.

## Steps

- [01 — Move the files and fix source references](backend/01-move-files-and-source-references.md)
- [02 — Update the test imports](backend/02-update-test-imports.md)
- [03 — Update the docs and document the convention](backend/03-docs-and-convention.md)
- [04 — Verify](backend/04-verify.md)

## CI Checks
- `backend/`: `docker-compose run --rm citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`)
- `backend/`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm citadel_placeholder_tests yarn test:integration` (CI job: `backend_integration`)

Also run `yarn build` the same way, as the issue requires. Never run `yarn` on the host.

## Notes
- After step 1 the specs do not compile until step 2 is done. Commit both together, or treat the suite as red in between.
- The ESLint `import/order` rule alphabetizes imports by path, so a new path can require moving the line. `yarn lint_fix` through `docker-compose` does this; review its diff and keep only import changes.
- The GitHub URL in the doc comment of `session.service.ts` contains the old path and stays unchanged.
