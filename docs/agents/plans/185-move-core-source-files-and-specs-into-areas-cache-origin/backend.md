# Backend Plan: Move core source files and specs into areas: cache, origin

Main plan: [plan.md](plan.md)

## Shared contracts

- Produce `backend/src/core/cache/cache-class.ts` at exactly that path: `proxy` cites it in two comments.

## Steps

- [01 — Move the source files](backend/01-move-source-files.md)
- [02 — Move the specs and the route discovery helper](backend/02-move-specs-and-route-discovery.md)
- [03 — Update the docs](backend/03-update-docs.md)

## CI Checks
Run through `docker-compose`, never on the host:
- `backend/`: `docker-compose run --rm citadel_placeholder_tests yarn build` (no CI job)
- `backend/`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm citadel_placeholder_tests yarn test` (CI job: `backend_tests`)
- `backend/`: `docker-compose run --rm citadel_placeholder_tests yarn test:integration` (CI job: `backend_integration`)

## Notes
- Record the suite and test counts of `yarn test` before step 01; they must be the same after step 02.
- Between steps 01 and 02 the tests do not compile, so run the full checks after step 02.
- Use `git mv`, and confirm the renames with `git diff -M --stat origin/main`.
- Do not add `index.ts` barrels, rename anything or change an assertion.
- `yarn lint` enforces import order; moved paths can change it. `yarn lint_fix` fixes it, but check that it touched only imports.
- Files of `access/` and `owner/` stay in the root of `core/` until their own sub-issues.
- Final check, which must return nothing outside `docs/agents/issues` and `docs/agents/plans`: `git grep -nE "core/(cache-(class|policy|invalidation)|cors-config|origin\.guard|support/)" -- . ':!docs/agents/issues' ':!docs/agents/plans'`. It does not see same-folder imports (`./cache-class.js`) or bare filenames; the build and the tests catch the former.
