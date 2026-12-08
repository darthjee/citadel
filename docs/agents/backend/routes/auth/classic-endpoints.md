# Routes — Auth: Classic endpoints

Part of [Auth routes](../auth.md).

## `POST /auth/login.json`

| Property | Value |
| --- | --- |
| Controller | `AuthController` |
| Auth | `@Public()` |
| Request body | `LoginDto` — `{ username: string, password: string }` |
| Success response | `{ user, refreshToken }` + sets `access_token` cookie |
| HTTP status | `200` (default) |

`user` is `{ id, username, email, isAdmin }` — `passwordDigest` and the account `status` are
never serialized.

| Case | Answer |
| --- | --- |
| Unknown username or wrong password (any status) | `401 Invalid username or password` |
| Correct password, user `denied` | `403 USER_DENIED` — `This account has been denied access`; no session, no cookie, no refresh token |
| Correct password, user `pending` | `200` with a session, identical to an approved login (its access tokens are blocked by the gate until approval) |
| Correct password, user `approved` | `200` |

The status is checked only after the password, so it cannot be probed without the password. A
`403` never triggers the frontend `ApiClient`'s refresh-and-retry, and neither do the `401`
answers of the `@Public()` auth routes (`AccountsClient` opts them out with
`skipAuthRecovery`), so a wrong password reaches the login modal as a plain `ApiError`.

## `POST /auth/register.json`

| Property | Value |
| --- | --- |
| Controller | `AuthController` |
| Auth | `@Public()` |
| Request body | `RegisterDto` — `{ username, password, email }` |
| Success response | `{ user, refreshToken }` + sets `access_token` cookie |
| HTTP status | `200` (default) |

Creates a new `auth_users` record, then issues tokens identically to login. The new row's
`status` comes from `UserApprovalConfig#registrationStatus()`: `pending` when
`CITADEL_PLACEHOLDER_USER_APPROVAL_REQUIRED` is exactly `true`, `approved` otherwise. The response
is identical for both: a pending user gets a real session that the gate blocks until approval.
A username or email already taken (including by a denied account, whose row is kept) answers
`409 USERNAME_TAKEN` / `EMAIL_TAKEN`.

## `POST /auth/refresh.json`

| Property | Value |
| --- | --- |
| Controller | `AuthController` |
| Auth | `@Public()` |
| Request body | `RefreshTokenDto` — `{ refreshToken: string }` |
| Success response | `{ user, refreshToken }` + sets new `access_token` cookie |
| HTTP status | `200` (default) |

Rotates the refresh token within its session, atomically and single-winner (see
`docs/agents/modules/auth/jwt-refresh-flow.md`). Check order:

1. Unknown or expired token → `401 Invalid or expired refresh token`.
2. Revoked `rotated` → replay detection (every active token of the user revoked with
   `replay_detected`), then `401`.
3. Revoked for any other reason (`logout`, `password_reset`, `replay_detected`,
   `admin_denied`) → plain `401`.
4. Still active, user `denied` → the presented token is revoked with `admin_denied`, `401`, no
   replay detection.
5. Still active, user `pending` or `approved` → rotated (`rotated` on the presented token,
   session copied onto the new one). A concurrent refresh that lost the rotation → `401`.

## `DELETE /auth/logoff.json`

| Property | Value |
| --- | --- |
| Controller | `AuthController` |
| Auth | `@Public()` |
| Request body | `RefreshTokenDto` — `{ refreshToken: string }` |
| Success response | No body |
| HTTP status | `204 No Content` |

Revokes every active refresh token of the presented token's session with `logout` (even when
the presented token itself was already rotated) and clears the `access_token` cookie. Unchanged
for every status.

## `POST /auth/status.json`

| Property | Value |
| --- | --- |
| Controller | `AuthController` (delegates to `SessionStatusService`) |
| Auth | `@Public()` |
| Request body | `RefreshTokenDto` — `{ refreshToken: string }` |
| Success response | `{ loggedIn, isAdmin }`, plus `userId` for an approved user only and `status: 'pending'` for a pending user only |
| HTTP status | `200` (default), always |

| Caller | Response body | Session |
| --- | --- | --- |
| Active session, `approved` | `{ "loggedIn": true, "isAdmin": <bool>, "userId": <number> }` | kept |
| Active session, `pending` | `{ "loggedIn": false, "isAdmin": false, "status": "pending" }` | **kept** |
| Active session, `denied` | `{ "loggedIn": false, "isAdmin": false }` — byte-for-byte the anonymous answer | the presented token is revoked with `admin_denied` |
| Unknown, revoked or expired token | `{ "loggedIn": false, "isAdmin": false }` | — |

`userId` is the caller's own `User.id` (already known to them from the login/register `user`
payload, so nothing new is exposed); the frontend uses it to key the remembered organization
context per user. No logged-out answer carries it.

Passive otherwise: no rotation, no replay detection, and the `access_token` cookie is not
touched, so a second tab's check never logs the first one out. The pending answer is the one
`loggedIn: false` answer whose session the frontend keeps.

## `POST /auth/recover.json`

