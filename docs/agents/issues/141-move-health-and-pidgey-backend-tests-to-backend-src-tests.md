# Issue: Move `health` and `pidgey` backend tests to `backend/src/tests/`

## Description

Part of epic #140: every backend test moves from `backend/src/<module>/tests/` to a single root,
`backend/src/tests/<module>/`, keeping each folder's inner structure. This sub-issue is the pilot:
it moves the two smallest folders, `health` (2 specs) and `pidgey` (4 specs), and creates
`backend/src/tests/`, which holds test code only, never production code.

Conventions (decided in #140):
- Plain relative imports, no path alias.
- Pure move: no production code change, no config change, no refactor of test helpers.
- Use `git mv` so history is kept.

## Problem

Backend tests are spread across each module's own `tests/` folder, so there is no single place to
find them, and excluding them from builds/images relies on tree-wide sweeps
(`src/**/tests/**` in `tsconfig.build.json`, `find src -type d -name tests` in the production
Dockerfile). The epic replaces that with one root; this pilot proves the move is mechanical and
keeps CI green without touching any config.

## Expected Behavior

- `backend/src/health/tests/` and `backend/src/pidgey/tests/` no longer exist.
- The six specs live under `backend/src/tests/health/` and `backend/src/tests/pidgey/`, moved with
  `git mv`.
- `yarn test` (via docker-compose): same number of test suites and tests as before the move.
- `yarn coverage`: `coverage/coverage-summary.json` totals unchanged.
- `yarn lint` and `yarn build` pass; `dist/` contains no test file.
- `docs/agents/modules/pidgey.md` points at the new smoke spec path.

## Solution

### Files

| From | To | Files |
|---|---|---|
| `backend/src/health/tests/` | `backend/src/tests/health/` | `health.controller.spec.ts`, `health.service.spec.ts` |
| `backend/src/pidgey/tests/` | `backend/src/tests/pidgey/` | `pidgey-client.spec.ts`, `pidgey-email.method.spec.ts`, `pidgey.config.spec.ts`, `pidgey.module.spec.ts` |

### Import rewrite rule

The new location has the same depth as the old one (`src/<module>/tests/` → `src/tests/<module>/`),
so:

- **Same-module imports change**: `../x.js` → `../../<module>/x.js`
  (e.g. `../health.service.js` → `../../health/health.service.js`,
  `../pidgey.module.js` → `../../pidgey/pidgey.module.js`).
- **Cross-module imports stay as they are**: `../../core/…`, `../../mail/…` already resolve
  correctly from `src/tests/<module>/`.
- Package imports (`pidgey-client`, `@nestjs/*`, `supertest`, `typeorm`) are unaffected.

None of the six files uses `__dirname`, `jest.mock('<relative path>')` or snapshots, so imports are
the only thing to rewrite.

### Config (no change needed)

- Jest `testRegex` is location-agnostic; `pidgey-client`'s ESM `transformIgnorePatterns` exception
  is path-independent for the spec, so `pidgey-client.spec.ts` (the ESM smoke check) still loads.
- Coverage `!**/tests/**` also excludes `src/tests/**`.
- `tsconfig.build.json` `src/**/tests/**` and the Dockerfile `find src -type d -name tests` already
  keep `src/tests/` out of `dist/` and the production image.

### Docs

- `docs/agents/modules/pidgey.md`: the smoke spec path becomes
  `backend/src/tests/pidgey/pidgey-client.spec.ts`.
- `.claude/agents/backend.md` (the "Spec files live in `src/<module>/tests/`" convention line) is
  **not** touched here: it is rewritten once in the finalize sub-issue (#147).

### Out of scope

Any config change (Jest, TS, Dockerfile, ESLint), any production code change, other modules' tests.

### Agent

backend.

## Benefits

- Validates the import rewrite rule and the "both layouts coexist" transition on a tiny, low-risk
  set before the larger modules move.
- Starts the single test root that later sub-issues of #140 build on.
