# Backend Plan: Split todo.controller.e2e-spec.ts

Main plan: [plan.md](plan.md)

## Overview

This is a test-only refactor of the todo controller e2e suite. The 8 nested blocks of
`backend/src/todo/tests/todo.controller.e2e-spec.ts` move into 7 files: the two uniform-404 blocks
share one file. Every file builds its app through a new `useTodoTestApp()` helper, and the todo
support modules get documented.

## Context

- The spec has one `describe('TodoController (e2e)')` with a single `beforeAll`. That hook runs
  `buildTodoTestApp()`, then `seedOrgRoles(harness.seedMembership)`, then
  `createOwnerFixtures(app)`, with `TODO_SETUP_TIMEOUT_MS` (90 s, because it does six bcrypt logins).
  An `afterAll` closes the app. Its nested blocks are: `CRUD in the %s context`
  (`describe.each(CONTEXTS)`), `owner isolation`, `the uniform 404 on lists`,
  `the uniform 404 on items`, `deleting a list`, `validation`, `cache headers` and
  `roles (security review)`.
- `backend/src/todo/tests/support/` already holds `build-todo-test-app.ts` (harness, users, orgs,
  `base`, `send`, `createList`, `createItem`, `withoutTimestamp`) and `owner-matrix.ts`
  (`UNIFORM_404`/`UNIFORM_403`, `ORG_MEMBERS`, `seedOrgRoles`, `OwnerFixtures`,
  `createOwnerFixtures`, `NOT_FOUND_CASES`, `ITEM_NOT_FOUND_CASES`, `ownerKeysIn`).
  `owner-matrix.ts` imports from `build-todo-test-app.ts`. A helper that needs both therefore lives
  in a third module, so that no circular import appears.
- `todo/tests/org-roles.e2e-spec.ts` also uses both support modules, with its own
  `beforeAll`. It is out of scope; leave it unchanged.
- The model for the helper is auth's `useTestApp` (`auth/tests/auth.controller.e2e-test-support.ts`).
  It registers hooks only when called, synchronously inside a `describe` body, and returns getters.
  The todo version uses `beforeAll`/`afterAll` (one app per file, as today), not `beforeEach`.

## Steps

- [01 — Capture the before-state](backend/01-capture-before-state.md)
- [02 — Add the useTodoTestApp helper and shared CONTEXTS](backend/02-add-use-todo-test-app.md)
- [03 — Split the spec into seven files](backend/03-split-spec-files.md)
- [04 — Document the todo support modules](backend/04-document-support-modules.md)
- [05 — Verify names, coverage, lint and sizes](backend/05-verify.md)

## CI Checks

- `backend`: `docker-compose run citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes

- Never run `yarn`/`node` on the host. Use docker-compose only.
- No production source changes. No assertion is deleted, weakened or renamed. No duplicates are
  consolidated, so the before and after name lists must match exactly.
- The `roles (security review)` and `owner isolation` titles are security-relevant. Keep them
  byte-identical.
- The #83 baseline lives in the PR description of #91, not in the repo. The before-state captured
  in step 01, taken on the unchanged code, is the practical baseline for `todo.controller.ts`.
- Seven app builds instead of one make the suite somewhat slower (bcrypt logins per file). That is
  accepted. Keep `TODO_SETUP_TIMEOUT_MS` on the helper's `beforeAll`.
