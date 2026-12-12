# Architecture — Backend — Build and data source

Part of [Architecture — Backend](../backend.md).

## Build

`nest build` (via `nest-cli.json`) compiles against `tsconfig.build.json`, not `tsconfig.json`
directly — the base config includes both `src/` and `tests/` (for the editor and ts-node), while
`tsconfig.build.json` extends it with `rootDir: ./src` and `include: src/**/*.ts` (keeping
`**/*.spec.ts` / `**/*.e2e-spec.ts` excluded as a safety net). Only `src/` is compiled, so test
files never end up in `dist/` and the entrypoint stays `dist/main.js`.
The production Dockerfile also removes `tests/`.
`tsconfig.json` intentionally does **not** set `incremental: true`: combined with `nest-cli.json`'s
`deleteOutDir: true`, an incremental build's `.tsbuildinfo` cache can believe stale output is
still current after `dist/` is wiped externally (e.g. a container restart) and skip re-emitting
entirely, breaking `nest start --watch`.

`nest-cli.json`'s `compilerOptions.assets` copies the non-TS files under `mail/templates/**`
into `dist/`, and the mail template registry resolves that directory via `import.meta.url` so it
works from `dist/mail/` as well as `src/mail/`.

## Data source

`src/database/data-source.ts` reads `CITADEL_PLACEHOLDER_MYSQL_*` env vars directly (`process.env`) — the
one deliberate exception to the [DI-only rule](validation-and-route-ids.md#dependency-injection-only), since it's also consumed standalone by the
TypeORM CLI (`yarn migration:run`/`migration:revert`), outside Nest's DI container entirely.
`AppModule` builds its own, DI-friendly `TypeOrmModule.forRootAsync` options through
`ConfigService` instead of importing this file, so the two stay independently testable/usable.
