# Drop the transitional header in the interceptor

In `CachePolicyInterceptor.#applyHeaders`, the `SKIP_CACHE_HEADER` condition is currently
`if (!allowed || cacheClass === CacheClass.UserScoped)`. Reduce it to `if (!allowed)`, and remove the
`// user-scoped keeps the opt-out too until #43 (transitional).` comment.

Update the class docblock: the `user-scoped` GET bullet becomes "`X-Cache-Allow` (opt-in to Tent's
per-caller cache)", with no mention of the transitional header or #43. Merge it with the `public` GET
bullet if that reads better.

In `cache-class.ts`, rewrite the `SKIP_CACHE_HEADER` comment to the final model. It is Tent's
`skip_cache_header`, checked on the request **and** on the response. It is sent on everything that
must not be stored (`never` routes, HEAD, every write), and when a response carries both headers,
it wins over `X-Cache-Allow`. Keep it referencing `proxy/*_configuration/rules/backend.php` and
`docs/agents/architecture/caching.md`. Check the `CACHE_ALLOW_HEADER` comment and the `CacheClass`
docblock for transition wording (none expected).

Also check `backend/src/auth/auth-response.ts:20` and `backend/src/auth/tests/support/build-auth-test-app.ts:62`.
Their comments mention `X-Skip-Cache` generically. Change them only if they imply `user-scoped` sends it.

## Files to Change

- `backend/src/core/cache-policy.interceptor.ts`: drop `|| cacheClass === CacheClass.UserScoped` and its comment; update the docblock.
- `backend/src/core/cache-class.ts`: rewrite the `SKIP_CACHE_HEADER` comment.
- `backend/src/auth/auth-response.ts`: verify the comment only.
