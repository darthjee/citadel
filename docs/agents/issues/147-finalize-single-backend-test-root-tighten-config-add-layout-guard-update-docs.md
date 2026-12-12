# Issue: Finalize single backend test root: tighten config, add layout guard, update docs

## Description

Final step of epic #140. Once every backend module's tests live under `backend/src/tests/<module>/`, tighten the build/test config and docs to that single root, and add a layout guard spec so tests cannot come back inside module folders.

Depends on every other sub-issue of #140: #141–#144 are merged; **#145 (`auth`) and #146 (`todo`) must be merged first** — `backend/src/auth/tests/` and `backend/src/todo/tests/` still exist.

## Problem

Config and docs still assume tests are scattered across modules:

- `backend/jest.config.mjs` excludes `!**/tests/**` from coverage, with a comment reserving the folder name `tests` across the whole source tree.
- `backend/tsconfig.build.json` excludes `src/**/tests/**`.
- `dockerfiles/production_citadel_placeholder/Dockerfile` runs `find src -type d -name tests -exec rm -rf {} +`.
- Docs and agent instructions still describe `src/<module>/tests/`.

Nothing prevents a future spec or `tests/` folder from being added inside a module.

## Expected Behavior

- The only `tests` directory under `backend/src` is `backend/src/tests`.
- A guard spec fails the suite if a test directory or test file appears anywhere else under `backend/src`.
- Config, the production Dockerfile and docs all refer to the single root `src/tests`.

## Solution

- `backend/jest.config.mjs`: replace `!**/tests/**` in `collectCoverageFrom` with `!tests/**` (`rootDir` is `src`); update the comment and drop the rule that a production folder must never be named `tests`.
- `backend/tsconfig.build.json`: replace `src/**/tests/**` with `src/tests/**`.
- Keep the existing spec-name globs (`**/*.spec.ts`, `**/*.e2e-spec.ts` in `tsconfig.build.json`; `!**/*.spec.ts`, `!**/*.e2e-spec.ts`, `!**/*.integration-spec.ts` in `collectCoverageFrom`) as a fallback — only the `tests`-folder globs change.
- Leave Jest test discovery unchanged (no `roots` restriction in `jest.config.mjs` / `jest.integration.config.mjs`); the guard spec is what enforces the layout.
- `dockerfiles/production_citadel_placeholder/Dockerfile`: replace `find src -type d -name tests -exec rm -rf {} +` with `rm -rf src/tests`.
- Add a layout guard spec under `backend/src/tests/` (same idea as the existing `backend/src/tests/core/*.coverage.spec.ts` checks) that walks `backend/src` and fails when:
  - a `tests` directory exists anywhere other than `src/tests`, or
  - a test file — `*.spec.ts`, `*.e2e-spec.ts`, `*.integration-spec.ts`, `*.test-support.ts`, `*.e2e-test-support.ts` — exists outside `src/tests`.
- Update docs/agent instructions to the new convention:
  - `.claude/agents/backend.md` (line 17 `backend/src/*/tests/`, line 56 `src/**/tests/**`, line 138 "Spec files live in `src/<module>/tests/`")
  - `docs/agents/folder-structure.md` (add a `src/tests/` row to the backend table)
  - `docs/agents/architecture/backend/testing.md` (the `!**/tests/**` / reserved-name paragraph)
  - `docs/agents/architecture/backend/build-and-data-source.md` (the `src/**/tests/**` exclusion)
  - `docs/agents/architecture/backend/source-layout.md` (per-module `tests/` entries in the tree)
  - `docs/agents/architecture/modular-pattern.md` (module `tests/` bullet)
  - `AGENTS.md` (module folder list including `tests/`)
  - Grep for any leftover `src/<module>/tests` / `<module>/tests/` reference.

Agents: backend (Jest/TS config, guard spec, docs), infra (Dockerfile).

### Acceptance criteria

- No `tests` directory exists under `backend/src` other than `backend/src/tests`.
- The guard spec passes, and fails if a spec is temporarily placed in a module folder.
- `yarn test` / `yarn coverage`: same number of test suites and tests as before (plus the guard), coverage totals unchanged.
- `yarn test:integration` and `yarn lint` pass.
- The production image builds and contains no `src/tests`; `dist/` contains no test files.

## Benefits

- One predictable place for all backend tests.
- Build/image exclusion becomes a single folder instead of tree-wide sweeps; `tests` stops being a reserved folder name.
- The layout is enforced by a test rather than by convention.
