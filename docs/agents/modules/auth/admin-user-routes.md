# Admin tool routes (`AdminController`, `/admin` prefix)

Part of the [Auth module](../auth.md).

Every route below requires the default `JwtGuard` behavior (no `@Public()`) plus `@AdminOnly()`
(applied once at the controller level) — see "Admin authorization" below for what that enforces.
All six are `@CachePolicy(CacheClass.Never)` (controller level), so they send
`X-Skip-Cache: true` and `Cache-Control: no-store`, for the same cross-caller-caching reason as
the routes above. See [Admin routes](../../backend/routes/admin.md) for the full per-endpoint
reference.

| Route | Body | Response |
|---|---|---|
| `POST /admin/users/search.json` | `{ q?, status? }` | `{ users: [adminUser], currentUserId }` |
| `POST /admin/users/:id/edit.json` | `{ username?, email?, newPassword? }` | `{ user: adminUser }` |
| `POST /admin/users/:id/approve.json` | — | `{ user: adminUser }` |
| `POST /admin/users/:id/deny.json` | — | `{ user: adminUser }` |
| `POST /admin/users/:id/recovery-link.json` | — | `{ resetUrl }` |
| `POST /admin/users/:id/send-recovery-email.json` | — | `{ sent }` |

`adminUser` is `{ id, username, email, isAdmin, createdAt, status }`, built by
`AdminController`'s own serializer (never the shared auth `user` payload, which has no
`status`).

`search.json` matches `q` case-insensitively against `username`/`email` (TypeORM `ILike` on
both, `where: [...]`) and, when `status` is given (`pending`/`approved`/`denied`, validated by
`SearchUsersDto`), ANDs it with each branch; with neither, it returns every account,
unpaginated. `currentUserId` is the caller's own id, so the admin page can hide deny on the
admin's own row. `approve.json` moves a `pending` user to `approved` (`422 USER_NOT_PENDING`
otherwise); `deny.json` moves any user but the caller to `denied` (`422 CANNOT_DENY_SELF` on
the caller's own id) and revokes every active refresh token of that user with `admin_denied` —
see [User approval](user-approval.md). The recovery-link and send-recovery-email
routes both mint a fresh `PasswordResetToken` via `PasswordResetService#issueToken` (shared with
self-service `recover()`) for the given `:id`, never invalidating that user's other outstanding
tokens, and `404`s when `:id` doesn't match an account. `send-recovery-email.json` additionally
calls `MailService.sendEmailTemplate(...)` directly and synchronously (not the fire-and-forget
`password-recovery.requested` event self-service uses), so the admin gets a real
`sent: true`/`false` result instead of a always-`true` response — `sent: false` covers both a
disabled mail transport and a thrown send error, never a `500`.

Every `AuthController` route is `@CachePolicy(CacheClass.Never)` (controller level), so they send
`X-Skip-Cache: true` and `Cache-Control: no-store` on the response, and never `X-Cache-Allow`:
Tent never stores them. A stored login/register/refresh response could be served verbatim
(credentials/session token included) to another request sharing its cache key. See
[API Caching](../../architecture/caching.md) for the general strategy.
