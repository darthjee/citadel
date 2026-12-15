# Backend Plan: Move auth source files into areas: account, password-recovery

Main plan: [plan.md](plan.md)

## Overview
A pure file move, done in one pull request: move the files and fix every import, then update the docs and compare test totals with `main`.

## Context
Part 2 of 4 of #172. #173 already moved `session/` and `shared/` and is the model to follow (commit `ba7cb21`). The specs are already grouped by area and do not move. #175 and #176 move the remaining files.

Constraints:

- Only import specifiers, the order of import lines and path references change.
- No `index.ts` barrels and no new Nest modules.
- `dto/`, `entities/`, `events/`, `auth.module.ts`, `auth.controller.ts` and `auth.service.ts` stay where they are.

## Implementation Steps

### Step 1 — Move the files and update the imports

1. Before changing anything, run `yarn test` and `yarn test:integration` and write down the suite and test totals. The branch has no code changes yet, so this is the `main` baseline.
2. Create the folders and move the files with `git mv`:
   - to `backend/src/auth/account/`: `account.service.ts`, `account-edit-abuse-guard.service.ts`, `user-update.service.ts`, `user-approval.config.ts`;
   - to `backend/src/auth/password-recovery/`: `password-reset.service.ts`, `password-recovery-abuse-guard.service.ts`.
3. Fix the moved files' own imports:
   - `./dto/`, `./entities/`, `./events/`, `./shared/` and `./auth.service.js` become `../…`;
   - `../core/…` becomes `../../core/…`;
   - imports between two files of the same area stay `./`.
4. Fix the five importers that stay in place: `./<file>.js` becomes `./account/<file>.js` or `./password-recovery/<file>.js`. `auth-cleanup.service.ts` keeps importing `DEFAULT_PASSWORD_RECOVERY_WINDOW_MS` from the guard.
5. Fix the 14 test files: `src/auth/<file>.js` becomes `src/auth/<area>/<file>.js`. Change nothing else in them.
6. Run `yarn lint` and reorder import lines where `import/order` reports an error. `yarn lint_fix` can do it; check that its diff touches only import lines.
7. Run `yarn build`.

### Step 2 — Update the docs and verify

1. Update the old paths in `environment-variables.md`, `user-approval.md` and `routes/auth.md`.
2. In `source-layout.md`, add `account/` and `password-recovery/` with their files to the tree, in the style of `session/` and `shared/`. Suggested descriptions: "account area — account edits, edit lockout, registration approval" and "password-recovery area — recover/reset flow and its throttle". Keep the sentence about follow-up issues.
3. Search the whole repository, hidden files included, for each of the six filenames. The matches that may remain without an area folder are spec filenames (`docs/agents/modules/auth/testing.md` and comments in `auth.service.recover.spec.ts` and `auth.service.reset-password.spec.ts`) and the issue and plan files of #174.
4. Run the full set of checks below and compare the test totals with the baseline. They must be equal. Put both in the pull request description.
5. Check that `git diff -M --summary origin/main` lists the six files as renames.

## Files to Change

Moved, with their own imports updated:

- `backend/src/auth/account.service.ts` → `backend/src/auth/account/`
- `backend/src/auth/account-edit-abuse-guard.service.ts` → `backend/src/auth/account/`
- `backend/src/auth/user-update.service.ts` → `backend/src/auth/account/`
- `backend/src/auth/user-approval.config.ts` → `backend/src/auth/account/`
- `backend/src/auth/password-reset.service.ts` → `backend/src/auth/password-recovery/`
- `backend/src/auth/password-recovery-abuse-guard.service.ts` → `backend/src/auth/password-recovery/`

Import paths only:

- `backend/src/auth/auth.module.ts` — all six files
- `backend/src/auth/auth.controller.ts` — `account.service`
- `backend/src/auth/auth.service.ts` — `password-reset.service`, `user-approval.config`
- `backend/src/auth/admin.service.ts` — `password-reset.service`, `user-update.service`
- `backend/src/auth/auth-cleanup.service.ts` — `password-recovery-abuse-guard.service`
- `backend/tests/auth/account/account-edit-abuse-guard.service.spec.ts`
- `backend/tests/auth/account/account.service.spec.ts`
- `backend/tests/auth/account/user-approval.config.spec.ts`
- `backend/tests/auth/account/user-update.service.spec.ts`
- `backend/tests/auth/admin/admin.service.edit-user.spec.ts`
- `backend/tests/auth/login/auth.controller.spec.ts`
- `backend/tests/auth/login/auth.service.register.spec.ts`
- `backend/tests/auth/password-recovery/password-recovery-abuse-guard.service.spec.ts`
- `backend/tests/auth/password-recovery/password-reset.service.issue-token.spec.ts`
- `backend/tests/auth/password-recovery/password-reset.service.recover.spec.ts`
- `backend/tests/auth/password-recovery/password-reset.service.reset-password.spec.ts`
- `backend/tests/support/auth/services/admin-service.ts`
- `backend/tests/support/auth/services/auth-service.ts`
- `backend/tests/support/auth/services/password-reset-service.ts`

Docs:

- `docs/agents/environment-variables.md` — 6 rows: two account-edit variables, two password-recovery variables, `CITADEL_PLACEHOLDER_USER_APPROVAL_REQUIRED` and `FRONTEND_BASE_URL`
- `docs/agents/modules/auth/user-approval.md` — the configuration table
- `docs/agents/backend/routes/auth.md` — 6 rows of the "Source files" table
- `docs/agents/architecture/backend/source-layout.md` — the file tree

## CI Checks

Run everything through `docker-compose`, never on the host:

- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`; `yarn test` runs the same specs without coverage)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn build` (no CI job)

## Notes
- The docs changes are only path updates that follow the move, so the backend agent makes them too.
- Nest resolves providers by class, not by file path, so dependency injection is unaffected.
- The file lists reflect `main` at `ba7cb21`. If another auth change merges first, search again.
