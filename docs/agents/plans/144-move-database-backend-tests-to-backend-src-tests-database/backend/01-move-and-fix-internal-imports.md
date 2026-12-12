# Move the folder and fix imports inside it
Run `git mv backend/src/database/tests backend/src/tests/database` (`backend/src/tests/` already
exists), then rewrite the relative paths that now point to the wrong place. Sibling imports
(`./fake-query-runner.js`, `./schema-inspection.js`, `./test-data-source.js`) are unchanged.

- Top-level migration specs (`backend/src/tests/database/*-migration.spec.ts`, 7 files):
  `../migrations/<file>.js` → `../../database/migrations/<file>.js`.
- `integration/test-data-source.ts`:
  - `../../data-source.js` → `../../../database/data-source.js`;
  - `../../migrations/<file>.js` → `../../../database/migrations/<file>.js` (17 imports);
  - `../../../auth/entities/...` and `../../../todo/entities/...` stay **unchanged** (same depth,
    still resolve to `src/auth` / `src/todo`).
- `integration/migrations-registry.integration-spec.ts`:
  `join(__dirname, '..', '..', 'migrations')` → `join(__dirname, '..', '..', '..', 'database', 'migrations')`
  so it still resolves to `backend/src/database/migrations`.
- Check the other `integration/*.integration-spec.ts` files for any `../../` import of
  `migrations`/`data-source` and apply the same rewrite (grep `'\.\./\.\./'` in the moved folder).

## Files to Change
- `backend/src/database/tests/**` → `backend/src/tests/database/**`: `git mv` (17 files)
- `backend/src/tests/database/*-migration.spec.ts`: migration import paths
- `backend/src/tests/database/integration/test-data-source.ts`: `data-source` and migration import paths
- `backend/src/tests/database/integration/migrations-registry.integration-spec.ts`: `migrationsDir` path
- `backend/src/tests/database/integration/*.integration-spec.ts`: any remaining cross-folder imports
