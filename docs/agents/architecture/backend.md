# Architecture — Backend

NestJS + TypeORM + MySQL. See [Modular Pattern](./modular-pattern.md) for the cross-cutting rules (module classification,
lazy loading, inter-module communication, database strategy) any module — this one or a future
one — must follow. See `docs/agents/modules/auth.md` for the Auth module itself.

## Parts

- **[Stack](backend/stack.md)** — NestJS (Express adapter) + strict TypeScript ES Modules, TypeORM + MySQL 9.3 (`poolSize: 5`), Jest/`@swc/jest`/`supertest`, ESLint and Yarn.
- **[Source layout](backend/source-layout.md)** — The annotated `backend/src/` tree: `main.ts`, `app.module.ts`, the `core/` layer (guards, decorators, error codes, validation, owner context, cache invalidation), `database/`, `health/` and the `auth/`, `mail/` and `todo/` modules.
- **[Owned tables](backend/owned-tables.md)** — Which module owns which table (`auth_*`, `todo_*`) and which references are real or logical FKs.
- **[Build and data source](backend/build-and-data-source.md)** — `nest build` against `tsconfig.build.json` (no `incremental`), mail template assets, and `data-source.ts` as the one env-reading exception shared with the TypeORM CLI.
- **[Guards](backend/guards.md)** — The global guard chain (`OriginGuard` -> `JwtGuard` -> `OwnerContextGuard` -> `AdminGuard`), the public health/readiness probes, `@Public()`, `@AdminOnly()` and the owner-context summary (contract, decorators, port, worked example).
- **[Error responses](backend/error-responses.md)** — The standard error body written by `HttpExceptionFilter`, category and specific codes, Express middleware client errors, unexpected errors and enumeration safety.
- **[Validation and route ids](backend/validation-and-route-ids.md)** — The `.json` routing convention, `@Body()` vs `@StrictBody()` body validation, strict `parseId` route ids (uniform `404`, `MAX_ID`) and the dependency-injection-only rule.
- **[Testing](backend/testing.md)** — Entry points: database-free unit (`*.spec.ts`) and e2e (`*.e2e-spec.ts`) specs over in-memory repositories, the static coverage specs, and the MySQL integration harness (`*.integration-spec.ts`, `yarn test:integration`), where every new migration must be added to the `MIGRATIONS` list. The full harness description lives in the part.
