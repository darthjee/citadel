# Auth — Organizations

Optional organization ownership: a group of users that can own domain data instead of a single
user. Part of the [Auth module](../auth.md): the concept is general (any module may reuse it), so
it lives next to the user entity, not inside a domain module.

The owner-context mechanism that owner-scoped modules build on (`OwnerContextGuard`,
`@OwnerScopedController`, `@MinOrgRole`, `ownerWhere()`, the roles matrix) is described in
[Owner context](../../architecture/owner-context.md), summarised in
[Backend architecture](../../architecture/backend/guards.md#owner-context). The
[Todo module](../todo.md) is the worked example of a user-or-organization-owned module built on it.
Security rules: [Security — Owner-scoped data](../../architecture/security/owner-scoped-data.md).
Routes: [routes/orgs.md](../../backend/routes/orgs.md).

## Parts

- **[Model and roles](organizations/model-and-roles.md)** — Design principles (two entities, exactly one owner, optional organizations, context in the URL, enforced roles), what exists today, current limitations and the terminology table.
- **[Tables](organizations/tables.md)** — The `auth_organizations`/`auth_organization_memberships` tables and their migration, invariants, what the tables deliberately do not have and the logical references from owner-scoped modules.
- **[`OrganizationService`](organizations/service.md)** — The only membership writer and its methods, the port binding to the owner-context guard and the response allowlist.
- **[Routes](organizations/routes.md)** — The four `OrganizationController` routes with roles, cache classes and invalidation, the name rules and the cache notes.
- **[Frontend](organizations/frontend.md)** — Routing, remembered owner context, `can()` permissions, provider and hooks, organization pages, the header context switcher, Not-found/permission-denied views, the context-keyed remount and what the frontend does not do.
- **[Edge cases](organizations/edge-cases.md)** — Zero organizations, user status, lost membership or lowered role, stale remembered context, malformed or foreign `:orgId`, duplicate names, concurrent renames, name boundaries and why nothing is deletable.
- **[Testing](organizations/testing.md)** — Unit, e2e, migration, MySQL integration, coverage and frontend specs, plus the rules the tests must keep encoding.
