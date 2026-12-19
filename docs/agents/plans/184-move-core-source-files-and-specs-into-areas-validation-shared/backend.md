# Backend Plan: Move core source files and specs into areas: validation, shared

Main plan: [plan.md](plan.md)

## Overview
Create the `validation/` (3 files) and `shared/` (6 files) areas under `backend/src/core/`, with matching spec folders under `backend/tests/core/`, following the pattern set by #183 for `logging/` and `errors/`.

## Context
Sub-issue 2 of 5 of #182. The layout convention is already documented in `docs/agents/architecture/backend/source-layout.md`. File names, file content and spec assertions do not change, except import paths and the one path string in `test-layout.spec.ts`. Area folders are not Nest modules and have no `index.ts`.

## Steps

- [01 — Move the source files](backend/01-move-source-files.md)
- [02 — Move the specs](backend/02-move-specs.md)
- [03 — Update the docs](backend/03-update-docs.md)
- [04 — Verify](backend/04-verify.md)

## CI Checks
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn test:integration` (CI job: `backend_integration`)

## Notes
- Never run `yarn` or `node` on the host; always use `docker-compose`.
- Steps 1 and 2 only pass the suite together: after step 1 alone, specs still import the old paths.
- `import/order` may require reordering imports after the specifiers change. Use `yarn lint_fix`, then check that it touched nothing else.
- `parse-org-id.ts` and its spec stay in the root: they belong to the `owner/` sub-issue (#187).
- `.codacy.yml`, CI and `proxy/` do not refer to these 9 files.
- Global guard and interceptor registration order in `app.module.ts` must not change.
