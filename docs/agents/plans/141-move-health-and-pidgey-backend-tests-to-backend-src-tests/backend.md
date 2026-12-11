# Backend Plan: Move `health` and `pidgey` backend tests to `backend/src/tests/`

Main plan: [plan.md](plan.md)

## Overview

Move the six specs of `health` and `pidgey` into the new single test root `backend/src/tests/`,
keeping each module's subfolder name, and adjust only what the move breaks: same-module relative
imports. No config, no production code, no other module is touched.

## Context

- Epic #140 moves every backend test from `backend/src/<module>/tests/` to `backend/src/tests/<module>/`.
- The current config already accepts both layouts: Jest `testRegex` is location-agnostic,
  `collectCoverageFrom` excludes `!**/tests/**`, `tsconfig.build.json` excludes `src/**/tests/**`,
  and the production Dockerfile runs `find src -type d -name tests -exec rm -rf {} +`. All of these
  also match `src/tests/**`, so no config change is needed here.
- The new location has the same depth as the old one, so cross-module imports (`../../core/…`,
  `../../mail/…`) keep working unchanged; only same-module imports (`../x.js`) must become
  `../../<module>/x.js`.
- None of the six files uses `__dirname`, relative `jest.mock(...)` paths or snapshots.

## Implementation Steps

### Step 1 — Move the specs and rewrite same-module imports

`git mv` each file (keep history), creating `backend/src/tests/health/` and
`backend/src/tests/pidgey/`:

| From | To |
|---|---|
| `backend/src/health/tests/health.controller.spec.ts` | `backend/src/tests/health/health.controller.spec.ts` |
| `backend/src/health/tests/health.service.spec.ts` | `backend/src/tests/health/health.service.spec.ts` |
| `backend/src/pidgey/tests/pidgey-client.spec.ts` | `backend/src/tests/pidgey/pidgey-client.spec.ts` |
| `backend/src/pidgey/tests/pidgey-email.method.spec.ts` | `backend/src/tests/pidgey/pidgey-email.method.spec.ts` |
| `backend/src/pidgey/tests/pidgey.config.spec.ts` | `backend/src/tests/pidgey/pidgey.config.spec.ts` |
| `backend/src/pidgey/tests/pidgey.module.spec.ts` | `backend/src/tests/pidgey/pidgey.module.spec.ts` |

Then rewrite only the same-module imports (the `../../core/…` and `../../mail/…` imports and the
package imports stay as they are):

- `health.controller.spec.ts`: `../health.controller.js` → `../../health/health.controller.js`,
  `../health.service.js` → `../../health/health.service.js`.
- `health.service.spec.ts`: `../health.service.js` → `../../health/health.service.js`.
- `pidgey-client.spec.ts`: no relative import, so nothing to change.
- `pidgey-email.method.spec.ts`: `../pidgey-email.method.js` → `../../pidgey/pidgey-email.method.js`.
- `pidgey.config.spec.ts`: `../pidgey.config.js` → `../../pidgey/pidgey.config.js`.
- `pidgey.module.spec.ts`: `../pidgey-email.method.js`, `../pidgey.config.js`,
  `../pidgey.module.js`, `../pidgey.tokens.js` → the same files under `../../pidgey/`.

Confirm that `backend/src/health/tests/` and `backend/src/pidgey/tests/` are gone (no leftover
empty folders), and that nothing else in `backend/src` imports from them
(`grep -rn "health/tests\|pidgey/tests" backend/src` returns nothing).

Verify before/after (via docker-compose, never on the host):
- Record the baseline on `origin/main` first: `docker-compose run citadel_placeholder_tests yarn coverage`
  (number of suites/tests from the Jest summary, plus `backend/coverage/coverage-summary.json` totals).
- After the move, re-run it: the same suites/tests counts and identical coverage totals.
- `docker-compose run citadel_placeholder_tests yarn lint` passes.
- `docker-compose run citadel_placeholder_tests yarn build` leaves no file under `backend/dist/tests/`.

### Step 2 — Update the doc path

In `docs/agents/modules/pidgey.md`, the smoke spec reference
`backend/src/pidgey/tests/pidgey-client.spec.ts` becomes
`backend/src/tests/pidgey/pidgey-client.spec.ts`.

Do **not** edit `.claude/agents/backend.md`: its "Spec files live in `src/<module>/tests/`"
convention line is rewritten once, in the finalize sub-issue #147.

## Files to Change

- `backend/src/health/tests/health.controller.spec.ts` → `backend/src/tests/health/health.controller.spec.ts`: move + same-module import rewrite.
- `backend/src/health/tests/health.service.spec.ts` → `backend/src/tests/health/health.service.spec.ts`: move + same-module import rewrite.
- `backend/src/pidgey/tests/pidgey-client.spec.ts` → `backend/src/tests/pidgey/pidgey-client.spec.ts`: move only.
- `backend/src/pidgey/tests/pidgey-email.method.spec.ts` → `backend/src/tests/pidgey/pidgey-email.method.spec.ts`: move + same-module import rewrite.
- `backend/src/pidgey/tests/pidgey.config.spec.ts` → `backend/src/tests/pidgey/pidgey.config.spec.ts`: move + same-module import rewrite.
- `backend/src/pidgey/tests/pidgey.module.spec.ts` → `backend/src/tests/pidgey/pidgey.module.spec.ts`: move + same-module import rewrite.
- `docs/agents/modules/pidgey.md`: smoke spec path.

## CI Checks

- `backend`: `docker-compose run citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes

- `backend/src/tests/` holds test code only. Never put production code in it.
- `pidgey-client` is ESM-only; `jest.config.mjs`'s `transformIgnorePatterns` exception covers
  `node_modules/pidgey-client`, not the spec's location, so `pidgey-client.spec.ts` (the ESM smoke
  check) must keep passing from its new folder. If it fails, that is a real regression to
  investigate, not a reason to touch the Jest config in this issue.
- Risk is low: 6 files, no shared helpers, no cross-module consumers of these test folders.
