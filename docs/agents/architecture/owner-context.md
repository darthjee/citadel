# Architecture — Owner context

Domain data may be owned by a **user** (personal data) or by an **organization**. Every request to
an owner-scoped route has exactly one owner, and resolving it, checking the caller's organization
role and filtering by it happen in **one place**, so no domain module writes that logic itself.
A module that answered "who owns this request?", "may the caller be here?" and "which rows may be
returned?" on its own would duplicate a security decision, and one copy would eventually get it
subtly wrong.

Organizations themselves (tables, `OrganizationService`, the `/orgs` routes, the frontend) are
described in [Organizations](../modules/auth/organizations.md). The [Todo module](../modules/todo.md)
is the live owner-scoped module built on this mechanism. Security rules and the review checklist:
[Security — Owner-scoped data](./security/owner-scoped-data.md).

## Pieces

All in `backend/src/core/owner/`:

| Piece | File | Role |
|---|---|---|
| `OwnerContextGuard` | `owner-context.guard.ts` | Global `APP_GUARD`: resolves the owner and enforces the minimum role |
| `OwnerContext`, `OwnerScope`, `ownerRole()` | `owner-context.ts` | The resolved owner types; the caller's effective role |
| `ownerWhere()`, `ownerSqlWhere()` | `owner-context.ts` | The owner filters |
| `@OwnerScoped()`, `@OwnerScopedController(path)` | `owner-scoped.decorator.ts` | Mark a route or controller owner-scoped |
| `@CurrentOwner()` | `current-owner.decorator.ts` | Injects `request.ownerContext` into a handler |
| `@MinOrgRole(role)` | `min-org-role.decorator.ts` | A route's minimum organization role |
| `OrgRole`, `hasMinRole()`, `orgRoleForbidden()` | `org-role.ts` | The ranking and the uniform 403 |
| `ORGANIZATION_MEMBERSHIP_LOOKUP` | `organization-membership-lookup.ts` | The port the guard reads roles through |
| `parseOrgId()` | `parse-org-id.ts` | Strict `:orgId` parsing (built on `parseId()`) |

## Layering rule

**`core/` never imports `auth/`.** `core/` knows HTTP, guards, decorators, the owner-context types
and the port interfaces; it knows nothing about `Organization`, `OrganizationMembership` or `User`.
Domain modules depend on `core/` and their own entities, never on `auth/` internals.

