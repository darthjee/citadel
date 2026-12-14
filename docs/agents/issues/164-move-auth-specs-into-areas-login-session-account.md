# Issue: Move auth specs into areas: login, session, account

## Description

Part of Epic #161 (organize `backend/tests/auth/`). Depends on sub-issue #162 (auth helpers moved to `backend/tests/support/auth/<kind>/`), which is already merged. The sibling area moves (the other two of sub-issues 3–5) are independent of this one, but all of them edit `docs/agents/modules/auth/testing.md`, so rebase on whichever one merges first.

### Target layout (whole Epic, for orientation)

```
backend/tests/
├── support/auth/<kind>/          # apps, services, doubles, requests, fixtures, expectations
├── integration/auth/<area>/      # MySQL-backed *.integration-spec.ts
└── auth/<area>/                  # unit + e2e specs side by side
```

Areas: `login`, `session`, `account`, `password-recovery`, `admin`, `device-authorization`, `organization`, `cleanup`, `shared`.

## Problem

`backend/tests/auth/` holds 70 specs flat in one directory. Grouping the specs into functional-area folders lets a reader go straight to the behaviour they are working on.

## Expected Behavior

- The 25 specs listed below live in `backend/tests/auth/login/`, `backend/tests/auth/session/` and `backend/tests/auth/account/`, and none remain directly in `backend/tests/auth/`.
- The same specs are discovered and the same tests run, with identical coverage, before and after the move.
- Docs point at the new locations. Family references use recursive globs (`tests/auth/**/…`), so they stay correct while the sibling area moves land.

## Solution

Move these specs from `backend/tests/auth/` to `backend/tests/auth/<area>/`, keeping the filenames:

| Area | Files |
| --- | --- |
| `login/` | `auth.controller.{login,register,guard,csrf,skip-cache}.e2e-spec.ts`, `auth.controller.spec.ts`, `auth.service.{login,register}.spec.ts` |
| `session/` | `session.service.spec.ts`, `session-status.service.spec.ts`, `token.service.spec.ts`, `auth.controller.{session-gate,refresh,logout,status}.e2e-spec.ts`, `auth.service.{refresh,logout}.spec.ts` |
| `account/` | `account.service.spec.ts`, `account-edit-abuse-guard.service.spec.ts`, `user-update.service.spec.ts`, `user-approval.config.spec.ts`, `auth.service.assert-available-for-update.spec.ts`, `auth.controller.{account,account-state,user-status}.e2e-spec.ts` |

Pinned assignments:

- `auth.controller.status.e2e-spec.ts` goes to `session/`.
- `auth.controller.account-state.e2e-spec.ts` goes to `account/`.
- `auth.controller.spec.ts` goes to `login/`, because the controller's unit-level surface is credentials.
- A spec that touches two areas goes to the area that owns the code under test.

### Import rewrites

Each moved spec goes one directory deeper. These are the only import prefixes the moved specs use:

- `../../src/…` becomes `../../../src/…`.
- `../support/auth/<kind>/…` becomes `../../support/auth/<kind>/…`.

### References

Update every reference to the moved specs in `docs/agents/modules/auth/testing.md`:

- **Exact paths** (for example `tests/auth/session.service.spec.ts`): rewrite them to the new area path (`tests/auth/session/session.service.spec.ts`).
- **Family globs that now span several areas**: rewrite them as recursive globs. For example, `tests/auth/auth.service.*.spec.ts` becomes `tests/auth/**/auth.service.*.spec.ts`. These globs stay correct while the files they match are split across areas, and while the sibling sub-issues are still moving files, so those sub-issues need no follow-up edits to them.
- **Outdated reference**: `tests/auth/auth.controller.e2e-spec.ts` points at a file that no longer exists; it was split into `auth.controller.*.e2e-spec.ts`, and those files move here. Rewrite it as `tests/auth/**/auth.controller.*.e2e-spec.ts`.
- References to specs that are **not** moved here, such as `admin.*` or `organization.*` in `docs/agents/modules/auth/organizations/testing.md` and `owner-scoped.e2e-spec.ts` in `docs/agents/architecture/owner-context.md`, are left alone. Their own sub-issues update them.

### Ground rules

- **Pure move.** Only `git mv` and import-specifier rewrites. No renames, and no change to `describe`/`it` text, assertions or fixtures.
- **No unit/e2e split.** Unit specs (`*.spec.ts`) and e2e specs (`*.e2e-spec.ts`) of an area sit side by side. Separating them is left to a future epic.
- Import specifiers keep their explicit `.js` suffix (NodeNext ESM; Jest's `moduleNameMapper` strips it).
- `backend/tests/test-layout.spec.ts` does **not** change. Layout enforcement waits until every module has been reorganized.
- Do not rewrite `docs/agents/issues/` or `docs/agents/plans/`; they are historical records.

### Verification

Run every check through Docker Compose (`docker-compose run --rm citadel_placeholder_tests yarn <script>`). Record a baseline on `main` before the move and compare against it afterwards.

1. **Same specs discovered**: `yarn test --listTests` gives the same count, and the same set of file names once directories are stripped.
2. **Same tests executed**: the `Test Suites:` and `Tests:` summary of `yarn test` matches the baseline exactly.
3. **Same coverage**: after `yarn coverage`, the `total` block of `coverage/coverage-summary.json` is identical to the baseline.
4. **Integration**: not required, because no integration spec, and nothing an integration spec imports, is touched.
5. **Lint**: `yarn lint` passes. `import/order` sorts parent and sibling specifiers alphabetically together, so the rewritten paths may change the expected order. Run `yarn lint_fix` after rewriting.
6. **Type check**: run `yarn tsc --noEmit -p tsconfig.json`. This check is required because Jest compiles with SWC, which drops `import type` statements without resolving them, and ESLint has no `import/no-unresolved` rule. A broken type-only import therefore passes both `yarn test` and `yarn lint`. The command already reports 13 errors on `main`, none of them on a relative specifier. The check passes when there is **no new error compared with the baseline and no `TS2307` error on a relative (`./`, `../`) specifier**.
7. **Pure move**: `git diff -M --stat main` shows only renames plus import-line edits.
8. **Structure (manual)**: none of the files above remain directly in `backend/tests/auth/`, and `login/`, `session/` and `account/` contain exactly the files listed.
9. **References**: grep the repository, excluding `docs/agents/issues/` and `docs/agents/plans/`, for the old paths of the files moved here. None remain, and the rewritten globs in `testing.md` match the moved files.

### Context

- Parent: #161
- Depends on: #162 (merged)
- Responsible agents: backend (moves and imports), architect (docs)
