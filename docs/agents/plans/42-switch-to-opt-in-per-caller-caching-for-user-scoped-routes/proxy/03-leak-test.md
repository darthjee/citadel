# In-process leak test on the real rule

Run the **real** dev rule (through `BackendRuleLoader`) against `FakeHttpClient`, with an upstream
whose body depends on the `access_token` cookie, and a temporary cache folder
(`CacheFixtureBuilder`). No docker stack. The test covers only behaviour that depends on the rule
and the backend header contract. Extension internals stay in `PrivateCacheInteractionTest`.

`proxy/extension/tests/integration/BackendRuleLeakTest.php`. Assert:

- **Isolation:** callers A and B (different JWTs from `JwtTestFactory`) each get their own body,
  both on the first (proxied) request and on the second (cached) one.
- **No cookie:** a request without a cookie writes no `private_*` entry.
- **Errors aren't stored:** a `user-scoped` `401`, `403`, `404` or `500` is never stored, even
  though it carries `X-Cache-Allow` + `X-Skip-Cache`.
- **Unusable tokens:** an expired token, or an ambiguous cookie (two `access_token`s, or two Cookie
  headers), neither reads nor writes the cache.
- **Opt-in:**
  - a 2xx without `X-Cache-Allow` is never stored;
  - a 2xx with only `X-Skip-Cache` (`never`) is never stored;
  - a 2xx with `X-Cache-Allow` + `X-Skip-Cache` (`user-scoped`) **is** stored per caller.
- **Invalidation:** a 2xx write response carrying `X-Cache-Invalidate: /orgs.json` clears both
  callers' entries, and the client response doesn't carry the header.
- **Stored headers:** a per-caller entry never replays `Set-Cookie` (the upstream sets one; the
  cached response doesn't have it).
- **No secrets in logs:** keep #41's `tearDown` assertion that no log line contains `private_` or
  `access_token`.

## Files to Change

- `proxy/extension/tests/integration/BackendRuleLeakTest.php`: new leak test.
- `proxy/extension/tests/support/FakeHttpClient.php`: only if it can't yet produce cookie-dependent
  bodies, per-request status codes or `Set-Cookie`.
