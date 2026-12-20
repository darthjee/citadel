# Frontend Plan: Organize files under frontend client/ into areas

Main plan: [plan.md](plan.md)

## Overview

Group the client files and specs by concern with `git mv`, and rewrite only import paths and path references. File names, code, assertions and behaviour stay the same.

## Context

`frontend/assets/js/client/` (13 files) and `frontend/specs/assets/js/client/` (16 specs) are flat. `frontend/specs/` mirrors `frontend/assets/js/`, so both sides move together. 24 source files and 33 spec or support files outside `client/` import from it, all through static imports containing `client/<Name>.js`.

Target layout, under both `client/` folders:

| Area | Source | Specs |
| --- | --- | --- |
| `http/` | `ApiClient`, `ApiError`, `isSessionExpired`, `pickDefined` | `ApiClientSpec`, `ApiClientSkipAuthRecoverySpec`, `ApiErrorSpec`, `isSessionExpiredSpec`, `pickDefinedSpec` |
| `resources/` | `AccountsClient`, `AdminClient`, `OrganizationsClient`, `TodoClient` | `AccountsClientSpec`, `AccountsClientAuthorizationRequestsSpec`, `AccountsClientPublicRoutesSpec`, `AdminClientSpec`, `OrganizationsClientSpec`, `TodoClientSpec` |
| `session/` | `AuthSession`, `AuthStatus` | `AuthSessionSpec`, `AuthStatusSpec` |
| `events/` | `AuthEvents`, `LoginModalEvents`, `PermissionEvents` | `AuthEventsSpec`, `LoginModalEventsSpec`, `PermissionEventsSpec` |

## Implementation Steps

### Step 1 — Move the files and rewrite the code references

1. Before changing anything, run the specs and record the number of specs reported.
2. Create the four area folders on both sides and move each file with `git mv`, following the table above.
3. Rewrite the imports in the moved source files:
   - same area: keep `./<Name>.js`;
   - another area: `./<Name>.js` becomes `../<area>/<Name>.js`. This affects `ApiClient`, `AccountsClient`, `AdminClient`, `OrganizationsClient`, `TodoClient` and `AuthStatus`;
   - in `TodoClient.js`, `../utils/context/ownerContext.js` becomes `../../utils/context/ownerContext.js`.
4. Rewrite the imports in the moved specs:
   - `../../../../assets/js/client/<Name>.js` becomes `../../../../../assets/js/client/<area>/<Name>.js`;
   - `../../../support/` becomes `../../../../support/`.
5. In every importer outside `client/`, insert the area: `client/<Name>.js` becomes `client/<area>/<Name>.js`. The leading `../` segments do not change.
6. Update the 8 JSDoc links, `{@link module:client/<Name>}` to `{@link module:client/<area>/<Name>}`: one each in `AdminClient`, `AuthSession`, `AuthStatus`, `AuthEvents` and `LoginModalEvents`, two in `PermissionEvents`, and one in `AuthorizationRequestsController.js`. Rewrap a comment line only if it becomes too long.

### Step 2 — Update the docs and verify

1. Update the docs listed below. In the folder tree of `architecture/frontend.md`, show the four areas with their files, and state there that new client files go into an area folder, not the root.
2. Search for leftovers. Each of these must return nothing (excluding `docs/agents/issues/` and `docs/agents/plans/`):
   - `client/<Name>` or `client/<Name>Spec` without an area, for each of the 13 names, in `frontend/assets`, `frontend/specs`, `docs`, `.claude/agents` and `AGENTS.md`;
   - files directly in the root of either `client/` folder.
3. Run the checks below. The spec count must equal the one recorded in step 1.
4. Check `git diff -M --stat` against `origin/main`: all 29 files must show as renames.

## Files to Change

- `frontend/assets/js/client/*.js` — 13 files moved; imports and JSDoc links updated.
- `frontend/specs/assets/js/client/*Spec.js` — 16 specs moved; imports updated.
- 24 importers under `frontend/assets/js/components/` and `frontend/assets/js/utils/polling/` — import paths, plus the JSDoc link in `AuthorizationRequestsController.js`.
- 28 importers under `frontend/specs/assets/js/` — import paths.
- `frontend/specs/support/`: `accountEditFormControllerExamples.js`, `fetchSequence.js`, `fetchSequenceSpec.js`, `sessionExpiredError.js`, `sessionExpiredErrorSpec.js` — import paths only.
- `docs/agents/architecture/frontend.md` — folder tree and every `client/<Name>.js` path.
- `docs/agents/modules/auth/organizations/frontend.md` — paths of `OrganizationsClient.js` and `PermissionEvents.js`.
- `docs/agents/modules/auth/organizations/testing.md` — paths of `OrganizationsClientSpec.js` and `PermissionEventsSpec.js`.

## CI Checks

- `frontend`: `docker-compose run --rm citadel_placeholder_fe yarn test` (CI job: `jasmine`, which runs the `coverage` script)
- `frontend`: `docker-compose run --rm citadel_placeholder_fe yarn lint` (CI job: `frontend-checks`)
- `frontend`: `docker-compose run --rm citadel_placeholder_fe yarn build` (not a check of its own in CI, but required by the issue)

## Notes

- The issue assigns the three docs to `frontend`, although they are outside that agent's usual `frontend/` scope. No other file outside `frontend/` changes.
- Never run `yarn` on the host; always use `docker-compose`.
- No barrel files, renames, file splits or assertion changes, and no reorganization of `frontend/specs/support/`.
- `.codacy.yml`, the ESLint and Vite configuration and the CI configuration do not refer to `client/` files, so they need no change.
