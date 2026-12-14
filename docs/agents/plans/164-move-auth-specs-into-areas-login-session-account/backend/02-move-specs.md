# Move the specs into area folders

Create `backend/tests/auth/login/`, `backend/tests/auth/session/` and
`backend/tests/auth/account/` and `git mv` each spec, filename unchanged:

- `login/`: `auth.controller.login.e2e-spec.ts`, `auth.controller.register.e2e-spec.ts`,
  `auth.controller.guard.e2e-spec.ts`, `auth.controller.csrf.e2e-spec.ts`,
  `auth.controller.skip-cache.e2e-spec.ts`, `auth.controller.spec.ts`,
  `auth.service.login.spec.ts`, `auth.service.register.spec.ts` (8 files).
- `session/`: `session.service.spec.ts`, `session-status.service.spec.ts`,
  `token.service.spec.ts`, `auth.controller.session-gate.e2e-spec.ts`,
  `auth.controller.refresh.e2e-spec.ts`, `auth.controller.logout.e2e-spec.ts`,
  `auth.controller.status.e2e-spec.ts`, `auth.service.refresh.spec.ts`,
  `auth.service.logout.spec.ts` (9 files).
- `account/`: `account.service.spec.ts`, `account-edit-abuse-guard.service.spec.ts`,
  `user-update.service.spec.ts`, `user-approval.config.spec.ts`,
  `auth.service.assert-available-for-update.spec.ts`, `auth.controller.account.e2e-spec.ts`,
  `auth.controller.account-state.e2e-spec.ts`, `auth.controller.user-status.e2e-spec.ts`
  (8 files).

Use `git mv` so history follows each file. No other file in `backend/tests/auth/` moves.

## Files to Change

- `backend/tests/auth/<the 25 files above>` → `backend/tests/auth/{login,session,account}/<same name>`
