# Architecture — Backend — Testing

Part of [Architecture — Backend](../backend.md).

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
  fake lives in `tests/support/auth/doubles/in-memory-repo.ts`
  (`createInMemoryRepo`/`matchesCondition`, understanding the `isNull`/`moreThan`/`ilike` find
  operators and auto-filling `createdAt` on insert); the auth e2e specs get it wired up via
  `tests/support/auth/apps/auth.controller.e2e-test-support.ts`'s `buildTestApp()`. This
  exercises real controller/service/DTO-validation/guard behavior without a real database.
- **Test layout** (target of Epic #161, applied module by module):
  - specs in `backend/tests/<module>/<area>/`, unit and e2e side by side;
  - helpers in `backend/tests/support/<module>/<kind>/`;
  - integration specs in `backend/tests/integration/<module>/<area>/`.

  Modules not yet migrated keep the flat `backend/tests/<module>/` layout until their own issue.
  The auth helpers already follow it; the auth specs are still flat. Core specs go to
  `backend/tests/core/<area>/` and core helpers to `backend/tests/support/core/<kind>/`.
- **Shared auth test modules** (`tests/support/auth/<kind>/`): none registers jest hooks at
  import time, and helpers taking the e2e context read its getters at call time. A helper goes to
  the kind matching its main export. `requests/` (and `fixtures/`) import `TestAppContext` from
  `apps/` while `apps/` imports `requests/`: that direction back into `apps/` is **type-only**
  (`import type`), so there is no runtime cycle. It is accepted; keep it type-only.
  - `apps/` (Nest test-app builders and test-only controllers):
    - `build-auth-test-app.ts`: `buildAuthTestApp()`, the auth test application.
    - `auth.controller.e2e-test-support.ts`: `buildTestApp()`/`useTestApp()`, `TestAppContext`
      and the protected/public test controllers.
    - `authorization-request.controller.e2e-test-support.ts`: the device-authorization e2e app
      and its request helpers.
    - `organization.controller.e2e-test-support.ts`: the organizations e2e app, its requests and
      constants.
    - `owner-scoped.e2e-test-support.ts`: the test-only `WidgetsTestController` and its DTO.
  - `services/` (unit harnesses building a service with its mocks):
    - `auth-service.ts`: `buildAuthService()`, an `AuthService` over fresh, overridable doubles.
    - `admin-service.ts`: `buildAdminService()`, the same for `AdminService`.
    - `password-reset-service.ts`: `buildPasswordResetService()`, the same for
      `PasswordResetService`, plus `flushDeferred()`.
    - `auth-cleanup.ts`: the `AuthCleanupService` harness, its delete-repo mock and time
      constants.
    - `authorization-request.service.test-support.ts`: the `AuthorizationRequestService`
      harness, its doubles and fake rows.
  - `doubles/` (in-memory repositories and mocks):
    - `in-memory-repo.ts`: the shared in-memory repository described above.
    - `in-memory-organization-repos.ts`: the organization and membership repositories with a
      fake transaction manager.
    - `in-memory-session-lookup.ts`: `InMemorySessionLookup`.
    - `repo.ts`: `repoMock<T>()`/`RepoMock<T>`, the `jest.fn()` repository double of the unit
      specs.
  - `requests/` (HTTP flow helpers):
    - `auth-requests.ts`: register and login requests.
    - `session-requests.ts`: the refresh, logout and status requests of the e2e specs.
    - `recovery-requests.ts`: the password-recovery requests.
    - `admin-review.ts`: admin login, user seeding and revocation checks of the admin review e2e.
  - `fixtures/` (data builders and row lookups):
    - `auth-fixtures.ts`: user rows, refresh-token rows and the registration payload.
    - `token-rows.ts`: refresh-token row lookups over the e2e in-memory repos.
  - `expectations/` (assertion helpers):
    - `error-body.ts`: assertions on HTTP error bodies.
    - `expectations.ts`: assertions on service-level exceptions.
- **Shared todo test modules** (`tests/todo/support/`): none registers jest hooks at import time,
  except `useTodoTestApp()`, which is called synchronously inside a `describe` body.
  - `build-todo-test-app.ts`: `buildTodoTestApp()` (the auth harness plus `TodoModule` over
    in-memory list/item repos, logged-in users and the two orgs), the user/org constants,
    `CONTEXTS`, `base`, `send`, `createList`, `createItem` and `TODO_SETUP_TIMEOUT_MS`.
  - `owner-matrix.ts`: the uniform 404/403 bodies, `ORG_MEMBERS`/`seedOrgRoles`,
    `createOwnerFixtures` and the `NOT_FOUND_CASES`/`ITEM_NOT_FOUND_CASES` matrices.
  - `use-todo-test-app.ts`: `useTodoTestApp()`, the per-file `beforeAll`/`afterAll` lifecycle
    (app, org roles, owner fixtures), exposed through lazy getters.
- **Shared mail test modules** (`tests/mail/support/`): none registers jest hooks at import time.
  - `mail-service.ts`: the mail configs (`enabledConfig`/`disabledConfig`), the send and template
    params, the `entryPoints` matrix and `buildMailService()`, a `MailService` over fresh
    `deliver`/`logger` mocks.
- **Shared mail fixtures** (`tests/support/mail/fixtures/`): the static template trees
  (`templates-ok`, `templates-broken`, `templates-missing-subject`, `templates-empty`) read from
  disk by `tests/mail/template-registry.spec.ts`.
- **`LazyModuleLoader`-dependent specs**: need a real Nest application context
  (`NestFactory.createApplicationContext`), not a bare `Test.createTestingModule` — the loader's
  internals (module scanning) aren't fully wired by the lightweight testing container.
- **Coverage specs** (`tests/core/**/*.coverage.spec.ts`): read only static decorator metadata of
  every `*.controller.ts` (shared walker: `tests/support/core/discovery/route-discovery.ts`, whose
  `KNOWN_CONTROLLERS` must list every real controller). `cache-policy` requires a cache class on
  every route; `min-org-role` requires a valid `@MinOrgRole` on every owner-scoped write;
  `owner-scoped` forbids a plain `@Body()` and the `public` class on owner-scoped routes;
  `cache-invalidation` requires an invalidation declaration on every owner-scoped write. Each has
  fixture tests proving it flags violations. Each coverage spec also asserts that its route
  discovery is not empty, so it cannot pass vacuously.
- **Test root**: all test code (specs, support modules, `*.test-support.ts` /
  `*.e2e-test-support.ts` files, fixtures) lives under `backend/tests/`, outside `src/`, arranged
  as in **Test layout** above. `jest.config.mjs` sets `rootDir: '.'` with `roots: ['<rootDir>/src', '<rootDir>/tests']`
  (`jest.integration.config.mjs` inherits both). `tsconfig.json` includes `src` and `tests`, and
  `yarn lint` / `yarn lint_fix` cover `src tests`.
- **Coverage scope**: `collectCoverageFrom` in `jest.config.mjs` only matches `src/**`, so test
  code stays out of `yarn coverage`; `src` stays in `roots` so files that no test imports are
  still reported. `coverage/coverage-summary.json` (the `json-summary` reporter) is produced
  alongside `coverage/lcov.info`, which CI uploads to Codacy.
- **Layout guard** (`tests/test-layout.spec.ts`): fails when a spec or test-support file sits
  under `src/`, or when any directory under `src/` is named `tests`. It only reads the
  filesystem, and has fixture tests proving it flags violations.

- **Integration specs** (`*.integration-spec.ts`): run by `yarn test:integration` (its own
  `jest.integration.config.mjs`, `--runInBand`, no coverage) against the throwaway
  `citadel_placeholder_mysql_test` database (`mysql:9.3.0` on `tmpfs`; CI job
  `backend_integration`) — always via
  `docker-compose run --rm citadel_placeholder_tests yarn test:integration`, never on the host.
  The connection comes only from `CITADEL_PLACEHOLDER_TEST_MYSQL_*` (never the dev
  `CITADEL_PLACEHOLDER_MYSQL_*` vars; the harness refuses to run without
  `CITADEL_PLACEHOLDER_TEST_MYSQL_NAME`, since it drops every table). The shared harness lives in
  `tests/database/integration/`: `test-data-source.ts` (`createTestDataSource()` — retries for
  up to ~60 s while MySQL boots —, `resetDatabase()`, `runMigrationsUpTo()`) and
  `schema-inspection.ts` (`INFORMATION_SCHEMA` helpers). Build the service under test directly
  with the real `Repository`s from the test `DataSource`. Write one for migrations (seed rows in
  the pre-migration shape, then run the target), transactions/rollbacks, races and
  query-builder SQL; everything else stays a fake-backed unit/e2e spec. **Every new migration
  must be added to the harness's `MIGRATIONS` list** (TypeORM's `dist/**` globs don't resolve
  under `@swc/jest`) — `migrations-registry.integration-spec.ts` fails otherwise.
