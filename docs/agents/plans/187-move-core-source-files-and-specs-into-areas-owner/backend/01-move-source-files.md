# Move the source files

`git mv` these files from `backend/src/core/` to `backend/src/core/owner/`: `current-owner.decorator.ts`, `min-org-role.decorator.ts`, `org-role.ts`, `organization-membership-lookup.ts`, `owner-context.guard.ts`, `owner-context.ts`, `owner-scoped.decorator.ts`, `parse-org-id.ts`.

Imports between these files stay as `./`. In every importer, insert `owner/` after `core/` in the specifier (for example `'../core/org-role.js'` becomes `'../core/owner/org-role.js'`).

## Files to Change
- `backend/src/core/owner/owner-context.guard.ts` — `./shared/boolean-metadata.js` becomes `../shared/boolean-metadata.js`
- `backend/src/core/owner/owner-scoped.decorator.ts` — the three `./cache/` imports become `../cache/`
- `backend/src/core/owner/parse-org-id.ts` — the `./validation/parse-id.js` import and re-export become `../validation/parse-id.js`
- `backend/src/app.module.ts` — `owner-context.guard` import; providers untouched
- `backend/src/types/express.d.ts` — `owner-context` import
- `backend/src/auth/auth.module.ts` — `organization-membership-lookup` import
- `backend/src/auth/entities/organization-membership.entity.ts` — `org-role` import
- `backend/src/auth/organization-invalidation.ts`, `backend/src/auth/organization.controller.ts` — `parse-org-id` import
- `backend/src/auth/organization.service.ts` — `org-role`, `organization-membership-lookup` and `parse-org-id` imports
- `backend/src/todo/todo.controller.ts` — `current-owner.decorator`, `min-org-role.decorator`, `org-role`, `owner-context` and `owner-scoped.decorator` imports
- `backend/src/todo/todo.service.ts` — `owner-context` import
