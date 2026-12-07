# Issue: Document PATCH /auth/account.json in the auth routes doc

## Description

`PATCH /auth/account.json` is a live, authenticated `AuthController` endpoint. Its code lives in `backend/src/auth/account.service.ts` (business logic), `backend/src/auth/dto/update-account.dto.ts` (request body) and `backend/src/auth/account-edit-abuse-guard.service.ts` (per-user cool-off lockout, tuned by `CITADEL_PLACEHOLDER_ACCOUNT_EDIT_MAX_ATTEMPTS` and `CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCK_MS`). Its e2e spec is `backend/src/auth/tests/auth.controller.account.e2e-spec.ts`. The auth routes doc names it but has no per-endpoint contract for it.

## Problem

The auth routes doc was split by #105 (landed). In the split layout:

- `docs/agents/backend/routes/auth/classic-endpoints.md` has no section for `PATCH /auth/account.json`, unlike the other `AuthController` routes, so there is no documented request body, response, error cases or lockout behavior.
- The endpoint's files are missing from the `## Source files` table of the hub, `docs/agents/backend/routes/auth.md`.
- The hub's `## Endpoints` list still describes `classic-endpoints.md` as "the seven `AuthController` routes".

The endpoint is only named, in the hub intro and in the gate `401` section of `auth/shared-behavior.md`.

## Expected Behavior

- `classic-endpoints.md` documents `PATCH /auth/account.json` in the same shape as the other endpoints, with every status, code and message matching the code and the e2e spec.
- The hub's endpoint list counts eight `AuthController` routes, including account.
- The hub's source-files table lists every file the endpoint depends on.
- Every touched file stays under the 300-line ceiling, and every relative link resolves.

## Solution

### 1. Per-endpoint section

Add `## PATCH /auth/account.json` to `docs/agents/backend/routes/auth/classic-endpoints.md`, after `POST /auth/reset-password.json`, in the same shape as `POST /auth/login.json`: a property table (Controller, Auth, Request body, Success response, HTTP status), a short prose paragraph, then a `Case | Answer` table. Derive it from the controller, service, DTO and e2e spec:

- **Auth:** default `JwtGuard` (not `@Public()`). The session-lookup gate applies, so a missing or invalid session gets the gate `401` (link to `shared-behavior.md`).
- **Request body:** `UpdateAccountDto` (extends `UserFieldChangesDto`): `{ currentPassword: string, username?: string, email?: string, newPassword?: string (min 8) }`. There is no `newPasswordConfirmation`; that check is client-only.
- **Success:** `200` with `{ username, email }`. No cookie is set or changed.
- **Sessions:** the caller's other sessions (refresh tokens) are deliberately **not** revoked, even on a password change, unlike the reset-password flow.
- **Case table:**

  | Case | Answer |
  | --- | --- |
  | DTO validation failure (e.g. missing `currentPassword`) | `400 VALIDATION_FAILED` |
  | None of `username`, `email`, `newPassword` present | `400`: `At least one of username, email, or newPassword is required` (does not count toward the lockout) |
  | Lockout active | `423 LOCKED`: `Account temporarily locked due to too many failed attempts`, even with the correct password |
  | Wrong current password | `400`: `Invalid current password` (counts toward the lockout) |
  | Username / email taken by another user | `409 USERNAME_TAKEN` / `EMAIL_TAKEN` (counts toward the lockout) |
  | Success | `200 { username, email }`; failure counter reset |

- **Lockout paragraph:** a per-user counter is stored in `auth_account_edit_lockouts`. Any failed guarded check (wrong password, duplicate username/email) counts. After `CITADEL_PLACEHOLDER_ACCOUNT_EDIT_MAX_ATTEMPTS` (default `5`) consecutive failures, the user is locked for `CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCK_MS` (default `300000`). The lock is checked before the password, so guessing right does not bypass it. A success resets the counter. Link to `docs/agents/environment-variables.md` instead of re-describing the variables.
- **Cache:** covered by the controller-level `@CachePolicy(CacheClass.Never)`, already stated in `shared-behavior.md`. The e2e spec asserts `X-Skip-Cache`.
- **Error codes:** link to `docs/agents/architecture/backend/error-responses.md`, where `VALIDATION_FAILED`, `USERNAME_TAKEN`, `EMAIL_TAKEN` and `LOCKED` are already documented.

### 2. Route counts

In the hub's `## Endpoints` list, change "the seven `AuthController` routes: …" to eight, adding account.

### 3. Source files

Add to the hub's `## Source files` table:

| File | Role |
| --- | --- |
| `auth/account.service.ts` | `PATCH /auth/account.json` business logic |
| `auth/account-edit-abuse-guard.service.ts` | Account-edit cool-off lockout |
| `auth/entities/account-edit-lockout.entity.ts` | `AccountEditLockout` entity (`auth_account_edit_lockouts`) |
| `auth/user-update.service.ts` | Applies, hashes and persists user field changes (shared with the admin user edit) |
| `auth/assert-any-field-present.ts` | "At least one field" check |
| `auth/dto/update-account.dto.ts` | `UpdateAccountDto` validation |
| `auth/dto/user-field-changes.dto.ts` | `UserFieldChangesDto` base (username/email/newPassword) |

### Scope

- **In scope:** `docs/agents/backend/routes/auth/classic-endpoints.md` and `docs/agents/backend/routes/auth.md` only. Docs only; no code change.
- **Out of scope:** the `## Error codes` table in `shared-behavior.md`. It covers only user-approval codes, and this endpoint's generic codes are already documented in `error-responses.md`.
- **Out of scope:** `docs/agents/environment-variables.md` and `docs/agents/modules/auth/user-approval.md`. Both already describe the endpoint correctly.
- If writing the doc uncovers behavior that looks wrong, spin it off as a separate issue.

### Alternatives considered

- *A dedicated `auth/account-endpoint.md` file:* rejected. The route belongs to `AuthController`, which `classic-endpoints.md` covers, and that file stays well under the ceiling (about 140 + 40 lines).
- *Extending the shared error-codes table:* rejected; see Scope.

### Verification

- Every status, message and code in the case table matches `account.service.ts`, `assert-any-field-present.ts` and `auth.controller.account.e2e-spec.ts`.
- Every file in the source-files table exists.
- Relative links resolve.
- Every touched file stays under 300 lines.

## Benefits

- The one undocumented `AuthController` route gets the same contract as its siblings, so agents working on "My Account" don't have to reverse-engineer it from code.
- The lockout behavior is written down: it is checked before the password, and a success resets it.
- The intended trade-off that other sessions survive a password change is recorded.
