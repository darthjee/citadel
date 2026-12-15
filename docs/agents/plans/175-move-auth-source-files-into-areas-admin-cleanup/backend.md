# Backend Plan: Move auth source files into areas: admin, cleanup

Main plan: [plan.md](plan.md)

## Overview
Move the admin and cleanup files of `backend/src/auth/` into area folders that match `backend/tests/auth/<area>/`, and update every reference to the old paths.

## Context
Part of #172 (3 of 4). #174 already moved `account/` and `password-recovery/`; follow the same pattern. #176 will move the device-authorization and organization files, which stay in the root here. `AuthModule` stays a single module, and area folders have no barrel files.

## Implementation Steps

### Step 1 — Move the files and update imports
1. Record the current number of specs from `yarn test` and `yarn test:integration`, to compare at the end.
2. Use `git mv`, keeping the names:
   - `admin.controller.ts` and `admin.service.ts` to `backend/src/auth/admin/`;
   - `auth-cleanup.service.ts` to `backend/src/auth/cleanup/`.
3. Fix the relative imports of the moved files:
   - `./<x>` becomes `../<x>` (`dto/`, `entities/`, `account/`, `password-recovery/`, `session/`, `shared/`, `auth.service.js`, `authorization-request-abuse-guard.service.js`);
   - `../core/` and `../mail/` become `../../core/` and `../../mail/`;
   - `admin.controller.ts` keeps `./admin.service.js`.
4. Update the 3 imports in `auth.module.ts` to `./admin/...` and `./cleanup/...`.
5. Update the 10 files under `backend/tests/` listed below. Change only the import paths.
6. Run `yarn lint`. The `import/order` rule sorts imports by path, so reorder import lines where it asks, as in `account/account.service.ts`. Change nothing else.

### Step 2 — Update the docs and verify
1. In `docs/agents/environment-variables.md`, change the 6 `backend/src/auth/auth-cleanup.service.ts` references to `backend/src/auth/cleanup/auth-cleanup.service.ts`.
2. In `docs/agents/backend/routes/admin.md`, change the 4 references to `auth/admin/admin.controller.ts` and `auth/admin/admin.service.ts`.
3. In `docs/agents/architecture/backend/source-layout.md`, add `admin/` (2 files) and `cleanup/` (1 file) to the auth tree, between `account/` and `password-recovery/`, each with a short area comment. Keep the note about follow-up issues, since #176 is open.
4. Search the whole repo for `admin.controller`, `admin.service` and `auth-cleanup.service`, and confirm that no old path remains outside this issue and plan.
5. Run the commands in [CI Checks](#ci-checks). Confirm that the spec counts match the ones recorded in Step 1, that the coverage specs in `tests/core/` pass (they require `AdminController` to be discovered), and that `git diff -M --stat origin/main` shows the 3 files as renames.

## Files to Change
- `backend/src/auth/admin.controller.ts` — move to `admin/`, fix own imports
- `backend/src/auth/admin.service.ts` — move to `admin/`, fix own imports
- `backend/src/auth/auth-cleanup.service.ts` — move to `cleanup/`, fix own imports
- `backend/src/auth/auth.module.ts` — 3 import paths
- `backend/tests/auth/admin/admin.service.approve-user.spec.ts` — import path
- `backend/tests/auth/admin/admin.service.deny-user.spec.ts` — import path
- `backend/tests/auth/admin/admin.service.edit-user.spec.ts` — import path
- `backend/tests/auth/admin/admin.service.generate-recovery-link.spec.ts` — import path
- `backend/tests/auth/admin/admin.service.search-users.spec.ts` — import path
- `backend/tests/auth/admin/admin.service.send-recovery-email.spec.ts` — import path
- `backend/tests/auth/cleanup/auth-cleanup.service.schedule.spec.ts` — import path
- `backend/tests/integration/auth/cleanup/auth-cleanup.service.integration-spec.ts` — import path
- `backend/tests/support/auth/services/admin-service.ts` — import path
- `backend/tests/support/auth/services/auth-cleanup.ts` — import path
- `docs/agents/environment-variables.md` — 6 path references
- `docs/agents/backend/routes/admin.md` — 4 path references
- `docs/agents/architecture/backend/source-layout.md` — auth file tree

## CI Checks
Run everything through `docker-compose`, never on the host:
- `backend/`: `docker-compose run --rm citadel_placeholder_tests yarn build`
- `backend/`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm citadel_placeholder_tests yarn test` (CI job: `backend_tests`, which runs `yarn coverage`)
- `backend/`: `docker-compose run --rm citadel_placeholder_tests yarn test:integration`

## Notes
- The docs changes belong to this plan, not to a separate agent: they only follow the moved paths, as in #174.
- `tests/core/support/route-discovery.ts` walks `backend/src/` recursively, so it needs no change.
- `cleanup/auth-cleanup.service.ts` imports `../authorization-request-abuse-guard.service.js` until #176 moves that file.
