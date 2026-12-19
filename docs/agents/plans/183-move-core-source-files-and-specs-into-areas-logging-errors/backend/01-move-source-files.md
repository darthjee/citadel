# Move the source files

Create the two area folders and move the files with `git mv`, keeping their names. Do not add `index.ts` files or new Nest modules.

- Into `backend/src/core/logging/`: `log-context.ts`, `logger.service.ts`, `logging.module.ts`, `request-context.middleware.ts`, `request-context.service.ts`.
- Into `backend/src/core/errors/`: `error-codes.ts`, `http-exception.filter.ts`, `locked.exception.ts`.

The moved files import only each other. Inside `logging/`, and between `http-exception.filter.ts` and `error-codes.ts`, the `./` imports stay as they are. The one that changes is in `http-exception.filter.ts`: `./logger.service.js` becomes `../logging/logger.service.js`.

No core file that stays in the root imports a moved file. Then update the importers below, and check with `yarn build` and `yarn lint_fix`.

## Files to Change

- `backend/src/core/` — the 8 files above move to `logging/` and `errors/`
- `backend/src/core/errors/http-exception.filter.ts` — logger import
- `backend/src/app.module.ts` — import `core/errors/http-exception.filter.js`, `core/logging/logging.module.js`, `core/logging/request-context.middleware.js`
- `backend/src/auth/account/account.service.ts` — import `core/errors/locked.exception.js`
- `backend/src/auth/admin/admin.service.ts` — import `core/errors/error-codes.js`
- `backend/src/auth/auth.service.ts` — import `core/errors/error-codes.js`
- `backend/src/auth/cleanup/auth-cleanup.service.ts` — import `core/logging/logger.service.js`
- `backend/src/auth/events/password-recovery-requested.listener.ts` — import `core/logging/logger.service.js`
- `backend/src/auth/password-recovery/password-reset.service.ts` — import `core/logging/logger.service.js`
- `backend/src/health/health.service.ts` — import `core/logging/logger.service.js`
- `backend/src/mail/mail.module.ts` — import `core/logging/logger.service.js`
- `backend/src/mail/mail.service.ts` — import `core/logging/logger.service.js`
- `backend/src/main.ts` — import `core/logging/logger.service.js`
- `backend/src/pidgey/pidgey.module.ts` — import `core/logging/logger.service.js`
- `backend/src/todo/todo.service.ts` — import `core/errors/error-codes.js`
