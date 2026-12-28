# Documentation Summary

A 2-4 line abstract of each doc under `docs/agents/`, so an agent can decide whether to open the
full file before loading it. For a bare link-only table of contents instead, see
[index.md](index.md).

## Architecture

- **[Folder Structure](folder-structure.md)** — Top-level directory layout: what each top-level
  folder (`backend/`, `frontend/`, `proxy/`, `dockerfiles/`, `docs/`, etc.) is for.
- **[Flow](flow.md)** — Stub: the generic login flow (password/register/recover/device
  authorization) plus the per-caller cache rules; each derived project adds its own data flow.
- **[Architecture](architecture.md)** — Hub page splitting the architecture by concern (proxy,
  frontend, backend, modular pattern, infra) to keep agent contexts small. Read the linked area
  page relevant to your task instead of loading everything.
  - **[Backend architecture](architecture/backend.md)** — Hub for the NestJS + TypeORM + MySQL
    backend, with parts for the [stack](architecture/backend/stack.md), the annotated
    [source layout](architecture/backend/source-layout.md), the per-module
    [owned tables](architecture/backend/owned-tables.md), the
    [build and data source](architecture/backend/build-and-data-source.md), the global
    [guards](architecture/backend/guards.md) (CSRF origin, health probes, JWT, admin, owner
    context), the standard [error responses](architecture/backend/error-responses.md),
    [validation and route ids](architecture/backend/validation-and-route-ids.md) (`.json`
    routing, `@StrictBody()`, `parseId`, DI-only) and [testing](architecture/backend/testing.md)
    (unit, e2e, coverage and MySQL integration specs).
- **[Modules](modules/)** — Per-backend-module documentation (routes, entities, events), one
  file per module (`modules/auth.md`, `modules/mail.md`, `modules/pidgey.md` and `modules/todo.md` today). Read the module's page before
  extending or consuming it.
  - **[Auth](modules/auth.md)** — Hub for Citadel Placeholder's always-on login module, with parts for
    the [routes](modules/auth/routes.md), [admin user routes](modules/auth/admin-user-routes.md),
    the `auth_` [entities](modules/auth/entities.md), the
    [JWT/refresh-token flow](modules/auth/jwt-refresh-flow.md), the
    [session-lookup gate](modules/auth/session-lookup-gate.md),
    [device authorization](modules/auth/device-authorization.md),
    [admin authorization](modules/auth/admin-authorization.md), the `user.registered` and
    `password-recovery.requested` [events](modules/auth/events.md) and
    [testing](modules/auth/testing.md).
  - **[User approval](modules/auth/user-approval.md)** — Account statuses (`pending` /
    `approved` / `denied`), the optional `CITADEL_PLACEHOLDER_USER_APPROVAL_REQUIRED` flag, admin
    approve/deny, per-endpoint behavior by status and lifecycle edge cases.
  - **[Organizations](modules/auth/organizations.md)** — Hub for optional organization ownership,
    with parts for the [model and roles](modules/auth/organizations/model-and-roles.md) (design
    principles, current limitations, terminology), the
    `auth_organizations`/`auth_organization_memberships` [tables](modules/auth/organizations/tables.md)
    and their invariants (exactly one owner, held by `OrganizationService` as the only membership
    writer), the [service](modules/auth/organizations/service.md) with its port binding and
    response allowlist, the [routes](modules/auth/organizations/routes.md), the
    [frontend](modules/auth/organizations/frontend.md) context mechanism (routing, remembered
    context, switcher, `can()`), [edge cases](modules/auth/organizations/edge-cases.md) and
    [testing](modules/auth/organizations/testing.md).
  - **[Mail](modules/mail.md)** — Always-on, general-purpose transactional email sender. No HTTP
    surface; consumed via the exported `MailService`. `CITADEL_PLACEHOLDER_EMAIL_*` config read once at boot;
    disabled by default (log-and-skip). Templated sends via `sendEmailTemplate`, backed by
    filesystem templates under `mail/templates/` read once at boot. First consumer: the auth
    module's password-recovery email.
  - **[Pidgey](modules/pidgey.md)** — A second `EmailMethod` for the mail module: an HTTP client to
    the Pidgey service, selected with `CITADEL_PLACEHOLDER_EMAIL_METHOD=pidgey` and configured with
    `CITADEL_PLACEHOLDER_PIDGEY_*`. No routes or entities; failures are reported in a redacted shape.
  - **[Todo](modules/todo.md)** — Always-on, owner-scoped example module: todo lists and items owned
    by a user or an organization, under `/todo/*.json` and `/orgs/:orgId/todo/*.json`. The worked
    example of the owner-context mechanism (uniform 404/403, `@MinOrgRole`, owner-subtree cache
    invalidation, 409 `LIST_HAS_ITEMS`), with a removal checklist for derived projects.
