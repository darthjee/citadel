# Auth — Organizations

Optional organization ownership: a group of users that can own domain data instead of a single
user. Part of the [Auth module](../auth.md): the concept is general (any module may reuse it), so
it lives next to the user entity, not inside a domain module.

The owner-context mechanism that owner-scoped modules build on (`OwnerContextGuard`,
`@OwnerScopedController`, `@MinOrgRole`, `ownerWhere()`, the roles matrix) is described in
[Owner context](../../architecture/owner-context.md), summarised in
[Backend architecture](../../architecture/backend.md#owner-context). The
[Todo module](../todo.md) is the worked example of a user-or-organization-owned module built on it.
Security rules: [Security — Owner-scoped data](../../architecture/security/owner-scoped-data.md).
Routes: [routes/orgs.md](../../backend/routes/orgs.md).

## Design principles

- **Two entities, no owner column.** `Organization` (a name and timestamps) and
  `OrganizationMembership` (user, organization and **role**). Ownership lives only in the
  membership role, so the organization row cannot contradict it.
- **Exactly one owner per organization**, its creator. Not a database constraint: it holds because
  `OrganizationService#create` is the only code that writes memberships, and it writes exactly one
  `owner` row in the same transaction as the organization.
- **Organizations are optional.** Registration creates none; zero organizations is the **normal**
  state, not a degenerate one (tests and fixtures should treat it as the default). A user creates
  one explicitly with `POST /orgs.json` (the switcher's **+ Create organization**).
- **The active context lives in the URL.** Personal: backend `/<module>/...`, UI `#/<module>/...`.
  An organization: backend `/orgs/:orgId/<module>/...`, UI `#/orgs/:orgId/<module>/...`. Several
  tabs can therefore work in different contexts at once, and links are shareable.
- **One ownership kind per module**: user-owned, or user-or-organization-owned (see
  [the ownership model](../../architecture/owner-context.md#ownership-model-for-modules)).
- **Roles are enforced**, not decorative, and never come from input; the global admin grants no
  organization access. See [Roles](../../architecture/owner-context.md#roles).

### What exists today

- **create** — any approved user (`POST /orgs.json`); the caller becomes `owner`;
- **rename** — `admin` or `owner` (`PATCH /orgs/:orgId.json`);
- **list** — the caller's organizations (`GET /orgs.json`);
- **read one** — `GET /orgs/:orgId.json`.

### Current limitations

- **No member management.** There is no way to join, invite, list members, leave, change a role or
  transfer ownership, so **every organization has exactly one member: its owner**, and every
  listed `role` is `owner` today.
- **No deletion.** No organization, membership or member user can be deleted (see
  [Nothing is deletable](#nothing-is-deletable)).
- **No creation cap or rate limit.** A user may create any number of organizations, as fast as the
  platform accepts requests, and `GET /orgs.json` is not paginated.
- **No moving or sharing of records** between owners, and **no authorship trail** (`created_by`).

## Terminology

| Term | Meaning |
|---|---|
| **owner** (role) | The highest membership role, `OrganizationMembership.role = 'owner'` (`OrgRole`) |
| **owner** (of a record) | The user or organization a domain record belongs to: its `user_id` / `organization_id` (`OwnerContext` / `OwnerScope` in code) |
| **Personal** | A **context label**: the JWT user working on their own data. Not an organization, not a flag, not a row, not a fourth role (its effective role is `owner`) |
| **membership** | Short for `OrganizationMembership` |
| **global admin** | `User.isAdmin`, a platform flag. Grants **no** organization access |

The two "owners" are unrelated: an organization's records are owned by the organization, not by
the member holding the `owner` role, and an organization record has `user_id` `NULL` even though a
member created it.

Terms that do **not** exist: `OrganizationOwner`, `OrganizationInvite`, `OrganizationSettings`
(no such entities); `owner_id`, `created_by`, `slug`, `member_count`, `is_personal` (no such
columns); a personal organization; an owner-only action.

## Tables

Created by `database/migrations/20261107120015-auth-create-organizations.ts` (runs after
`20261019120014`, and after the users migration its foreign key needs; `down()` drops the
memberships table, then the organizations table). The `auth_` prefix follows the module's table
ownership.

| Table | Entity | Columns |
|---|---|---|
| `auth_organizations` | `entities/organization.entity.ts` (`Organization`) | `id`, `name` (`varchar(255)`, **not unique**, not indexed), `created_at`, `updated_at` |
| `auth_organization_memberships` | `entities/organization-membership.entity.ts` (`OrganizationMembership`) | `id`, `organization_id`, `user_id`, `role` (`varchar(16)`: `user` / `admin` / `owner`, no default), `created_at`, `updated_at` |

Constraints on `auth_organization_memberships`:

- unique index `idx_auth_organization_memberships_organization_id_user_id` on
  `(organization_id, user_id)` — at most one membership (one role) per user per organization; also
  the membership/role lookup;
- index `idx_auth_organization_memberships_user_id` — "list my organizations";
- **real** foreign keys (all three tables are owned by `auth`, unlike the module's logical user
  references): `organization_id` → `auth_organizations.id` and `user_id` → `auth_users.id`, both
  `ON DELETE RESTRICT`, never `CASCADE`. A user or organization that still has a membership cannot
  be deleted. `RESTRICT` protects rows, not tables: a migration rollback works normally.

### Invariants

| Invariant | Held by |
|---|---|
| Exactly one `owner` per organization | `OrganizationService#create` being the only membership writer — **no** partial unique index on `role = 'owner'` |
| An organization always has at least one membership | `create` writes both rows in one transaction |
| One membership per user per organization | The unique `(organization_id, user_id)` index |
| The role is never taken from input | `create` hard-codes `owner`; nothing else writes a role |

"Exactly one owner" is the fragile one: nothing in the schema catches a mistake, so any future
membership writer (invite, join, transfer, role change) must preserve it inside its own
transaction.

### What the tables deliberately do not have

No owner column (it would duplicate the membership role and could disagree with it), no
`created_by`, no `slug` (routes address by `id`), no description or settings, no status,
`archived_at` or `deleted_at` (no lifecycle), no `member_count`, no unique or index on `name`
(duplicates are legal and nothing looks an organization up by name), no `is_personal`.

### Logical references from owner-scoped modules

A user-or-organization-owned module references `auth_organizations.id` **logically** (no FK), from
its owner-root table: `todo_lists.organization_id`, next to `user_id`, with a CHECK that exactly one
is set. See [Owner context — Ownership model](../../architecture/owner-context.md#ownership-model-for-modules)
and [Todo — Ownership](../todo.md#ownership). Such modules add a column, never an
organization-related entity.

## `OrganizationService`

`auth/organization.service.ts`, exported by `AuthModule`. It is the **only** writer of
memberships; other modules read memberships only through it, never by querying the tables.

| Method | Behaviour |
|---|---|
| `create(userId, name)` | Writes the organization and its single `owner` membership in one `manager.transaction` (both rolled back on failure). The role is always `owner`, never taken from input; the caller always owns what they create. No cap, no dedupe |
| `listForUser(userId)` | The user's organizations with their role in each, ordered by id (empty for zero organizations), no pagination |
| `findMembership(userId, orgId)` | The membership plus its organization, or `null` for a non-member / unknown organization — no branch distinguishes the two. Used by `GET /orgs/:orgId.json` and `rename` |
| `findRole(userId, orgId)` | Implements `OrganizationMembershipLookup`: one lookup on the unique key, `null` for a non-member (same cost for an unknown organization, so ids cannot be enumerated) |
| `rename(userId, orgId, name)` | Uniform 404 (`ownerNotFound()`) for a non-member, then uniform 403 (`orgRoleForbidden()`) below `admin`; last write wins among admins/owners |

- **Transactions.** Only `create` spans two rows: a membership insert outside the transaction could
  leave an organization with no member, unreachable by anyone. `rename` is a single-row update.
- **Where the rename role check lives.** The organization routes are not owner-scoped (they *are*
  the organization), so `@MinOrgRole` does not apply; `rename` checks the role itself, membership
  first, with the same `hasMinRole()` / `orgRoleForbidden()` the guard uses, so the 403 is
  identical. This is the template for the organization surface only: routes **under** an
  organization use `@OwnerScopedController` and `@MinOrgRole`, never a copy of this check.
- No global-admin bypass (`User.isAdmin` grants no organization access), no caching between
  requests, and names are never logged.

### The port binding

`AuthModule` provides Core's `ORGANIZATION_MEMBERSHIP_LOOKUP` port with
`{ provide: ORGANIZATION_MEMBERSHIP_LOOKUP, useExisting: OrganizationService }` and exports it
together with `OrganizationService`. `useExisting` keeps **one** service instance shared by the
controller and the global `OwnerContextGuard` (declared in `AppModule`), which resolves real roles
through it; `core/` still never imports `auth/`. A `useFactory` or a second provider entry would
silently build a second instance, so the guard and the controller could disagree as soon as the
service held any state.

### Response

`organization-response.ts` (`serializeOrganization`) is an **allowlist**: exactly
`{ id, name, role, created_at, updated_at }` on all four routes, the list being a bare array of
that shape (no envelope, no pagination metadata). A new entity column is private until it is added
there explicitly.

- **`role` is the caller's** role in that organization, not "the owner's role": the same URL
  returns different bodies to different callers, which is why the GETs can never be `public`.
- **Never in a response:** member lists or counts, the owner's identity, any other user's id,
  membership ids, `isAdmin`. A member list, if ever needed, belongs in a dedicated endpoint, not a
  nested field, or the four routes become an enumeration surface.

## Routes (`OrganizationController`)

`auth/organization.controller.ts` — thin, no path prefix, JWT-protected, not owner-scoped. Full
contract (bodies, `:orgId` parsing, check order, errors): [routes/orgs.md](../../backend/routes/orgs.md).

| Route | Who | Cache class | Invalidates | Response |
|---|---|---|---|---|
| `GET /orgs.json` | any approved user (own list) | `user-scoped` | — | `200 [organization]`, ordered by id |
| `POST /orgs.json` | any approved user | `never` | `/orgs.json` | `201 organization` with `role: "owner"` |
| `GET /orgs/:orgId.json` | any member | `user-scoped` | — | `200 organization` |
| `PATCH /orgs/:orgId.json` | `admin` or `owner` | `never` | `/orgs.json`, `/orgs/<id>.json` | `200 organization` |

- **Name rules** (`dto/organization-name.dto.ts`, `OrganizationNameDto`, the only body field):
  trimmed, non-empty, at most 255 **code points** (`MaxCodePoints`, `core/string-validators.ts`),
  no Unicode control characters (`Cc`). Other Unicode (accents, emoji, CJK) is allowed; names are
  not unique.
- **Cache:** the GETs are cached per caller by the proxy; the writes are never stored and, on
  success, send `X-Cache-Invalidate` (`organization-invalidation.ts`; never `/orgs`, whose
  recursive clear would wipe every organization's tree). Any future membership or role write must
  use `organizationMembershipInvalidation`. Navi warms nothing. See
  [API Caching](../../architecture/caching.md#owner-scoped-and-organization-routes).

## Frontend

The frontend resolves the owner context from the URL, remembers it per user, gates controls by
role and wires it to React. On top of it sit the organization pages, the header context switcher,
the shared Not-found and permission-denied views and the context-keyed remount. Modules register
their context-aware routes once and work in both contexts with no organization-specific code.
Base: `frontend/assets/js/`.

### Routing (`utils/routing/`)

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

### Owner context (`utils/context/`)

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

### Permissions (`utils/permissions/orgPermissions.js`)

`can(role, action)` mirrors the backend `@MinOrgRole` matrix: `ACTIONS.WRITE` needs `user`;
`RENAME_ORGANIZATION`, `DELETE` and `MANAGE_LISTS` need `admin` (`owner` ranks above both). It
**fails closed**: a `null`/unknown role (e.g. still loading) or an unknown action answers `false`,
so the UI renders no control rather than an optimistic one.

### Provider, hooks and controllers (`components/common/ownerContext/`)

`App.jsx` keeps the resolved route in state (`AppController.getRoute()`, updated on
`hashchange`) and mounts `OwnerContextProvider route={route}` around the page. The provider value
(`useOwnerContext()`) carries `context`, `page`, `userId`, `orgs`, `orgsLoaded`, `orgsError`,
`refreshOrgs`, `role` and `refreshRole`:

- **`role`** is `owner` in Personal, the listed organization's `role` otherwise, and `null` while
  the list loads or when the organization is not listed. There is no separate role request:
  `refreshRole` is the org-list refetch. `useCan(action)` is `can(role, action)` for the active
  context.
- **One org-list load per session** (`OrgListController`): `GET /orgs.json`
  (`client/OrganizationsClient.js`) on the first logged-in `AuthEvents` event of a user, never on
  navigation; a logout clears the list; a failed load sets `orgsError`; late answers from a
  previous session are ignored. Entry resolution runs after each session's first load. An empty
  list is a valid result, not an error.
- **Role refresh on `403`**: `ApiClient` emits `permission:forbidden`
  (`client/PermissionEvents.js`) on every `403` before throwing; `forbiddenRefreshEffect`
  refetches the list once per burst (an in-flight flag drops events arriving during a refresh), so
  a page with five forbidden requests triggers one refetch. The `403` **is** the signal: nothing
  polls or pushes. A demoted admin therefore still sees a control until one click answers `403`,
  then the role updates and the control disappears.

`OrganizationsClient` covers list, create (`POST /orgs.json { name }`), show
(`GET /orgs/:orgId.json`) and rename (`PATCH /orgs/:orgId.json { name }`); callers pass the `orgId`
of the validated active context.

### Pages (`components/resources/organizations/pages/`)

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

### Context switcher (`components/common/header/contextSwitcher/`)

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

### Not found and permission denied

- `common/notFound/NotFound.jsx` is **one view** for a malformed id (resolved without a request) and
  for a backend `404`, so it never reveals whether an organization exists. It offers **Go to
  Personal** (`#/`) and, in an effect, calls `forgetStaleContext(userId, orgId)`, which forgets the
  id when it is the user's remembered context.
- `common/PermissionDenied.jsx` exports `PERMISSION_DENIED_MESSAGE` ("You don't have permission to
  do this") and the default view shown in place of a page the role cannot use. Gating with `can()`
  is UX only; the backend enforces it.

### Remount on context change

`AppHelper.render(route)` takes the whole route and wraps the page in
`<Fragment key={contextKey(route.context)}>` (`personal` or `org-<id>`). Switching from one
organization to another therefore remounts the page with fresh state and a fresh fetch: no stale
organization name and no stuck Not-found. Unknown page keys still fall back to home.

### What the frontend does not do

It does not enforce permissions, parse `:orgId` for security or validate names authoritatively
(the backend does all three); it caches no organization data beyond the org list; it does not
poll for role changes; it does not coordinate tabs. Two tabs in different contexts both work, but
an organization created or renamed in one tab shows up in the other only after its org list is
refetched or the page reloads; `ContextStorage` holds a single id per user (the last one used).

## Edge cases

- **Zero organizations.** `GET /orgs.json` answers `200 []` (never `404` or `null`); the switcher
  shows Personal and **+ Create organization** with no error; the context is Personal.
- **User status.** `pending` and `denied` users are refused at `JwtGuard` with the same `401` body
  as any other gate rejection, so they never reach a `404` or `403` and learn nothing about
  organizations. A denied user keeps their memberships (nothing removes them); the organization's
  data stays, owned by the organization, unreachable by them.
- **Membership lost or role lowered mid-session.** The backend applies it on the next request
  (uniform `404`, or `403` for a lower role). A cached `GET /orgs.json` or the frontend's list may
  still name the organization or the old role until invalidated or refreshed by a `403`: UX lag,
  never a data leak, since every request is re-authorized.
- **Stale remembered context** (membership lost, hand-edited storage, `localStorage` throwing):
  dropped at entry because it is not in the loaded list, or ignored by the `try`/`catch`; another
  account on the same browser uses a different key.
- **Malformed `:orgId`** (`0`, `007`, `abc`, `1e3`, `1.5`, `2147483648`): uniform `404` on the
  backend; `not-found` without a request on the frontend. `2147483647` is accepted by both.
- **Foreign or unknown organization**, or a non-member global admin: the identical uniform `404`.
- **Duplicate names** are legal (same user or different users, on create or rename): a name is a
  label, not an identifier, so two switcher entries may read identically.
- **Concurrent renames:** last write wins (no locking, version column or `If-Match`); both callers
  get `200`. **Concurrent creates** with the same name create two organizations.
- **Name boundaries:** `""` and `"   "` → `400`; `"  Acme  "` is stored as `Acme`; 255 code points
  pass and 256 fail, including 255 emoji (510 UTF-16 units) which **pass**; a `Cc` character
  (e.g. `\u0007`) → `400`; `<script>…</script>` is stored and rendered literally.

### Nothing is deletable

No organization row can be deleted (`ON DELETE RESTRICT` while its `owner` membership exists, and
no code removes memberships); no user who belongs to an organization can be deleted; there is no
endpoint or service method to delete a membership or close an organization. Because owner-scoped
modules reference organizations logically (no FK), deleting an organization would not cascade or
be blocked by those modules' rows; any future closing must decide what happens to that data
first.

## Testing

- Unit: `auth/tests/organization.service.spec.ts`, `organization-name.dto.spec.ts`,
  `organization-response.spec.ts`, `organization-invalidation.spec.ts`,
  `core/tests/string-validators.spec.ts`.
- E2e (in-memory repos, `auth/tests/support/in-memory-organization-repos.ts` with a fake
  transaction manager): `organization.controller.{create,read,rename,not-found}.e2e-spec.ts` and
  `owner-scoped.e2e-spec.ts` (the guard over the real service, using the test-only
  `WidgetsTestController`; `buildAuthTestApp({ ownerContextGuard: true })`).
- Migration: `database/tests/auth-create-organizations-migration.spec.ts` (fake query runner).
- MySQL (`yarn test:integration`): `auth/tests/integration/organization.service.integration-spec.ts`
  proves what the in-memory repos cannot — the transaction and its rollback, the unique index and
  `ON DELETE RESTRICT`.
- Coverage: `OrganizationController` is in `KNOWN_CONTROLLERS`
  (`core/tests/support/route-discovery.ts`), so the cache-policy and cache-invalidation coverage
  specs check it. The owner-scoped coverage specs and the per-status failure-mode table are in
  [Owner context — Tests](../../architecture/owner-context.md#tests).
- Frontend (Jasmine, `frontend/specs/`): `utils/routing/` (resolver order, malformed-id guard,
  `extractContextParams`, sections, hash query), `utils/context/`, `utils/permissions/`,
  `client/OrganizationsClientSpec.js`, `client/PermissionEventsSpec.js`,
  `components/common/ownerContext/`, `components/resources/organizations/pages/` (controllers,
  helpers and `OrganizationPagesSpec.js` with the shared `specs/support/roleGatedPageExamples.js`),
  `components/common/header/contextSwitcher/`, `components/common/notFound/`,
  `components/common/PermissionDeniedSpec.js`, `utils/validation/fieldValidatorsSpec.js` and the
  page keys and remount in `components/helpers/AppHelperSpec.js`.

Rules the tests must keep encoding:

- **Code points, not UTF-16 units.** `'a'.repeat(255)` passes under both rules and proves nothing;
  include an astral-character case (255 emoji accepted, 256 rejected) on both backend and frontend.
- **Check order on rename:** an invalid body with an unknown `:orgId` answers `400`; a valid body
  with an unknown `:orgId` answers `404`, never `403`.
- **Uniformity:** the non-member, unknown, malformed and non-member-global-admin `404`s are
  byte-identical (apart from `timestamp`).
- **Exact response shape:** assert the five fields, so an accidental `members` (or any new column)
  fails immediately.
- **Zero organizations is the default fixture**; `POST /orgs.json` twice creates two
  organizations; the list is ordered by id.
