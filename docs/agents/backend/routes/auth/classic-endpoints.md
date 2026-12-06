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
`docs/agents/modules/auth.md`'s "JWT/refresh-token flow"). Check order:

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
