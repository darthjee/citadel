# Session-lookup gate

Part of the [Auth module](../auth.md).

`JwtGuard` (`core/access/jwt.guard.ts`) makes the user's **current DB state** decide every
non-`@Public()` request:

1. Missing `access_token` cookie → `401 Missing access token`.
2. Signature/expiry check against the current and previous secret keys.
3. Claims: `sid` must be a well-formed UUID string and `sub` an integer. An access token without
   `sid` is simply invalid; there is no transition path.
4. `findActiveSessionUser(sid)` (through the Core-owned `SESSION_LOOKUP` port,
   `core/access/session-lookup.ts`) must return a user with `id === sub`.
5. `request.user = { sub, sid, username, isAdmin }`, with `username`/`isAdmin` from the **DB
   row**, not from the JWT claims.

Every rejection in steps 2–4 answers the same `401 Invalid or expired access token`; a lookup
error propagates as `500`, never a misleading `401`.

`core/` never imports `auth/`, so Core owns the `SESSION_LOOKUP` token and `SessionLookup`
interface, and `AuthModule` provides the implementation (`{ provide: SESSION_LOOKUP,
useExisting: SessionService }`, exported). `SessionService#findActiveSessionUser`
(`auth/session/session.service.ts`) is one indexed query: `auth_users` joined to `auth_refresh_tokens`
on `session_uuid`, requiring the row to be unrevoked and unexpired and the user to be
**`approved`** — an in-module join, so it does not break the no-cross-module-JOIN rule. That
single condition makes pending and denied users anonymous to every business endpoint (see
[User approval](user-approval.md)).

With the gate, these take effect on the **next request** of every affected session, not after
the access-token TTL:

| Event | Effect |
|---|---|
| Logout | That session's access tokens get `401` |
| Password reset | Every session of the user gets `401` |
| Replay detection | Every session of the user gets `401` |
| Admin deny | Every session of the user gets `401` |
| Admin demotion (`is_admin` set to false — a DB change, no endpoint edits it) | `@AdminOnly()` routes answer `403` |
| Admin approve | A pending user's existing access token starts passing |

Cost: one indexed DB lookup per authenticated request, accepted as the price of immediate
revocation (see [Security](../../architecture/security/session-lookup-gate.md)).
