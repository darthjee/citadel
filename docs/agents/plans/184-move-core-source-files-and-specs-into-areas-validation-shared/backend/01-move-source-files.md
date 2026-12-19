# Move the source files

Before moving anything, run `yarn test` and `yarn test:integration` through `docker-compose` and note the suite and test counts, to compare in step 4.

Then `git mv`, keeping names:

- to `backend/src/core/validation/`: `parse-id.ts`, `strict-validation.pipe.ts`, `string-validators.ts`
- to `backend/src/core/shared/`: `boolean-metadata.ts`, `client-request.ts`, `lazy-module-loader.service.ts`, `lockout-state.ts`, `numeric-config.ts`, `token-hash.ts`

None of them has relative imports, so their content does not change. Leave the `import('../widget/widget.module.js')` example in the `lazy-module-loader.service.ts` comment as it is. Update the import (and re-export) specifiers in the importers below.

## Files to Change
- `backend/src/app.module.ts` — `lazy-module-loader.service`
- `backend/src/core/admin.guard.ts`, `jwt.guard.ts`, `owner-context.guard.ts` — `boolean-metadata`
- `backend/src/core/parse-org-id.ts` — import and re-export of `parse-id`
- `backend/src/auth/auth.controller.ts`, `authorization-request.controller.ts` — `client-request`
- `backend/src/auth/authorization-request.service.ts` — `token-hash`
- `backend/src/auth/authorization-request-abuse-guard.service.ts`, `account/account-edit-abuse-guard.service.ts` — `lockout-state`, `numeric-config`
- `backend/src/auth/cleanup/auth-cleanup.service.ts` — `numeric-config`
- `backend/src/auth/password-recovery/password-recovery-abuse-guard.service.ts` — `numeric-config`, `token-hash`
- `backend/src/auth/password-recovery/password-reset.service.ts`, `session/token.service.ts` — `token-hash`
- `backend/src/auth/organization.controller.ts` — `strict-validation.pipe`
- `backend/src/auth/dto/organization-name.dto.ts` — import and re-export of `string-validators`
- `backend/src/todo/todo.controller.ts` — `parse-id`, `strict-validation.pipe`
- `backend/src/todo/todo.service.ts` — `parse-id`
- `backend/src/todo/dto/create-todo-item.dto.ts`, `todo-list-name.dto.ts`, `update-todo-item.dto.ts` — `string-validators`
