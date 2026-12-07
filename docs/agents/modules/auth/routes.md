# Routes

Part of the [Auth module](../auth.md).

See [Auth routes](../../backend/routes/auth.md) for the full per-endpoint reference (request/response
detail, HTTP status, source files).

All routes are `@Public()` (exempt from the global `JwtGuard`) and end in `.json`, per Tent's
routing convention (`docs/agents/architecture/backend/validation-and-route-ids.md`):

| Route | Body | Response |
|---|---|---|
| `POST /auth/login.json` | `{ username, password }` | `{ user, refreshToken }` + `access_token` cookie |
| `POST /auth/register.json` | `{ username, email, password }` | `{ user, refreshToken }` + `access_token` cookie |
| `POST /auth/refresh.json` | `{ refreshToken }` | `{ user, refreshToken }` + `access_token` cookie |
| `DELETE /auth/logoff.json` | `{ refreshToken }` | `204 No Content`, clears the `access_token` cookie |
| `POST /auth/status.json` | `{ refreshToken }` | `{ loggedIn, isAdmin }`, plus `userId` for an approved user and `status: "pending"` for a pending user |

`user` is always `{ id, username, email, isAdmin }` — `passwordDigest` and the account `status`
are never serialized. `isAdmin` is the only way the frontend can learn whether the logged-in
user is an admin, since the `access_token` cookie is `httpOnly`. `/auth/status.json`
(`SessionStatusService`) resolves `isAdmin` from the token row's user when `loggedIn` is `true`,
and it is always `false` when `loggedIn` is `false`. `userId` (the caller's own `User.id`) is
added only when `loggedIn` is `true`.

Login, register, status, refresh, recover/reset and the device-authorization poll answer
differently for `pending` and `denied` users (for example `403 USER_DENIED` on a denied user's
correct-password login, or `{ loggedIn: false, isAdmin: false, status: "pending" }` from
`status.json`) — see [User approval](user-approval.md#what-each-endpoint-does-per-status)
and [Auth routes](../../backend/routes/auth/classic-endpoints.md).

## Organization routes (`OrganizationController`, no prefix)

`GET`/`POST /orgs.json` and `GET`/`PATCH /orgs/:orgId.json`: JWT-protected (no `@Public()`), no
`is_admin` bypass, thin over `OrganizationService` (the only membership writer, also bound to
Core's `ORGANIZATION_MEMBERSHIP_LOOKUP` port with `useExisting` and exported with it). Registration
creates no organization. Per-route contract: [routes/orgs.md](../../backend/routes/orgs.md); module
page: [Organizations](organizations.md).
