# Issue: Move auth source files into areas: device-authorization, organization

## Description
Part of #172 (4 of 4). The three earlier sub-issues (#173, #174, #175) are merged, so nothing blocks this one.

## Problem

`backend/src/auth/` keeps its controllers, services and helpers flat in the root, so the files of one feature are hard to find. The auth specs are already grouped by area in `backend/tests/auth/<area>/`; the source should use the same area names. This issue creates the last two areas and completes the new layout.

## Expected Behavior
`backend/src/auth/` keeps only the module, controller and service that span several areas, next to `dto/`, `entities/`, `events/` and the eight area folders. Every source file is found under the same area name as its specs, and the application behaves exactly as before.

## Solution

Move these 9 files with `git mv`, keeping their names:

| File in `backend/src/auth/` | New folder under `backend/src/auth/` |
| --- | --- |
| `authorization-request.controller.ts` | `device-authorization/` |
| `authorization-request.service.ts` | `device-authorization/` |
| `authorization-request-abuse-guard.service.ts` | `device-authorization/` |
| `authorization-request-result.ts` | `device-authorization/` |
| `authorization-request-transition.ts` | `device-authorization/` |
| `organization.controller.ts` | `organization/` |
| `organization.service.ts` | `organization/` |
| `organization-invalidation.ts` | `organization/` |
| `organization-response.ts` | `organization/` |

Then update every import and path reference to them.

## Rules

- Pure move: only import lines and path references change. No renames, no behaviour change, no file split.
- Import lines may be reordered where the `import/order` lint rule requires it: `../../core/...` now sorts before `../dto/...`. `yarn lint_fix` does this.
- `AuthModule` stays a single Nest module. Area folders are not modules and have no barrel (`index.ts`) files.
- `dto/`, `entities/` and `events/` do not move, and neither do `auth.module.ts`, `auth.controller.ts` and `auth.service.ts`.
- Spec files do not move and their assertions do not change.

## References to update

**Source**

- `backend/src/auth/auth.module.ts` (5 imports).
- `backend/src/auth/cleanup/auth-cleanup.service.ts` (imports `DEFAULT_AUTHORIZATION_REQUEST_CREATE_WINDOW_MS` from the abuse guard).
- The moved files' own relative imports, now one level deeper. Imports between files of the same area stay `./`.

**Tests** (9 files under `backend/tests/`)

- `app.module.spec.ts`
- `auth/device-authorization/authorization-request-abuse-guard.service.spec.ts`
- `auth/device-authorization/authorization-request-transition.spec.ts`
- `auth/organization/organization-invalidation.spec.ts`
- `auth/organization/organization-response.spec.ts`
- `auth/organization/organization.service.spec.ts`
- `core/cache/cache-invalidation.coverage.spec.ts`
- `integration/auth/organization/organization.service.integration-spec.ts`
- `support/auth/services/authorization-request.service.test-support.ts`

**Docs** (under `docs/agents/`)

- `environment-variables.md`: the six `CITADEL_PLACEHOLDER_AUTHORIZATION_REQUEST_*` rows that cite a moved file.
- `architecture/caching.md`: the path of `organization-invalidation.ts`.
- `backend/routes/auth.md` and `backend/routes/orgs.md`.
- `modules/auth/organizations/routes.md` and `modules/auth/organizations/service.md`.
- `architecture/backend/source-layout.md`: move the two organization entries of the file tree into an `organization/` folder, add the `device-authorization/` folder, list all 9 files, and delete the sentence "The remaining auth files move into their areas in follow-up issues.", which stops being true.

Docs that cite only a bare filename, with no folder (for example `organization-invalidation.ts` in `orgs.md`), stay as they are. Files under `docs/agents/issues/` and `docs/agents/plans/` are historical records and are not updated.

These lists reflect `main` at e7c908d. Search again before finishing; this must return nothing:

```bash
git grep -nE "auth/(authorization-request|organization)[.-]" -- ':!docs/agents/issues' ':!docs/agents/plans'
```

## Testing strategy

- No new specs and no changed assertions. The existing coverage specs in `backend/tests/core/cache/` and `backend/tests/core/owner/` already walk `backend/src/` recursively, and `KNOWN_CONTROLLERS` lists both moved controllers, so they fail if either is no longer discovered.
- Run `yarn test` and `yarn test:integration` before and after the move, and state the suite and test counts of both runs in the pull request.

## Compatibility, performance and security

No API, database, event or environment variable changes, and no runtime impact. Guards, decorators and abuse-protection logic move unchanged.

## Out of scope

- Closing #172. The pull request closes only this issue; the epic is closed separately, after checking its own acceptance criteria.
- Moving `dto/`, `entities/` or `events/`, or refactoring any file.
- Alternative layouts, which were considered and rejected in #172.

## Acceptance criteria

- [ ] The 9 files are in their new folders with unchanged names, and Git shows them as renames.
- [ ] `backend/src/auth/` holds only `auth.module.ts`, `auth.controller.ts`, `auth.service.ts`, `dto/`, `entities/`, `events/` and the eight area folders: `session/`, `shared/`, `account/`, `password-recovery/`, `admin/`, `cleanup/`, `device-authorization/`, `organization/`.
- [ ] No reference to an old path remains in code, docs or configuration: the search above returns nothing.
- [ ] `source-layout.md` shows the final tree and no longer mentions follow-up issues.
- [ ] Through `docker-compose`, `yarn build`, `yarn lint`, `yarn test` and `yarn test:integration` pass, with the same suite and test counts as before.

## Benefits
- The files of one feature sit together, under the same folder name as their specs.
- The area layout started in #173 is complete, with no file left flat by accident.
