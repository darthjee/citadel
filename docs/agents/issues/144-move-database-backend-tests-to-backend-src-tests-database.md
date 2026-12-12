# Issue: Move `database` backend tests to `backend/src/tests/database/`

## Description

Part of epic #140: every backend test moves from `backend/src/<module>/tests/` to a single root,
`backend/src/tests/<module>/`, keeping each folder's inner structure
(e.g. `backend/src/auth/tests/support/x.ts` → `backend/src/tests/auth/support/x.ts`).
This sub-issue moves `backend/src/database/tests/` → `backend/src/tests/database/`
(17 files: 7 migration unit specs + `fake-query-runner.ts` at the top level, and 9 files under
`integration/`, including `test-data-source.ts` and `schema-inspection.ts`).

Conventions (decided in #140):
- Plain relative imports, no path alias.
- Pure move: no production code change, no refactor of test helpers. Shared helpers stay with their
  owning module.
- Use `git mv` so history is kept.

## Problem

The `database` tests still live under `backend/src/database/tests/`, unlike `health`, `pidgey` and
`mail`, which already moved to `backend/src/tests/`. `test-data-source.ts` is also a shared helper
that the `auth` integration specs import, so this move changes paths in another module too.

## Expected Behavior

- `backend/src/database/tests/` no longer exists; its contents live under
  `backend/src/tests/database/` with the same inner structure (`integration/` subfolder kept).
- `backend/src/database/` keeps only production code (`data-source.ts`, `migrations/`).
- `yarn test` / `yarn coverage` (via docker-compose): same number of test suites and tests as
  before the move, and `coverage/coverage-summary.json` totals unchanged.
- `yarn test:integration` (via docker-compose) passes with the same number of suites and tests.
- `yarn lint` passes.
- No reference to `database/tests` remains in the repo outside `docs/agents/issues/` and `docs/agents/plans/`.

## Solution

The current config already accepts both layouts (Jest `testRegex` is location-agnostic;
`!**/tests/**` in `jest.config.mjs`, `src/**/tests/**` in `tsconfig.build.json` and the production
Dockerfile `find src -type d -name tests` all match `src/tests/**` too), so this change needs **no
config change** and must pass CI on its own.

1. `git mv backend/src/database/tests backend/src/tests/database`.
2. Rewrite the relative imports in the moved files:
   - top-level specs: `../migrations/...` → `../../database/migrations/...`;
   - `integration/test-data-source.ts`: `../../data-source.js` → `../../../database/data-source.js`,
     `../../migrations/...` → `../../../database/migrations/...`; the `../../../auth/...` and
     `../../../todo/...` entity imports are unchanged (same folder depth);
   - `fake-query-runner` / `schema-inspection` imports stay sibling-relative (unchanged).
3. `integration/migrations-registry.integration-spec.ts`: `join(__dirname, '..', '..', 'migrations')`
   becomes `join(__dirname, '..', '..', '..', 'database', 'migrations')` so it still resolves to
   `backend/src/database/migrations`.
4. **Consumers in other modules:** update the `test-data-source.js` import in the four `auth`
   integration specs under `backend/src/auth/tests/integration/` (`auth-cleanup.service`,
   `token-rotation`, `organization.service`, `session.service` `*.integration-spec.ts`):
   `../../../database/tests/integration/test-data-source.js` → `../../../tests/database/integration/test-data-source.js`.
   The `auth` specs themselves stay where they are; they move in a later sub-issue.
5. Update the path references:
   - `docs/agents/environment-variables.md` (the `CITADEL_PLACEHOLDER_TEST_MYSQL_*` rows);
   - `docs/agents/architecture/backend/testing.md`;
   - `docs/agents/modules/auth/organizations/testing.md`;
   - `docs/agents/modules/todo.md`;
   - the explanatory comment in `backend/jest.integration.config.mjs` (comment only, no config
     value changes).

## Benefits

- One more module moved onto the single `backend/src/tests/` root, which makes progress on epic #140.
- `backend/src/database/` holds only production code.
