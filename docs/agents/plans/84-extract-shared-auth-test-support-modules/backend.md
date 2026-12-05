# Backend Plan: Extract shared auth test support modules

Main plan: [plan.md](plan.md)

## Overview

Move shared setup out of five auth spec files into eight modules under `backend/src/auth/tests/support/`: `repo.ts`, `auth-service.ts`, `admin-service.ts`, `auth-fixtures.ts`, `expectations.ts`, `token-rows.ts`, `session-requests.ts` and `admin-review.ts`. This is a pure refactor of test code. There are no production source changes, no assertion is weakened, and the sorted `fullName` list of every test is identical before and after.

## Context

Epic #78 splits the oversized auth specs. #86, #87 and #88 do the splits. This issue goes first so those become pure moves. The issue file holds the full module signatures, pitfalls and the rules shared by every #78 sub-issue. Read it before starting.

Before touching anything, capture the baseline test-name list (see step 05). Coverage is compared against the baseline recorded by #83.

## Steps

- [01 — Move the repository mock into support/](backend/01-move-repo-mock.md)
- [02 — Auth service harness, fixtures and expectations](backend/02-auth-service-harness.md)
- [03 — Admin service builder](backend/03-admin-service-builder.md)
- [04 — e2e token-row, session-request and admin-review helpers](backend/04-e2e-helpers.md)
- [05 — Document the modules and verify nothing was lost](backend/05-docs-and-verification.md)

## CI Checks

- `backend`: `docker-compose run citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes

- Never run `yarn`/`node` on the host. Everything goes through docker-compose.
- Relative imports use explicit `.js` extensions, support modules included.
- No support module registers `beforeEach`/`afterEach` at import time.
- Spec files touched here should end up at or below 12 KB where the extraction allows. This is orientation only; the real size reduction comes in #86, #87 and #88.
- The helper names in the issue are suggestions. Behaviour and call semantics must be preserved exactly.