- **[Owner Context](architecture/owner-context.md)** — The cross-cutting mechanism for data owned
  by a user or an organization: `OwnerContextGuard` and its 404-before-403 check order, the
  decorators (`@OwnerScopedController`, `@CurrentOwner`, `@MinOrgRole`) and owner filters, the
  `user`/`admin`/`owner` roles and their three enforcement points, the owner-root ownership model,
  a checklist for a new owner-scoped module, and the coverage specs and assertions that test it.
- **[Routes](backend/routes.md)** — Per-endpoint backend route reference, one file per domain
  under `backend/routes/` ([auth.md](backend/routes/auth.md),
  [admin.md](backend/routes/admin.md), [orgs.md](backend/routes/orgs.md) and
  [todo.md](backend/routes/todo.md)), complementing the entity/event-focused `modules/` pages.
  - **[Auth routes](backend/routes/auth.md)** — Hub for `/auth/*.json`: controllers/services
    intro and source-file map, with parts for the
    [classic endpoints](backend/routes/auth/classic-endpoints.md),
    [device-authorization endpoints](backend/routes/auth/device-authorization-endpoints.md),
    [shared behavior](backend/routes/auth/shared-behavior.md) (gate `401`, error codes, cache
    policy) and the [access-token cookie](backend/routes/auth/access-token-cookie.md).
  - **[Organization routes](backend/routes/orgs.md)** — `GET`/`POST /orgs.json` and
    `GET`/`PATCH /orgs/:orgId.json`: the five-field organization item, the name rules, strict
    `:orgId` parsing, the `400 → 404 → 403` rename order, uniform errors and cache classes.

## Conventions

- **[Contributing](contributing.md)** — Commit guidelines (atomic, no unrelated changes,
  separate refactors), PR standards (descriptive summary, description files when needed) and
  the 300-line ceiling for agent docs, with how to split a larger one.
- **[Releasing](releasing.md)** — Runbook for `scripts/release.sh` (bump, release PR, CI waits,
  squash merge, tag that deploys), releasing by hand and recovering a run that stopped halfway.
- **[Product Definitions](product.md)** — Template-level decisions (login/session, admin
  tooling, mail, env-driven config, user-or-organization ownership) plus empty sections for the
  derived project's entities, roles and editing rules. Read it before planning any issue that introduces new
  entities.
- **[Issue Enhancement](issue-enhancement.md)** — Checklist of concerns (`/enhance-issue` uses
  this) for fleshing out a vague issue idea before it reaches the `Created` stage.
- **[Environment Variables](environment-variables.md)** — Every env var Citadel Placeholder's production
  deployment needs: backend runtime (Render), the cache warmer, and CircleCI deploy-pipeline
  secrets — with each one marked as actually consumed by code or still reserved. Update it
  whenever a "reserved" var gets wired up or a new one is added.

## API caching

- **[API Caching](architecture/caching.md)** — Single source of truth for API caching: Tent
  stores a 2xx `*.json` response only when it carries `X-Cache-Allow`, keyed per caller by the
  access token; every route declares a `public`/`user-scoped`/`never` class with
  `@CachePolicy()` (enforced by a spec), which drives the cache headers and `Cache-Control`; 10s
  stale-while-revalidate; every write declares its invalidation (`X-Cache-Invalidate`, enforced
  by a spec); garbage collection and known limits; only `public` GET endpoints may be warmed by
  Navi.

## External tooling

- **[External Tooling](external.md)** — Hub linking the full usage guides for the project-agnostic
  tools the project depends on: Tent (proxy), Navi (cache warmer), and navi-hey-client (Navi's
  CLI/library). Read the linked guide before making changes involving that tool.
- **[Cache Warmer](cache-warmer.md)** — How Citadel Placeholder uses Navi to warm the Tent proxy cache after
  each production release; used by the `cache` agent. Given Citadel Placeholder's multi-tenant model, most
  endpoints are excluded from warming by default, `user-scoped` ones included.

## Specs, Plans & Issues

- **[Specs](specs.md)** — Permanent hub for feature specs: temporary, agreed definitions of a
  multi-issue feature (one folder per feature under `specs/`) that its sub-issues build against,
  then fold into the permanent docs. Lists the active and completed specs; read it to find the
  source of truth for an in-progress feature.
- **[Plans](plans/)** — Implementation plans for ongoing or upcoming features, one directory per
  issue (`<issue_id>_<topic>/`).
- **[Issues](issues/)** — Detailed specs for open issues, one file per issue
  (`<issue_id>_<issue_name>.md`).
