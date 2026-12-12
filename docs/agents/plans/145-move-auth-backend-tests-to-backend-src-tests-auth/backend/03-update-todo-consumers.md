# Update the todo consumers
Two `todo` test files import `auth` test helpers. Point them at the new location (the files themselves stay put until #146):

- `backend/src/todo/tests/support/build-todo-test-app.ts`: `'../../../auth/tests/<x>'` → `'../../../tests/auth/<x>'` for `organization.controller.e2e-test-support.js`, `support/auth-requests.js`, `support/build-auth-test-app.js` and `support/in-memory-repo.js`.
- `backend/src/todo/tests/todo.controller.validation.e2e-spec.ts`: `'../../auth/tests/support/error-body.js'` → `'../../tests/auth/support/error-body.js'`.

Re-grep `backend/src` for `auth/tests` to make sure no other consumer is left (only the upstream URL comment in `support/in-memory-session-lookup.ts` should remain).

## Files to Change
- `backend/src/todo/tests/support/build-todo-test-app.ts` — four import paths.
- `backend/src/todo/tests/todo.controller.validation.e2e-spec.ts` — one import path.
