# Issue: Move auth source files into areas: account, password-recovery

## Description
Part of #172 (2 of 4). Depends on #173, which moved `session/` and `shared/` and is already merged. #175 (`admin/`, `cleanup/`) and #176 (`device-authorization/`, `organization/`) follow this one.

Move six files from the root of `backend/src/auth/` into the `account/` and `password-recovery/` area folders.

## Problem

`backend/src/auth/` keeps its controllers, services and helpers flat in the root, so the files of one feature are hard to find. The auth specs are already grouped by area in `backend/tests/auth/<area>/`; the source should use the same area names. This issue creates the account and password-recovery areas.

## Solution

Move these 6 files with `git mv`, keeping their names:

| File in `backend/src/auth/` | New folder under `backend/src/auth/` |
| --- | --- |
| `account.service.ts` | `account/` |
| `account-edit-abuse-guard.service.ts` | `account/` |
| `user-update.service.ts` | `account/` |
| `user-approval.config.ts` | `account/` |
| `password-reset.service.ts` | `password-recovery/` |
| `password-recovery-abuse-guard.service.ts` | `password-recovery/` |

Then update every import and path reference to them.

Placement of the files that other areas also use, following the rule in `source-layout.md` (a shared file goes to the area that owns the concept; `shared/` is only for utilities with no owning feature):

- `user-update.service.ts` is also used by the admin service, but it owns account updates, so it goes to `account/`.
- `user-approval.config.ts` is used by registration in `auth.service.ts`, but it decides an account's initial status, so it goes to `account/`. Its spec is already in `backend/tests/auth/account/`.

## Rules

- Pure move: only import specifiers, the order of import lines and path comments change. No renames, no behaviour change, no file split.
- The `import/order` lint rule sorts imports by path, so new paths may require reordering import lines. Change the order only where `yarn lint` asks for it.
- Imports between areas are fine and stay as they are. In particular, `auth-cleanup.service.ts` keeps importing `DEFAULT_PASSWORD_RECOVERY_WINDOW_MS` from the password-recovery guard; do not extract the constant.
- `AuthModule` stays a single Nest module. Area folders are not modules and have no barrel (`index.ts`) files.
- `dto/`, `entities/` and `events/` do not move, and neither do `auth.module.ts`, `auth.controller.ts` and `auth.service.ts`.
- Spec files do not move and their assertions do not change.

## References to update

- The 5 files that stay in place and import a moved file: `auth.module.ts`, `auth.controller.ts`, `auth.service.ts`, `admin.service.ts` and `auth-cleanup.service.ts`, all in `backend/src/auth/`.
- The moved files' own relative imports, which are now one level deeper. Imports between two files of the same area stay `./`.
- 14 files under `backend/tests/`: 11 specs and the helpers `admin-service.ts`, `auth-service.ts` and `password-reset-service.ts` in `tests/support/auth/services/`.
- `docs/agents/environment-variables.md`: the rows for the account-edit, password-recovery and user-approval variables, and for `FRONTEND_BASE_URL`.
- `docs/agents/modules/auth/user-approval.md`: the configuration table.
- `docs/agents/backend/routes/auth.md`: 6 rows of the "Source files" table.
- The file tree in `docs/agents/architecture/backend/source-layout.md`: add `account/` and `password-recovery/` with their files and a one-line description each, in the style of `session/` and `shared/`. Suggested descriptions: "account area — account edits, edit lockout, registration approval" and "password-recovery area — recover/reset flow and its throttle". Keep the sentence saying that the remaining files move in follow-up issues.

These also match a filename search but need no change, because they name spec files, which do not move: `docs/agents/modules/auth/testing.md`, and comments in `auth.service.recover.spec.ts` and `auth.service.reset-password.spec.ts`.

Search again for each filename before finishing: this list reflects `main` when the issue was written.

## Compatibility, performance and security

No runtime impact is expected: routes, database schema, environment variables, dependency injection and the abuse guards stay the same. No new tests are needed; the existing specs cover the moved code.

## Verification

Run `yarn test` and `yarn test:integration` on `main` before the move and on the branch after it, and compare the suite and test totals that Jest prints. Put both sets of totals in the pull request description.

## Acceptance criteria

- [ ] The 6 files are in their new folders with unchanged names, and Git shows them as renames.
- [ ] No reference to an old path remains in code, docs or configuration.
- [ ] Through `docker-compose`, `yarn build`, `yarn lint`, `yarn test` and `yarn test:integration` pass, with the same number of specs as before.