The dependency is inverted through the `ORGANIZATION_MEMBERSHIP_LOOKUP` port, whose single method is
`findRole(userId, orgId): Promise<OrgRole | null>`. Implementations run one indexed lookup on the
unique `(organization_id, user_id)` key with no existence pre-check (same cost for an unknown
organization), never cache between requests and never bypass for the global admin. `AuthModule`
binds it to `OrganizationService` — see
[the port binding](../modules/auth/organizations/service.md#the-port-binding). The guard therefore knows an
`:orgId` integer and a role, nothing more.

## The two contexts

```ts
type OwnerContext =
  | { kind: 'user'; userId: number }
  | { kind: 'organization'; organizationId: number; role: OrgRole };

type OwnerScope =
  | { kind: 'user'; userId: number }
  | { kind: 'organization'; organizationId: number };
```

- **Personal** (`kind: 'user'`): the JWT user's own data, under `/<module>/...`. The path carries
  no user id, so another user's personal data cannot even be addressed.
- **Organization**: `/orgs/:orgId/<module>/...`, after the membership check.
- `OwnerScope` is the same union without `role`: it names only the data owner, for code that derives
  the owner from a record rather than from the request. The filters take it, and `OwnerContext` is
  assignable to it.
- **The personal context counts as `owner`** (`ownerRole()`), so neither `hasMinRole()` nor the
  frontend `can()` needs a personal branch.
- "Personal" is a context label only: not an organization, not a flag, not a row.

## Guard flow and check order

Global guards run in registration order: `OriginGuard` → `JwtGuard` → `OwnerContextGuard` →
`AdminGuard` (`tests/app.module.spec.ts` pins it). `OwnerContextGuard` needs `request.user`,
so it stays right after `JwtGuard`. On a route without `@OwnerScoped()` it is a no-op.

On an owner-scoped route, **the order is the contract**:

1. no `request.user` → uniform 404;
2. no `:orgId` → personal context `{ kind: 'user', userId }`, no lookup;
3. `parseOrgId()` fails (`0`, `007`, `abc`, `1e3`, `1.5`, above `2147483647`) → uniform 404, no
   lookup. `:orgId` is parsed from the **raw string**, so `1e3` is never coerced to `1000`;
4. `findRole()` answers `null` (unknown, foreign or non-member organization, **global admins
   included**) → uniform 404;
5. role below the route's `@MinOrgRole` → uniform 403 (`orgRoleForbidden()`);
6. `request.ownerContext` is set and the request continues.

**404 always comes before 403**: a non-member never gets a 403, so a 403 never reveals that an
organization exists, and the 403 body (`FORBIDDEN` / `Forbidden`) names neither the resource nor
the role. Reordering steps 4 and 5 would turn every owner-scoped route into an existence oracle.

Body validation runs after the guards (pipes come after guards), and record lookups after that.
For an owner-scoped route the full order is therefore **guard 404 → guard 403 → body 400 → record
404 → domain conflicts** (e.g. todo's 409). None of the 403 or 400 depends on the record id, so the
order leaks nothing about other owners' records. The organization routes themselves are not
owner-scoped and validate the body first (**400 → 404 → 403**, see
[routes/orgs.md](../backend/routes/orgs.md#check-order)); that is equally safe because the 400
depends only on the body.

## Decorators and helpers

- **`@OwnerScopedController(path)`** bundles four decisions that must not drift apart: it mounts
  the controller under `<path>` **and** `orgs/:orgId/<path>`, marks it `@OwnerScoped()`, sets
  `@CachePolicy(CacheClass.UserScoped)` and declares `InvalidatesOwner()` (a successful write clears
  the owner's `/<path>` or `/orgs/<id>/<path>` subtree). A route may narrow the cache class to
  `never`, never widen it to `public`. Never hand-mount the two prefixes.
- **`@OwnerScoped()`** is the bare marker the guard reads; prefer the controller decorator.
- **`@CurrentOwner()`** injects the resolved `OwnerContext`. A missing context throws a 500: the
  handler is not owner-scoped, which is a programming error. Never rebuild the owner from the
  request yourself.
- **`@MinOrgRole(role)`** declares the minimum role; every owner-scoped **write** must carry one,
  reads need none.
- **`@StrictBody()`** is the only way an owner-scoped handler takes a body, so unknown fields
  (including `user_id`, `organization_id`, `role`) answer 400 instead of being stripped. See
  [Body validation](./backend/validation-and-route-ids.md#body-validation).
- **`ownerWhere(scope)`** returns the TypeORM `where` fragment and **always constrains both
  columns**: `{ userId, organizationId: IsNull() }` or `{ userId: IsNull(), organizationId }`.
- **`ownerSqlWhere(scope, alias)`** is the raw-SQL counterpart, `{ sql, params }`:
  `<alias>.user_id = ? AND <alias>.organization_id IS NULL` (or the reverse), the id bound as a
  parameter. It throws on an alias that is not a plain SQL identifier.

Owner filters are **never written by hand** in a module: a hand-written filter is where the
"forgot the organization case" bug lives.

## Roles

`OrgRole` ranks `user` < `admin` < `owner`; a role allows everything a lower one allows
(`hasMinRole(role, min)`).

| Role | May |
|---|---|
| `user` | read everything in the organization, plus everyday writes |
| `admin` | also destructive and structural writes (every delete, structure changes, renaming the organization) |
| `owner` | everything `admin` may. Held by the organization's creator |

- **Reads need only membership.**
- **No action is owner-only today**: every action an `owner` can take, an `admin` can take too.
- The dividing line for a module's matrix: everyday data entry is `user`; anything destructive or
  structural is `admin`. Todo's matrix (item create/update `user`; list create/rename/delete and
  item delete `admin`) is in [Todo](../modules/todo.md#access-control).

### Where the role comes from

Only `OrganizationMembership.role`, read through `findRole()` **on every request**: never cached,
never taken from a body, query parameter or header, never defaulted. `OrganizationService#create`
writes `owner` explicitly and nothing else writes a role.

### The global admin is not an organization role

`User.isAdmin` (`AdminGuard` / `@AdminOnly()`) is a platform flag and grants **no** organization
access. A global admin who is not a member gets the same uniform 404 as anyone else; there is no
`isAdmin` bypass anywhere in the owner path. Conversely, an organization `owner` gets nothing
outside that organization.

### The three enforcement points

The same matrix is enforced three times, and the three must agree:

1. **The guard** — `@MinOrgRole()` on owner-scoped routes, compared by `OwnerContextGuard`.
2. **The service** — routes outside the owner-scoped mechanism check the role themselves with the
   same primitives (`hasMinRole()` + `orgRoleForbidden()`, so the 403 is identical), membership
   first. `OrganizationService#rename` is the one case today. Record-dependent rules a decorator
   cannot express also live in the service and **fail closed**.
3. **The frontend** — `can(role, action)` (`frontend/assets/js/utils/permissions/orgPermissions.js`)
   mirrors the matrix as `ACTIONS` and **fails closed** (`null`/unknown role or unknown action →
   `false`). It only decides what to render; hidden controls are not a security boundary.

### Role changes mid-session

The backend applies a change on the next request. The frontend holds the role from
`GET /orgs.json` until a 403: `ApiClient` emits `permission:forbidden`, and the role is refreshed
once per burst (see [Organizations — Frontend](../modules/auth/organizations/frontend.md#provider-hooks-and-controllers-componentscommonownercontext)). Until
then the UI may offer an action the backend refuses: UX lag, not a security hole.

### Adding an action

Change together:

1. the backend route: `@MinOrgRole(role)` on an owner-scoped route, or a service check
   (`hasMinRole` / `orgRoleForbidden`, membership first) otherwise;
2. the documented matrix of the module;
3. the frontend `ACTIONS` / `MIN_ROLE` in `orgPermissions.js`;
4. the gating at the control (`useCan(action)`).

Missing step 4 shows a control the API refuses; missing step 1 is a security hole.

## Ownership model for modules

A module declares **one** ownership kind and never mixes both:

- **User-owned**: each record has a logical `user_id`; the module skips this whole mechanism and
  keeps the usual per-user checks.
- **User-or-organization-owned**: built on this page.

For the second kind:

- **The owner root** carries two nullable, indexed, **logical** references, `user_id` and
  `organization_id` (no physical FK, no relation, no cross-module JOIN: the module is separate
  from `auth`), with a CHECK constraint that **exactly one** is set. The owner is written only from
  the request's `OwnerContext`, never from the body.
- **Children inherit the owner through their root** and never store a copy; they are only looked
  up under an already-resolved root (`{ id: childId, rootId }`), never by their own id alone.
- **The user reference means owner, never creator.** An organization record has `user_id` `NULL`
  even though a member created it, so a personal query is structurally unable to return it. There
  is no `created_by` column.
- Because the reference to `auth_organizations` is logical, the database will not stop an
  `organization_id` that names no organization; the application must. (No organization can be
  deleted today, so this cannot happen yet.)

In the todo module, `todo_lists` is the owner root (`chk_todo_lists_exactly_one_owner`) and
`todo_items` inherit through `list_id`. See [Todo — Ownership](../modules/todo.md#ownership).

## Adding an owner-scoped module

1. Add `user_id` / `organization_id` to the owner-root table: nullable, indexed, logical, with the
   exactly-one CHECK (added by raw `ALTER TABLE`; TypeORM's MySQL driver drops `Table#checks`).
2. Mount the controller with `@OwnerScopedController(path)`; add it to `KNOWN_CONTROLLERS`
   (`tests/support/core/discovery/route-discovery.ts`).
3. Read the owner with `@CurrentOwner()`; pass it to the service.
4. Filter **every** query through `ownerWhere()` / `ownerSqlWhere()`; resolve children under their
   root; answer every miss with `ownerNotFound()` (uniform 404); parse ids with `parseId()`.
5. Declare `@MinOrgRole()` on every write; take bodies only through `@StrictBody()`.
6. Serialize through an allowlist: never `user_id`, `organization_id` or parent ids.
7. Add the matching frontend `ACTIONS` and `ROUTES_CONTEXT` / `SECTIONS_CONTEXT` rows.

## Tests

### Coverage specs (structural)

`backend/tests/core/**/*.coverage.spec.ts` read only static decorator metadata of every controller
in `KNOWN_CONTROLLERS`, so a new route is covered the moment it is declared:

| Spec | Fails on |
|---|---|
| `min-org-role.coverage.spec.ts` | an owner-scoped write without `@MinOrgRole`, or an invalid role value |
| `owner-scoped.coverage.spec.ts` | a plain `@Body()` on an owner-scoped route; an owner-scoped route declared `public` |
| `cache-invalidation.coverage.spec.ts` | a write (owner-scoped or not) without an invalidation declaration; a membership write not using `organizationMembershipInvalidation` |
| `cache-policy.coverage.spec.ts` | any route without a cache class |

Each has fixture tests proving it flags violations, and a "> 0 owner-scoped routes" assertion that
holds while at least one owner-scoped controller (todo) exists.

### What they cannot catch

These are **semantic** failures; they pass every structural spec and are the
[review checklist's](./security/review-checklist.md) domain:

- a query missing `ownerWhere()` (only the absence of a filter is wrong);
- a role or owner field read from input (the DTO merely declares a field it should not);
- a 403 thrown before the 404;
- a 404 body that differs by case;
- a service taking a raw `organizationId` from the request;
- a cached role.

### What to assert

Owner-scoped e2e specs (see `tests/todo/org-roles.e2e-spec.ts` and the shared matrix in
`tests/todo/support/owner-matrix.ts`, and `tests/auth/organization/owner-scoped.e2e-spec.ts` for
the guard over the real service) should cover, per route:

| Case | Expected |
|---|---|
| Unknown, malformed or foreign `:orgId`; non-member; non-member global admin | identical 404 |
| Another owner's record id, or a child under another root | identical 404 |
| Member below the route's minimum role | 403, uniform body |
| Member below the minimum **with** an invalid body | 403 (guard before pipe) |
| Body carrying `user_id`, `organization_id`, `role` or any unknown field | 400 `VALIDATION_FAILED` |
| Personal context | allowed as `owner` |
| Every role at or above the minimum | success |
| Response body | exactly the allowlisted fields, no owner columns |

## What the guard does not do

- import `auth/` (it reads roles through the port);
- cache the role (it is re-read per request);
- trust a role or owner from input;
- bypass for a global admin;
- distinguish "unknown" from "not a member" (both are the uniform 404);
- filter queries (that is the module's job, through `ownerWhere()` / `ownerSqlWhere()`).
