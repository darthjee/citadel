# Backend Plan: Move `todo` backend tests to `backend/src/tests/todo/`

Main plan: [plan.md](plan.md)

## Overview
Move `backend/src/todo/tests/` → `backend/src/tests/todo/` (11 specs + `support/` with 3 helpers),
keeping the inner layout, as part of epic #140. Pure move: no production code change, no helper
refactor, no config change.

## Context
- #141–#144 already moved health, pidgey, mail, core and database tests under `backend/src/tests/`.
  #145 (auth) is still open.
- Jest `testRegex`, `!**/tests/**` in `jest.config.mjs`, `src/**/tests/**` in `tsconfig.build.json`
  and the Dockerfile's `find src -type d -name tests` already match `src/tests/**`.
- Both `src/todo/tests/` and `src/tests/todo/` sit two levels below `src/`, so every import that
  leaves `todo` entirely (`../../core/…`, `../../auth/…`, `../../../core/…`, `../../../auth/…`)
  still resolves to the same file after the move. Only imports into the `todo` module's own source
  (which were one level up) need rewriting.

## Implementation Steps

### Step 1 — Move the folder and fix imports into `todo` source
Record the baseline first: run `yarn test` / `yarn coverage` (through docker-compose) and note the
suite/test counts and the `coverage/coverage-summary.json` totals.

`mkdir -p backend/src/tests` (already exists) then `git mv backend/src/todo/tests backend/src/tests/todo`.

Rewrite only the imports into `todo` source:
- Spec root (`src/tests/todo/*.ts`): `'../<x>'` → `'../../todo/<x>'`
  - `todo-response.spec.ts`: `../entities/todo-item.entity.js`, `../entities/todo-list.entity.js`, `../todo-response.js`
  - `todo.service.spec.ts`: `../entities/todo-item.entity.js`, `../entities/todo-list.entity.js`, `../todo.service.js`
  - `todo-dtos.spec.ts`: `../dto/create-todo-item.dto.js`, `../dto/todo-list-name.dto.js`, `../dto/update-todo-item.dto.js`
- `support/build-todo-test-app.ts`: `'../../<x>'` → `'../../../todo/<x>'` for
  `entities/todo-item.entity.js`, `entities/todo-list.entity.js`, `todo.module.js`.

Leave unchanged:
- `../../core/…` (spec root) and `../../../core/…` (`support/`): same depth, still correct.
- Auth test-helper imports (`todo.controller.validation.e2e-spec.ts` → `../../auth/tests/support/error-body.js`;
  `support/build-todo-test-app.ts` → `../../../auth/tests/…`). They still resolve while auth lives
  at `src/auth/tests/`. **If #145 has merged before this lands** (check `backend/src/tests/auth/`
  exists after merging `origin/main`), rewrite them to the new location instead:
  `../auth/support/error-body.js` from the spec root and `../../auth/{support/…,organization.controller.e2e-test-support.js}`
  from `support/`.
- Intra-folder imports (`./support/…`, `./owner-matrix.js`, `./build-todo-test-app.js`).

Verify `backend/src/todo/tests/` no longer exists, then re-run `yarn test`, `yarn coverage` and
`yarn lint` through docker-compose and compare with the baseline (same suites/tests count,
identical coverage totals).

### Step 2 — Update docs pointing at the old paths
- `docs/agents/architecture/backend/testing.md` line 34: `todo/tests/support/` → `tests/todo/support/`.
- `docs/agents/architecture/owner-context.md` lines 253–254: `todo/tests/org-roles.e2e-spec.ts` →
  `tests/todo/org-roles.e2e-spec.ts`, `todo/tests/support/owner-matrix.ts` → `tests/todo/support/owner-matrix.ts`
  (leave the `auth/tests/…` reference alone unless #145 has already merged).
- `grep -rn "todo/tests" --exclude-dir=node_modules --exclude-dir=coverage .` must return nothing
  outside historical issue/plan files.

## Files to Change
- `backend/src/todo/tests/**` → `backend/src/tests/todo/**` — `git mv` (14 files).
- `backend/src/tests/todo/todo-response.spec.ts`, `todo.service.spec.ts`, `todo-dtos.spec.ts` — imports into `todo` source.
- `backend/src/tests/todo/support/build-todo-test-app.ts` — imports into `todo` source.
- `docs/agents/architecture/backend/testing.md` — path reference.
- `docs/agents/architecture/owner-context.md` — path references.

## CI Checks
- `backend`: `docker-compose run --rm <backend service> yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm <backend service> yarn lint` (CI job: `backend_checks`)
- `backend`: integration specs (CI job: `backend_integration`) — no todo integration spec moves here, but must stay green.

## Notes
- Never run `yarn` on the host — always through docker-compose (see CLAUDE.md).
- Nothing outside `backend/src/todo/tests/` imports from it, so no other module's tests change.
- Ordering with #145: whichever of #145/#146 merges second fixes the cross-module auth-helper paths.
