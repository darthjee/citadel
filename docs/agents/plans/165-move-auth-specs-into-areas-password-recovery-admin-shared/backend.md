# Backend Plan: Move auth specs into areas: password-recovery, admin, shared

Main plan: [plan.md](plan.md)

## Overview
Move 22 specs from `backend/tests/auth/` into `backend/tests/auth/{password-recovery,admin,shared}/` with `git mv`, add one `../` to every relative import specifier, fix the docs that name the moved paths, and prove nothing but locations changed.

## Context
- Prerequisites are merged: #162 (helpers now in `backend/tests/support/auth/<kind>/`), #163 (integration specs), #164 (`login/`, `session/`, `account/`). Start from current `main`.
- None of the 22 specs uses `jest.mock`, `require`, dynamic `import()`, `__dirname` or a sibling (`./`) import; the only specifiers to change are `../../src/…` and `../support/auth/<kind>/…`.
- No other file imports any of the moved specs.
- `backend/tests/test-layout.spec.ts`, `docs/agents/issues/` and `docs/agents/plans/` are not touched.
- The architect is listed in the issue for the docs edit; since it is a three-line path fix in the module testing doc (as #164 did), it is folded into this backend plan.

## Steps

- [01 — Record the baseline on main](backend/01-record-baseline.md)
- [02 — Move the specs and rewrite imports](backend/02-move-and-rewrite-imports.md)
- [03 — Update docs references](backend/03-update-docs-references.md)
- [04 — Verify against the baseline](backend/04-verify.md)

## CI Checks
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn test` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes
- Never run `yarn`/`node` on the host — always through `docker-compose`.
- `import/order` may reorder rewritten specifiers; `yarn lint_fix` handles it. Re-ordering import lines is acceptable for "pure move"; any other content change is not.
- `yarn tsc --noEmit` has 13 pre-existing errors on `main`; compare against the baseline, and require zero `TS2307` on a relative specifier.
