# Move the specs and the helper

Move with `git mv`, keeping the names:

- Into `backend/tests/core/logging/`: `log-context.spec.ts`, `logger.service.spec.ts`, `request-context.middleware.spec.ts`, `request-context.service.spec.ts`, `request-logging.e2e-spec.ts`.
- Into `backend/tests/core/errors/`: `http-exception.filter.spec.ts`.
- Into `backend/tests/support/core/doubles/`: `console-spies.test-support.ts`.

In the moved specs:

- `../../src/` becomes `../../../src/`, and imports of moved source files gain their area folder.
- `logger.service.spec.ts` and `request-logging.e2e-spec.ts` import the helper from `../../support/core/doubles/console-spies.test-support.js`.
- `request-logging.e2e-spec.ts` also imports `admin.guard.js`, `jwt.guard.js`, `public.decorator.js` and `session-lookup.js`, which stay in the root of `core/` until #186: only their depth changes.

Then update the importers below, which do not move. Change no assertion. Check with `yarn lint_fix`, `yarn test` and `yarn test:integration`.

## Files to Change

- `backend/tests/core/` — the 6 specs move to `logging/` and `errors/`
- `backend/tests/core/console-spies.test-support.ts` — moves to `backend/tests/support/core/doubles/`
- `backend/tests/auth/account/account.service.spec.ts` — import `core/errors/locked.exception.js`
- `backend/tests/auth/account/auth.controller.account.e2e-spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/account/auth.controller.user-status.e2e-spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/account/auth.service.assert-available-for-update.spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/admin/admin.controller.e2e-spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/admin/admin.controller.review.e2e-spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/admin/admin.service.approve-user.spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/admin/admin.service.deny-user.spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/device-authorization/authorization-request.controller.abuse-hardening.e2e-spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/device-authorization/authorization-request.controller.poll.e2e-spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/login/auth.controller.csrf.e2e-spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/login/auth.controller.guard.e2e-spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/login/auth.controller.login.e2e-spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/login/auth.controller.register.e2e-spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/login/auth.service.login.spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/login/auth.service.register.spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/password-recovery/auth.controller.recovery-status.e2e-spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/password-recovery/auth.controller.reset-password.e2e-spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/auth/session/auth.controller.session-gate.e2e-spec.ts` — import `core/errors/error-codes.js`
- `backend/tests/core/owner-scoped.module.e2e-spec.ts` — import `core/errors/http-exception.filter.js`, `core/logging/logging.module.js`
- `backend/tests/core/strict-validation.pipe.spec.ts` — import `core/errors/http-exception.filter.js`, `core/logging/logging.module.js`
- `backend/tests/health/health.service.spec.ts` — import `core/logging/logger.service.js`
- `backend/tests/integration/auth/cleanup/auth-cleanup.service.integration-spec.ts` — import `core/logging/logger.service.js`
- `backend/tests/pidgey/pidgey.module.spec.ts` — import `core/logging/logging.module.js`
- `backend/tests/support/auth/apps/build-auth-test-app.ts` — import `core/errors/http-exception.filter.js`, `core/logging/logging.module.js`
- `backend/tests/support/auth/expectations/expectations.ts` — import `core/errors/error-codes.js`
- `backend/tests/support/auth/services/auth-cleanup.ts` — import `core/logging/logger.service.js`
