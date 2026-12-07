# Architecture — Backend

NestJS + TypeORM + MySQL. See [Modular Pattern](./modular-pattern.md) for the cross-cutting rules (module classification,
lazy loading, inter-module communication, database strategy) any module — this one or a future
one — must follow. See `docs/agents/modules/auth.md` for the Auth module itself.

## Stack

- NestJS (Express platform adapter) + TypeScript, strict mode, ES Modules
  (`"module": "NodeNext"`, `.js` extensions required on every relative import path, per
  Node's ESM resolution rules)
- TypeORM (entity/repository ORM + CLI migrations) + MySQL 9.3 (the `mysql:9.3.0` image used in
  dev, tests and CI), connection pool capped at
  `poolSize: 5` (a small pool keeps the database connection count low)
- Jest + `@swc/jest` (transform) + `supertest` (e2e HTTP assertions) + `@nestjs/testing`
- ESLint (flat config, `typescript-eslint` + the same `complexity`/`jsdoc`/`import`/
  `sort-class-members` plugins used project-wide)
- Yarn (package manager)

## Layout

```
backend/src/
├── main.ts                    # boots the app: cookie-parser, global ValidationPipe, PORT
├── app.module.ts              # root module: ConfigModule, TypeOrmModule, JwtModule (global),
│                               #   EventEmitterModule, AuthModule, core providers, global
│                               #   OriginGuard + JwtGuard + OwnerContextGuard + AdminGuard,
│                               #   CachePolicy/CacheInvalidation interceptors, HttpExceptionFilter
├── core/                      # Core layer — always resident, independent of any feature module
│   ├── origin.guard.ts        #   global CanActivate rejecting cross-site mutating requests (CSRF)
│   ├── jwt.guard.ts           #   global CanActivate verifying the access-token cookie
│   ├── public.decorator.ts    #   @Public() escape hatch from the JWT guard
│   ├── admin.guard.ts         #   global CanActivate enforcing @AdminOnly() routes
│   ├── admin-only.decorator.ts #  @AdminOnly() marker read by AdminGuard
│   ├── access-token-payload.ts #  shape signed by AuthService / verified by JwtGuard
│   ├── http-exception.filter.ts #  global APP_FILTER writing the standard error body
│   ├── error-codes.ts         #   category/specific error codes + status → code mapping
│   ├── locked.exception.ts    #   423 Locked HttpException
│   ├── strict-validation.pipe.ts #  @StrictBody(): strict per-parameter body validation (unknown fields → 400)
│   ├── string-validators.ts   #   trimString / MaxCodePoints / NO_CONTROL_CHARACTERS for DTOs
│   ├── parse-id.ts            #   parseId / ownerNotFound: strict route id parsing, uniform 404
│   ├── parse-org-id.ts        #   parseOrgId: strict :orgId parsing (built on parseId)
│   ├── org-role.ts            #   OrgRole (user < admin < owner), hasMinRole, orgRoleForbidden
│   ├── owner-context.ts       #   OwnerContext / OwnerScope types, ownerRole, ownerWhere, ownerSqlWhere
│   ├── owner-context.guard.ts #   global CanActivate resolving request.ownerContext on @OwnerScoped() routes
│   ├── owner-scoped.decorator.ts #  @OwnerScoped() / @OwnerScopedController(path)
│   ├── current-owner.decorator.ts #  @CurrentOwner(): injects request.ownerContext
│   ├── min-org-role.decorator.ts #  @MinOrgRole(role): a route's minimum organization role
│   ├── organization-membership-lookup.ts # ORGANIZATION_MEMBERSHIP_LOOKUP port (implemented by auth/)
│   ├── cache-invalidation.decorator.ts #  InvalidatesOwner / InvalidatesPaths / NoCacheInvalidation
│   ├── cache-invalidation.interceptor.ts # global APP_INTERCEPTOR emitting X-Cache-Invalidate
│   ├── lazy-module-loader.service.ts  # thin wrapper around Nest's LazyModuleLoader
│   └── tests/
├── database/
│   ├── data-source.ts         # TypeORM DataSource config, read once from env vars (CLI + AppModule)
│   └── migrations/            # <timestamp>-<module>-<action>.ts
├── health/
│   ├── health.controller.ts   # GET /health.json (liveness) + GET /ready.json (readiness) — @Public()
│   ├── health.service.ts      # readiness checks (database only)
│   └── tests/
├── auth/                      # first feature module — see docs/agents/modules/auth.md
│   ├── auth.module.ts
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   ├── organization.service.ts # organizations + memberships (only membership writer) — see docs/agents/modules/auth/organizations.md
│   ├── organization.controller.ts # /orgs.json, /orgs/:orgId.json
│   ├── dto/
│   ├── entities/
│   ├── events/
│   └── tests/
├── mail/                      # Mail module — always-on, general-purpose transactional email sender, no HTTP surface
│   ├── mail.module.ts
│   ├── mail.config.ts
│   ├── mail.service.ts
│   ├── mail.method.ts
│   ├── mail.tokens.ts
│   ├── render-template.ts
│   ├── template-registry.ts
│   ├── templates/            # Filesystem email templates — subject.txt / body.txt / body.html per <name>/
│   └── tests/
└── todo/                      # Todo module — always-on, owner-scoped example (lists + items) — see docs/agents/modules/todo.md
    ├── todo.module.ts
    ├── todo.controller.ts     # @OwnerScopedController('todo'): /todo/... and /orgs/:orgId/todo/...
    ├── todo.service.ts        # every rule: owner scoping, uniform 404s, 409 LIST_HAS_ITEMS
    ├── todo-response.ts       # allowlist serializers
    ├── dto/
    ├── entities/
    └── tests/
```

## Owned tables

Each module owns its tables under a distinct prefix (see [Modular Pattern](./modular-pattern.md)
for the rule) — Auth and Todo own tables today (Mail has no HTTP surface and no entities, see
`docs/agents/modules/mail.md`). Column-level detail lives in `docs/agents/modules/auth/entities.md`,
not repeated here.

| Table | Module | Notes |
|---|---|---|
| `auth_users` | Auth | |
| `auth_refresh_tokens` | Auth | |
| `auth_authorization_requests` | Auth | `user_id` is a logical FK (no physical FK, no cross-module JOIN) — `NULL` when the request's username didn't resolve to a real user |
| `auth_account_edit_lockouts` | Auth | `user_id` is a logical FK (no physical FK, no cross-module JOIN), unique — one row per user, upserted in place |
| `auth_organizations` | Auth | No owner column — ownership lives in the membership role. See [Organizations — Tables](../modules/auth/organizations/tables.md) |
| `auth_organization_memberships` | Auth | `organization_id`/`user_id` are **real** FKs (all three tables are owned by Auth), `ON DELETE RESTRICT`; unique `(organization_id, user_id)` |
| `todo_lists` | Todo | `user_id`/`organization_id` are logical FKs (cross-module), exactly one set (CHECK). See [Todo](../modules/todo.md) |
| `todo_items` | Todo | `list_id` is a **real** FK to `todo_lists` (same module), `ON DELETE RESTRICT` |

## Build

`nest build` (via `nest-cli.json`) compiles against `tsconfig.build.json`, not `tsconfig.json`
directly — `tsconfig.build.json` extends the base config but excludes `**/*.spec.ts`,
`**/*.e2e-spec.ts`, and `src/**/tests/**`, so test files never end up compiled into `dist/`.
`tsconfig.json` intentionally does **not** set `incremental: true`: combined with `nest-cli.json`'s
`deleteOutDir: true`, an incremental build's `.tsbuildinfo` cache can believe stale output is
still current after `dist/` is wiped externally (e.g. a container restart) and skip re-emitting
entirely, breaking `nest start --watch`.

`nest-cli.json`'s `compilerOptions.assets` copies the non-TS files under `mail/templates/**`
into `dist/`, and the mail template registry resolves that directory via `import.meta.url` so it
works from `dist/mail/` as well as `src/mail/`.

## Routing convention

Every route the backend exposes must end in `.json` — Tent's `backend.php` rule
(`proxy/dev_configuration/rules/backend.php`) only forwards requests whose URI `ends_with`
`.json` to the backend; anything else falls through to the frontend/static catch-all. This
applies to **every** route, including ones that don't look like a resource fetch at a glance
(e.g. `POST /auth/login.json`, not `POST /auth/login`) — verify a new route end-to-end through a
live `citadel_placeholder_proxy` container, not just by hitting `citadel_placeholder_app` directly, before considering it
done.

## Data source

`src/database/data-source.ts` reads `CITADEL_PLACEHOLDER_MYSQL_*` env vars directly (`process.env`) — the
one deliberate exception to the DI-only rule below, since it's also consumed standalone by the
TypeORM CLI (`yarn migration:run`/`migration:revert`), outside Nest's DI container entirely.
`AppModule` builds its own, DI-friendly `TypeOrmModule.forRootAsync` options through
`ConfigService` instead of importing this file, so the two stay independently testable/usable.

## Origin Guard (CSRF)

`core/origin.guard.ts` is the **first** global `APP_GUARD` in `AppModule`, registered ahead of
`JwtGuard`, so a forged cross-site request to an authenticated route gets `403` rather than
`401`. It checks only `POST`/`PUT`/`PATCH`/`DELETE`, deciding from the `Sec-Fetch-Site` and
`Origin` headers, and trusts exactly the origins resolved by `buildCorsOptions`
(`core/cors-config.ts`). Requests with neither header (non-browser clients, supertest e2e
specs) pass. See [`security/csrf.md`](./security/csrf.md) for the decision table and rationale.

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

`core/jwt.guard.ts` is registered as a global `APP_GUARD` in `AppModule`, so every route requires
a valid access token by default. Routes that must stay reachable without one (`/health.json`,
`/ready.json`, and the Auth module's own `login.json`/`register.json`/`refresh.json`/`logoff.json`) opt out with
`@Public()`. `JwtModule` itself is registered with `{ global: true }` in `AppModule` — without
that, only modules that import `JwtModule` directly (not just `AuthModule`) can inject
`JwtService`, which broke `AuthService`'s constructor resolution the first time this was wired up.

## Admin Guard

`core/admin.guard.ts` is another global `APP_GUARD`, registered in `AppModule` after
`JwtGuard` and `OwnerContextGuard` (`APP_GUARD`s run in registration order, and `AdminGuard` depends on `request.user`
already being populated by `JwtGuard`). It is a no-op unless the route (or controller) is
annotated `@AdminOnly()` (`core/admin-only.decorator.ts`), in which case it requires
`request.user.isAdmin === true`, throwing `403 Forbidden` otherwise — it never re-verifies the
JWT itself. See `docs/agents/modules/auth/admin-authorization.md` for the `isAdmin`
claim/provisioning details.

## Owner context

Domain data may be owned by a user or by an organization. `core/owner-context.guard.ts`
(`OwnerContextGuard`) is the one place that resolves a request's owner and enforces the caller's
organization role. The full mechanism (check order, decorators, owner filters, roles matrix,
ownership model for modules, tests) is in [Owner context](./owner-context.md).

- **Chain.** Global `APP_GUARD`s run in registration order: `OriginGuard` -> `JwtGuard` ->
  `OwnerContextGuard` -> `AdminGuard`. `OwnerContextGuard` needs `request.user`, so it stays right
  after `JwtGuard` (`core/tests/app.module.spec.ts` asserts the order). It is a no-op on routes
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
  port (`core/organization-membership-lookup.ts`). `AuthModule` binds it to `OrganizationService`
  (`useExisting`, one shared instance) and exports it; `AppModule` imports `AuthModule`, so the
  global guard resolves real roles. See
  [Organizations — The port binding](../modules/auth/organizations/service.md#the-port-binding).
- **Worked example.** The [Todo module](../modules/todo.md) (`src/todo/`) is a live owner-scoped
  module using every piece above; copy it as the template for a new one, or remove it with its
  checklist.

## Error responses

Every non-2xx JSON response has the same body, written by the global catch-all filter
`core/http-exception.filter.ts` (`HttpExceptionFilter`). It is registered in `AppModule` as an
`APP_FILTER` provider (not `app.useGlobalFilters` in `main.ts`) so it receives `LoggerService`
through DI and e2e test apps register it the same way (`build-auth-test-app.ts`). It covers
`ValidationPipe` failures, guard rejections, service exceptions and unexpected errors alike.

```json
{
  "error": {
    "code": "USERNAME_TAKEN",
    "message": "username is not available",
    "details": ["..."]
  },
  "statusCode": 409,
  "timestamp": "2026-09-28T12:00:00.000Z"
}
```

| Field | Notes |
|---|---|
| `error.code` | Always present. Category code by default; specific code when set at the throw site. |
| `error.message` | Always present, human-readable. For validation failures: the messages joined with `"; "`. |
| `error.details` | Only for `ValidationPipe` failures — the full list of validation messages. |
| `statusCode` | Same as the HTTP status. |
| `timestamp` | ISO-8601 (`new Date().toISOString()`). |

**Category codes** (`categoryCodeFor` in `core/error-codes.ts`), used when the throw site gives
no specific code:

| Status | Code |
|---|---|
| 400 (`ValidationPipe`, array `message`) | `VALIDATION_FAILED` |
| 400 (other) | `BAD_REQUEST` |
| 401 | `UNAUTHORIZED` |
| 403 | `FORBIDDEN` |
| 404 | `NOT_FOUND` |
| 409 | `CONFLICT` |
| 423 | `LOCKED` (`core/locked.exception.ts`'s `LockedException`) |
| 429 | `TOO_MANY_REQUESTS` |
| 500 / non-HTTP errors | `INTERNAL_ERROR` |
| any other status | `HTTP_<status>` |

**Specific codes** are attached at the throw site by passing an object response, with the
constant taken from `ErrorCodes` in `core/error-codes.ts` (never a repeated string literal):

```ts
throw new ConflictException({ code: ErrorCodes.USERNAME_TAKEN, message: 'username is not available' });
```

Current specific codes: `USERNAME_TAKEN` and `EMAIL_TAKEN` (`409`, from registration, account
edit and admin user edit). Pick the status by meaning — a uniqueness conflict is `409`, not `400`.

**Client errors from Express middleware.** Express body-parser failures other than malformed
JSON (which Nest itself turns into a `BadRequestException`) are http-errors-style plain errors
carrying a numeric `statusCode`/`status` — e.g. `413` for a body over the parser limit (100kb by
default), `415` for an unsupported charset/encoding, `400` for an aborted request. Any
non-`HttpException` error with a numeric 4xx `statusCode` (preferred) or `status` keeps that
status and its category code (`HTTP_413`, `HTTP_415`, `BAD_REQUEST`, ...), with the fixed
standard reason phrase from `node:http`'s `STATUS_CODES` as `error.message` (e.g.
`Payload Too Large`) — never the raw parser text. They are logged at `debug` only (`client
error`, status and error name, no stack) so anonymous clients cannot flood the error log.

**Unexpected errors.** Anything else that is not an `HttpException` answers `500` with
`{ code: 'INTERNAL_ERROR', message: 'Internal server error' }`; the real message and stack are
logged through `LoggerService#error('unhandled exception', ...)` and never sent to the client.

**Enumeration safety.** Errors that are deliberately uniform (e.g. `Invalid username or
password`, `Invalid or expired refresh token`, `Invalid or expired token`, the
authorization-request `Unable to authorize/deny this request` failures, and the `404` for an
unknown vs. wrong-token authorization request) must keep one status, one message and the
category code only. Never attach a specific code that would let a caller tell the underlying
cases apart.

## Body validation

Two ways to validate a request body, with different handling of fields the DTO does not declare:

| Decorator | Pipe | Unknown fields |
|---|---|---|
| `@Body()` | global `ValidationPipe({ whitelist: true, transform: true })` (`main.ts`) | silently **stripped** |
| `@StrictBody()` (`core/strict-validation.pipe.ts`) | `StrictValidationPipe` (`whitelist` + `forbidNonWhitelisted` + `transform` + `validateCustomDecorators`) | **rejected**: `400 VALIDATION_FAILED`, `details` e.g. `["property organizationId should not exist"]` |

- **When to use which.** New owner-scoped and organization handlers use `@StrictBody()`, so a client
  can never smuggle `organizationId`, `role`, etc. into a body. Existing routes keep `@Body()`:
  some rely on stripping (register and reset-password send `password_confirmation`, which the DTO
  does not declare). Do not swap an existing route to `@StrictBody()` without checking its clients.
- **Validated once.** `@StrictBody()` is a custom parameter decorator; the global pipe skips custom
  parameters (it has no `validateCustomDecorators`), so only `StrictValidationPipe` validates them.
  The pipe instance is built once, at decoration time.
- **Edge cases.** A missing or empty body fails DTO validation (`400`, never `500` or pass-through).
  A top-level JSON array reaches the pipe and fails validation (`property 0 should not exist`, ...);
  top-level JSON primitives (`"ok"`, `1`) are already rejected with `400` by Express's strict JSON
  parser before the pipe runs.
- **Nested-field caveat.** `forbidNonWhitelisted` only reaches nested objects marked
  `@ValidateNested()` **and** `@Type(() => Child)`. A nested property validated only as `@IsObject()`
  (or similar) is never walked: its unknown fields are neither rejected nor stripped. Always use
  `@ValidateNested()` + `@Type()` for nested DTOs in strict bodies.

Both behaviours are pinned by `core/tests/strict-validation.pipe.spec.ts`.

## Route ids

`core/parse-id.ts`'s `parseId(raw)` parses a raw numeric route parameter strictly: only strings
matching `^[1-9][0-9]*$` with a value up to `MAX_ID` are accepted. Anything else (`abc`, `007`, `0`,
`-1`, `1.5`, `1e3`, `+1`, out of range, non-strings) throws `ownerNotFound()`, a plain
`NotFoundException` (`404 NOT_FOUND`) - **never a `400`**, unlike `ParseIntPipe`. A malformed id is
therefore indistinguishable from an unknown (or foreign) one, which keeps owner-scoped lookups
enumeration-safe. The anchored regex is linear (no ReDoS). Pass the raw string (not a
`ParseIntPipe`-coerced number), so `1e3` is never coerced.

`MAX_ID = 2147483647` matches citadel's signed `int` primary keys (`idColumn()` in
`database/migrations/helpers.ts`). A derived project moving its ids to `bigint` must raise it.

## Dependency injection only

Classes never read env vars or import global state directly (`src/database/data-source.ts`
above is the sole, deliberate exception) — the DB connection, JWT secret, etc. are constructed
once (via `ConfigService`) and injected. See `docs/agents/contributing.md`'s DI rule.

## Testing

`yarn test` / `yarn coverage` (CI: `backend_tests`) stay database-free — those specs inject
mocked/fake TypeORM repositories rather than hitting MySQL. A separate integration suite runs
against a real MySQL:

- **Unit specs** (`*.spec.ts`): plain `jest.fn()`-based repository doubles, service instantiated
  directly (no `TestingModule` needed when there's no DI graph to exercise).
- **e2e specs** (`*.e2e-spec.ts`): a real `INestApplication` built via `Test.createTestingModule`,
  with each entity's repository token overridden
  (`.overrideProvider(getRepositoryToken(Entity)).useValue(fakeRepo)`) by a small in-memory fake
  (array-backed `findOne`/`findOneBy`/`find`/`count`/`create`/`save`/`update`, plus a
  `createQueryBuilder().update()` stub), driven end-to-end via `supertest`. The single shared
  fake lives in `auth/tests/support/in-memory-repo.ts` (`createInMemoryRepo`/`matchesCondition`,
  understanding the `isNull`/`moreThan`/`ilike` find operators and auto-filling `createdAt` on
  insert); the auth e2e specs get it wired up via `auth/tests/auth.controller.e2e-test-support.ts`'s
  `buildTestApp()`. This exercises real controller/service/DTO-validation/guard behavior without a
  real database.
- **Shared auth test modules** (`auth/tests/support/`): none registers jest hooks at import time,
  and helpers taking the e2e context read its getters at call time.
  - `repo.ts`: `repoMock<T>()`/`RepoMock<T>`, the `jest.fn()` repository double of the unit specs.
  - `auth-service.ts`: `buildAuthService()`, an `AuthService` over fresh, overridable doubles.
  - `admin-service.ts`: `buildAdminService()`, the same for `AdminService`.
  - `auth-fixtures.ts`: user rows, refresh-token rows and the registration payload.
  - `expectations.ts`: assertions on service-level exceptions (HTTP bodies stay in
    `error-body.ts`).
  - `token-rows.ts`: refresh-token row lookups over the e2e in-memory repos.
  - `session-requests.ts`: the refresh, logout and status requests of the e2e specs.
  - `admin-review.ts`: admin login, user seeding and revocation checks of the admin review e2e.
- **Shared todo test modules** (`todo/tests/support/`): none registers jest hooks at import time,
  except `useTodoTestApp()`, which is called synchronously inside a `describe` body.
  - `build-todo-test-app.ts`: `buildTodoTestApp()` (the auth harness plus `TodoModule` over
    in-memory list/item repos, logged-in users and the two orgs), the user/org constants,
    `CONTEXTS`, `base`, `send`, `createList`, `createItem` and `TODO_SETUP_TIMEOUT_MS`.
  - `owner-matrix.ts`: the uniform 404/403 bodies, `ORG_MEMBERS`/`seedOrgRoles`,
    `createOwnerFixtures` and the `NOT_FOUND_CASES`/`ITEM_NOT_FOUND_CASES` matrices.
  - `use-todo-test-app.ts`: `useTodoTestApp()`, the per-file `beforeAll`/`afterAll` lifecycle
    (app, org roles, owner fixtures), exposed through lazy getters.
- **Shared mail test modules** (`mail/tests/support/`): none registers jest hooks at import time.
  - `mail-service.ts`: the mail configs (`enabledConfig`/`disabledConfig`), the send and template
    params, the `entryPoints` matrix and `buildMailService()`, a `MailService` over fresh
    `deliver`/`logger` mocks.
- **`LazyModuleLoader`-dependent specs**: need a real Nest application context
  (`NestFactory.createApplicationContext`), not a bare `Test.createTestingModule` — the loader's
  internals (module scanning) aren't fully wired by the lightweight testing container.
- **Coverage specs** (`core/tests/*.coverage.spec.ts`): read only static decorator metadata of
  every `*.controller.ts` (shared walker: `core/tests/support/route-discovery.ts`, whose
  `KNOWN_CONTROLLERS` must list every real controller). `cache-policy` requires a cache class on
  every route; `min-org-role` requires a valid `@MinOrgRole` on every owner-scoped write;
  `owner-scoped` forbids a plain `@Body()` and the `public` class on owner-scoped routes;
  `cache-invalidation` requires an invalidation declaration on every owner-scoped write. Each has
  fixture tests proving it flags violations. Each coverage spec also asserts that its route
  discovery is not empty, so it cannot pass vacuously.
- **Coverage scope**: test code under any `tests/` folder (specs, support modules,
  `*.test-support.ts` files, fixtures) is excluded from `yarn coverage` through
  `collectCoverageFrom`'s `'!**/tests/**'` in `jest.config.mjs`, so a production folder must never
  be named `tests`. `coverage/coverage-summary.json` (the `json-summary` reporter) is produced
  alongside `coverage/lcov.info`, which CI uploads to Codacy.

- **Integration specs** (`*.integration-spec.ts`): run by `yarn test:integration` (its own
  `jest.integration.config.mjs`, `--runInBand`, no coverage) against the throwaway
  `citadel_placeholder_mysql_test` database (`mysql:9.3.0` on `tmpfs`; CI job
  `backend_integration`) — always via
  `docker-compose run --rm citadel_placeholder_tests yarn test:integration`, never on the host.
  The connection comes only from `CITADEL_PLACEHOLDER_TEST_MYSQL_*` (never the dev
  `CITADEL_PLACEHOLDER_MYSQL_*` vars; the harness refuses to run without
  `CITADEL_PLACEHOLDER_TEST_MYSQL_NAME`, since it drops every table). The shared harness lives in
  `src/database/tests/integration/`: `test-data-source.ts` (`createTestDataSource()` — retries for
  up to ~60 s while MySQL boots —, `resetDatabase()`, `runMigrationsUpTo()`) and
  `schema-inspection.ts` (`INFORMATION_SCHEMA` helpers). Build the service under test directly
  with the real `Repository`s from the test `DataSource`. Write one for migrations (seed rows in
  the pre-migration shape, then run the target), transactions/rollbacks, races and
  query-builder SQL; everything else stays a fake-backed unit/e2e spec. **Every new migration
  must be added to the harness's `MIGRATIONS` list** (TypeORM's `dist/**` globs don't resolve
  under `@swc/jest`) — `migrations-registry.integration-spec.ts` fails otherwise.
