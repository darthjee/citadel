# Access token cookie

Part of [Auth routes](../auth.md).

The winning `POST /auth/authorization-requests/:uuid/poll.json` response sets this cookie the
same way login/register/refresh do — both paths go through the shared `respondWithSession`
helper (`auth/session/auth-response.ts`), so the two response bodies/cookies cannot drift apart. It is
set with:

- `httpOnly: true` — not accessible via JavaScript
- `secure: true` — only sent over HTTPS
- `sameSite: 'strict'` — not sent on cross-site requests
- `maxAge`: `CITADEL_PLACEHOLDER_ACCESS_TOKEN_TTL_MS` (default 15 minutes when unset — matches JWT expiry;
  see `docs/agents/environment-variables.md`)

The token is never returned in the response body — only the `refreshToken`
is, as it must be stored client-side to call `/auth/refresh.json` and
`/auth/logoff.json`.
