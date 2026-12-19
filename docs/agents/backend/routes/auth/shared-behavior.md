# Shared behavior

Part of [Auth routes](../auth.md).

## Gate `401`

Every non-`@Public()` route (`account.json`, `mine.json`, `authorize.json`, `deny.json`) goes
through `JwtGuard`'s session-lookup gate. Every gate rejection — bad signature, expired token,
malformed claims, token without `sid`, revoked or expired session, session of another user, or a
`pending` / `denied` user — answers the **same** body, byte-for-byte apart from `timestamp`:

```json
{
  "error": { "code": "UNAUTHORIZED", "message": "Invalid or expired access token" },
  "statusCode": 401,
  "timestamp": "<ISO 8601>"
}
```

A missing `access_token` cookie answers `401 Missing access token`; a DB error during the lookup
stays a `500` (`INTERNAL_ERROR`).

## Error codes

User-approval error codes (`core/errors/error-codes.ts`), each message exported as a constant next to
its throw site:

| Code | HTTP | Message | Thrown by |
| --- | --- | --- | --- |
| `USER_DENIED` | `403` | `This account has been denied access` | `login.json`, correct password on a `denied` user |
| `USER_NOT_PENDING` | `422` | `Only pending users can be approved` | `POST /admin/users/:id/approve.json` (see [Admin routes](../admin.md)) |
| `CANNOT_DENY_SELF` | `422` | `You cannot deny your own account` | `POST /admin/users/:id/deny.json` (see [Admin routes](../admin.md)) |

## Cache policy

All the routes above are
declared `@CachePolicy(CacheClass.Never)` at controller level, so they send
`X-Skip-Cache: true` and `Cache-Control: no-store` on the response, and never
`X-Cache-Allow`: Tent never stores them. A stored login/register/refresh/
authorization-request response could be served verbatim (credentials included)
to another request sharing its cache key.

See [API Caching](../../../architecture/caching.md) for the general strategy.
