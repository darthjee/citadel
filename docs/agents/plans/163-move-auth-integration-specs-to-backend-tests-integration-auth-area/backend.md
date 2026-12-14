# Backend Plan: Move auth integration specs to backend/tests/integration/auth/<area>/

Issue: [163-move-auth-integration-specs-to-backend-tests-integration-auth-area.md](../../issues/163-move-auth-integration-specs-to-backend-tests-integration-auth-area.md)

## Overview
Move the 4 `*.integration-spec.ts` files out of the auth module folder into the new execution-class root `backend/tests/integration/auth/<area>/` (part of Epic #161), rewrite their relative imports for the extra directory level, and point the two remaining references at the new paths.

## Context
- Sub-issue #162 is merged: test helpers already live in `backend/tests/support/auth/<kind>/`, and `docs/agents/architecture/backend/testing.md:26` already documents `backend/tests/integration/<module>/<area>/`.
- `jest.integration.config.mjs` selects specs by `testRegex: '.*\\.integration-spec\\.ts$'`, so discovery is path-independent; CircleCI's `backend_integration` job, docker-compose and `package.json` reference no spec path.
- `backend/tests/test-layout.spec.ts` only guards `src/` (no test files or `tests` dirs there), so the new folder does not affect it, and it is not changed.
- `backend/tests/database/integration/` (including the shared `test-data-source.ts`) and `backend/jest.config.mjs` stay untouched.

## Implementation Steps

### Step 1 — Move the specs and rewrite their imports
Record the baseline on the current `main` content before moving (see CI Checks: `--listTests` for both configs, `yarn test` summary, `coverage/coverage-summary.json` `total`, `yarn tsc --noEmit -p tsconfig.json` error list).

Then, with `git mv`:

| From `backend/tests/auth/integration/` | To |
| --- | --- |
| `session.service.integration-spec.ts` | `backend/tests/integration/auth/session/` |
| `token-rotation.integration-spec.ts` | `backend/tests/integration/auth/session/` |
| `organization.service.integration-spec.ts` | `backend/tests/integration/auth/organization/` |
| `auth-cleanup.service.integration-spec.ts` | `backend/tests/integration/auth/cleanup/` |

In each moved file, rewrite only the import specifiers (keep the `.js` suffix):
- `'../../../src/…'` → `'../../../../src/…'`
- `'../../database/integration/test-data-source.js'` → `'../../../database/integration/test-data-source.js'`

Run `yarn lint_fix` afterwards so `import/order` re-sorts the specifiers if needed. Remove the now-empty `backend/tests/auth/integration/` directory. No renames, no changes to `describe`/`it` text, assertions or fixtures.

### Step 2 — Update references to the old paths
- `backend/tests/support/auth/doubles/in-memory-repo.ts` (comment around line 177): `tests/auth/integration/token-rotation.integration-spec.ts` → `tests/integration/auth/session/token-rotation.integration-spec.ts`.
- `docs/agents/modules/auth/organizations/testing.md` (line 13): `tests/auth/integration/organization.service.integration-spec.ts` → `tests/integration/auth/organization/organization.service.integration-spec.ts`. This is a one-line path reference to a backend spec, so it travels with the move rather than needing a separate architect step.
- Confirm `docs/agents/architecture/backend/testing.md` holds no old path (no change expected).
- Finally grep the repo, excluding `docs/agents/issues/` and `docs/agents/plans/`, for `tests/auth/integration` and `auth/integration/`: no hits may remain.

## Files to Change
- `backend/tests/auth/integration/session.service.integration-spec.ts` → `backend/tests/integration/auth/session/session.service.integration-spec.ts` — move + import rewrite
- `backend/tests/auth/integration/token-rotation.integration-spec.ts` → `backend/tests/integration/auth/session/token-rotation.integration-spec.ts` — move + import rewrite
- `backend/tests/auth/integration/organization.service.integration-spec.ts` → `backend/tests/integration/auth/organization/organization.service.integration-spec.ts` — move + import rewrite
- `backend/tests/auth/integration/auth-cleanup.service.integration-spec.ts` → `backend/tests/integration/auth/cleanup/auth-cleanup.service.integration-spec.ts` — move + import rewrite
- `backend/tests/support/auth/doubles/in-memory-repo.ts` — comment path update
- `docs/agents/modules/auth/organizations/testing.md` — path reference update

## CI Checks
All through `docker-compose run --rm citadel_placeholder_tests yarn <script>` (never on the host), compared against the baseline from Step 1:
- `backend`: `yarn test --listTests` and `yarn test:integration --listTests` — same count and same file-name set once directories are stripped.
- `backend`: `yarn coverage` (CI job: `backend_tests`) — `Test Suites:`/`Tests:` summary and `coverage-summary.json` `total` identical to baseline.
- `backend`: `yarn test:integration` (CI job: `backend_integration`, needs the MySQL test service) — passes.
- `backend`: `yarn lint` (CI job: `backend_checks`) — passes.
- `backend`: `yarn tsc --noEmit -p tsconfig.json` — no new error versus baseline (13 pre-existing on `main`) and zero `TS2307` on a relative specifier.
- `git diff -M --stat main` — only renames plus import-line and reference edits.
- Structure: `backend/tests/auth/integration/` is gone; `backend/tests/integration/auth/` holds only `session/`, `organization/`, `cleanup/`, each with only `*.integration-spec.ts`.

## Notes
- Do not edit `backend/tests/test-layout.spec.ts`, `backend/jest.config.mjs`, `backend/jest.integration.config.mjs`, or anything under `backend/tests/database/integration/`.
- Do not rewrite `docs/agents/issues/` or `docs/agents/plans/` (historical records); the final grep excludes them.
- The type check matters because SWC erases `import type` without resolving it and ESLint has no `import/no-unresolved`, so a broken type-only import would otherwise go unnoticed.
