# Issue: Move backend tests from `backend/src/tests/` to `backend/tests/`

## Description

All backend test code (specs, `*.test-support.ts` / `*.e2e-test-support.ts` helpers, `support/` modules and fixtures) now lives under a single root, `backend/src/tests/<module>/` (see #143–#147). To keep test code clearly separate from application source, move that root out of `src/` to `backend/tests/<module>/`, so `backend/src/` holds only production code.

### Scope

**In scope**

- Move every file under `backend/src/tests/` to `backend/tests/`, keeping the same `<module>/` sub-structure, with `git mv` so history is preserved.
- Update the Jest (unit + integration), TypeScript, ESLint and production Dockerfile configuration for the new root.
- Rewrite the relative imports from tests into application code.
- Move and update the layout guard (`test-layout.spec.ts`).
- Update every doc and agent file that mentions `src/tests/`.

**Out of scope**

- Renaming test files, or changing test content beyond import paths and path-based lookups.
- Frontend and proxy tests.
- Turning on type-checking of tests in CI (today the tests are compiled by SWC and ESLint runs untyped, so this stays as it is).

## Problem

Test code currently sits inside `backend/src/`, mixed into the application source tree. This means `src/` is not purely production code: build, lint and coverage configs need special exclusions (`src/tests/**` in `tsconfig.build.json`, `!tests/**` in coverage, `rm -rf src/tests` in the production Dockerfile), and the boundary between shipped and test code is a convention rather than a directory boundary.

## Expected Behavior

- All backend tests, helpers, support modules and fixtures live under `backend/tests/<module>/`; `backend/src/` contains only production code.
- `yarn test`, `yarn coverage`, `yarn test:integration`, `yarn lint` and `yarn build` all work, with the same suites/tests and the same coverage totals as before.
- `dist/` and the production image contain no test code.
- A layout guard fails if a test file or a `tests` directory reappears under `backend/src/`.

## Solution

### Jest (`backend/jest.config.mjs`)

- `rootDir: '.'` (the `backend/` folder) with `roots: ['<rootDir>/src', '<rootDir>/tests']`. `src` must stay in `roots` so files no test touches still appear in the coverage report.
- Put the `src/` prefix in front of every `collectCoverageFrom` glob (`src/**/*.(t|j)s`, `!src/main.ts`, `!src/app.module.ts`, `!src/mail/mail.module.ts`, `!src/database/**`, …), and drop `!tests/**`, which is no longer needed because coverage is limited to `src/`.
- `coverageDirectory: 'coverage'` (the output stays at `backend/coverage/`).
- `jest.integration.config.mjs` inherits these settings, so only its comment pointing at `src/tests/database/integration/test-data-source.ts` needs updating.

### TypeScript

- `tsconfig.json` (used by the editor and by ts-node): `include: ["src/**/*.ts", "tests/**/*.ts"]`, with `rootDir` removed from it.
- `tsconfig.build.json` (used by `nest build`): `rootDir: "./src"`, `include: ["src/**/*.ts"]`, and the now-useless `src/tests/**` exclude dropped. The output layout stays the same (`dist/main.js`, …), so `yarn server`, `main` and the entrypoint keep working.
- No separate `tsconfig.spec.json`: nothing in CI type-checks the tests, so one would not pay for itself.

### ESLint

- `"lint": "eslint src tests"` and `"lint_fix": "eslint src tests --fix"`.
- The rule block for test files in `eslint.config.mjs` matches on file names (`**/*.spec.ts`, …), so it keeps working. Check that the `*.test-support.ts` and `support/` helpers get the same rules they get today.

### Test imports

- Imports from tests into application code gain a `src/` segment at the same depth: `../../auth/x.js` becomes `../../src/auth/x.js`. Imports between test files do not change.
- Path-based lookups must be fixed too, e.g. `tests/database/integration/migrations-registry.integration-spec.ts` uses `join(__dirname, '..', '..', '..', 'database', 'migrations')`, which needs a `'src'` segment.

### Layout guard

- Move it to `backend/tests/test-layout.spec.ts`. It should assert that:
  - `backend/src/` contains no test files (`*.spec.ts`, `*.e2e-spec.ts`, `*.integration-spec.ts`, `*.test-support.ts`, `*.e2e-test-support.ts`) and no directory named `tests`. This also catches a stray `src/tests/` left by an open branch.
  - Specs exist under `backend/tests/`, so the check cannot pass on an empty folder.
- Error message: `Backend tests must live under backend/tests/<module>/.`

### Production Dockerfile

- `nest build` compiles only `src/`, so `tests/` is not needed after the build: replace `RUN rm -rf src/tests` with `RUN rm -rf tests`, so test code stays out of the production image.

### Docs

- Replace `backend/src/tests/<module>/` with `backend/tests/<module>/` in `AGENTS.md`, `.claude/agents/backend.md`, `docs/agents/folder-structure.md`, `docs/agents/contributing.md`, `docs/agents/architecture/backend/testing.md`, `docs/agents/architecture/backend/build-and-data-source.md`, `docs/agents/architecture/modular-pattern.md`, `docs/agents/architecture/caching.md`, `docs/agents/architecture/owner-context.md`, `docs/agents/environment-variables.md` and `docs/agents/modules/pidgey.md`, and update the comments in the Jest configs.

### Affected areas

- **Jest config** — `backend/jest.config.mjs` uses `rootDir: 'src'`; it must also find specs under `tests/` (e.g. `rootDir: '.'` with `roots: ['<rootDir>/src', '<rootDir>/tests']`, or `roots: ['<rootDir>/tests']`), and `collectCoverageFrom` / `coverageDirectory` must keep covering only `src/` (the `!tests/**` exclusion becomes unnecessary or changes).
- **Integration Jest config** — `backend/jest.integration.config.mjs` (references `src/tests/database/integration/test-data-source.ts`).
- **TypeScript** — `backend/tsconfig.json` has `rootDir: ./src` and `include: ["src/**/*.ts"]`; tests outside `src/` need to be type-checked/linted without being emitted into `dist/` (`tsconfig.build.json` currently excludes `src/tests/**`).
- **ESLint** — `yarn lint` runs `eslint src`; it must also lint `tests/`.
- **Test imports** — every relative import from tests into application code changes (e.g. `../../auth/...` → `../../src/auth/...`).
- **Layout guard** — `backend/src/tests/test-layout.spec.ts` asserts that tests live under `src/tests/`; it must assert the new `tests/` root instead.
- **Production Dockerfile** — `dockerfiles/production_citadel_placeholder/Dockerfile` runs `rm -rf src/tests`; adjust to the new location (or drop if `tests/` is no longer copied).
- **Docs** — `AGENTS.md`, `.claude/agents/backend.md`, `docs/agents/folder-structure.md`, `docs/agents/contributing.md`, `docs/agents/architecture/backend/testing.md`, `docs/agents/architecture/backend/build-and-data-source.md`, `docs/agents/architecture/modular-pattern.md`, `docs/agents/architecture/caching.md`, `docs/agents/architecture/owner-context.md`, `docs/agents/environment-variables.md`, `docs/agents/modules/pidgey.md`.

### Alternative solutions

- **Keep `rootDir: 'src'` and add `roots: ['<rootDir>', '<rootDir>/../tests']`.** Rejected: paths that climb above `rootDir` are fragile and confusing.
- **`roots: ['<rootDir>/tests']` only.** Rejected: files no test imports would drop out of the coverage report, which silently inflates the coverage figure.
- **A separate Jest project or config for tests.** Rejected: more moving parts with no benefit.
- **Keep `tests/` in the production image.** Rejected: test code has no place in production, and today's behavior already strips it.
- **Name the folder `test/` (the NestJS default) instead of `tests/`.** Rejected: the request asks for `tests/`, and it matches the name the codebase already uses.

### Edge cases

- Tests that find files through `__dirname` (the migrations registry spec, and any fixtures).
- The integration data source helper (`tests/database/integration/test-data-source.ts`) and the `test:integration` script.
- Open branches that still add tests under `src/tests/`: the layout guard fails them with a clear message.
- The coverage report paths: `coverage/lcov.info` entries are already written as `src/...` from `backend/`, so the Codacy upload should be unaffected. Confirm after the change.

### Backward compatibility

- No runtime or API change, and the production build output (`dist/`) is unchanged.
- Only developer and CI workflows are affected (the same commands, now pointing at the new paths). The CircleCI config runs `yarn coverage` / `yarn lint` / `yarn test:integration` through docker-compose and needs no change.

### Testing strategy

Run everything through docker-compose:

- `yarn test` and `yarn coverage`: the same number of suites and tests as before, and the totals in `coverage/coverage-summary.json` (line, statement and file counts) the same as on `main`.
- `yarn test:integration` passes.
- `yarn lint` covers both `src` and `tests`, with no new errors.
- `yarn build`: `dist/` holds no test files, and `dist/main.js` still exists.
- The production Docker image builds and contains no `tests/` folder.
- The moved layout guard passes, and fails when a spec is placed under `src/`.

### Performance & security considerations

- No runtime performance impact.
- Security: test code and fixtures must stay out of the production image (handled by the Dockerfile change).

## Benefits

- Clear physical separation between production code (`src/`) and test code (`tests/`).
- Simpler build/coverage configuration: coverage targets `src/` directly instead of excluding a nested test folder.
- Lower risk of test code leaking into builds or production images.
