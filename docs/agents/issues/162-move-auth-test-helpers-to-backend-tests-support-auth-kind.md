# Move auth test helpers to backend/tests/support/auth/<kind>/

Part of Epic #161 (organize `backend/tests/auth/`). First sub-issue: the area moves (sub-issues 3–5) depend on it.

## Problem

Auth test helpers live in two places today — 17 in `backend/tests/auth/support/` and 5 loose `*-test-support.ts` / `*.test-support.ts` files directly in `backend/tests/auth/` — and the `todo` module reaches into both to reuse them. Helpers should live in one place, outside the module's spec folder, grouped by what they are.

## Solution

Move all 22 auth helpers to `backend/tests/support/auth/<kind>/`, grouped by kind (a helper goes to the kind matching its main export; files are never split to fit a kind):

| Kind | Purpose | Files |
| --- | --- | --- |
| `apps/` | Nest test-app builders and test-only controllers | `build-auth-test-app.ts`, `auth.controller.e2e-test-support.ts`, `authorization-request.controller.e2e-test-support.ts`, `organization.controller.e2e-test-support.ts`, `owner-scoped.e2e-test-support.ts` |
| `services/` | Unit harnesses building a service with its mocks | `auth-service.ts`, `admin-service.ts`, `password-reset-service.ts`, `auth-cleanup.ts`, `authorization-request.service.test-support.ts` |
| `doubles/` | In-memory repositories and mocks | `in-memory-repo.ts`, `in-memory-organization-repos.ts`, `in-memory-session-lookup.ts`, `repo.ts` |
| `requests/` | HTTP flow helpers | `auth-requests.ts`, `session-requests.ts`, `recovery-requests.ts`, `admin-review.ts` |
| `fixtures/` | Data builders and row lookups | `auth-fixtures.ts`, `token-rows.ts` |
| `expectations/` | Assertion helpers | `error-body.ts`, `expectations.ts` |

Pinned helper edge cases:

- `admin-review.ts` is mostly HTTP flows (`adminCookie`, `seedUser`, `loginTwiceAndLogoutOnce`) with one assertion (`expectRevokedForDeny`) → `requests/`, whole file.
- `token-rows.ts` queries in-memory token rows rather than building them → `fixtures/` (closest fit).
- `auth-cleanup.ts` carries a delete-repo mock and time constants, but its main export is the service harness → `services/`.
- Stuttering paths such as `expectations/expectations.ts` and `requests/auth-requests.ts` are accepted, since filenames are frozen in this Epic.

After this sub-issue, `backend/tests/auth/support/` no longer exists and no helper remains directly in `backend/tests/auth/`. Specs stay flat in `backend/tests/auth/` for now (sub-issues 3–5 move them).

### Import rewrites

- Specs in `backend/tests/auth/` (still flat): `./support/<name>.js` and `./<name>.(e2e-)test-support.js` → `../support/auth/<kind>/<name>.js`.
- Helpers importing other helpers: `./<name>.js` if same kind, `../<kind>/<name>.js` otherwise. The 4 helpers in `support/` that import `../auth.controller.e2e-test-support.js` (`admin-review`, `recovery-requests`, `session-requests`, `token-rows`) → `../apps/auth.controller.e2e-test-support.js`.
- Helpers importing production code: `backend/tests/auth/support/*.ts` use `../../../src/…` and the 5 loose ones use `../../src/…`; both become `../../../../src/…`.
- Cross-module consumers:
  - `backend/tests/todo/support/build-todo-test-app.ts` — `organization.controller.e2e-test-support`, `auth-requests`, `build-auth-test-app`, `in-memory-repo` → `../../support/auth/<kind>/…`;
  - `backend/tests/todo/todo.controller.validation.e2e-spec.ts` — `error-body` → `../support/auth/expectations/error-body.js`.
- Comment in `in-memory-session-lookup.ts` holding a GitHub URL to its own path (`…/blob/main/backend/tests/auth/support/in-memory-session-lookup.ts`): update only the path part to `backend/tests/support/auth/doubles/in-memory-session-lookup.ts`, as #157 did; the URL's repository name is out of scope.

### Helper dependency map (after the move)

| Helper | Imports |
| --- | --- |
| `apps/auth.controller.e2e-test-support`, `apps/authorization-request.controller.e2e-test-support`, `apps/organization.controller.e2e-test-support` | `requests/auth-requests`, `apps/build-auth-test-app`, `doubles/in-memory-repo` (the organization one does not import `in-memory-repo`) |
| `apps/build-auth-test-app` | `doubles/in-memory-repo`, `doubles/in-memory-organization-repos`, `doubles/in-memory-session-lookup` |
| `requests/admin-review` | `requests/auth-requests`, `requests/session-requests`, `fixtures/token-rows`, `apps/auth.controller.e2e-test-support` (type only) |
| `requests/recovery-requests`, `requests/session-requests`, `fixtures/token-rows` | `apps/auth.controller.e2e-test-support` (`import type { TestAppContext }`) |
| `services/auth-service`, `services/admin-service`, `services/password-reset-service` | `doubles/repo` |
| `doubles/in-memory-organization-repos` | `doubles/in-memory-repo` |

