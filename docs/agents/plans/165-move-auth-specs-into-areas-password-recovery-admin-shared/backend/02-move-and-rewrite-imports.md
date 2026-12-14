# Move the specs and rewrite imports

`git mv` each file (filenames unchanged):

- `password-recovery/`: `auth.controller.recovery.e2e-spec.ts`, `auth.controller.recovery-status.e2e-spec.ts`, `auth.controller.recovery-throttle.e2e-spec.ts`, `auth.controller.reset-password.e2e-spec.ts`, `auth.service.recover.spec.ts`, `auth.service.reset-password.spec.ts`, `password-reset.service.issue-token.spec.ts`, `password-reset.service.recover.spec.ts`, `password-reset.service.reset-password.spec.ts`, `password-recovery-abuse-guard.service.spec.ts`, `password-recovery-requested.listener.spec.ts` (11)
- `admin/`: `admin.controller.e2e-spec.ts`, `admin.controller.review.e2e-spec.ts`, `admin.controller.search.e2e-spec.ts`, `admin.service.approve-user.spec.ts`, `admin.service.deny-user.spec.ts`, `admin.service.edit-user.spec.ts`, `admin.service.generate-recovery-link.spec.ts`, `admin.service.search-users.spec.ts`, `admin.service.send-recovery-email.spec.ts` (9)
- `shared/`: `assert-any-field-present.spec.ts`, `dummy-digest.spec.ts` (2)

Then, in each moved file only, rewrite import specifiers (keep the `.js` suffix, including `import type` lines):

- `'../../src/…'` → `'../../../src/…'`
- `'../support/auth/…'` → `'../../support/auth/…'`

Run `yarn lint_fix` (via docker-compose) to settle `import/order`.

## Files to Change
- `backend/tests/auth/*.ts` (22 files listed above) → `backend/tests/auth/<area>/` — rename plus import-specifier edits only
