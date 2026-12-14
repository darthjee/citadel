# Update the docs

`docs/agents/architecture/backend/testing.md` becomes the single source for the test layout; other files get a one-line summary plus a link. Keep every file under the 300-line ceiling.

- `docs/agents/architecture/backend/testing.md`:
  - add a **Test layout** bullet: specs at `backend/tests/<module>/<area>/` (unit and e2e side by side), helpers at `backend/tests/support/<module>/<kind>/`, integration specs at `backend/tests/integration/<module>/<area>/`; modules not yet migrated keep the flat `backend/tests/<module>/` layout until their own issue;
  - update the **Test root** bullet accordingly;
  - restructure **Shared auth test modules** (now `tests/support/auth/`) by kind — `apps/`, `services/`, `doubles/`, `requests/`, `fixtures/`, `expectations/` — keeping "none registers jest hooks at import time" and "helpers taking the e2e context read its getters at call time", and noting the type-only `requests/` → `apps/` direction;
  - fix the `tests/auth/support/in-memory-repo.ts` and `tests/auth/auth.controller.e2e-test-support.ts` references.
- `docs/agents/contributing.md` (the "specs … under `tests/<module>/`" lines), `.claude/agents/backend.md` (`### Tests (Jest)` first bullet), `docs/agents/folder-structure.md` (`tests/` row): one-line summary + link to `architecture/backend/testing.md`.
- `docs/agents/modules/auth/testing.md`: new paths for `in-memory-session-lookup.ts`, `in-memory-repo.ts`, `auth.controller.e2e-test-support.ts`, `authorization-request.controller.e2e-test-support.ts` (spec paths stay until #164–#166).
- `docs/agents/modules/auth/organizations/testing.md`: new path for `in-memory-organization-repos.ts`.

Commit steps 03 and 04 together as the second commit.

## Files to Change
- `docs/agents/architecture/backend/testing.md`
- `docs/agents/contributing.md`
- `.claude/agents/backend.md`
- `docs/agents/folder-structure.md`
- `docs/agents/modules/auth/testing.md`
- `docs/agents/modules/auth/organizations/testing.md`
