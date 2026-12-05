# Backend Plan: Split the auth, admin and password-reset service specs

Main plan: [plan.md](plan.md)

## Context
Three service specs are organised by service, with one top-level `describe` per public method. The `authorization-request.service.*.spec.ts` files already split one behaviour per file, with shared arrangement in a test-support module. `buildAuthService` and `buildAdminService` exist already (`support/auth-service.ts`, `support/admin-service.ts`). `PasswordResetService` has no harness: it is built inline with five mocks. Current sizes: `auth.service.spec.ts` 18996 B, `admin.service.spec.ts` 16993 B, `password-reset.service.spec.ts` 12309 B. No production source change is allowed; no assertion may be deleted or weakened.

All commands run through docker-compose, never on the host. Relative imports use explicit `.js` extensions. Support modules never register `beforeEach`/`afterEach` at import time.

## Steps

- [01 — Capture the baseline](backend/01-capture-baseline.md)
- [02 — Add the password-reset harness and split its spec](backend/02-split-password-reset-spec.md)
- [03 — Split the admin service spec](backend/03-split-admin-spec.md)
- [04 — Split the auth service spec](backend/04-split-auth-spec.md)
- [05 — Verify names, coverage, lint and size](backend/05-verify.md)

## CI Checks
- `backend`: `docker-compose run citadel_placeholder_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes
- Every test's full name (outer `describe` wrapper included) must be preserved verbatim. Each new file therefore keeps the wrapper `describe('AuthService' | 'AdminService' | 'PasswordResetService', …)` around the method `describe`.
- A method with a single test (`AuthService#recover`) still gets its own file.
- A `describe.each`/`it.each` matrix stays in its method's file (the `RevokedReason` matrix goes in `auth.service.refresh.spec.ts`).
- Do not reintroduce the mid-test `userApprovalConfig` reassignment; use harness overrides. The `register` approval-required test already builds a second service with `buildAuthService({ userApprovalConfig })`.
- The shared `activeToken` constant of `auth.service.spec.ts` is used by `refresh` and `logout`: each new file declares its own copy from `ACTIVE_REFRESH_TOKEN`.
- If a split file needs more than three mocks it does not assert on, fix the harness instead of re-inlining setup.
- Size target (reviewed in PR, not a gate): no touched spec above 12 KB. Modules under `tests/support/` are exempt.
