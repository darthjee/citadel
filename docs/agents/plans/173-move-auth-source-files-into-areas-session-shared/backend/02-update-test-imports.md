# Update the test imports

Insert `session/` or `shared/` after `src/auth/` in the imports of the moved files. No spec moves, and no test text or assertion changes.

## Files to Change
- `backend/tests/auth/admin/admin.controller.review.e2e-spec.ts` — `token.service`
- `backend/tests/auth/login/auth.controller.spec.ts` — `session-status.service`
- `backend/tests/auth/session/session.service.spec.ts` — `session.service`
- `backend/tests/auth/session/session-status.service.spec.ts` — `session-status.service`, `token.service`
- `backend/tests/auth/session/token.service.spec.ts` — `token.service`
- `backend/tests/auth/shared/assert-any-field-present.spec.ts` — `assert-any-field-present`
- `backend/tests/auth/shared/dummy-digest.spec.ts` — `dummy-digest`
- `backend/tests/integration/auth/session/session.service.integration-spec.ts` — `session.service`
- `backend/tests/integration/auth/session/token-rotation.integration-spec.ts` — `token.service`
- `backend/tests/support/auth/services/admin-service.ts` — `token.service`
- `backend/tests/support/auth/services/auth-service.ts` — `token.service`
- `backend/tests/support/auth/services/authorization-request.service.test-support.ts` — `token.service`
