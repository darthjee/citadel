# Issue: Move auth integration specs to backend/tests/integration/auth/<area>/

## Description

Part of Epic #161 (organize `backend/tests/auth/`). Sub-issue 1 (#162, auth test helpers → `backend/tests/support/auth/<kind>/`) has already been merged, so this issue builds on its layout and has no remaining ordering dependency.

- Parent: #161
- Responsible agents: backend (moves, imports), architect (docs)

## Problem

The 4 MySQL-backed auth specs live in `backend/tests/auth/integration/`, inside the module folder. Integration specs are going to run as a separate, parallel pipeline in the future, so they get their own execution-class root, `backend/tests/integration/`, with module and area sub-folders mirroring the unit tree.

## Expected Behavior

After the move, the suite is unchanged and the new layout is verified as follows.

Run through Docker Compose (`docker-compose run --rm citadel_placeholder_tests yarn <script>`). Record a baseline on `main` before the move and compare after.

1. **Same specs discovered** — `yarn test --listTests` and `yarn test:integration --listTests`: same count, and the same set of file names once directories are stripped.
2. **Same tests executed** — `yarn test`: the `Test Suites:` / `Tests:` summary matches the baseline exactly.
3. **Same coverage** — `yarn coverage`: the `total` block of `coverage/coverage-summary.json` is identical to the baseline.
4. **Integration** — `yarn test:integration` (needs the MySQL test service) passes.
5. **Lint** — `yarn lint` passes. `import/order` alphabetizes parent/sibling specifiers together, so rewritten paths may change the expected order: run `yarn lint_fix` after rewriting.
6. **Type check** — `yarn tsc --noEmit -p tsconfig.json`. Required because Jest compiles with SWC, which erases `import type` statements without resolving them, and ESLint has no `import/no-unresolved`: a broken type-only import passes both `yarn test` and `yarn lint`. The command is not clean on `main` (13 pre-existing errors, none on a relative specifier); the criterion is **no new error versus the baseline and zero `TS2307` on a relative (`./`, `../`) specifier**.
7. **Pure move** — `git diff -M --stat main` shows only renames plus import-line edits.
8. **Structure (manual)** — `backend/tests/auth/integration/` does not exist; `backend/tests/integration/auth/` contains only `session/`, `organization/`, `cleanup/`, each holding only `*.integration-spec.ts`.
9. **References** — grep the repository (excluding `docs/agents/issues/` and `docs/agents/plans/`) for the old paths moved here; none remain.

## Solution

| From `backend/tests/auth/integration/` | To |
| --- | --- |
| `session.service.integration-spec.ts` | `backend/tests/integration/auth/session/` |
| `token-rotation.integration-spec.ts` | `backend/tests/integration/auth/session/` |
| `organization.service.integration-spec.ts` | `backend/tests/integration/auth/organization/` |
| `auth-cleanup.service.integration-spec.ts` | `backend/tests/integration/auth/cleanup/` |

After this sub-issue, `backend/tests/auth/integration/` no longer exists.

### Import rewrites

Each moved spec gains one directory level:

- `../../../src/…` → `../../../../src/…`;
- `../../database/integration/test-data-source.js` → `../../../database/integration/test-data-source.js`.

`backend/jest.integration.config.mjs` needs no change (discovery is by the `*.integration-spec.ts` suffix). `backend/tests/database/integration/` is **out of scope** and stays where it is.

### References

- `backend/tests/support/auth/doubles/in-memory-repo.ts` (comment near line 177) — cites `tests/auth/integration/token-rotation.integration-spec.ts`; point it at `tests/integration/auth/session/token-rotation.integration-spec.ts`.
- `docs/agents/modules/auth/organizations/testing.md` — `tests/auth/integration/organization.service.integration-spec.ts` → `tests/integration/auth/organization/organization.service.integration-spec.ts`.
- `docs/agents/architecture/backend/testing.md` — already documents `backend/tests/integration/<module>/<area>/` (added by #162); no change expected, only confirm no old path remains.

### Scope decisions

- **Area sub-folders are kept** even though only 4 files move: `integration/auth/<area>/` mirrors the unit tree (`auth/<area>/`) and the Epic's target layout, so later modules and later integration specs slot in without another reshuffle. A flat `integration/auth/` was considered and rejected for that reason.
- **`backend/tests/database/integration/` stays out of scope.** It holds migration/schema specs that span modules (auth and todo) plus the shared helpers `test-data-source.ts` and `schema-inspection.ts`; it is not part of the auth module and moving it belongs to a separate, non-auth effort.
- **`test-data-source.ts` does not move.** It is shared by the database specs and every module's integration specs; the moved specs keep importing it from `tests/database/integration/`.
- **`backend/jest.config.mjs` is not touched.** Its `collectCoverageFrom` entry `!src/**/*.integration-spec.ts` is a harmless, defensive exclusion (no integration specs live under `src/` today); this move only touches `tests/`, so coverage is unaffected either way.

### Backward compatibility

No behavior change. Nothing outside the files listed above references the moved paths: CircleCI (`.circleci/config.yml`), `docker-compose`, and `backend/package.json` select integration specs only through `jest.integration.config.mjs`'s `testRegex` (`*.integration-spec.ts`), which is path-independent. Performance and security are not affected.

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
- `backend/tests/test-layout.spec.ts` is **not** changed (layout enforcement is deferred until every module is reorganized).
- Do not rewrite `docs/agents/issues/` or `docs/agents/plans/` (historical records).

## Benefits

- Integration specs get their own execution-class root (`backend/tests/integration/`), ready to run as a separate, parallel pipeline.
- The auth module folder holds only unit and e2e specs, organized by area as the rest of Epic #161 requires.
