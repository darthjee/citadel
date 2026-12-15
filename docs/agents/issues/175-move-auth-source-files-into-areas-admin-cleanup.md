# Issue: Move auth source files into areas: admin, cleanup

## Description

Part of #172 (3 of 4). Move the admin and cleanup source files of `backend/src/auth/` into their own area folders, `admin/` and `cleanup/`. The previous sub-issue (#174, `account/` and `password-recovery/`) is already merged, so this issue is not blocked.

## Problem

`backend/src/auth/` still keeps the admin and cleanup files flat in the root, so the files of one feature are hard to find. The auth specs are already grouped by area in `backend/tests/auth/<area>/`; the source should use the same area names.

## Expected Behavior

- [ ] The 3 files are in their new folders with unchanged names, and Git shows them as renames.
- [ ] No reference to an old path remains in code, docs or configuration.
- [ ] `AdminController` is still discovered by the coverage specs in `backend/tests/core/`.
- [ ] Through `docker-compose`, `yarn build`, `yarn lint`, `yarn test` and `yarn test:integration` pass, with the same number of specs as before.

## Solution

Move these 3 files with `git mv`, keeping their names:

| File in `backend/src/auth/` | New folder under `backend/src/auth/` |
| --- | --- |
| `admin.controller.ts` | `admin/` |
| `admin.service.ts` | `admin/` |
| `auth-cleanup.service.ts` | `cleanup/` |

Then update every import and path reference to them.

### Rules

- Pure move: only import specifiers, the order of import lines (when the `import/order` lint rule requires it) and path references change. No renames, no behaviour change, no file split.
- `AuthModule` stays a single Nest module. Area folders are not modules and have no barrel (`index.ts`) files.
- `dto/`, `entities/` and `events/` do not move, and neither do `auth.module.ts`, `auth.controller.ts` and `auth.service.ts`.
- The device-authorization and organization files stay in the root; #176 moves them. Until then, `auth-cleanup.service.ts` imports `../authorization-request-abuse-guard.service.js`.
- Spec files do not move and their assertions do not change.

### References to update

- `backend/src/auth/auth.module.ts`: the only other source file that imports the moved files.
- The moved files' own relative imports (one level deeper). `admin.controller.ts` keeps `./admin.service.js`, since both move together.
- 10 files under `backend/tests/`:
  - the 6 `tests/auth/admin/admin.service.*.spec.ts` specs;
  - `tests/auth/cleanup/auth-cleanup.service.schedule.spec.ts`;
  - `tests/integration/auth/cleanup/auth-cleanup.service.integration-spec.ts`;
  - `tests/support/auth/services/admin-service.ts` and `tests/support/auth/services/auth-cleanup.ts`.
- `docs/agents/environment-variables.md`: 6 rows point to `backend/src/auth/auth-cleanup.service.ts`.
- `docs/agents/backend/routes/admin.md`: 4 mentions of `auth/admin.controller.ts` and `auth/admin.service.ts`.
- `docs/agents/architecture/backend/source-layout.md`: add the `admin/` and `cleanup/` areas to the file tree. Keep the note that the remaining files move in follow-up issues while #176 is open.

This list was checked against `main` after #174 was merged. Search again for each filename before finishing.

### Controller discovery

The coverage specs in `backend/tests/core/` find controllers through `tests/core/support/route-discovery.ts`, which walks `backend/src/` recursively and lists `AdminController` among its known controllers. No change is expected there; those specs passing confirms the discovery.

## Benefits

- The admin and cleanup files are found under the same area names in source and specs.
- Only the device-authorization and organization areas (#176) remain to finish #172.
