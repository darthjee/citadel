# Rewrite imports and path comments

Update every relative specifier that pointed at a moved helper, keeping the `.js` suffix. Find importers with `grep -rln "support/\|test-support" backend/tests`.

1. **Auth specs (still flat in `backend/tests/auth/`)**: `./support/<name>.js` and `./<name>.(e2e-)test-support.js` → `../support/auth/<kind>/<name>.js`.
2. **Helpers importing helpers** (now in `backend/tests/support/auth/<kind>/`): same kind → `./<name>.js`; other kind → `../<kind>/<name>.js`. Known edges:
   - `apps/{auth.controller,authorization-request.controller}.e2e-test-support.ts` → `../requests/auth-requests.js`, `./build-auth-test-app.js`, `../doubles/in-memory-repo.js`;
   - `apps/organization.controller.e2e-test-support.ts` → `../requests/auth-requests.js`, `./build-auth-test-app.js`;
   - `apps/build-auth-test-app.ts` → `../doubles/in-memory-{repo,organization-repos,session-lookup}.js`;
   - `requests/admin-review.ts` → `./auth-requests.js`, `./session-requests.js`, `../fixtures/token-rows.js`, `../apps/auth.controller.e2e-test-support.js`;
   - `requests/{recovery-requests,session-requests}.ts`, `fixtures/token-rows.ts` → `../apps/auth.controller.e2e-test-support.js` (type-only);
   - `services/{auth-service,admin-service,password-reset-service}.ts` → `../doubles/repo.js`;
   - `doubles/in-memory-organization-repos.ts` → `./in-memory-repo.js`.
3. **Helpers importing production code**: `../../../src/…` (from old `support/`) and `../../src/…` (from the old loose files) → `../../../../src/…`.
4. **`todo` consumers**:
   - `backend/tests/todo/support/build-todo-test-app.ts` → `../../support/auth/apps/organization.controller.e2e-test-support.js`, `../../support/auth/requests/auth-requests.js`, `../../support/auth/apps/build-auth-test-app.js`, `../../support/auth/doubles/in-memory-repo.js`;
   - `backend/tests/todo/todo.controller.validation.e2e-spec.ts` → `../support/auth/expectations/error-body.js`.
5. **Path comments**: in `doubles/in-memory-session-lookup.ts`, change only the path part of the GitHub URL to `backend/tests/support/auth/doubles/in-memory-session-lookup.ts`. Leave the comment in `doubles/in-memory-repo.ts` citing `tests/auth/integration/token-rotation.integration-spec.ts` as is (sub-issue #163 moves that spec and updates it).
6. Run `yarn lint_fix` to re-sort imports.

## Files to Change
- `backend/tests/auth/*.spec.ts`, `backend/tests/auth/*.e2e-spec.ts` — helper import specifiers
- `backend/tests/support/auth/**/*.ts` — helper-to-helper and `src` specifiers, the URL comment
- `backend/tests/todo/support/build-todo-test-app.ts`, `backend/tests/todo/todo.controller.validation.e2e-spec.ts` — auth helper specifiers
