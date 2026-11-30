# Restore skip_cache_header in both rules

In both rule files, add `'skip_cache_header' => 'X-Skip-Cache'` to the `default_proxy` handler, next
to `require_cache_header`.

Rewrite the header docblock in both files. Remove the paragraph "There is deliberately no
skip_cache_header: `user-scoped` responses still carry the transitional X-Skip-Cache … So a
client-sent X-Skip-Cache does not bypass the cache." Replace it with a short paragraph:

- `X-Skip-Cache` is the opt-out, checked on both the request and the response. A response carrying it is
  never stored, even with `X-Cache-Allow` (skip wins). A request carrying it skips the cache read and
  write (a deliberate client bypass that can only reduce caching).
- Stale refreshes by `CacheStalenessMiddleware` ignore both headers (Tent behaviour).

Keep the rest of the docblock (opt-in summary, prepended middlewares, paired constants) unchanged.

In `proxy/extension/lib/middlewares/AccessTokenCacheGuardMiddleware.php`, rewrite the docblock
sentence "A client-sent `X-Skip-Cache` is not handled here: Tent only honours it on a rule
configuring `skip_cache_header`, which the citadel backend rule does not, so there it does not
bypass the cache." It should now say that a client-sent `X-Skip-Cache` is not handled here, because
Tent itself honours it through the rule's `skip_cache_header`. The guard neither reads nor rewrites it.
No code change.

## Files to Change

- `proxy/dev_configuration/rules/backend.php`: add `skip_cache_header`; rewrite the docblock paragraph.
- `proxy/prod_configuration/rules/backend.php`: the same, mirrored.
- `proxy/extension/lib/middlewares/AccessTokenCacheGuardMiddleware.php`: docblock only.
