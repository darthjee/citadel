# JWT/refresh-token flow

Part of the [Auth module](../auth.md).

- **Access token**: JWT (`@nestjs/jwt`), signed with `CITADEL_PLACEHOLDER_SECRET_KEY` (via `ConfigService`,
  never read directly). `JwtGuard` verifies against the current key first, then each retired
  key in `CITADEL_PLACEHOLDER_PREVIOUS_SECRET_KEYS` (resolved by `core/access/secret-keys.ts`), so the key can be
  rotated without logging users out — see the rotation runbook in
  `docs/agents/environment-variables.md`. Expiry is configurable via `CITADEL_PLACEHOLDER_ACCESS_TOKEN_TTL_MS` (milliseconds;
  defaults to `900000`, 15 minutes, when unset) — see `docs/agents/environment-variables.md`. Set
  as an `httpOnly` + `Secure` + `SameSite=Strict` cookie (`access_token`), whose `maxAge` is
  driven by the same env var — never returned in the response body. The payload
  (`core/access/access-token-payload.ts`'s `AccessTokenPayload`) is `{ sub, sid, username, isAdmin }`:
  `sid` is the `sessionUuid` of the refresh-token row the token was minted with (set by
  `TokenService#issueTokens` on login, register, refresh and a winning device poll).
  `username`/`isAdmin` are informational for the frontend; the backend does not trust them (see
  "Session-lookup gate" below).
- **Refresh token**: a random 48-byte hex string, 7 day expiry, returned in the response body
  and persisted only as a SHA-256 hash. Login, register and a winning device poll each start a
  **new session** (`randomUUID()`, `startedAt = now`). **Rotated on every use**:
  `POST /auth/refresh.json` (`TokenService#rotateTokens`) copies the session onto the
  replacement token, in **one transaction**: it inserts the replacement first, then revokes the
  presented row with `rotated` through a conditional update (`WHERE id = ? AND revoked_at IS
  NULL`). If that affects no row, a concurrent refresh already won: the transaction rolls back
  and the loser gets `401`, so a session never forks and has at most one active row. Check
  order: unknown or **expired** → `401`; revoked `rotated` → replay detection (every active
  token of the user is revoked with `replay_detected`) then `401`; revoked for any other reason
  → plain `401`; a denied user's still-active token → revoked with `admin_denied`, `401`. Only
  `rotated` triggers replay detection.
- **Logout ends the whole session**: `DELETE /auth/logoff.json` resolves the presented token's
  `sessionUuid` (whatever the token's own state, so a stale rotated token still works), revokes
  every active row of that session with `logout`, and clears the `access_token` cookie. Other
  sessions of the user are untouched. Through the gate below, the session's access tokens stop
  working on their next request.
- **Registration also logs in**: `POST /auth/register.json` issues a token pair immediately on
  success, same as login/refresh (per the issue's "issued on login/register/refresh" flow) —
  there's no separate "register, then log in" round trip.
