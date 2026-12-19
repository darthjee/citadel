# Architecture — Backend — Guards

Part of [Architecture — Backend](../backend.md).

## Origin Guard (CSRF)

`core/origin/origin.guard.ts` is the **first** global `APP_GUARD` in `AppModule`, registered ahead of
`JwtGuard`, so a forged cross-site request to an authenticated route gets `403` rather than
`401`. It checks only `POST`/`PUT`/`PATCH`/`DELETE`, deciding from the `Sec-Fetch-Site` and
`Origin` headers, and trusts exactly the origins resolved by `buildCorsOptions`
(`core/origin/cors-config.ts`). Requests with neither header (non-browser clients, supertest e2e
specs) pass. See [`security/csrf.md`](../security/csrf.md) for the decision table and rationale.

## Health probes

`health/health.controller.ts` exposes two public, `never`-cached probes:

| Route | Purpose | Success | Failure |
|---|---|---|---|
| `GET /health.json` | liveness — the process is up; touches no dependency | `200 { "status": "ok" }` | — |
| `GET /ready.json` | readiness — dependencies are reachable | `200 { "status": "ok", "checks": { "database": "up" } }` | `503 { "status": "error", "checks": { "database": "down" } }` |

The readiness logic lives in `health/health.service.ts` (`HealthService#checkReadiness`), which
runs `SELECT 1` through the injected TypeORM `DataSource`. Only the database is checked — SMTP
is deliberately not. The body never carries error messages, hosts or stack
traces; a failed check is logged through `LoggerService` instead. The `503` is set on the
response (`@Res({ passthrough: true })`) rather than thrown, so `HttpExceptionFilter` does not
reshape it into the standard error body.

## JWT Guard

`core/access/jwt.guard.ts` is registered as a global `APP_GUARD` in `AppModule`, so every route requires
a valid access token by default. Routes that must stay reachable without one (`/health.json`,
`/ready.json`, and the Auth module's own `login.json`/`register.json`/`refresh.json`/`logoff.json`) opt out with
`@Public()`. `JwtModule` itself is registered with `{ global: true }` in `AppModule` — without
that, only modules that import `JwtModule` directly (not just `AuthModule`) can inject
`JwtService`, which broke `AuthService`'s constructor resolution the first time this was wired up.

## Admin Guard

`core/access/admin.guard.ts` is another global `APP_GUARD`, registered in `AppModule` after
`JwtGuard` and `OwnerContextGuard` (`APP_GUARD`s run in registration order, and `AdminGuard` depends on `request.user`
already being populated by `JwtGuard`). It is a no-op unless the route (or controller) is
annotated `@AdminOnly()` (`core/access/admin-only.decorator.ts`), in which case it requires
`request.user.isAdmin === true`, throwing `403 Forbidden` otherwise — it never re-verifies the
JWT itself. See `docs/agents/modules/auth/admin-authorization.md` for the `isAdmin`
claim/provisioning details.

## Owner context

Domain data may be owned by a user or by an organization. `core/owner/owner-context.guard.ts`
(`OwnerContextGuard`) is the one place that resolves a request's owner and enforces the caller's
organization role. The full mechanism (check order, decorators, owner filters, roles matrix,
ownership model for modules, tests) is in [Owner context](../owner-context.md).

- **Chain.** Global `APP_GUARD`s run in registration order: `OriginGuard` -> `JwtGuard` ->
  `OwnerContextGuard` -> `AdminGuard`. `OwnerContextGuard` needs `request.user`, so it stays right
  after `JwtGuard` (`tests/app.module.spec.ts` asserts the order). It is a no-op on routes
  without `@OwnerScoped()`.
- **Contract.** Every resolution failure (no user, malformed `:orgId`, unknown, foreign or
  non-member organization, **global admins included**) is the uniform 404; a role below
  `@MinOrgRole` is the uniform 403, always checked after the 404, so organizations cannot be
  enumerated. The role is re-read through the port on every request; the personal context counts
  as `owner`.
- **Decorators.** `@OwnerScopedController(path)` mounts the controller under `<path>` and
  `orgs/:orgId/<path>`, marks it `@OwnerScoped()`, sets `@CachePolicy(CacheClass.UserScoped)` and
  declares `InvalidatesOwner()`. Handlers read the owner with `@CurrentOwner()`, declare
  `@MinOrgRole(role)` on every write, take bodies only through `@StrictBody()` and filter only
  through `ownerWhere()` / `ownerSqlWhere()`.
- **Port.** `core/` never imports `auth/`: the guard depends on the `ORGANIZATION_MEMBERSHIP_LOOKUP`
  port (`core/owner/organization-membership-lookup.ts`). `AuthModule` binds it to `OrganizationService`
  (`useExisting`, one shared instance) and exports it; `AppModule` imports `AuthModule`, so the
  global guard resolves real roles. See
  [Organizations — The port binding](../../modules/auth/organizations/service.md#the-port-binding).
- **Worked example.** The [Todo module](../../modules/todo.md) (`src/todo/`) is a live owner-scoped
  module using every piece above; copy it as the template for a new one, or remove it with its
  checklist.
