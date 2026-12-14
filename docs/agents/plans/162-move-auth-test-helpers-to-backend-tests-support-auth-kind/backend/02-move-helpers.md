# Move the helpers (git mv only)

Create the six kind directories and `git mv` each of the 22 files per the move map in [backend.md](../backend.md). Make no content change. `backend/tests/auth/support/` must be empty and removed afterwards.

Commit this alone (e.g. `refactor(tests): move auth test helpers to tests/support/auth/<kind>/ (issue #162)`), so rename detection is exact.

## Files to Change
- `backend/tests/auth/support/build-auth-test-app.ts` → `backend/tests/support/auth/apps/build-auth-test-app.ts`
- `backend/tests/auth/auth.controller.e2e-test-support.ts` → `backend/tests/support/auth/apps/auth.controller.e2e-test-support.ts`
- `backend/tests/auth/authorization-request.controller.e2e-test-support.ts` → `backend/tests/support/auth/apps/authorization-request.controller.e2e-test-support.ts`
- `backend/tests/auth/organization.controller.e2e-test-support.ts` → `backend/tests/support/auth/apps/organization.controller.e2e-test-support.ts`
- `backend/tests/auth/owner-scoped.e2e-test-support.ts` → `backend/tests/support/auth/apps/owner-scoped.e2e-test-support.ts`
- `backend/tests/auth/support/auth-service.ts` → `backend/tests/support/auth/services/auth-service.ts`
- `backend/tests/auth/support/admin-service.ts` → `backend/tests/support/auth/services/admin-service.ts`
- `backend/tests/auth/support/password-reset-service.ts` → `backend/tests/support/auth/services/password-reset-service.ts`
- `backend/tests/auth/support/auth-cleanup.ts` → `backend/tests/support/auth/services/auth-cleanup.ts`
- `backend/tests/auth/authorization-request.service.test-support.ts` → `backend/tests/support/auth/services/authorization-request.service.test-support.ts`
- `backend/tests/auth/support/in-memory-repo.ts` → `backend/tests/support/auth/doubles/in-memory-repo.ts`
- `backend/tests/auth/support/in-memory-organization-repos.ts` → `backend/tests/support/auth/doubles/in-memory-organization-repos.ts`
- `backend/tests/auth/support/in-memory-session-lookup.ts` → `backend/tests/support/auth/doubles/in-memory-session-lookup.ts`
- `backend/tests/auth/support/repo.ts` → `backend/tests/support/auth/doubles/repo.ts`
- `backend/tests/auth/support/auth-requests.ts` → `backend/tests/support/auth/requests/auth-requests.ts`
- `backend/tests/auth/support/session-requests.ts` → `backend/tests/support/auth/requests/session-requests.ts`
- `backend/tests/auth/support/recovery-requests.ts` → `backend/tests/support/auth/requests/recovery-requests.ts`
- `backend/tests/auth/support/admin-review.ts` → `backend/tests/support/auth/requests/admin-review.ts`
- `backend/tests/auth/support/auth-fixtures.ts` → `backend/tests/support/auth/fixtures/auth-fixtures.ts`
- `backend/tests/auth/support/token-rows.ts` → `backend/tests/support/auth/fixtures/token-rows.ts`
- `backend/tests/auth/support/error-body.ts` → `backend/tests/support/auth/expectations/error-body.ts`
- `backend/tests/auth/support/expectations.ts` → `backend/tests/support/auth/expectations/expectations.ts`
