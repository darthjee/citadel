# Backend Plan: Move auth specs into areas: device-authorization, organization, cleanup

Main plan: [plan.md](plan.md)

## Overview

Pure move of the 23 remaining flat specs in `backend/tests/auth/` into three area folders, with only import-specifier rewrites. This is the last area move of Epic #161. Afterwards `backend/tests/auth/` holds only folders.

## Context

- Every helper these specs use already lives in `backend/tests/support/auth/<kind>/` (#162 merged). The sibling area moves (#164, #165) are merged, so `account/`, `admin/`, `login/`, `password-recovery/`, `session/` and `shared/` already exist.
- The 23 flat files match the issue's table exactly. Their relative imports use only two prefixes: `../../src/…` (22 occurrences) and `../support/auth/…` (29 occurrences). There are no `jest.mock` paths and no dynamic `import()`.
- Only two docs cite the moved paths: `docs/agents/modules/auth/organizations/testing.md` (lines 5–11) and `docs/agents/architecture/owner-context.md` (line 254). `docs/agents/modules/auth/testing.md` is not touched.

## Steps

- [01 — Record the baseline on main](backend/01-record-baseline.md)
- [02 — Move the specs and rewrite imports](backend/02-move-specs-and-rewrite-imports.md)
- [03 — Update doc references](backend/03-update-doc-references.md)
- [04 — Verify against the baseline](backend/04-verify-against-baseline.md)

## CI Checks

- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn test`, `yarn lint` and `yarn tsc --noEmit -p tsconfig.json` (CI jobs: `backend_tests`, `backend_checks`)

## Notes

- Do not edit `backend/tests/test-layout.spec.ts`, `docs/agents/issues/` or `docs/agents/plans/`.
- Keep the explicit `.js` suffix on every specifier.
- The doc edits in step 03 belong to the architect's scope. They are mechanical path updates, so they ride along in this plan.
