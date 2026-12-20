# Issue: Move mail test fixtures to `backend/tests/support/mail/fixtures/`

## Description

Move the mail test fixtures into the shared test-support tree, so every backend fixture follows the `backend/tests/support/<module>/fixtures/` layout. This is a pure move: no file is renamed and no test behaviour changes.

## Problem

Backend test fixtures are not in one consistent place:

- `backend/tests/mail/fixtures/`: static template trees (`.txt`, `.html`) read from disk, inside the module's spec folder.
- `backend/tests/support/auth/fixtures/`: TypeScript row builders and lookups (`auth-fixtures.ts`, `token-rows.ts`), moved there by #162.

Epic #161 set the convention `backend/tests/support/<module>/<kind>/`, with `fixtures` as one of the kinds. `mail` has not been migrated to it, so it is the only fixtures directory out of place.

## Expected Behavior

- `backend/tests/mail/fixtures/` no longer exists; its four template trees live, unchanged, in `backend/tests/support/mail/fixtures/`.
- `backend/tests/mail/template-registry.spec.ts` reads them from the new location and passes.
- The documentation cites only the new path.

## Solution

Move the whole tree, without renaming anything:

| From | To |
| --- | --- |
| `backend/tests/mail/fixtures/templates-ok/` | `backend/tests/support/mail/fixtures/templates-ok/` |
| `backend/tests/mail/fixtures/templates-broken/` | `backend/tests/support/mail/fixtures/templates-broken/` |
| `backend/tests/mail/fixtures/templates-missing-subject/` | `backend/tests/support/mail/fixtures/templates-missing-subject/` |
| `backend/tests/mail/fixtures/templates-empty/` (with `.gitkeep`) | `backend/tests/support/mail/fixtures/templates-empty/` |

Then update the only consumer, the `fixture()` helper in `backend/tests/mail/template-registry.spec.ts`, to resolve `join(__dirname, '..', 'support', 'mail', 'fixtures', ...segments)`.

### What counts as a fixture

A file whose main purpose is providing test data: static files read from disk, or builders and lookups of rows and payloads. `token-rows.ts` stays in `fixtures/`, as #161 already decided. Constants and data embedded in a file whose main export is something else stay where they are ("a helper goes to the kind matching its main export").

### Scope

**In scope:** the mail fixtures tree, its consumer, and the documentation that cites it.

**Out of scope:**

- `backend/tests/mail/support/mail-service.ts` and `backend/tests/todo/support/`, including the owner fixtures in `owner-matrix.ts`. They are helpers of other kinds and belong to the migration of those modules.
- Moving the mail specs into areas.
- Auth fixtures: already in the right place.
- Data defined inline in specs.
- Layout enforcement in `backend/tests/test-layout.spec.ts`: deferred by #161 until every module is migrated.

### Edge cases

- **Silent pass on a wrong path:** `buildTemplateRegistry` returns `{}` for a missing directory, so the `templates-empty` test passes even if that directory was not moved. Confirm the directory exists at the new path.
- **`.gitkeep`:** it must move too, otherwise git drops `templates-empty/`.
- **Trailing newlines:** specs assert file content verbatim, so the files must be moved with `git mv` and not reformatted.

### Backward compatibility

Only test code is affected; nothing in `src/`, the build, the Jest configs or CI references the path. References to update:

- `docs/agents/modules/mail.md`: cites `tests/mail/fixtures/`.
- `docs/agents/architecture/backend/testing.md`: list `tests/support/mail/fixtures/` under the shared mail test modules.

`docs/agents/issues/` and `docs/agents/plans/` are historical records and are not rewritten.

### Alternatives considered

| Alternative | Decision | Why |
| --- | --- | --- |
| Top-level `backend/tests/fixtures/<module>/` for every module | Rejected | Adds an exception to the #161 convention, moves the auth fixtures again and rewrites the imports of 15 files |
| `backend/tests/fixtures/<module>/` for static files only, code in `support/` | Rejected | "Fixtures" would mean two different places |
| Leave as is | Rejected | Keeps `mail` inconsistent with the documented layout |

### Testing strategy

No new specs. Commands run through Docker Compose (`docker-compose run --rm citadel_placeholder_tests yarn <script>`), compared with a baseline on `main`:

1. `yarn test`: same number of suites and tests, all passing.
2. `yarn lint` passes.
3. `git diff -M --stat main`: fixture files appear as pure renames.
4. `backend/tests/mail/fixtures/` no longer exists, and all four template directories exist at the new path.
5. No reference to `tests/mail/fixtures` remains outside `docs/agents/issues/` and `docs/agents/plans/`.

### Performance & security

No impact: only test files and documentation change.

## Benefits

- One predictable location for fixtures, matching the convention from Epic #161 and the auth fixtures moved by #162.
- `backend/tests/mail/` gets one step closer to holding only specs.
