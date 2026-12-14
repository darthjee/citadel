# Backend Plan: Move auth specs into areas: login, session, account

Main plan: [plan.md](plan.md)

## Overview

Move 25 auth specs from `backend/tests/auth/` into the `login/`, `session/` and `account/` area
folders, rewrite their relative imports for the extra directory level, update the doc references
in `docs/agents/modules/auth/testing.md`, and prove the move changed nothing against a `main`
baseline.

## Context

- Part of Epic #161. Depends on #162 (auth test helpers moved to
  `backend/tests/support/auth/<kind>/`), already merged into `main`.
- Today every spec in `backend/tests/auth/` imports with exactly two relative prefixes:
  `../../src/…` (116 imports) and `../support/auth/<kind>/…` (117 imports). No spec in that folder
  imports another spec.
- Sibling sub-issues (the other area moves) also edit `docs/agents/modules/auth/testing.md`;
  the recursive globs chosen here keep those references valid while they land.
- Ground rules: pure move (no renames, no `describe`/`it`/assertion/fixture changes), unit and
  e2e specs stay side by side, `.js` suffixes kept on import specifiers,
  `backend/tests/test-layout.spec.ts` unchanged, `docs/agents/issues/` and `docs/agents/plans/`
  never rewritten.

## Steps

- [01 — Record the baseline on main](backend/01-record-baseline.md)
- [02 — Move the specs into area folders](backend/02-move-specs.md)
- [03 — Rewrite imports and fix lint order](backend/03-rewrite-imports.md)
- [04 — Update doc references](backend/04-update-doc-references.md)
- [05 — Verify against the baseline](backend/05-verify.md)

## CI Checks

- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)
- `backend_integration` is unaffected (no integration spec or anything it imports is touched).

## Notes

- The doc edit in step 04 is listed in the issue as architect work; it is folded into this
  single-owner plan because it is a mechanical path rewrite tied to the moves. The architect
  reviews it.
- `yarn tsc --noEmit -p tsconfig.json` has 13 pre-existing errors on `main`; the criterion is no
  new error and zero `TS2307` on a relative specifier, not a clean run.
- References to specs not moved here (`admin.*`, `organization.*`, `owner-scoped.e2e-spec.ts`,
  `auth.service.{recover,reset-password}.spec.ts`, recovery controller e2e specs) are left for
  their own sub-issues.
