# Move the specs

`git mv`, keeping names:

- to `backend/tests/core/validation/`: `parse-id.spec.ts`, `strict-validation.pipe.spec.ts`, `string-validators.spec.ts`
- to `backend/tests/core/shared/`: `boolean-metadata.spec.ts`, `client-request.spec.ts`, `lazy-module-loader.spec.ts`, `lockout-state.spec.ts`, `numeric-config.spec.ts`, `token-hash.spec.ts`

In the moved specs, imports of `src/` go one level deeper (`../../src/` becomes `../../../src/`) and point at the new area. `strict-validation.pipe.spec.ts` also imports from `core/errors/` and `core/logging/`: only its depth changes there.

In `test-layout.spec.ts`, change `join('core', 'lazy-module-loader.service.ts')` to `join('core', 'shared', 'lazy-module-loader.service.ts')`. This is the only allowed assertion change. It is a string, so only `yarn test` catches a miss.

## Files to Change
- The 9 moved specs — relative import paths
- `backend/tests/test-layout.spec.ts` — the path string above
- `backend/tests/core/owner-scoped.coverage.spec.ts` — `strict-validation.pipe`
- `backend/tests/core/owner-scoped.module.e2e-spec.ts` — `lazy-module-loader.service`
- `backend/tests/support/auth/apps/owner-scoped.e2e-test-support.ts` — `strict-validation.pipe`
- `backend/tests/support/auth/fixtures/token-rows.ts` — `token-hash`
- `token-hash` importers under `backend/tests/auth/`: `device-authorization/authorization-request.controller.poll.e2e-spec.ts`, `login/auth.controller.login.e2e-spec.ts`, `login/auth.controller.register.e2e-spec.ts`, `password-recovery/auth.controller.recovery-throttle.e2e-spec.ts`, `password-recovery/auth.controller.reset-password.e2e-spec.ts`, `password-recovery/password-recovery-abuse-guard.service.spec.ts`, `session/auth.controller.session-gate.e2e-spec.ts`
