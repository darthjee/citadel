# Backend Plan: Exclude tests/ from backend coverage and record the baseline

Main plan: [plan.md](plan.md)

## Overview

Add one `'!**/tests/**'` exclusion to `collectCoverageFrom` in `backend/jest.config.mjs`. Declare `coverageReporters` explicitly as Jest's defaults plus `json-summary`, and document the exclusion in `docs/agents/architecture/backend.md`. Then measure coverage on `main` and on the branch, prove that only test helpers dropped out, and hand back the per-file baseline table for the PR description.

## Context

- `backend/jest.config.mjs` has `rootDir: 'src'` and `coverageDirectory: '../coverage'`. Its `collectCoverageFrom` excludes specs, `main.ts`, `app.module.ts`, `mail/mail.module.ts` and `database/**`, but nothing under `tests/`. That puts 17 helper modules in the coverage denominator today.
- No `coverageReporters` key is set, so Jest's defaults apply: `clover`, `json`, `lcov`, `text`.
- CI (`.circleci/config.yml`, `yarn_project` job, `upload_coverage: true`) runs `npm run coverage` in `backend/`, then uploads `coverage/lcov.info` to Codacy with `|| true`. A missing `lcov.info` would therefore fail **silently**.
- `jest.integration.config.mjs` collects no coverage and is out of scope.

## Implementation Steps

### Step 1 — Exclude tests/ from coverage and add the json-summary reporter

In `backend/jest.config.mjs`:

1. Append `'!**/tests/**'` to `collectCoverageFrom`, after `'!database/**'`. Put a comment above it, in the style of the existing comments, saying:
   - test code (specs, `*.test-support.ts`, `tests/support/` modules and fixtures) lives under `tests/` folders and is not production source;
   - a production folder must therefore never be named `tests`.
2. Add a top-level `coverageReporters: ['clover', 'json', 'lcov', 'text', 'json-summary']`. Put a comment above it saying the first four are Jest's defaults, which this key replaces. `lcov` must stay, because CI uploads `coverage/lcov.info` to Codacy. `json-summary` produces `coverage/coverage-summary.json` for before/after comparisons.

In `docs/agents/architecture/backend.md`, `## Testing` section, add one bullet saying that test code under any `tests/` folder (specs, support modules, `*.test-support.ts`, fixtures) is excluded from `yarn coverage` via `collectCoverageFrom`'s `'!**/tests/**'`. The bullet also says `coverage/coverage-summary.json` is produced alongside `lcov.info`.

Do not touch any spec, support module or production file.

### Step 2 — Measure and record the baseline

Run all commands through docker-compose, never on the host.

1. **Before.** On a checkout of the branch's merge-base with `main` (e.g. `git stash`-free: `git worktree` or a temporary checkout of `origin/main`), run `docker-compose run citadel_placeholder_tests yarn coverage --coverageReporters=json-summary`. Save `backend/coverage/coverage-summary.json` outside the repo as **before**. This is a CLI override for measurement only; commit nothing.
2. **After.** On the branch, run `docker-compose run citadel_placeholder_tests yarn coverage`. Save `coverage-summary.json` as **after**. Confirm that `backend/coverage/lcov.info` also exists.
3. **Compare** the two summaries' keys, which are absolute file paths. Every key in **after** must exist in **before**, with identical `lines`/`branches`/`functions`/`statements`. The keys missing from **after** must be exactly the test helpers:
   - `auth/tests/*.e2e-test-support.ts` (4 files);
   - `auth/tests/authorization-request.service.test-support.ts` and `auth/tests/repo-mock.test-support.ts`;
   - `auth/tests/support/*` (6 files);
   - `core/tests/console-spies.test-support.ts` and `core/tests/support/route-discovery.ts`;
   - `todo/tests/support/build-todo-test-app.ts` and `todo/tests/support/owner-matrix.ts`;
   - `database/tests/fake-query-runner.ts`, which may already be absent via `!database/**`.

   Only `total` may differ.
4. Run `yarn test --json --outputFile=<path>` before and after, and check that the sorted `fullName` lists are identical.
5. Run `docker-compose run citadel_placeholder_tests yarn lint`.
6. Write a short report that the PR description will carry:
   - before/after `total`, explained as a pure denominator change;
   - the per-file **after** table (lines/branches/functions) for at least `auth/auth.service.ts`, `auth/admin.service.ts`, `auth/password-reset.service.ts`, `mail/mail.service.ts`, `todo/todo.controller.ts` and the auth/admin controllers.

   If committing a report is preferred, it goes nowhere in the repo: keep it in the PR description only. `backend/coverage/` is gitignored.

## Files to Change

- `backend/jest.config.mjs`: add `'!**/tests/**'` to `collectCoverageFrom`, and add an explicit `coverageReporters` that keeps the defaults and adds `json-summary`.
- `docs/agents/architecture/backend.md`: add one bullet in `## Testing` documenting the exclusion and the summary file.

## CI Checks

- `backend/`: `docker-compose run citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`)
- `backend/`: `docker-compose run citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes

- Never set `coverageReporters` to `['json-summary']` alone. It drops `lcov`, and the Codacy upload then breaks without failing CI.
- The Codacy total will most likely drop slightly, since most helpers are fully exercised. That is expected and must be stated in the PR description. Codacy coverage is informational for this template repo and does not block the merge.
- The CLI override `--coverageReporters=json-summary` on the "before" run exists only because `main` lacks the config. Do not commit it anywhere.
- Never run `yarn`/`node` on the host; always use docker-compose.
