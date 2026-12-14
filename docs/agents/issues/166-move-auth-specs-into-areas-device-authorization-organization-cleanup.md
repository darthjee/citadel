# Issue: Move auth specs into areas: device-authorization, organization, cleanup

## Description

Part of Epic #161 (organize `backend/tests/auth/`). Depends on sub-issue 1, #162 (auth helpers moved to `backend/tests/support/auth/<kind>/`), which is merged. The sibling area moves #164 and #165 are also merged. This is the **last** area move: once it lands, `backend/tests/auth/` holds no files directly, only area folders.

## Problem

`backend/tests/auth/` still holds 23 specs flat in its root (device authorization, organization and cleanup), next to the area folders created by the earlier moves (`account/`, `admin/`, `login/`, `password-recovery/`, `session/`, `shared/`). Specs are grouped into functional-area folders so a reader goes straight to the behaviour they are touching.

## Expected Behavior

- The 23 specs live under `backend/tests/auth/device-authorization/`, `backend/tests/auth/organization/` and `backend/tests/auth/cleanup/`, with filenames unchanged.
- `backend/tests/auth/` contains no files directly, only area folders.
- The same specs are discovered and run, with identical results and coverage.
- No documentation still points at the old flat paths.

## Solution

Move these specs from `backend/tests/auth/` to `backend/tests/auth/<area>/` (filenames unchanged):

| Area | Files |
| --- | --- |
| `device-authorization/` (11) | `authorization-request.service.{authorize,create,deny,listOpenForUser,poll}.spec.ts`, `authorization-request-abuse-guard.service.spec.ts`, `authorization-request-transition.spec.ts`, `authorization-request.controller.{abuse-hardening,approver,create,poll}.e2e-spec.ts` |
| `organization/` (9) | `organization-invalidation.spec.ts`, `organization-name.dto.spec.ts`, `organization-response.spec.ts`, `organization.service.spec.ts`, `organization.controller.{create,not-found,read,rename}.e2e-spec.ts`, `owner-scoped.e2e-spec.ts` |
| `cleanup/` (3) | `auth-cleanup.service.{retention,run,schedule}.spec.ts` |

Pinned assignments: `owner-scoped.e2e-spec.ts` → `organization/` (it exercises the personal vs organization prefixes); `authorization-request-abuse-guard.service.spec.ts` → `device-authorization/` (the area that owns the code under test).

### Import rewrites

Each moved spec gains one directory level:

- `../../src/…` → `../../../src/…`;
- `../support/auth/<kind>/…` → `../../support/auth/<kind>/…`.

### References

Update the references to the moved spec paths. Only two files cite them:

- `docs/agents/modules/auth/organizations/testing.md`: the organization unit and e2e spec list (`tests/auth/organization.service.spec.ts` and the specs listed next to it, plus `owner-scoped.e2e-spec.ts`) → `tests/auth/organization/…`.
- `docs/agents/architecture/owner-context.md`: `tests/auth/owner-scoped.e2e-spec.ts` → `tests/auth/organization/owner-scoped.e2e-spec.ts`.

`docs/agents/modules/auth/testing.md` mentions none of these specs and is **not** changed. Do not add an area index there.

### Target layout (whole Epic, for orientation)

```
backend/tests/
├── support/auth/<kind>/          # apps, services, doubles, requests, fixtures, expectations
├── integration/auth/<area>/      # MySQL-backed *.integration-spec.ts
└── auth/<area>/                  # unit + e2e specs side by side
```

Areas: `login`, `session`, `account`, `password-recovery`, `admin`, `device-authorization`, `organization`, `cleanup`, `shared`.

### Ground rules

- **Pure move.** `git mv` plus import-specifier rewrites only. No renames, no change to `describe`/`it` text, assertions or fixtures.
- **No unit/e2e split.** Unit (`*.spec.ts`) and e2e (`*.e2e-spec.ts`) specs of an area sit side by side; separating them is a future epic.
- Import specifiers keep their explicit `.js` suffix (NodeNext ESM; Jest's `moduleNameMapper` strips it).
- `backend/tests/test-layout.spec.ts` is **not** changed (layout enforcement waits until every module is reorganized).
- Do not rewrite `docs/agents/issues/` or `docs/agents/plans/` (historical records).

### Verification

Run each check through Docker Compose (`docker-compose run --rm citadel_placeholder_tests yarn <script>`). Record a baseline on `main` before the move, then compare against it after.

1. **Same specs discovered**: `yarn test --listTests` finds the same number of specs, with the same file names once directories are stripped.
2. **Same tests executed**: the `Test Suites:` / `Tests:` summary of `yarn test` matches the baseline exactly.
3. **Same coverage**: after `yarn coverage`, the `total` block of `coverage/coverage-summary.json` is identical to the baseline.
4. **Integration**: not required (no integration spec, and nothing one imports, is touched).
5. **Lint**: `yarn lint` passes. `import/order` sorts parent and sibling specifiers together, so the rewritten paths may need a different order: run `yarn lint_fix` after rewriting.
6. **Type check**: `yarn tsc --noEmit -p tsconfig.json`. This is required because Jest compiles with SWC, which drops `import type` statements without resolving them, and ESLint has no `import/no-unresolved`: a broken type-only import passes both `yarn test` and `yarn lint`. The command already fails on `main` (13 errors, none on a relative specifier). The criterion is **no new error compared with the baseline, and zero `TS2307` on a relative (`./`, `../`) specifier**.
7. **Pure move**: `git diff -M --stat main` shows only renames plus import-line edits.
8. **Structure (manual)**: `device-authorization/`, `organization/` and `cleanup/` contain exactly the files listed above, and `find backend/tests/auth -maxdepth 1 -type f` prints nothing.
9. **References**: a grep of the repository (excluding `docs/agents/issues/` and `docs/agents/plans/`) finds none of the old paths moved here.

### Context

- Parent: #161
- Responsible agents: backend (moves, imports), architect (docs)

## Benefits

- Completes the area layout of `backend/tests/auth/`: every auth spec now sits in a functional-area folder.
- Device-authorization, organization and cleanup specs are easy to find, each next to the rest of its area.
