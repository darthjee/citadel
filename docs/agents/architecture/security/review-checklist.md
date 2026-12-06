# Review checklist

For user-or-organization-owned modules and the organization routes (the `data-access` and
`security` reviewers apply it; user-owned modules keep the usual per-user checks):

| # | Rule | Where a violation would live |
|---|---|---|
| 1 | Every query is filtered through the `OwnerContext` resolved by `OwnerContextGuard` (`ownerWhere()` / `ownerSqlWhere()`); children are only looked up under their resolved root | Repository calls and raw SQL in the module's service |
| 2 | Personal queries use **only the JWT user** as owner | The service's personal branch |
| 3 | Every `/orgs/:orgId/...` route checks membership of `:orgId`: mounted with `@OwnerScopedController()` (or `@OwnerScoped()`), never hand-mounted | The controller decorator |
| 4 | No owner fields are read from input (the URL beyond `:orgId`, or the body) or written to output | The DTO (`@StrictBody()` and its fields) and the serializer |
| 5 | Unknown id, wrong context and non-member all get the **same** uniform `404` | The lookups that throw `404`: the same `ownerNotFound()` for every case |
| 6 | Every owner-scoped write declares `@MinOrgRole`; organization routes outside the mechanism check the role in the service; record-dependent rules check it in the service and **fail closed** | `@MinOrgRole` on the method or class; `OrganizationService` |
| 7 | The role never comes from input, only from the membership through `findRole()`, re-read per request | Any code reading a role from a body, query or header, or caching it |
| 8 | The non-member `404` comes before any `403` | The guard's or service's ordering |
| 9 | The `403` body is uniform | `orgRoleForbidden()` versus a hand-built error |
| 10 | There is no `isAdmin` bypass | Anything consulting `User.isAdmin` in an owner-scoped path |
