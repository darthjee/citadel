# Update docs and the integration config comment
Point every reference at the new location (`src/tests/database/...` / `tests/database/...`,
keeping each file's existing prefix style).

## Files to Change
- `docs/agents/environment-variables.md`: the last column of the five `CITADEL_PLACEHOLDER_TEST_MYSQL_*`
  rows becomes `backend/src/tests/database/integration/`
- `docs/agents/architecture/backend/testing.md`: `src/database/tests/integration/` → `src/tests/database/integration/`
- `docs/agents/modules/auth/organizations/testing.md`: `database/tests/auth-create-organizations-migration.spec.ts`
  → `tests/database/auth-create-organizations-migration.spec.ts`
- `docs/agents/modules/todo.md`: the three `database/tests/...` references → `tests/database/...`
- `backend/jest.integration.config.mjs`: the comment's
  `src/database/tests/integration/test-data-source.ts` → `src/tests/database/integration/test-data-source.ts`
  (comment only, no config value changes)
