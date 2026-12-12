# Move the files and fix imports

Move every file under `backend/src/tests/` to `backend/tests/` with `git mv` (e.g. `git mv backend/src/tests backend/tests`), keeping the `<module>/` sub-structure (`auth`, `core`, `database`, `health`, `mail`, `pidgey`, `todo`, plus `test-layout.spec.ts`).

The depth of each test file relative to `backend/` is unchanged, so every relative import from a test file into application code gains a `src/` segment right after the `../` run that reaches `backend/`: e.g. in `tests/auth/foo.spec.ts`, `'../../auth/auth.service.js'` → `'../../src/auth/auth.service.js'`; in `tests/auth/support/x.ts`, `'../../../auth/...'` → `'../../../src/auth/...'`. Imports between test files (e.g. `./auth.controller.e2e-test-support.js`, `../support/in-memory-repo.js`) do not change. Current import targets into app code: `app.module.js`, `auth`, `core`, `database`, `health`, `mail`, `pidgey`, `todo`.

Also fix path-based lookups that resolve app files from `__dirname`:

- `tests/database/integration/migrations-registry.integration-spec.ts`: `join(__dirname, '..', '..', '..', 'database', 'migrations')` → `join(__dirname, '..', '..', '..', 'src', 'database', 'migrations')`.
- Grep the moved tree for any other `__dirname` / `process.cwd()` / string paths pointing at app sources or templates (e.g. `mail/templates`) and fix them the same way.

## Files to Change

- `backend/src/tests/**` → `backend/tests/**` — moved.
- `backend/tests/**/*.ts` — relative imports into application code gain `src/`.
- `backend/tests/database/integration/migrations-registry.integration-spec.ts` — migrations directory path.
