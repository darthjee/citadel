# Move the source files

`git mv` the 7 files into `backend/src/core/cache/` and `backend/src/core/origin/`, keeping their names. Their own relative imports only point to files of the same area (`./…`), so the moved files need no edit.

Then update the importers:

- `./core/<file>.js` becomes `./core/cache/<file>.js` or `./core/origin/<file>.js` (same for `../core/` and `../../core/`).
- In `owner-scoped.decorator.ts`, which stays in the root, `./<file>.js` becomes `./cache/<file>.js`.

## Files to Change
- `backend/src/core/cache-class.ts` — move to `cache/`
- `backend/src/core/cache-invalidation.decorator.ts` — move to `cache/`
- `backend/src/core/cache-invalidation.interceptor.ts` — move to `cache/`
- `backend/src/core/cache-policy.decorator.ts` — move to `cache/`
- `backend/src/core/cache-policy.interceptor.ts` — move to `cache/`
- `backend/src/core/cors-config.ts` — move to `origin/`
- `backend/src/core/origin.guard.ts` — move to `origin/`
- `backend/src/core/owner-scoped.decorator.ts` — three cache imports
- `backend/src/main.ts` — `cors-config` import
- `backend/src/app.module.ts` — both interceptors and `OriginGuard`
- `backend/src/auth/admin/admin.controller.ts` — cache imports
- `backend/src/auth/auth.controller.ts` — cache imports
- `backend/src/auth/authorization-request.controller.ts` — cache imports
- `backend/src/auth/organization.controller.ts` — cache imports
- `backend/src/health/health.controller.ts` — cache imports
