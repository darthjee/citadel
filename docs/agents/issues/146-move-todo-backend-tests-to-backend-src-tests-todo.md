# Issue: Move `todo` backend tests to `backend/src/tests/todo/`

## Description
Part of epic #140: every backend test moves from `backend/src/<module>/tests/` to one root,
`backend/src/tests/<module>/`. Each folder keeps its inner structure
(e.g. `backend/src/todo/tests/support/x.ts` → `backend/src/tests/todo/support/x.ts`).

This sub-issue moves the `todo` module's tests: `backend/src/todo/tests/` → `backend/src/tests/todo/`.
That is 14 files: 11 specs plus `support/build-todo-test-app.ts`, `support/use-todo-test-app.ts`
and `support/owner-matrix.ts`.

The health, pidgey, mail, core and database moves have already landed (#141–#144).
The `auth` move (#145) is still open.

## Expected Behavior
- `backend/src/todo/tests/` no longer exists; its files live under `backend/src/tests/todo/`
  with the same inner layout.
- Test discovery, the test count and coverage are unchanged.

## Solution
- Use `git mv` for the whole folder so history is kept. This is a pure move: no production code
  change and no refactor of test helpers.
- Rewrite relative imports. Keep them as plain relative paths, with no path alias:
  - into `todo` source (`../todo.service.js`, `../entities/…`, `../dto/…`, `../../todo.module.js`, …)
    → `../../todo/…` from the spec root, and `../../../todo/…` from `support/`;
  - into `core` source (`core/org-role.js`, `core/owner-context.js`);
  - into the `auth` test helpers used by `todo.controller.validation.e2e-spec.ts`
    (`error-body.js`) and `support/build-todo-test-app.ts` (`in-memory-repo.js`,
    `build-auth-test-app.js`, `auth-requests.js`, `organization.controller.e2e-test-support.js`).
    Point them at wherever the auth helpers live when this issue is implemented:
    `backend/src/tests/auth/…` if #145 has merged, otherwise `backend/src/auth/tests/…`.
    Whichever of #145/#146 merges second fixes these paths.
- Imports inside the moved folder (`./support/…`, `./owner-matrix.js`, …) stay as they are.
- No config change is needed. The Jest `testRegex`, `!**/tests/**` in `jest.config.mjs`,
  `src/**/tests/**` in `tsconfig.build.json` and the Dockerfile's `find src -type d -name tests`
  already match `src/tests/**`.
- Update the docs that point at the old paths:
  - `docs/agents/architecture/backend/testing.md` (line 34, `todo/tests/support/`);
  - `docs/agents/architecture/owner-context.md` (lines 253–254, `todo/tests/org-roles.e2e-spec.ts`,
    `todo/tests/support/owner-matrix.ts`).

### Acceptance criteria
- `backend/src/todo/tests/` no longer exists.
- `yarn test` / `yarn coverage` (run through docker-compose): the same number of test suites and
  tests as before the move, and unchanged totals in `coverage/coverage-summary.json`.
- `yarn lint` passes.
- The docs listed above point at `backend/src/tests/todo/…`.

## Benefits
- One more module joins the single `backend/src/tests/` root, bringing epic #140 closer to done.
