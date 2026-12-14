# Backend Plan: Move auth test helpers to backend/tests/support/auth/<kind>/

Main plan: [plan.md](plan.md)

## Overview
Relocate all 22 auth test helpers (17 in `backend/tests/auth/support/`, 5 loose in `backend/tests/auth/`) to `backend/tests/support/auth/<kind>/`, update every importer (auth specs, helper-to-helper imports, two `todo` files), fix path comments, and update the docs that describe the test layout. Specs stay flat in `backend/tests/auth/` (later sub-issues of #161 move them).

## Context
- Parent Epic: #161. This is sub-issue 1; the area moves (#164–#166) depend on it.
- Jest discovery is suffix-based (`testRegex`), `rootDir: '.'`, `roots: [src, tests]` — no Jest config change.
- Jest compiles with SWC, which erases `import type` without resolving it, and ESLint has no `import/no-unresolved`: a wrong type-only path passes `yarn test` and `yarn lint`. Four such imports exist (`requests/{admin-review,recovery-requests,session-requests}`, `fixtures/token-rows` → `apps/auth.controller.e2e-test-support`), so the type check is mandatory.
- `yarn tsc --noEmit -p tsconfig.json` is not clean on `main` (13 errors, none on a relative specifier); compare against that baseline.
- `import/order` alphabetizes parent/sibling specifiers in one group, so `yarn lint_fix` is needed after rewriting.
- All commands run through Docker Compose: `docker-compose run --rm --no-deps citadel_placeholder_tests yarn <script>` (`--no-deps` avoids starting MySQL, not needed here).

### Move map

| From | To |
| --- | --- |
| `backend/tests/auth/support/build-auth-test-app.ts` | `backend/tests/support/auth/apps/build-auth-test-app.ts` |
| `backend/tests/auth/auth.controller.e2e-test-support.ts` | `backend/tests/support/auth/apps/auth.controller.e2e-test-support.ts` |
| `backend/tests/auth/authorization-request.controller.e2e-test-support.ts` | `backend/tests/support/auth/apps/authorization-request.controller.e2e-test-support.ts` |
| `backend/tests/auth/organization.controller.e2e-test-support.ts` | `backend/tests/support/auth/apps/organization.controller.e2e-test-support.ts` |
| `backend/tests/auth/owner-scoped.e2e-test-support.ts` | `backend/tests/support/auth/apps/owner-scoped.e2e-test-support.ts` |
| `backend/tests/auth/support/auth-service.ts` | `backend/tests/support/auth/services/auth-service.ts` |
| `backend/tests/auth/support/admin-service.ts` | `backend/tests/support/auth/services/admin-service.ts` |
| `backend/tests/auth/support/password-reset-service.ts` | `backend/tests/support/auth/services/password-reset-service.ts` |
| `backend/tests/auth/support/auth-cleanup.ts` | `backend/tests/support/auth/services/auth-cleanup.ts` |
| `backend/tests/auth/authorization-request.service.test-support.ts` | `backend/tests/support/auth/services/authorization-request.service.test-support.ts` |
| `backend/tests/auth/support/in-memory-repo.ts` | `backend/tests/support/auth/doubles/in-memory-repo.ts` |
| `backend/tests/auth/support/in-memory-organization-repos.ts` | `backend/tests/support/auth/doubles/in-memory-organization-repos.ts` |
| `backend/tests/auth/support/in-memory-session-lookup.ts` | `backend/tests/support/auth/doubles/in-memory-session-lookup.ts` |
| `backend/tests/auth/support/repo.ts` | `backend/tests/support/auth/doubles/repo.ts` |
| `backend/tests/auth/support/auth-requests.ts` | `backend/tests/support/auth/requests/auth-requests.ts` |
| `backend/tests/auth/support/session-requests.ts` | `backend/tests/support/auth/requests/session-requests.ts` |
| `backend/tests/auth/support/recovery-requests.ts` | `backend/tests/support/auth/requests/recovery-requests.ts` |
| `backend/tests/auth/support/admin-review.ts` | `backend/tests/support/auth/requests/admin-review.ts` |
| `backend/tests/auth/support/auth-fixtures.ts` | `backend/tests/support/auth/fixtures/auth-fixtures.ts` |
| `backend/tests/auth/support/token-rows.ts` | `backend/tests/support/auth/fixtures/token-rows.ts` |
| `backend/tests/auth/support/error-body.ts` | `backend/tests/support/auth/expectations/error-body.ts` |
| `backend/tests/auth/support/expectations.ts` | `backend/tests/support/auth/expectations/expectations.ts` |

## Steps

- [01 — Record the baseline](backend/01-record-baseline.md)
- [02 — Move the helpers (git mv only)](backend/02-move-helpers.md)
- [03 — Rewrite imports and path comments](backend/03-rewrite-imports.md)
- [04 — Update the docs](backend/04-update-docs.md)
- [05 — Verify](backend/05-verify.md)

## CI Checks
- `backend/`: `docker-compose run --rm citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`, script `coverage`)
- `backend/`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`, script `lint`)

## Notes
- Two commits: (1) `git mv` only, (2) import rewrites + comments + docs + `lint_fix`. The tree does not pass tests at commit 1; that is accepted. Verification runs on the final commit.
- `apps/` ⇄ `requests/` is a type-only cycle; do not merge kinds to remove it.
- Docs (`docs/agents/`, `.claude/agents/backend.md`) are architect-owned; step 04 may be carried out by the architect instead of the backend agent.
- Out of scope: other modules' `support/` folders, area moves, `backend/tests/database/integration/`, `test-layout.spec.ts`, renames, the 13 pre-existing type errors, the `citadel_placeholder` repository name in the `in-memory-session-lookup.ts` comment URL.
