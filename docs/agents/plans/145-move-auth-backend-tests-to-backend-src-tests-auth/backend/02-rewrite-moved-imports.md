# Rewrite imports in the moved files
Fix the relative imports that now resolve to the wrong place:

- Top-level files (`src/tests/auth/*.ts`): imports of the auth module, `'../<x>'` (e.g. `../entities/user.entity.js`, `../auth.service.js`, `../dto/...`, `../events/...`), become `'../../auth/<x>'`.
- Files in `support/` and `integration/`: `'../../<x>'` pointing into the auth module becomes `'../../../auth/<x>'`.
- Imports of other modules (`../../core/...`, `../../mail/...`, `../../../core/...`) and imports between test files (`./support/...`, `../support/...`, `./*.e2e-test-support.js`) stay **unchanged**.
- The 4 `integration/*.integration-spec.ts` files: `'../../../tests/database/integration/test-data-source.js'` becomes `'../../database/integration/test-data-source.js'` (the old form still resolves, but normalize it to the direct sibling path).
- Check for any `jest.mock(...)`/`jest.requireActual(...)` path strings and rewrite them the same way (none found during planning, but verify).

Run `yarn lint --fix` (via docker-compose) to settle `import/order`, then commit.

## Files to Change
- `backend/src/tests/auth/*.ts` — auth-module imports `../` → `../../auth/`.
- `backend/src/tests/auth/support/*.ts` — auth-module imports `../../` → `../../../auth/`.
- `backend/src/tests/auth/integration/*.integration-spec.ts` — auth-module imports `../../` → `../../../auth/`; `test-data-source` import → `../../database/integration/test-data-source.js`.
