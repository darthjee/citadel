# Issue: Move `auth` backend tests to `backend/src/tests/auth/`

## Description
Part of epic #140: every backend test moves from `backend/src/<module>/tests/` to a single root, `backend/src/tests/<module>/`, keeping each folder's inner structure (e.g. `backend/src/auth/tests/support/x.ts` → `backend/src/tests/auth/support/x.ts`). Already done for `health`/`pidgey` (#141), `mail` (#142) and `core` (#143). This sub-issue moves `auth`, the largest folder (~96 files, including `support/`, `integration/` and the `*.e2e-test-support.ts` helpers).

The current config already accepts both layouts (Jest `testRegex` doesn't depend on location; `!**/tests/**` in `jest.config.mjs`, `src/**/tests/**` in `tsconfig.build.json` and the production Dockerfile's `find src -type d -name tests` all match `src/tests/**` too), so this change needs **no config change** and must pass CI on its own.

Conventions (decided in #140):
- Plain relative imports, no path alias.
- Pure move: no production code change, no refactor of test helpers. Shared helpers stay with their owning module.
- Use `git mv` so history is kept.

## Solution
1. `git mv backend/src/auth/tests backend/src/tests/auth`.
2. Rewrite relative imports in the moved files: production imports become `../../auth/...` (one extra level for files in `support/` and `integration/`), and any `core` test helpers point at `src/tests/core/`.
3. **Integration specs** (4 files in `integration/`) import `test-data-source.ts` from the `database` tests. Point them at wherever that file lives when this is implemented: `src/tests/database/integration/test-data-source.ts` if #144 has landed, otherwise `src/database/tests/integration/test-data-source.ts`. If #144 lands after this issue, #144 updates these imports.
4. **Consumers in other modules:** update the `auth` test-helper imports in `todo/tests/support/build-todo-test-app.ts` (`organization.controller.e2e-test-support`, `support/auth-requests`, `support/build-auth-test-app`, `support/in-memory-repo`) and `todo/tests/todo.controller.validation.e2e-spec.ts` (`support/error-body`). The `todo` specs themselves move in #146.
5. Update path references in comments inside the moved files (e.g. `src/auth/tests/integration/token-rotation.integration-spec.ts` in `support/in-memory-repo.ts`). Leave the upstream `citadel_placeholder` GitHub URL in `support/in-memory-session-lookup.ts` unchanged: it points at the template repo, where that path still exists.
6. Update docs and agent instructions that point at `auth/tests/...`: `docs/agents/architecture/backend/testing.md`, `docs/agents/architecture/owner-context.md`, `docs/agents/modules/auth/testing.md`, `docs/agents/modules/auth/organizations/testing.md`, and any others a repo-wide grep finds.

## Acceptance criteria
- `backend/src/auth/tests/` no longer exists; its contents live under `backend/src/tests/auth/` with the same inner structure.
- `yarn test` / `yarn coverage` (via docker-compose): same number of test suites and tests as before the move, and `coverage/coverage-summary.json` totals unchanged.
- `yarn test:integration` passes (via docker-compose).
- `yarn lint` passes.
- Docs and agent instructions no longer point at the old `auth/tests/` paths.

## Benefits
- Moves the largest remaining module toward the single test root, unblocking #146 (`todo`) and the final tightening in #147.
- Keeps test helpers apart from production code under `backend/src/<module>/`.
