# Frontend

Part of [Auth — Organizations](../organizations.md).

The frontend resolves the owner context from the URL, remembers it per user, gates controls by
role and wires it to React. On top of it sit the organization pages, the header context switcher,
the shared Not-found and permission-denied views and the context-keyed remount. Modules register
their context-aware routes once and work in both contexts with no organization-specific code.
Base: `frontend/assets/js/`.

## Routing (`utils/routing/`)

`routes.js` holds three ordered `[path, page key]` tables, matched top-to-bottom, plus a section
registry:

| Table | Matched against | Current rows |
|---|---|---|
| `ROUTES_PERSONAL` | the full path | `/orgs/new` first (so it is never read as an id), citadel's pages (`/recover-password`, admin, account), `/` last |
| `ROUTES_ORG_ONLY` | the rest after `/orgs/<id>` | `/` → `org-overview`, `/edit` → `org-edit` |
| `ROUTES_CONTEXT` | the path as Personal, or the rest after `/orgs/<id>` | the todo pages; entries never mention `orgs` |
| `SECTIONS_CONTEXT` | `[prefix, list path]` for context switches (`sectionTarget.js`) | `/todo/lists` |

`HashRouteResolver.resolve()` returns `{ page, context }`. Lookup order: Personal-only routes →
`/orgs/<seg>` prefix → context-aware routes as Personal → `home`. Under a prefix, a **malformed
id** (anything outside `^[1-9][0-9]*$`, or above `2147483647` — the backend's `parseOrgId()` rule:
`0`, `007`, `abc`, `1e3`, `2147483648`) resolves to `{ page: 'not-found', context: PERSONAL }`
**without issuing any request**; a valid id tries organization-only routes, then context-aware
routes, with `{ kind: 'organization', orgId }` as context. The `not-found` key renders `NotFound`.
This guard is UX and saves a request; the backend check is the security boundary.
`Router.extractContextParams(path, hash)` strips a valid `/orgs/<id>` prefix so a page reads its
params the same way in both contexts; `hashQuery.js` reads and builds the `?…` part of a hash.

## Owner context (`utils/context/`)

`ownerContext.js`: `PERSONAL`, `organizationContext(orgId)`, `parseOrgId(segment)`,
`contextPath(context, '/x.json')` (API path, `/orgs/<id>/x.json` in an organization),
`contextHash(context, '/x')` (hash link), `landingFor(context)`, `isSameContext`, `hashPath`,
`splitOrgPrefix`, `stripContextPrefix`. **API clients take the context as an argument**, never
from module-level state: an ambient "current organization" would reopen the leak the backend guard
closes and make two tabs in different contexts interfere.

**Remembered context** (`ContextStorage.js`): `localStorage` key
`citadel_placeholder.context.<userId>`, storing the **organization id only** (or Personal) — no
name, role or body, so a stale value is cheap and discloses nothing; every access is wrapped in
`try`/`catch`, and it is **not** cleared on logout. `entryResolution.js` applies it **at the entry
point only** (an empty or root hash, after the session's org list loaded; an explicit URL always
wins) and **forgets a stale id** — one not in the loaded list — without any request about it;
`trackVisit` remembers the context of each visited context-aware page. The `userId` comes from the
`status.json` answer, forwarded by `AuthStatus` as `AuthEvents.emit(loggedIn, isAdmin, pending,
userId)` (event detail `{ loggedIn, isAdmin, pending, userId }`; `userId` is `null` unless logged
in).

## Permissions (`utils/permissions/orgPermissions.js`)

`can(role, action)` mirrors the backend `@MinOrgRole` matrix: `ACTIONS.WRITE` needs `user`;
`RENAME_ORGANIZATION`, `DELETE` and `MANAGE_LISTS` need `admin` (`owner` ranks above both). It
**fails closed**: a `null`/unknown role (e.g. still loading) or an unknown action answers `false`,
so the UI renders no control rather than an optimistic one.

## Provider, hooks and controllers (`components/common/ownerContext/`)

`App.jsx` keeps the resolved route in state (`AppController.getRoute()`, updated on
`hashchange`) and mounts `OwnerContextProvider route={route}` around the page. The provider value
(`useOwnerContext()`) carries `context`, `page`, `userId`, `orgs`, `orgsLoaded`, `orgsError`,
`refreshOrgs`, `role` and `refreshRole`:

- **`role`** is `owner` in Personal, the listed organization's `role` otherwise, and `null` while
  the list loads or when the organization is not listed. There is no separate role request:
  `refreshRole` is the org-list refetch. `useCan(action)` is `can(role, action)` for the active
  context.
- **One org-list load per session** (`OrgListController`): `GET /orgs.json`
  (`client/resources/OrganizationsClient.js`) on the first logged-in `AuthEvents` event of a user, never on
  navigation; a logout clears the list; a failed load sets `orgsError`; late answers from a
  previous session are ignored. Entry resolution runs after each session's first load. An empty
  list is a valid result, not an error.
