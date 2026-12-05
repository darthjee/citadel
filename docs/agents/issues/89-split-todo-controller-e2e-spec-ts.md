# Issue: Split todo.controller.e2e-spec.ts

## Description

Part of Epic #78 (reduce the size of backend spec files). Blocked only by the coverage-baseline sub-issue of #78 (#83, already merged). It does not depend on the auth support extraction and can run in parallel with the auth work.

## Problem

`backend/src/todo/tests/todo.controller.e2e-spec.ts` (16085 bytes) holds one `describe('TodoController (e2e)')`. Before its first block there are about 50 lines of file-level constants and helpers (`LIST_KEYS`, `SUMMARY_KEYS`, `DETAIL_KEYS`, `ITEM_KEYS`, `ISO_TIMESTAMP`, `CONTEXTS`, `keysOf`, `expectNoOwnerKeys`). Inside the wrapper, a single `beforeAll` builds the app with `buildTodoTestApp()`, calls `seedOrgRoles` and creates the owner fixtures with `createOwnerFixtures`. An `afterAll` closes the app. The wrapper then holds eight nested blocks:

- `CRUD in the %s context` (`describe.each(CONTEXTS)`)
- `owner isolation`
- `the uniform 404 on lists`
- `the uniform 404 on items`
- `deleting a list`
- `validation`
- `cache headers`
- `roles (security review)`

`backend/src/todo/tests/support/` already exists, with `build-todo-test-app.ts` and `owner-matrix.ts`, and the spec already imports from both. It is not yet listed in the support inventory of `docs/agents/architecture/backend.md`.

## Expected Behavior

- `todo.controller.e2e-spec.ts` no longer exists. It is replaced by these seven files in `backend/src/todo/tests/`:
  - `todo.controller.crud.e2e-spec.ts`: `CRUD in the %s context`
  - `todo.controller.owner-isolation.e2e-spec.ts`: `owner isolation`
  - `todo.controller.not-found.e2e-spec.ts`: `the uniform 404 on lists` and `the uniform 404 on items`. Both matrices run over the same fixture set, so they stay together.
  - `todo.controller.delete-list.e2e-spec.ts`: `deleting a list`
  - `todo.controller.validation.e2e-spec.ts`: `validation`
  - `todo.controller.cache-headers.e2e-spec.ts`: `cache headers`
  - `todo.controller.roles.e2e-spec.ts`: `roles (security review)`
- Every test name is preserved verbatim, including the outer `TodoController (e2e)` wrapper. No duplicates are consolidated.
- Coverage of `todo.controller.ts` does not drop against the #83 baseline.
- `backend.md` lists the todo support modules (`build-todo-test-app.ts`, `owner-matrix.ts` and the new lifecycle helper).
- No touched `*.e2e-spec.ts` exceeds 12 KB. This is a target reviewed in the PR, not a build gate. Modules under `tests/support/` are exempt.

## Solution

- **Lifecycle helper.** Add `useTodoTestApp()` to `backend/src/todo/tests/support/`, either in `build-todo-test-app.ts` or in a new module next to it. It must be called synchronously inside a `describe` body. When called, it registers `beforeAll` (with `TODO_SETUP_TIMEOUT_MS`) to build the app, seed the org roles and create the owner fixtures, and it registers `afterAll` to close the app. It returns lazy getters (`app`, `harness`, `fixtures`). It mirrors auth's `useTestApp` and falls under the same exception to the "no hooks" rule. Nothing registers hooks at import time.
- **Each split file** keeps the `describe('TodoController (e2e)', …)` wrapper, calls `useTodoTestApp()` inside it, and reads the getters lazily, inside tests and hooks only. The nested `beforeAll` of `validation` stays in its block.
- **Shared constants.** `CONTEXTS` is used by both CRUD and cache headers, so it moves to the todo support module. Constants and helpers used by only one file (`LIST_KEYS`, `SUMMARY_KEYS`, `DETAIL_KEYS`, `ITEM_KEYS`, `ISO_TIMESTAMP`, `keysOf`, `expectNoOwnerKeys`) stay local to that file, unless the implementer finds a real second user.
- **Reuse.** Keep importing `expectValidationErrorBody` from `auth/tests/support/error-body.js`. Reuse any other `auth/tests/support/` helpers where they already fit rather than duplicating them.
- **Docs.** Add a "Shared todo test modules" entry (`todo/tests/support/`) to the support inventory in `docs/agents/architecture/backend.md`, next to the auth entry.

### Pitfalls

- The "leaves another owner's list untouched" and "leaves the items untouched" tests depend on the tests before them in their own 404 block. Keep each 404 block whole, in order, in `not-found`.
- The `roles (security review)` and `owner isolation` assertions are security-relevant. Keep their exact titles.
- Each file now builds its own app. Make sure the setup timeout still applies to the `beforeAll` that the helper registers.

### Rules shared by every sub-issue of #78

- No production source changes. No assertion is deleted or weakened.
- A `describe` block moved to its own file keeps every test's full name verbatim, including the outer `describe` it was nested in.
- Relative imports use explicit `.js` extensions (NodeNext ESM). Support modules are no exception.
- A support module never registers `beforeEach`/`afterEach` at import time. The only exception is a `useTestApp`-style helper (here `useTodoTestApp`), which must be called synchronously inside a `describe` body.

### Verification

Run everything through docker-compose, never on the host:

```
docker-compose run citadel_placeholder_tests yarn coverage
docker-compose run citadel_placeholder_tests yarn lint
```

Prove nothing was lost:

1. **Test names.** Before and after, run `yarn test --json --outputFile=<path>` (through docker-compose) and extract every `fullName` from `testResults[].assertionResults[]`. The sorted lists must be identical.
2. **Coverage.** Compare `coverage/coverage-summary.json` for `todo.controller.ts`. Lines, branches and functions must not drop below the baseline recorded by #83.

## Benefits

- Smaller, focused spec files, one per todo behaviour, that are easier to review and navigate.
- The repeated setup lives in one lifecycle helper, matching the `useTestApp` pattern the auth specs already use.
- The todo support modules become discoverable through `backend.md`.
