# Plan: Document PATCH /auth/account.json in the auth routes doc

Issue: [111-document-patch-auth-account-json-in-the-auth-routes-doc.md](../../issues/111-document-patch-auth-account-json-in-the-auth-routes-doc.md)

## Overview

Docs-only change. Add the missing per-endpoint contract for `PATCH /auth/account.json` to the
classic-endpoints page of the split auth routes doc, and bring the hub (`auth.md`) up to date:
the route count and the source-files table.

## Context

`PATCH /auth/account.json` (`AuthController#updateAccount` → `AccountService#updateAccount`) is
the only `AuthController` route with no section in
`docs/agents/backend/routes/auth/classic-endpoints.md`. Its files are also absent from the hub's
`## Source files` table. The issue file holds the full, code-verified content: the case table,
the lockout semantics and the source-file rows. Copy from there; do not re-derive.

Code to cross-check against:

- `backend/src/auth/auth.controller.ts` (lines ~64–75): `@Patch('account.json')`, default
  `JwtGuard`, controller-level `@CachePolicy(CacheClass.Never)`.
- `backend/src/auth/account.service.ts`: the check order is `assertAnyFieldPresent` →
  lockout check (`423`) → load user (`401 Invalid session`) → guarded checks (wrong password
  `400`, `409` taken; both call `registerFailure`) → `applyUserUpdate` → `reset`.
- `backend/src/auth/assert-any-field-present.ts`: `400 At least one of username, email, or newPassword is required`.
- `backend/src/auth/dto/update-account.dto.ts` and `dto/user-field-changes.dto.ts`: the body shape.
- `backend/src/auth/account-edit-abuse-guard.service.ts`: defaults `5` attempts and `300000` ms,
  and the `auth_account_edit_lockouts` table.
- `backend/src/auth/tests/auth.controller.account.e2e-spec.ts`: `VALIDATION_FAILED`,
  `USERNAME_TAKEN`, `EMAIL_TAKEN`, `LOCKED`, `X-Skip-Cache`, and other refresh tokens surviving.

## Implementation Steps

### Step 1 — Add the `PATCH /auth/account.json` section

Append `## \`PATCH /auth/account.json\`` to the end of `classic-endpoints.md` (after
`POST /auth/reset-password.json`), following the `POST /auth/login.json` shape:

1. A property table: Controller `AuthController` (delegates to `AccountService#updateAccount`);
   Auth default `JwtGuard` (not `@Public()`); Request body `UpdateAccountDto`, with
   `{ currentPassword: string, username?: string, email?: string, newPassword?: string }`;
   Success response `{ username, email }`; HTTP status `200`.
2. A prose paragraph covering:
   - At least one of `username`, `email` or `newPassword` is required.
   - `newPassword` has a minimum of 8 characters.
   - There is no `newPasswordConfirmation`; that check is client-only.
   - No cookie is set.
   - The caller's other sessions (refresh tokens) are deliberately left active, even on a password change, in contrast to `reset-password.json`.
   - The gate `401` applies; link to [Shared behavior](shared-behavior.md).
3. The `Case | Answer` table from the issue's Solution §1, in order.
4. A lockout paragraph:
   - The per-user counter lives in `auth_account_edit_lockouts`.
   - Only a wrong password or a taken username/email counts toward it.
   - The lock trips after `CITADEL_PLACEHOLDER_ACCOUNT_EDIT_MAX_ATTEMPTS` (default `5`) failures and lasts `CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCK_MS` (default `300000`).
   - The lock is checked before the password, so the correct password still gets `423`.
   - A success resets the counter.
   - Link to `../../../environment-variables.md` and to `../../../architecture/backend/error-responses.md` for the codes.

Keep lines wrapped at ~100 columns, like the surrounding text.

### Step 2 — Update the hub `auth.md`

- In `## Endpoints`, change "the seven `AuthController` routes: login, register, refresh, logoff,
  status, recover and reset-password" to "the eight `AuthController` routes: login, register,
  refresh, logoff, status, recover, reset-password and account".
- Optionally extend the business-logic paragraph with "(`account.json` in `AccountService`)",
  alongside the existing `SessionStatusService`/`PasswordResetService` mentions.
- Add the seven rows from the issue's Solution §3 to `## Source files`. Put the service rows
  after `auth/password-reset.service.ts`, the entity row with the other entity rows, and the DTO
  rows after `auth/dto/refresh-token.dto.ts`.

## Files to Change

- `docs/agents/backend/routes/auth/classic-endpoints.md`: new `PATCH /auth/account.json` section (~140 → ~180 lines).
- `docs/agents/backend/routes/auth.md`: route count, optional `AccountService` mention, seven source-file rows (~45 → ~55 lines).

## Notes

- Out of scope: `shared-behavior.md`'s error-codes table (user-approval codes only),
  `environment-variables.md` and `modules/auth/user-approval.md`.
- Verify before committing:
  - Every case-table entry matches the service and the e2e spec.
  - Every source-file path exists under `backend/src/`.
  - The relative links resolve.
  - Both files stay under 300 lines (`wc -l`).
- If the code contradicts the issue's case table, the code wins. Note the discrepancy in the PR
  instead of documenting the issue's version.