- **Role refresh on `403`**: `ApiClient` emits `permission:forbidden`
  (`client/events/PermissionEvents.js`) on every `403` before throwing; `forbiddenRefreshEffect`
  refetches the list once per burst (an in-flight flag drops events arriving during a refresh), so
  a page with five forbidden requests triggers one refetch. The `403` **is** the signal: nothing
  polls or pushes. A demoted admin therefore still sees a control until one click answers `403`,
  then the role updates and the control disappears.

`OrganizationsClient` covers list, create (`POST /orgs.json { name }`), show
(`GET /orgs/:orgId.json`) and rename (`PATCH /orgs/:orgId.json { name }`); callers pass the `orgId`
of the validated active context.

## Pages (`components/resources/organizations/pages/`)

| Route | Page key | Page |
|---|---|---|
| `#/orgs/new` | `org-new` | `OrganizationNew`: a name form. Creating refreshes the org list, then navigates to the new organization's overview |
| `#/orgs/:orgId` | `org-overview` | `OrganizationOverview`: fetched on every visit; shows the name, the user's role, and a **Rename** link only when `useCan(ACTIONS.RENAME_ORGANIZATION)` is true (`admin` or `owner`) |
| `#/orgs/:orgId/edit` | `org-edit` | `OrganizationEdit`: prefilled from a fetch; saving goes back to the overview |

- `OrganizationEdit` renders **nothing** while the role is unknown (`null`) and `PermissionDenied`
  for a role that may not rename. A `403` on save shows `PERMISSION_DENIED_MESSAGE` inline (the
  `403` also triggers the role refresh above, so a role drop is picked up).
- A `404` on load or save renders `<NotFound orgId={orgId} />`.
- **After-write rule:** create and rename share `OrganizationFormController`. It validates the name,
  toggles `pending`, and on success runs `refreshOrgs()` **before** navigating to
  `landingFor(organizationContext(org.id))`, so the switcher and `role` reflect the write (refetch
  rather than patch local state: the list is small). A failure shows the backend message; a
  session-expired rejection (`isSessionExpired`) only resets `pending` (no error, no navigation),
  and the unsaved input is lost.
- **Name validation:** `validateOrganizationName(name, field = 'name')` in
  `utils/validation/fieldValidators.js` returns `Name is required` for a blank
  trimmed name and `Name must be at most 255 characters` past `MAX_ORGANIZATION_NAME_LENGTH = 255`
  **code points** (an emoji counts once). Control characters and anything else are left to the
  backend `400`, which stays authoritative.
- Names are always rendered as React text, never as HTML (no `dangerouslySetInnerHTML`): a name
  containing `<script>` is shown literally.

## Context switcher (`components/common/header/contextSwitcher/`)

`HeaderHelper` renders `<ContextSwitcher loggedIn pending />` first in the left `Nav`, after the
brand and before the auth links. It is a `NavDropdown` with `id="context-switcher"`, hidden while
logged out or pending approval.

- Entries, in order: **Personal**, the caller's organizations from `useOwnerContext().orgs`, then
  **+ Create organization** (`#/orgs/new`), whatever the number of organizations. The active entry
  is checked; the role is not shown.
- Long names are truncated (`text-truncate`) with the full text in `title`. The toggle title is the
  active organization's name **from the list**, or the neutral `Organization` (`NEUTRAL_TITLE`)
  when it is not listed, never a name read from storage.
- When `/orgs.json` fails, it shows the inline `Could not load organizations`
  (`ORGS_ERROR_MESSAGE`); Personal and Create stay usable and the rest of the app keeps working.
- Picking an entry (`ContextSwitcherController.pick`) stores it in `ContextStorage`
  (`rememberOrganization` / `rememberPersonal`) **before** navigating to
  `switchTargetFor(currentHash)`: the equivalent section's list when the current page is under a
  `SECTIONS_CONTEXT` prefix (segment-boundary match, query string ignored), otherwise the picked
  context's landing. Each item's `href` uses the same target as its click.

## Not found and permission denied

- `common/notFound/NotFound.jsx` is **one view** for a malformed id (resolved without a request) and
  for a backend `404`, so it never reveals whether an organization exists. It offers **Go to
  Personal** (`#/`) and, in an effect, calls `forgetStaleContext(userId, orgId)`, which forgets the
  id when it is the user's remembered context.
- `common/PermissionDenied.jsx` exports `PERMISSION_DENIED_MESSAGE` ("You don't have permission to
  do this") and the default view shown in place of a page the role cannot use. Gating with `can()`
  is UX only; the backend enforces it.

## Remount on context change

`AppHelper.render(route)` takes the whole route and wraps the page in
`<Fragment key={contextKey(route.context)}>` (`personal` or `org-<id>`). Switching from one
organization to another therefore remounts the page with fresh state and a fresh fetch: no stale
organization name and no stuck Not-found. Unknown page keys still fall back to home.

## What the frontend does not do

It does not enforce permissions, parse `:orgId` for security or validate names authoritatively
(the backend does all three); it caches no organization data beyond the org list; it does not
poll for role changes; it does not coordinate tabs. Two tabs in different contexts both work, but
an organization created or renamed in one tab shows up in the other only after its org list is
refetched or the page reloads; `ContextStorage` holds a single id per user (the last one used).
