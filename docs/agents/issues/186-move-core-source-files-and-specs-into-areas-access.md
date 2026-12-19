# Issue: Move core source files and specs into areas: access

## Description

Part of #182 (4 of 5). Depends on #185 (`cache/` and `origin/`), which is merged. #187 (`owner/`) follows this one.

## Problem

`backend/src/core/` and `backend/tests/core/` still keep some files flat in the root, so the files of one concern are hard to find. `core/` is being grouped into area folders, as was done for `auth/`. This issue creates `access/`.

## Expected Behavior

- [ ] The files are in their new folders with unchanged names, and Git shows them as renames.
- [ ] No reference to an old path remains in code, docs or configuration.
- [ ] The guard registration order in `app.module.ts` is unchanged.
- [ ] All 8 source files are listed under `access/` in the `source-layout.md` tree.
- [ ] Through `docker-compose`, `yarn build`, `yarn lint`, `yarn test` and `yarn test:integration` pass, with the same number of specs as before.

## Solution

Move these 8 source files with `git mv`, keeping their names:

| File in `backend/src/core/` | New folder under `backend/src/core/` |
| --- | --- |
| `access-token-payload.ts` | `access/` |
| `admin-only.decorator.ts` | `access/` |
| `admin.guard.ts` | `access/` |
| `current-user.decorator.ts` | `access/` |
| `jwt.guard.ts` | `access/` |
| `public.decorator.ts` | `access/` |
| `secret-keys.ts` | `access/` |
| `session-lookup.ts` | `access/` |

Move their 4 specs along with them:

| File in `backend/tests/core/` | New folder under `backend/tests/core/` |
| --- | --- |
| `admin.guard.spec.ts` | `access/` |
| `current-user.decorator.spec.ts` | `access/` |
| `jwt.guard.spec.ts` | `access/` |
| `secret-keys.spec.ts` | `access/` |

Then update every import and path reference to them.

### Rules

- Pure move: only import specifiers, import order (where lint requires it) and path references change. No renames, no behaviour change, no file split.
- Area folders are not Nest modules and have no barrel (`index.ts`) files.
- Spec assertions do not change. Core files of other areas do not move here: the owner files stay in the `core/` root until #187, and so does `backend/tests/core/app.module.spec.ts`.
- The guards move unchanged. Their global registration order in `app.module.ts` (`OriginGuard`, `JwtGuard`, `OwnerContextGuard`, `AdminGuard`) must not change; `app.module.spec.ts` pins it.

### References to update

Checked against `main` after #185 was merged. Search again for each filename before finishing.

- **Moved source files:** only `admin.guard.ts` and `jwt.guard.ts` import from another area (`./shared/boolean-metadata.js` becomes `../shared/boolean-metadata.js`). Imports between the moved files stay as `./`.
- **Comment in a moved file:** `access-token-payload.ts` cites `backend/src/core/jwt.guard.ts`.
- **Moved specs:** their relative imports are one level deeper.
- **Source:** `backend/src/main.ts`, `app.module.ts`, `types/express.d.ts`, `health/health.controller.ts`, and under `auth/`: `auth.controller.ts`, `auth.module.ts`, `authorization-request.controller.ts`, `organization.controller.ts`, `admin/admin.controller.ts`, `session/session.service.ts`.
- **Tests in `backend/tests/core/`:** `app.module.spec.ts` and `logging/request-logging.e2e-spec.ts`.
- **Tests in `backend/tests/support/auth/`:** `apps/build-auth-test-app.ts`, `apps/auth.controller.e2e-test-support.ts` and `doubles/in-memory-session-lookup.ts`.
- **Docs:** `docs/agents/architecture/backend/guards.md`, `docs/agents/architecture/security/csrf.md`, `docs/agents/architecture/security/session-lookup-gate.md`, `docs/agents/environment-variables.md`, and `admin-authorization.md`, `jwt-refresh-flow.md` and `session-lookup-gate.md` under `docs/agents/modules/auth/`.
- **File tree in `docs/agents/architecture/backend/source-layout.md`:** it lists only 5 of the 8 files today. Add an `access/` entry with all 8, including the missing `current-user.decorator.ts`, `secret-keys.ts` and `session-lookup.ts`.
- **`.claude/agents/backend.md`:** its sentence on spec folders names only `logging/`, `errors/`, `validation/` and `shared/` as the `core/` areas. Add `cache/`, `origin/` and `access/`.

### Responsible agent

`backend`.
