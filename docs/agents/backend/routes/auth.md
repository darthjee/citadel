# Routes — Auth

Authentication and session management routes, served by two controllers under the `/auth`
prefix: `AuthController` (`auth/auth.controller.ts`, the classic routes below — login,
register, refresh, logoff, status, recover, reset-password — all `@Public()`, since they exist to
establish, renew or check credentials and must be reachable without an already-valid access
token; plus the authenticated `PATCH /auth/account.json`) and
`AuthorizationRequestController` (`auth/device-authorization/authorization-request.controller.ts`, the five
device-authorization routes below — `create`/`poll` are `@Public()` for the same reason,
`mine`/`authorize`/`deny` require the default `JwtGuard`).

Business logic lives in `AuthService` (`auth/auth.service.ts`) for the classic routes
(`status.json` in `SessionStatusService`, recover/reset in `PasswordResetService`,
`account.json` in `AccountService`), and
`AuthorizationRequestService` (`auth/device-authorization/authorization-request.service.ts`) for the five
device-authorization routes; both controllers are thin delegation layers.

## Endpoints

- [Classic endpoints](auth/classic-endpoints.md) — the eight `AuthController` routes: login, register, refresh, logoff, status, recover, reset-password and account.
- [Device-authorization endpoints](auth/device-authorization-endpoints.md) — the five `AuthorizationRequestController` routes: create, poll, mine, authorize and deny.

## Shared behavior and cookie

- [Shared behavior](auth/shared-behavior.md) — the gate `401`, error codes and cache policy.
- [Access token cookie](auth/access-token-cookie.md) — the shape of the `access_token` cookie.

## Source files

| File | Role |
| --- | --- |
| `auth/auth.controller.ts` | Route definitions, cookie/header setup |
| `auth/auth.service.ts` | Business logic (login, register, refresh, logout, reset delegation) |
| `auth/session/session-status.service.ts` | `status.json` answer |
| `auth/password-recovery/password-reset.service.ts` | Recover / reset-password business logic |
| `auth/password-recovery/password-recovery-abuse-guard.service.ts` | `recover.json` per-IP/per-email throttle |
| `auth/entities/password-recovery-request.entity.ts` | `PasswordRecoveryRequest` entity (`auth_password_recovery_requests`) |
| `auth/account/account.service.ts` | `PATCH /auth/account.json` business logic |
| `auth/account/account-edit-abuse-guard.service.ts` | Account-edit cool-off lockout |
| `auth/entities/account-edit-lockout.entity.ts` | `AccountEditLockout` entity (`auth_account_edit_lockouts`) |
| `auth/account/user-update.service.ts` | Applies, hashes and persists user field changes (shared with the admin user edit) |
| `auth/shared/assert-any-field-present.ts` | "At least one field" check |
| `auth/account/user-approval.config.ts` | `CITADEL_PLACEHOLDER_USER_APPROVAL_REQUIRED` → registration status |
| `auth/dto/login.dto.ts` | `LoginDto` validation |
| `auth/dto/register.dto.ts` | `RegisterDto` validation |
| `auth/dto/refresh-token.dto.ts` | `RefreshTokenDto` validation |
| `auth/dto/update-account.dto.ts` | `UpdateAccountDto` validation |
| `auth/dto/user-field-changes.dto.ts` | `UserFieldChangesDto` base (username/email/newPassword) |
| `auth/device-authorization/authorization-request.controller.ts` | Device-authorization route definitions, cookie/header setup |
| `auth/device-authorization/authorization-request.service.ts` | Device-authorization business logic (create, poll, listOpenForUser, authorize, deny) |
| `auth/device-authorization/authorization-request-abuse-guard.service.ts` | Rate-limit/cap/cool-off hardening logic |
| `auth/entities/authorization-request.entity.ts` | `AuthorizationRequest` entity (`auth_authorization_requests`) |
| `auth/dto/create-authorization-request.dto.ts` | `CreateAuthorizationRequestDto` validation |
| `auth/dto/poll-authorization-request.dto.ts` | `PollAuthorizationRequestDto` validation |
| `auth/dto/authorize-authorization-request.dto.ts` | `AuthorizeAuthorizationRequestDto` validation |