| Property | Value |
| --- | --- |
| Controller | `AuthController` (delegates to `PasswordResetService#recover`) |
| Auth | `@Public()` |
| Request body | `RecoverDto` — `{ email: string }` |
| Success response | `{ sent: true }` |
| HTTP status | `200`, always |

`approved` / `pending` user: a single-use reset token is minted and the
`password-recovery.requested` event fires, both in a deferred task that runs just after the
response. Unknown email or `denied` user: no token, no event, the same log line and the same
response. The request path does the same work (user lookup and log line) for every email, so the
response time does not reveal whether it matched. A failed token insert is logged and still
answers `200 { sent: true }` (see `docs/agents/architecture/security/session-lookup-gate.md`,
section `Non-disclosure`).

**Rate limiting.** Requests are counted per client IP (resolved with
`CITADEL_PLACEHOLDER_TRUSTED_PROXY_HOPS`, like `authorization-requests.json`) and, separately,
per normalized email (stored only as a SHA-256 hash) inside a sliding window, in `auth_password_recovery_requests` (see `PasswordRecoveryAbuseGuardService`). Once
either count reaches the limit, the endpoint still answers `200 { sent: true }` but mints no
token, sends no email and records no row — so a blocked caller regains access as old rows leave
the window. The check runs for every email, before the user lookup, so being throttled reveals
nothing about whether the account exists. Tune it with
[`CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_LIMIT` and `CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_WINDOW_MS`](../../../environment-variables.md)
(defaults: `5` requests per `15` minutes). Admin-issued recovery links and emails are not
throttled.

The email normalization follows the accent- and case-insensitive `utf8mb4_0900_ai_ci` collation
of `auth_users.email`: Unicode NFKD decomposition (folding compatibility forms such as fullwidth
letters), then stripping combining marks (accents), then trimming and lower-casing. So
`alice@example.com`, `Álice@example.com` and `ａｌｉｃｅ@example.com` share one count, just as
they resolve to the same user. The normalization applies to counting only; the user lookup is
unchanged.

## `POST /auth/reset-password.json`

| Property | Value |
| --- | --- |
| Controller | `AuthController` (delegates to `AuthService#resetPassword`) |
| Auth | `@Public()` |
| Request body | `ResetPasswordDto` — `{ token: string, password: string }` |
| Success response | `{ reset: true }` |
| HTTP status | `200`; `400 Invalid or expired token` on any rejection |

Unknown, used or expired token → `400`. A valid token of a `denied` (or missing) user → the same
`400`, checked **before** hashing the new password, and the token is not consumed. Otherwise the
password is changed, the token marked used, and every active refresh token of the user revoked
with `password_reset`; a `pending` user stays `pending`.

## `PATCH /auth/account.json`

| Property | Value |
| --- | --- |
| Controller | `AuthController` (delegates to `AccountService#updateAccount`) |
| Auth | Default `JwtGuard` (not `@Public()`) |
| Request body | `UpdateAccountDto` — `{ currentPassword: string, username?: string, email?: string, newPassword?: string }` |
| Success response | `{ username, email }` |
| HTTP status | `200` (default) |

Updates the caller's own username, email and/or password, always confirmed by the current
password. At least one of `username`, `email` or `newPassword` is required; `newPassword` has a
minimum of 8 characters. There is no `newPasswordConfirmation`: that check is client-only, as
for register and reset-password. No cookie is set or changed. The caller's other sessions
(refresh tokens) are deliberately left active, even on a password change, unlike
`reset-password.json`. A username or email equal to the caller's current value is not checked
for availability. A missing or invalid session gets the gate `401` (see
[Shared behavior](shared-behavior.md)).

| Case | Answer |
| --- | --- |
| DTO validation failure (e.g. missing `currentPassword`, `newPassword` shorter than 8) | `400 VALIDATION_FAILED` |
| None of `username`, `email`, `newPassword` present | `400 BAD_REQUEST` — `At least one of username, email, or newPassword is required` (does not count toward the lockout) |
| Lockout active | `423 LOCKED` — `Account temporarily locked due to too many failed attempts`, even with the correct password |
| Wrong current password | `400 BAD_REQUEST` — `Invalid current password` (counts toward the lockout) |
| Username / email taken by another user | `409 USERNAME_TAKEN` / `EMAIL_TAKEN` — `Username already in use` / `Email already in use` (counts toward the lockout) |
| Success | `200 { username, email }`; failure counter reset |

**Lockout.** A per-user counter lives in `auth_account_edit_lockouts`. Only a wrong current
password or a taken username/email counts toward it. After
`CITADEL_PLACEHOLDER_ACCOUNT_EDIT_MAX_ATTEMPTS` (default `5`) consecutive failures the user is
locked for `CITADEL_PLACEHOLDER_ACCOUNT_EDIT_LOCK_MS` (default `300000`, 5 minutes); see
[Environment variables](../../../environment-variables.md). The lock is checked before the
password, so guessing right still gets `423`. A success resets the counter. The error codes are
described in [Error responses](../../../architecture/backend/error-responses.md).
