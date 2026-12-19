# Move the source files

`git mv` these files from `backend/src/core/` to `backend/src/core/access/`: `access-token-payload.ts`, `admin-only.decorator.ts`, `admin.guard.ts`, `current-user.decorator.ts`, `jwt.guard.ts`, `public.decorator.ts`, `secret-keys.ts`, `session-lookup.ts`.

Imports between these files stay as `./`. In every importer, insert `access/` after `core/` in the specifier (for example `'../core/jwt.guard.js'` becomes `'../core/access/jwt.guard.js'`).

## Files to Change
- `backend/src/core/access/admin.guard.ts`, `backend/src/core/access/jwt.guard.ts` — `./shared/boolean-metadata.js` becomes `../shared/boolean-metadata.js`
- `backend/src/core/access/access-token-payload.ts` — the comment cites `backend/src/core/access/jwt.guard.ts`
- `backend/src/main.ts` — `secret-keys` import
- `backend/src/app.module.ts` — `admin.guard`, `jwt.guard` and `secret-keys` imports; providers untouched
- `backend/src/types/express.d.ts` — `access-token-payload` import
- `backend/src/health/health.controller.ts` — `public.decorator` import
- `backend/src/auth/auth.controller.ts`, `backend/src/auth/authorization-request.controller.ts` — `access-token-payload`, `current-user.decorator` and `public.decorator` imports
- `backend/src/auth/organization.controller.ts` — `access-token-payload` and `current-user.decorator` imports
- `backend/src/auth/auth.module.ts`, `backend/src/auth/session/session.service.ts` — `session-lookup` import
- `backend/src/auth/admin/admin.controller.ts` — `access-token-payload`, `admin-only.decorator` and `current-user.decorator` imports
