# Backend Plan: Move auth source files into areas: device-authorization, organization

Main plan: [plan.md](plan.md)
Issue: [176-move-auth-source-files-into-areas-device-authorization-organization.md](../../issues/176-move-auth-source-files-into-areas-device-authorization-organization.md)

## Overview
Move 9 source files into two new area folders, rewrite the imports that reach them, and bring the docs up to date. No renames, no behaviour change, no file split, no barrel files, no new Nest module.

## Context
This is the last of the four sub-issues of #172; #173, #174 and #175 are merged. After it, the root of `backend/src/auth/` holds only `auth.module.ts`, `auth.controller.ts` and `auth.service.ts`, next to `dto/`, `entities/`, `events/` and eight area folders. Spec files are already grouped by area and do not move.

## Implementation Steps

### Step 1 — Move the files and fix the imports
1. Before changing anything, run `yarn test` and `yarn test:integration` and note the suite and test counts.
2. Create the folders and `git mv` the files, keeping their names (see the table in the issue).
3. Rewrite the moved files' relative imports:
   - `../core/...` becomes `../../core/...`;
   - `./dto/`, `./entities/`, `./events/`, `./session/` and `./shared/` become `../<folder>/`;
   - imports between files of the same area stay `./`.
4. Update the importers listed below.
5. Run `yarn lint_fix`: the `import/order` rule needs `../../core/...` before `../dto/...`. Check that the diff of the moved files holds import lines only.
6. Run `yarn build`, `yarn lint`, `yarn test` and `yarn test:integration`. The counts must match those from point 1.

### Step 2 — Update the docs and check for old paths
1. Update the docs listed below. Change only references that carry a folder (`auth/organization.service.ts`); bare filenames stay as they are.
2. In `source-layout.md`, remove the two flat organization lines from the file tree and add both folders with all 9 files, in the style of the neighbouring areas (folder comment plus file list). Keep the useful comments of the removed lines: "only membership writer", the link to `organizations.md` and the `/orgs` routes. Delete the sentence "The remaining auth files move into their areas in follow-up issues."
3. Run the search below; it must return nothing:

   ```bash
   git grep -nE "auth/(authorization-request|organization)[.-]" -- ':!docs/agents/issues' ':!docs/agents/plans'
   ```

4. List `backend/src/auth/` and confirm that only the expected files and folders remain. Confirm that Git reports the 9 files as renames.

## Files to Change

Moved to `backend/src/auth/device-authorization/`:
- `authorization-request.controller.ts`, `authorization-request.service.ts`, `authorization-request-abuse-guard.service.ts`, `authorization-request-result.ts`, `authorization-request-transition.ts`

Moved to `backend/src/auth/organization/`:
- `organization.controller.ts`, `organization.service.ts`, `organization-invalidation.ts`, `organization-response.ts`

Import paths only:
- `backend/src/auth/auth.module.ts` — 5 imports
- `backend/src/auth/cleanup/auth-cleanup.service.ts` — the abuse guard's window constant
- `backend/tests/app.module.spec.ts`
- `backend/tests/auth/device-authorization/authorization-request-abuse-guard.service.spec.ts`
- `backend/tests/auth/device-authorization/authorization-request-transition.spec.ts`
- `backend/tests/auth/organization/organization-invalidation.spec.ts`
- `backend/tests/auth/organization/organization-response.spec.ts`
- `backend/tests/auth/organization/organization.service.spec.ts`
- `backend/tests/core/cache/cache-invalidation.coverage.spec.ts`
- `backend/tests/integration/auth/organization/organization.service.integration-spec.ts`
- `backend/tests/support/auth/services/authorization-request.service.test-support.ts` — 2 imports

Docs:
- `docs/agents/environment-variables.md` — 6 rows
- `docs/agents/architecture/caching.md` — 1 path
- `docs/agents/backend/routes/auth.md` — 5 paths
- `docs/agents/backend/routes/orgs.md` — 2 paths
- `docs/agents/modules/auth/organizations/routes.md` — 1 path
- `docs/agents/modules/auth/organizations/service.md` — 1 path
- `docs/agents/architecture/backend/source-layout.md` — file tree and the outdated sentence

## CI Checks
Run everything through `docker-compose run --rm citadel_placeholder_tests <command>`, never on the host.
- `backend`: `yarn coverage` (CI job: `backend_tests`)
- `backend`: `yarn test:integration` (CI job: `backend_integration`)
- `backend`: `yarn lint` (CI job: `backend_checks`)
- `backend`: `yarn build` (required by the issue)

## Notes
- The old-path search does not see relative imports inside `backend/src/auth/` (the build catches those) or the `source-layout.md` file tree (check it by eye).
- The coverage specs walk `backend/src/` recursively and `KNOWN_CONTROLLERS` names both moved controllers, so no discovery change is needed.
- The pull request closes #176 only, not the epic #172. State the suite and test counts from before and after the move in its description.
