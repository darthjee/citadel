# Issue: Organize files under frontend client/ into areas

## Description

Group the files under `frontend/assets/js/client/` and their specs under `frontend/specs/assets/js/client/` into matching area folders, as was done for `backend/src/auth/` (#172) and `backend/src/core/` (#182). This is a pure move, in one pull request.

## Problem

`frontend/specs/assets/js/client/` holds 16 specs flat in a single folder, and the folder it mirrors, `frontend/assets/js/client/`, holds 13 source files the same way. The HTTP base, resource clients, session handling and event buses are mixed in one listing. `backend/src/auth/` (#172) and `backend/src/core/` (#182) had the same problem and were grouped into area folders. In the frontend, `utils/` is already grouped this way.

## Expected Behavior

- [ ] Both `client/` folders hold only `http/`, `resources/`, `session/` and `events/`.
- [ ] Git shows the 29 files as renames, with unchanged names; only import paths and path comments change.
- [ ] No reference to an old path remains in code, comments or docs.
- [ ] Build, lint and specs pass, with the same number of specs as before.

## Solution

Group the files by concern, with the same folders under `frontend/assets/js/client/` and `frontend/specs/assets/js/client/`:

| Folder | Source files | Specs |
| --- | --- | --- |
| `http/` | `ApiClient.js`, `ApiError.js`, `isSessionExpired.js`, `pickDefined.js` | `ApiClientSpec.js`, `ApiClientSkipAuthRecoverySpec.js`, `ApiErrorSpec.js`, `isSessionExpiredSpec.js`, `pickDefinedSpec.js` |
| `resources/` | `AccountsClient.js`, `AdminClient.js`, `OrganizationsClient.js`, `TodoClient.js` | `AccountsClientSpec.js`, `AccountsClientAuthorizationRequestsSpec.js`, `AccountsClientPublicRoutesSpec.js`, `AdminClientSpec.js`, `OrganizationsClientSpec.js`, `TodoClientSpec.js` |
| `session/` | `AuthSession.js`, `AuthStatus.js` | `AuthSessionSpec.js`, `AuthStatusSpec.js` |
| `events/` | `AuthEvents.js`, `LoginModalEvents.js`, `PermissionEvents.js` | `AuthEventsSpec.js`, `LoginModalEventsSpec.js`, `PermissionEventsSpec.js` |

### Rules

- Pure move: `git mv` plus import-path and path-reference rewrites. No renames, no behaviour change, no file split, no changed assertions.
- No barrel (`index.js`) files.
- New client files and specs go into an area folder, not into the root.

### Placements that are not obvious

- `isSessionExpired.js` goes to `http/`, not `session/`: it only checks a flag on an `ApiError` and never reads the stored session.
- `pickDefined.js` goes to `http/`: it builds request bodies and only the resource clients use it.
- `AuthStatus.js` goes to `session/`: it confirms the stored session, although it also uses `AccountsClient` and `AuthEvents`.

### References to update

- **Moved files:** imports between areas become `../<area>/`; imports within an area stay `./`. `TodoClient.js` also imports `utils/context/ownerContext.js`, now one level further up.
- **Moved specs:** relative imports of the source and of `frontend/specs/support/` are one level deeper.
- **Importers outside `client/`:** 24 source files and 33 files under `frontend/specs/`, 5 of them in `frontend/specs/support/`.
- **JSDoc links:** 8 `{@link module:client/<Name>}` comments become `{@link module:client/<area>/<Name>}`. Seven are in the moved files (`AdminClient`, `AuthSession`, `AuthStatus`, `AuthEvents`, `LoginModalEvents` and two in `PermissionEvents`) and one is in `AuthorizationRequestsController.js`.
- **`docs/agents/architecture/frontend.md`:** the folder tree, which should show the four areas, and every `client/<Name>.js` path.
- **`docs/agents/modules/auth/organizations/frontend.md` and `testing.md`:** the `client/` paths.

`docs/agents/architecture/infra.md` cites these files by name only and needs no change. No build, lint, CI or Codacy configuration refers to them by path.

Search again for each filename before finishing.

### Scope

Specs and source move together, in one pull request, so `frontend/specs/` keeps mirroring `frontend/assets/js/` and each import is rewritten only once.

Out of scope:

- Renaming, splitting or refactoring any file, including merging the three `AccountsClient` specs.
- Moving files in `frontend/specs/support/`; only their imports change.
- Changes to `components/` and `utils/` beyond import paths and path comments.
- An automated guard for the folder layout.

### Alternatives considered

- **Move only the specs:** rejected. The specs would stop mirroring the source.
- **Specs first, source in a second issue** (as done for auth, #161 and #172): rejected. The moved specs would have their imports edited twice, and the mirror would be broken in between.
- **Group by domain (`auth/`, `todo/`, `organizations/`):** rejected. Most domains would hold a single file, and the shared HTTP and event files would still need their own folder.

### Edge cases

- Broken JSDoc links and doc paths do not fail the build or the specs, so they must be found by search.
- There are no import cycles between the files. The areas do depend on each other in both directions (`http/` uses `session/`, and `AuthStatus` in `session/` uses `resources/`); this is accepted, since it does not change how files load.
- A spec left behind or misnamed could be skipped silently, so the spec count is compared before and after. The `specs/**/*[sS]pec.js` glob already covers the new folders.

### Backward compatibility

No change to the API, routes, stored session key, event names or environment variables. Only references by path are affected.

### Testing strategy

No new specs and no changed assertions. Through `docker-compose`, the frontend `yarn build`, `yarn lint` and `yarn test` must pass, with the same number of specs as before.

### Performance and security

No runtime impact: session handling and `401`/`403` handling move unchanged.

### Responsible agent

`frontend`, including the docs listed above.
