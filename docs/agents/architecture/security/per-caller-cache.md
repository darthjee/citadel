# Per-caller proxy cache

The proxy stores `user-scoped` responses, so a wrong key or class can serve one user's data to
another. The model is defined in [API Caching](../caching.md); these are the properties that keep
it from leaking:

- **Opt-in:** only a `2xx` response carrying `X-Cache-Allow` is stored, which the backend sends on
  `public`/`user-scoped` GETs only. A route that forgets its policy is not stored.
- **Key:** `sha256(access token|query)`, so only the exact token reads its entries. An unusable
  cookie (duplicated, malformed, expired) neither reads nor writes the cache, and a cookie-bearing
  request never reads the shared (cookieless) key.
- **Cookie-only identity:** the key covers the `access_token` cookie, nothing else. A route whose
  response depends on another header or cookie must be `never`, and any new authentication
  channel (e.g. `Authorization`) needs the hasher and the guard reviewed first.
- **`public` is a security claim:** a `public` response is shared between cookieless callers.
- **A cache hit skips every backend guard.** The proxy checks only the token's `exp`, not its
  signature or session, so the [session-lookup gate](./session-lookup-gate.md) does not apply to
  cached entries: a revoked session keeps reading its own cached entries until the token expires.
  See [Known limits](../caching.md#known-limits).
- **Files on disk:** per-caller bodies live in the proxy's cache folder, which must never be
  served or listed directly by the web server. `Set-Cookie` is never stored.