- `apps/` ⇄ `requests/` form a cycle, but the `requests/` → `apps/` direction is **type-only** (`TestAppContext`), so there is no runtime cycle. This is accepted and documented; do not merge the two kinds to "fix" it.
- Those type-only imports are exactly what Jest/SWC erases without resolving: a wrong path in them passes `yarn test` and `yarn lint`. The type-check step of the verification is what catches it.

### Documentation

`docs/agents/architecture/backend/testing.md` is the **single source** for the test layout; the other files get a one-line summary plus a link to it.

- `docs/agents/architecture/backend/testing.md`:
  - add a **Test layout** entry describing the target layout of Epic #161: specs at `backend/tests/<module>/<area>/` (unit and e2e side by side), helpers at `backend/tests/support/<module>/<kind>/`, integration specs at `backend/tests/integration/<module>/<area>/`; state that modules not yet migrated keep the flat `backend/tests/<module>/` layout until their own issue;
  - update the **Test root** bullet (today: "all test code … lives under `backend/tests/<module>/`");
  - restructure the **Shared auth test modules** list (today headed `tests/auth/support/`, file by file) by kind — `apps/`, `services/`, `doubles/`, `requests/`, `fixtures/`, `expectations/` — keeping the existing rules (no helper registers Jest hooks at import time; helpers taking the e2e context read its getters at call time) and adding the type-only `apps/` ⇄ `requests/` note;
  - fix the `tests/auth/support/in-memory-repo.ts` and `tests/auth/auth.controller.e2e-test-support.ts` references.
- `docs/agents/contributing.md` (lines describing specs "under `tests/<module>/`"), `.claude/agents/backend.md` (`### Tests (Jest)`: "Spec files live in `tests/<module>/` …") and `docs/agents/folder-structure.md` (`tests/` row): one-line summary of the new layout plus a link to `architecture/backend/testing.md`.
- `docs/agents/modules/auth/testing.md` (`in-memory-session-lookup.ts`, `in-memory-repo.ts`, `auth.controller.e2e-test-support.ts`, `authorization-request.controller.e2e-test-support.ts`) and `docs/agents/modules/auth/organizations/testing.md` (`in-memory-organization-repos.ts`): new helper paths.
- All edited docs stay under the 300-line ceiling of `docs/agents/contributing.md` (today `testing.md` is 86 lines).

### Commit shape

Two commits in the PR, so review can go commit by commit:

1. **`git mv` only** — the 22 moves, no content change (rename detection is exact; the tree does not compile/test at this commit, which is accepted).
2. **Import rewrites, comment fixes and docs** — `yarn lint_fix` applied.

Verification (below) is run on the final commit.

### Scope

- **In:** the 22 auth helpers, every importer of them (auth specs, other helpers, the two `todo` files), the docs above.
- **Out:** the `support/` folders of `core`, `mail`, `todo` (stay where they are, follow-up per module); moving specs into areas (sub-issues of #161 that depend on this one); `backend/tests/database/integration/`; any change to `test-layout.spec.ts`; renaming any file; fixing the 13 pre-existing type-check errors.

## Expected Behavior

- All 22 auth helpers live under `backend/tests/support/auth/<kind>/` (`apps/`, `services/`, `doubles/`, `requests/`, `fixtures/`, `expectations/`), filenames unchanged; `backend/tests/auth/support/` no longer exists and no helper remains directly in `backend/tests/auth/`.
- Every importer (auth specs, other helpers, the two `todo` files) resolves the new paths; the specs themselves stay flat in `backend/tests/auth/`.
- `yarn test`, `yarn coverage`, `yarn lint` give the same results as the baseline on `main`; the type check adds no error.
- `docs/agents/architecture/backend/testing.md` documents the target test layout and the helper kinds; `contributing.md`, `.claude/agents/backend.md` and `folder-structure.md` point to it; no doc references an old helper path.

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
8. **Structure (manual)** — `backend/tests/auth/support/` does not exist; no `*test-support.ts` file is directly in `backend/tests/auth/`; `backend/tests/support/auth/` contains only the six kind directories, no loose `.ts`.
9. **References** — grep the repository (excluding `docs/agents/issues/` and `docs/agents/plans/`) for the old paths moved here; none remain.

## Context

- Parent: #161
- Responsible agents: backend (moves, imports), architect (docs, `.claude/agents/backend.md`)
