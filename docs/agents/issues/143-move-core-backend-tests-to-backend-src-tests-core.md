# Issue: Move `core` backend tests to `backend/src/tests/core/`

## Description
Part of epic #140: every backend test moves from `backend/src/<module>/tests/` to a single root,
`backend/src/tests/<module>/`, keeping each folder's inner structure. `health`, `pidgey` (#141) and
`mail` (#142) are already done; this issue moves `core`.

Conventions (decided in #140):
- Plain relative imports, no path alias.
- Pure move: no production code change, no refactor of test helpers.
- Use `git mv` so history is kept.

## Expected Behavior
- `backend/src/core/tests/` no longer exists; its 38 files live under `backend/src/tests/core/`
  with the same inner structure:
  - 34 `*.spec.ts` (including the four `*.coverage.spec.ts` checks),
  - 2 `*.e2e-spec.ts` (`owner-scoped.module.e2e-spec.ts`, `request-logging.e2e-spec.ts`),
  - `console-spies.test-support.ts` (only used inside `core/tests`),
  - `support/route-discovery.ts`.
- `yarn test` / `yarn coverage` (via docker-compose): same number of test suites and tests as
  before the move, and `coverage/coverage-summary.json` totals unchanged.
- The coverage specs still discover exactly the same controllers (`KNOWN_CONTROLLERS` unchanged).
- `yarn lint` passes.
- No config change is needed: Jest `testRegex` is location-agnostic, and `!**/tests/**`
  (`jest.config.mjs`), `src/**/tests/**` (`tsconfig.build.json`) and the production Dockerfile's
  `find src -type d -name tests` all already match `src/tests/**`.

## Solution
1. `git mv backend/src/core/tests backend/src/tests/core`.
2. Rewrite relative imports into production code: `../<file>.js` → `../../core/<file>.js`, and
   imports of other modules accordingly (one extra `..` level plus the `core/` segment). In
   `support/route-discovery.ts`, `../../<file>.js` → `../../../core/<file>.js`.
3. `support/route-discovery.ts`:
   - `SRC_ROOT = resolve(__dirname, '..', '..', '..')` stays as is: from
     `src/tests/core/support/` it still resolves to `backend/src`.
   - `findControllerFiles` already skips any directory named `tests`, so `src/tests/` is not
     scanned as production code.
   - Update the header comment (`core/tests/` → `tests/core/`).
4. Update every doc pointer to the moved paths:
   - `docs/agents/architecture/caching.md` (lines ~50, ~176),
   - `docs/agents/architecture/owner-context.md` (lines ~70, ~214, ~226),
   - `docs/agents/architecture/backend/testing.md` (coverage specs bullet),
   - `docs/agents/architecture/backend/validation-and-route-ids.md`,
   - `docs/agents/architecture/backend/guards.md`,
   - `docs/agents/modules/todo.md` (`KNOWN_CONTROLLERS` pointer),
   - `docs/agents/modules/auth/organizations/testing.md`,
   - the `src/core/` row of `docs/agents/folder-structure.md` (drop `tests/`).

Out of scope: the general "spec files live in `src/<module>/tests/`" rule in
`.claude/agents/backend.md`, config tightening and the layout guard. Those belong to the
epic's final cleanup, once every module has moved.
