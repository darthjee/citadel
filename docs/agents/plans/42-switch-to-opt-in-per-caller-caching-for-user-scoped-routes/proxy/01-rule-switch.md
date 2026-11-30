# Switch both backend rules to opt-in, per-caller caching

Apply the main plan's "Proxy rule" contract identically to
`proxy/dev_configuration/rules/backend.php` and `proxy/prod_configuration/rules/backend.php`.

1. Handler:
   - add `'cache' => $cacheFolder` (today it relies on Tent's default `./cache`);
   - add `'require_cache_header' => 'X-Cache-Allow'`;
   - add `'request_hasher' => ['class' => 'Tent\\Cache\\AccessTokenRequestHasher']`;
   - **remove** `'skip_cache_header' => 'X-Skip-Cache'`.

   Tent checks `skip_cache_header` on the request and the response, so keeping it would refuse
   every `user-scoped` response, since they carry the transitional `X-Skip-Cache`.
2. Add rule-level `'prependMiddlewares'`, in this order:
   1. `AccessTokenCacheGuardMiddleware`;
   2. `CacheInvalidateHeaderMiddleware` (`location: $cacheFolder`);
   3. `PrivateCacheGcMiddleware` (`location: $cacheFolder`, `probability: 0.01`,
      `maxAgeSeconds: 1200`, `maxFiles: 5000`, `maxMilliseconds: 200`).

   Keep the existing `middlewares` unchanged. Confirm the exact config key against Tent 1.4.0's
   `Rule::build` (`$params['prependMiddlewares']`).
3. Rewrite the file docblock:
   - the rule is the **opt-in** API cache: it stores only 2xx `*.json` responses carrying
     `X-Cache-Allow`, keyed per caller by the `access_token` cookie, or by query alone when there's
     no cookie;
   - unusable tokens are bypassed in-process by the guard;
   - `X-Cache-Invalidate` clears paths for every caller and is stripped from the response;
   - a client-sent `X-Skip-Cache` no longer bypasses the cache;
   - pairings: `CacheStalenessMiddleware.maxAgeSeconds` ↔ `PUBLIC_MAX_AGE_SECONDS`, and GC
     `maxAgeSeconds` ≥ `DEFAULT_ACCESS_TOKEN_TTL_MS` / `CITADEL_PLACEHOLDER_ACCESS_TOKEN_TTL_MS`;
   - the GC latency tail on mod_php.
4. `proxy/extension/lib/middlewares/AccessTokenCacheGuardMiddleware.php`: update the docblock that
   says a client-sent `X-Skip-Cache` is honoured through the rule's `skip_cache_header`. The
   citadel backend rule no longer sets one.

## Files to Change

- `proxy/dev_configuration/rules/backend.php`: opt-in, per-caller config and docblock.
- `proxy/prod_configuration/rules/backend.php`: the same, with `$backendHost`.
- `proxy/extension/lib/middlewares/AccessTokenCacheGuardMiddleware.php`: docblock.
