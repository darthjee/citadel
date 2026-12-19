# Move the specs

`git mv` these files from `backend/tests/core/` to `backend/tests/core/access/`: `admin.guard.spec.ts`, `current-user.decorator.spec.ts`, `jwt.guard.spec.ts`, `secret-keys.spec.ts`.

In the moved specs, `'../../src/core/<file>.js'` becomes `'../../../src/core/access/<file>.js'`. These are their only relative imports. Assertions do not change.

## Files to Change
- The 4 moved specs — import depth and path
- `backend/tests/core/app.module.spec.ts` — `admin.guard` and `jwt.guard` imports; the file itself stays where it is
- `backend/tests/core/logging/request-logging.e2e-spec.ts` — `admin.guard`, `jwt.guard`, `public.decorator` and `session-lookup` imports
- `backend/tests/support/auth/apps/build-auth-test-app.ts` — `admin.guard`, `jwt.guard` and `session-lookup` imports
- `backend/tests/support/auth/apps/auth.controller.e2e-test-support.ts` — `public.decorator` import
- `backend/tests/support/auth/doubles/in-memory-session-lookup.ts` — `session-lookup` import
