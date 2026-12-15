# Issue: Move auth source files into areas: session, shared

## Description

Part of #172 (1 of 4). It must be merged before the other three: they edit the same files and follow the convention documented here.

## Problem

`backend/src/auth/` keeps its controllers, services and helpers flat in the root, so the files of one feature are hard to find. The auth specs are already grouped by area in `backend/tests/auth/<area>/`; the source should use the same area names. This issue creates the first two areas and documents the convention.

## Expected Behavior

- [ ] The 6 files are in their new folders with unchanged names, and Git shows them as renames.
- [ ] No reference to an old path remains in code, docs or configuration, except the ported-from URL in `session.service.ts`.
- [ ] The area convention is documented in `source-layout.md` and linked from `modular-pattern.md`, `folder-structure.md` and `.claude/agents/backend.md`.
- [ ] Through `docker-compose`, `yarn build`, `yarn lint`, `yarn test` and `yarn test:integration` pass, with the same number of specs as before.

## Solution

Move these 6 files with `git mv`, keeping their names:

| File in `backend/src/auth/` | New folder under `backend/src/auth/` |
| --- | --- |
| `session.service.ts` | `session/` |
| `session-status.service.ts` | `session/` |
| `token.service.ts` | `session/` |
| `auth-response.ts` | `session/` |
| `assert-any-field-present.ts` | `shared/` |
| `dummy-digest.ts` | `shared/` |

Then update every import and path reference to them.

`token.service.ts` and `auth-response.ts` are used by several areas, but they own the session tokens and cookie, so they go to `session/`.

### Rules

- Pure move: only import statements and path comments change. Import statements may also need reordering, because ESLint enforces `import/order`. No renames, no behaviour change, no file split.
- `AuthModule` stays a single Nest module. Area folders are not modules and have no barrel (`index.ts`) files.
- `dto/`, `entities/` and `events/` do not move, and neither do `auth.module.ts`, `auth.controller.ts` and `auth.service.ts`.
- Spec files do not move and their assertions do not change.

### References to update

- `backend/src/auth/auth.module.ts` and every other file under `backend/src/auth/` importing a moved file, plus the moved files' own relative imports (one level deeper).
- 12 files under `backend/tests/`, including the helpers in `tests/support/auth/services/` and the specs in `tests/integration/auth/session/`.
- Path comments in `backend/src/app.module.ts` (two), `backend/src/core/access-token-payload.ts` and `backend/src/core/jwt.guard.ts`.
- Docs citing a path of a moved file, written either as `backend/src/auth/...` or as `auth/...`:
  - `docs/agents/environment-variables.md` (`auth-response.ts`);
  - `docs/agents/architecture/security/csrf.md` (`auth-response.ts`);
  - `docs/agents/backend/routes/admin.md` (`auth-response.ts`, `token.service.ts`);
  - `docs/agents/backend/routes/auth.md` (`session-status.service.ts`, `assert-any-field-present.ts`);
  - `docs/agents/backend/routes/auth/access-token-cookie.md` (`auth-response.ts`);
  - `docs/agents/modules/auth/session-lookup-gate.md` (`session.service.ts`).
- The file tree in `docs/agents/architecture/backend/source-layout.md`.

**Exception:** the GitHub URL in the doc comment of `session.service.ts` stays as it is. It says where the code was ported from, not where this file lives. It is already broken (it named the `kerghan` repository until a bulk rename), and fixing it is out of scope.

Search again for each filename before finishing: this list reflects `main` when the issue was written.

### Document the convention

`docs/agents/architecture/backend/source-layout.md` holds the full convention:

- auth source files live in `backend/src/auth/<area>/`, with the same area names as `backend/tests/auth/<area>/`;
- the root keeps only the module, controller and service that span several areas, next to `dto/`, `entities/` and `events/`;
- a file used by several areas goes to the area that owns the concept, and `shared/` is only for standalone utilities with no owning feature;
- other modules stay flat; area folders are for a module that has outgrown a flat root.

The "Standard module structure" lists in `docs/agents/architecture/modular-pattern.md` and `.claude/agents/backend.md`, and the `src/auth/` row of `docs/agents/folder-structure.md`, get one line each that points to it. `AGENTS.md` already links to that page and does not change.

Until the last sub-issue merges, auth is only partly migrated. The file tree shows what exists at each merge, not the final layout.

## Benefits

- The files of one feature are found in one folder, under the same name as their specs.
- The other three sub-issues of #172 can follow a documented convention.
