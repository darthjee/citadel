# Move auth specs into areas: password-recovery, admin, shared

Part of Epic #161 (organize `backend/tests/auth/`). Depends on sub-issue 1 (#162, auth helpers moved to `backend/tests/support/auth/<kind>/`) — **already merged** (#167). Sibling moves #163 (integration specs, #168) and #164 (`login/`, `session/`, `account/`, #169) are also merged, so this is the last area move of the batch; start from current `main`.

## Problem

`backend/tests/auth/` holds 70 specs flat in one directory. Specs are grouped into functional-area folders so a reader goes straight to the behaviour they are touching.

## Solution

Move these specs from `backend/tests/auth/` to `backend/tests/auth/<area>/` (filenames unchanged):

| Area | Files |
| --- | --- |
| `password-recovery/` | `auth.controller.{recovery,recovery-status,recovery-throttle,reset-password}.e2e-spec.ts`, `auth.service.{recover,reset-password}.spec.ts`, `password-reset.service.{issue-token,recover,reset-password}.spec.ts`, `password-recovery-abuse-guard.service.spec.ts`, `password-recovery-requested.listener.spec.ts` |
| `admin/` | `admin.controller{,.review,.search}.e2e-spec.ts`, `admin.service.{approve-user,deny-user,edit-user,generate-recovery-link,search-users,send-recovery-email}.spec.ts` |
| `shared/` | `assert-any-field-present.spec.ts`, `dummy-digest.spec.ts` |

Pinned assignments: `shared/` is only for specs of standalone utilities with no feature owner (`assert-any-field-present`, `dummy-digest`); it is not a dumping ground. Admin-triggered recovery (`admin.service.generate-recovery-link`, `admin.service.send-recovery-email`) stays in `admin/` because `AdminService` is the code under test.

### Import rewrites

Each moved spec gains one directory level:

- `../../src/…` → `../../../src/…`;
- `../support/auth/<kind>/…` (as left by sub-issue 1) → `../../support/auth/<kind>/…`.

### References

Update every reference to the moved spec paths. On current `main` the only ones outside `docs/agents/issues/` and `docs/agents/plans/` are in `docs/agents/modules/auth/testing.md`:

- line 9: `tests/auth/admin.controller.review.e2e-spec.ts` → `tests/auth/admin/admin.controller.review.e2e-spec.ts`;
- line 21: `tests/auth/admin.service.*.spec.ts` → `tests/auth/admin/admin.service.*.spec.ts`;
- line 29: `tests/auth/admin.controller.e2e-spec.ts` → `tests/auth/admin/admin.controller.e2e-spec.ts`.

The `tests/auth/**/auth.service.*` / `auth.controller.*` globs already cover the password-recovery files and stay as is.

No moved spec imports a sibling spec file (`./…`), so only `../` specifiers change.

## Target layout (whole Epic, for orientation)

```
backend/tests/
├── support/auth/<kind>/          # apps, services, doubles, requests, fixtures, expectations
├── integration/auth/<area>/      # MySQL-backed *.integration-spec.ts
└── auth/<area>/                  # unit + e2e specs side by side
```

Areas: `login`, `session`, `account`, `password-recovery`, `admin`, `device-authorization`, `organization`, `cleanup`, `shared`.

## Ground rules

- **Pure move.** `git mv` plus import-specifier rewrites only. No renames, no change to `describe`/`it` text, assertions or fixtures.
- **No unit/e2e split.** Unit (`*.spec.ts`) and e2e (`*.e2e-spec.ts`) specs of an area sit side by side; separating them is a future epic.
- Import specifiers keep their explicit `.js` suffix (NodeNext ESM; Jest's `moduleNameMapper` strips it).
- `backend/tests/test-layout.spec.ts` is **not** changed (layout enforcement is deferred until every module is reorganized).
- Do not rewrite `docs/agents/issues/` or `docs/agents/plans/` (historical records).

## Verification

Run through Docker Compose (`docker-compose run --rm citadel_placeholder_tests yarn <script>`). Record a baseline on `main` before the move and compare after.

1. **Same specs discovered** — `yarn test --listTests`: same count, and the same set of file names once directories are stripped.
2. **Same tests executed** — `yarn test`: the `Test Suites:` / `Tests:` summary matches the baseline exactly.
3. **Same coverage** — `yarn coverage`: the `total` block of `coverage/coverage-summary.json` is identical to the baseline.
4. **Integration** — not required (no integration spec or anything it imports is touched).
5. **Lint** — `yarn lint` passes. `import/order` alphabetizes parent/sibling specifiers together, so rewritten paths may change the expected order: run `yarn lint_fix` after rewriting.
6. **Type check** — `yarn tsc --noEmit -p tsconfig.json`. Required because Jest compiles with SWC, which erases `import type` statements without resolving them, and ESLint has no `import/no-unresolved`: a broken type-only import passes both `yarn test` and `yarn lint`. The command is not clean on `main` (13 pre-existing errors, none on a relative specifier); the criterion is **no new error versus the baseline and zero `TS2307` on a relative (`./`, `../`) specifier**.
7. **Pure move** — `git diff -M --stat main` shows only renames plus import-line edits.
8. **Structure (manual)** — none of the files above remain directly in `backend/tests/auth/`; `password-recovery`, `admin`, `shared` contain exactly the files listed.
9. **References** — grep the repository (excluding `docs/agents/issues/` and `docs/agents/plans/`) for the old paths moved here; none remain.

## Context

- Parent: #161
- Responsible agents: backend (moves, imports), architect (docs)
