# Backend Plan: Move mail test fixtures to `backend/tests/support/mail/fixtures/`

Main plan: [plan.md](plan.md)

## Overview
Pure move of eight fixture files, one path change in a spec, and two documentation updates. No file is renamed and no test text, assertion or fixture content changes.

## Context
Epic #161 set the layout `backend/tests/support/<module>/<kind>/`. The auth fixtures already follow it (#162); the mail fixtures are still in `backend/tests/mail/fixtures/`. Only `backend/tests/mail/template-registry.spec.ts` reads them.

Out of scope: `backend/tests/mail/support/mail-service.ts`, `backend/tests/todo/support/`, moving mail specs into areas, and extending `backend/tests/test-layout.spec.ts`.

## Implementation Steps

### Step 1 — Move the fixtures and update the spec
1. Record a baseline before the move: run `yarn test` (see [CI Checks](#ci-checks)) and note the suite and test counts.
2. Create `backend/tests/support/mail/`, then `git mv backend/tests/mail/fixtures backend/tests/support/mail/fixtures`. This carries `templates-empty/.gitkeep` along. Do not reformat any file: the specs assert trailing newlines.
3. In `backend/tests/mail/template-registry.spec.ts`, change the `fixture()` helper to:

   ```ts
   const fixture = (...segments: string[]): string =>
     join(__dirname, '..', 'support', 'mail', 'fixtures', ...segments);
   ```

4. Confirm that all four directories exist at the new path: `templates-ok`, `templates-broken`, `templates-missing-subject` and `templates-empty`. The `templates-empty` test cannot prove this, because `buildTemplateRegistry` also returns `{}` for a missing directory.
5. Run the tests and lint. Suite and test counts must match the baseline.

### Step 2 — Update the documentation
1. In `docs/agents/modules/mail.md`, change `tests/mail/fixtures/` to `tests/support/mail/fixtures/` in the `template-registry.spec.ts` entry.
2. In `docs/agents/architecture/backend/testing.md`, extend the "Shared mail test modules" entry: `mail-service.ts` is still in `tests/mail/support/`, and `tests/support/mail/fixtures/` holds the static template trees read by `template-registry.spec.ts`.
3. Search for `tests/mail/fixtures` across the repository. No reference may remain outside `docs/agents/issues/` and `docs/agents/plans/`.

## Files to Change
- `backend/tests/mail/fixtures/**` → `backend/tests/support/mail/fixtures/**` — move all eight files unchanged
- `backend/tests/mail/template-registry.spec.ts` — point `fixture()` at the new directory
- `docs/agents/modules/mail.md` — new fixtures path
- `docs/agents/architecture/backend/testing.md` — document the new fixtures location

## CI Checks
Run through Docker Compose, never directly on the host:
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`); `yarn test` is enough for the count comparison
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes
- `git diff -M --stat origin/main` must show the fixture files as pure renames.
- The Jest configs need no change: test discovery goes by file suffix, and the fixtures contain no `.ts` files.
- The path-escape test uses a path relative to the fixture directory, so the new depth does not affect it.
