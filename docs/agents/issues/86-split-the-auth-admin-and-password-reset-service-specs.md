Part of Epic #78 (reduce the size of backend spec files). Blocked by the coverage-baseline and the auth-support-extraction sub-issues of #78.

## Problem

Three unit specs in `backend/src/auth/tests/` are organised by subject (the service) rather than by behaviour, with one top-level `describe` per public method:

| File | Bytes | Top-level blocks |
| --- | --- | --- |
| `auth.service.spec.ts` | 18996 | `login`, `recover`, `register`, `assertAvailableForUpdate`, `refresh`, `logout`, `resetPassword` |
| `admin.service.spec.ts` | 16993 | `searchUsers`, `approveUser`, `denyUser`, `generateRecoveryLink`, `sendRecoveryEmail`, `editUser` |
| `password-reset.service.spec.ts` | 12309 | `recover`, `issueToken`, `resetPassword` |

Sizes are as of the current `main`, after the auth-support extraction.

The sibling `authorization-request.service.*.spec.ts` files already split one behaviour per file, with shared arrangement in a test-support module. That is the precedent.

## Proposal

Replace each file with one spec per public method. Each spec imports `buildAuthService`/`buildAdminService`/`buildPasswordResetService`, `repoMock` and only the fixtures it uses from `auth/tests/support/`.

`buildAuthService` and `buildAdminService` already exist (`support/auth-service.ts`, `support/admin-service.ts`). `PasswordResetService` has no harness yet: it is built inline in `password-reset.service.spec.ts` with five mocks (user repo, token repo, `eventEmitter`, `configService` with `FRONTEND_BASE_URL`, `logger`). Add `support/password-reset-service.ts` exporting `buildPasswordResetService(overrides)` and a `PasswordResetServiceHarness` type, following the shape of the other two harnesses, and use it in the three new password-reset specs. This is a test-support addition only, not a production change.

New files use kebab-case method names, as listed below.

- `auth.service.login.spec.ts`: username match, wrong password, unknown username, denied (403 `USER_DENIED`), pending.
- `auth.service.register.spec.ts`: happy path, hashed digest, approval-required versus not, `user.registered` event, username taken, email taken.
- `auth.service.refresh.spec.ts`: active rotation, unknown token, expired, already-rotated replay with `replay_detected`, the `RevokedReason` matrix, denied, pending, missing user, expired-then-rotated ordering.
- `auth.service.logout.spec.ts`: session-wide revoke for active, rotated and expired presentations; unknown-token no-op.
- `auth.service.recover.spec.ts`: delegation to `PasswordResetService#recover`.
- `auth.service.reset-password.spec.ts`: revoke on valid token, `BadRequestException` propagation.
- `auth.service.assert-available-for-update.spec.ts`: available, username taken, email taken.
- `admin.service.search-users.spec.ts`, `admin.service.approve-user.spec.ts`, `admin.service.deny-user.spec.ts`, `admin.service.edit-user.spec.ts`, `admin.service.generate-recovery-link.spec.ts`, `admin.service.send-recovery-email.spec.ts`.
- `password-reset.service.recover.spec.ts`, `password-reset.service.issue-token.spec.ts`, `password-reset.service.reset-password.spec.ts`.

Edge cases:

- A method with a single delegation test (`AuthService#recover`) still gets its own file. The rule is the method, not the size.
- A `describe.each`/`it.each` matrix spanning one method stays in that method's file.
- If a split file needs more than three mocks it does not assert on, the harness is not doing its job. Fix the harness rather than re-inlining setup.

## Pitfalls

- The concurrent-deny test in the admin `editUser` block uses a real `UserUpdateService`. Build it through `buildAdminService({ userUpdateService })`.
- `password-reset.service.spec.ts` spies on `bcrypt.hash`. Keep the `afterEach` restore in the file that installs the spy.
- Do not reintroduce the mid-test `userApprovalConfig` reassignment. Use harness overrides.

## Expected

- `auth.service.spec.ts`, `admin.service.spec.ts` and `password-reset.service.spec.ts` no longer exist.
- `support/password-reset-service.ts` exists and is used by every `password-reset.service.*.spec.ts`; none of them builds `PasswordResetService` inline.
- Every test name is preserved verbatim, including the outer `describe('AuthService' | 'AdminService' | 'PasswordResetService', …)` wrapper.
- Coverage of `auth.service.ts`, `admin.service.ts` and `password-reset.service.ts` does not drop against the baseline.

## Verification

Run everything through docker-compose, never on the host:

```
docker-compose run citadel_placeholder_tests yarn coverage
docker-compose run citadel_placeholder_tests yarn lint
```

Prove nothing was lost:

1. **Test names.** Before and after, run `yarn test --json --outputFile=<path>` (through docker-compose) and extract every `fullName` from `testResults[].assertionResults[]`. The sorted lists must be identical, except for any consolidated duplicates this issue names explicitly. List those in the PR description.
2. **Coverage.** Compare `coverage/coverage-summary.json` for the source files under test. Lines, branches and functions must not drop below the baseline recorded by the coverage-baseline sub-issue of #78.

Rules shared by every sub-issue of #78:

- No production source changes. No assertion is deleted or weakened.
- A `describe` block moved to its own file keeps every test's full name verbatim, including the outer `describe` it was nested in.
- Relative imports use explicit `.js` extensions (NodeNext ESM). Support modules are no exception.
- A support module never registers `beforeEach`/`afterEach` at import time. The only exception is `useTestApp`, which must be called synchronously inside a `describe` body.
- Size target: no `*.spec.ts` or `*.e2e-spec.ts` touched here exceeds 12 KB. This is orientation reviewed in PR, not a build gate. Modules under `tests/support/` are exempt.
