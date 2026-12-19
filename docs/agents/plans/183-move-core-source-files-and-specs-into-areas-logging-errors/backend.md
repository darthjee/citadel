# Backend Plan: Move core source files and specs into areas: logging, errors

Main plan: [plan.md](plan.md)

## Overview

Four steps, in order: source files, test files, docs, then `.codacy.yml`. They go in one pull request, because the build and the suites only pass once the first two are done.

## Context

This is the first of the five sub-issues of #182, which groups `backend/src/core/` into area folders, as was done for `auth/`. The sub-issues that follow (#184, #185, #186, #187) rely on the convention documented here.

**Precondition:** #176 must be merged first. It moves the device-authorization and organization files of `auth/` and edits `source-layout.md` and the same docs. The file lists in these steps were taken from `main` before that merge, so search for the importers again before starting:

```bash
grep -rnE "core/(error-codes|logger\.service|logging\.module|request-context\.[a-z]+|http-exception\.filter|locked\.exception|log-context)" \
  backend/src backend/tests docs/agents .claude/agents .codacy.yml
```

## Steps

- [01 — Move the source files](backend/01-move-source-files.md)
- [02 — Move the specs and the helper](backend/02-move-specs-and-helper.md)
- [03 — Update the docs](backend/03-update-docs.md)
- [04 — Update .codacy.yml](backend/04-update-codacy.md)

## CI Checks

Before starting, record the number of suites and tests reported by `yarn test` and `yarn test:integration`; both must be the same at the end.

- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn build`
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn test:integration` (CI job: `backend_integration`)

## Notes

- Use `git mv`, so that Git shows every file as a rename. Change only import lines and path references in the moved files.
- `yarn build` does not compile `tests/`, and `yarn test` does not run the integration spec. Run every check above to catch a stale import.
- `import/order` sorts imports alphabetically by path, with parent and sibling imports in one group. Run `yarn lint_fix` after changing imports.
- The global guard, filter and interceptor registration in `app.module.ts` must not change: only its import lines do.
- The grep above must return no old path at the end. It does not match the new paths, which have `logging/` or `errors/` after `core/`. Issue and plan files under `docs/agents/issues/` and `docs/agents/plans/` still name the old paths; that is expected.
