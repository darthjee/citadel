# Documentation Index

Fast, link-only table of contents for `docs/agents/`. Fetch this first to decide what to open.
For a short abstract of each doc's content, see [summary.md](summary.md) instead.

## Architecture

- [Folder Structure](folder-structure.md)
- [Flow](flow.md)
- [Architecture](architecture.md)
- [Backend architecture](architecture/backend.md)
  - [Stack](architecture/backend/stack.md)
  - [Source layout](architecture/backend/source-layout.md)
  - [Owned tables](architecture/backend/owned-tables.md)
  - [Build and data source](architecture/backend/build-and-data-source.md)
  - [Guards](architecture/backend/guards.md)
  - [Error responses](architecture/backend/error-responses.md)
  - [Validation and route ids](architecture/backend/validation-and-route-ids.md)
  - [Testing](architecture/backend/testing.md)
- [API Caching](architecture/caching.md)
- [Owner Context](architecture/owner-context.md)
- [Modules](modules/)
  - [Auth](modules/auth.md)
    - [Routes](modules/auth/routes.md)
    - [Admin user routes](modules/auth/admin-user-routes.md)
    - [Entities](modules/auth/entities.md)
    - [JWT/refresh-token flow](modules/auth/jwt-refresh-flow.md)
    - [Session-lookup gate](modules/auth/session-lookup-gate.md)
    - [Device authorization](modules/auth/device-authorization.md)
    - [Admin authorization](modules/auth/admin-authorization.md)
    - [Events](modules/auth/events.md)
    - [Testing](modules/auth/testing.md)
    - [User approval](modules/auth/user-approval.md)
    - [Organizations](modules/auth/organizations.md)
      - [Model and roles](modules/auth/organizations/model-and-roles.md)
      - [Tables](modules/auth/organizations/tables.md)
      - [OrganizationService](modules/auth/organizations/service.md)
      - [Routes](modules/auth/organizations/routes.md)
      - [Frontend](modules/auth/organizations/frontend.md)
      - [Edge cases](modules/auth/organizations/edge-cases.md)
      - [Testing](modules/auth/organizations/testing.md)
  - [Mail](modules/mail.md)
  - [Pidgey](modules/pidgey.md)
  - [Todo](modules/todo.md)
- [Routes](backend/routes.md)
  - [Auth routes](backend/routes/auth.md)
    - [Classic endpoints](backend/routes/auth/classic-endpoints.md)
    - [Device-authorization endpoints](backend/routes/auth/device-authorization-endpoints.md)
    - [Shared behavior](backend/routes/auth/shared-behavior.md)
    - [Access token cookie](backend/routes/auth/access-token-cookie.md)
  - [Admin routes](backend/routes/admin.md)
  - [Organization routes](backend/routes/orgs.md)
  - [Todo routes](backend/routes/todo.md)

## Conventions

- [Contributing](contributing.md)
- [Releasing](releasing.md)
- [Product Definitions](product.md)
- [Issue Enhancement](issue-enhancement.md)
- [Environment Variables](environment-variables.md)

## External tooling

- [External Tooling](external.md)
- [Cache Warmer](cache-warmer.md)

## Specs, Plans & Issues

- [Specs](specs.md)
- [Plans](plans/)
- [Issues](issues/)

## Meta

- [Summary](summary.md)
