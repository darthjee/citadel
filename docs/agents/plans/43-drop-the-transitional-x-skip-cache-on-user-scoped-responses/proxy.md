# Proxy Plan: Drop the transitional X-Skip-Cache on user-scoped responses

Main plan: [plan.md](plan.md)

## Shared contracts

- Both `proxy/dev_configuration/rules/backend.php` and `proxy/prod_configuration/rules/backend.php`
  gain `'skip_cache_header' => 'X-Skip-Cache'` in the `default_proxy` handler. Everything else
  stays: `require_cache_header: X-Cache-Allow`, `request_hasher: Tent\Cache\AccessTokenRequestHasher`,
  `prependMiddlewares` (guard, invalidation, GC, in that order) and `middlewares`.
- The backend (in parallel) stops sending `X-Skip-Cache` on `user-scoped` GETs. The headers of a
  `user-scoped` response, as fixtures should model them: `Content-Type: application/json`,
  `X-Cache-Allow: true`, `Cache-Control: private, no-store`.
- Standing rollback rule, for the docs: once the #43 backend is live, never roll the proxy back
  past #42 without rolling the backend back first.

## Steps

- [01 — Restore skip_cache_header in both rules](proxy/01-restore-skip-cache-header.md)
- [02 — Update the proxy tests](proxy/02-update-tests.md)
- [03 — Update proxy docs and agent definition](proxy/03-update-docs.md)

## CI Checks

- `proxy`: `docker-compose run --rm proxy_tests` (CI job: `proxy_extension_tests`)
- `proxy`: `docker-compose run --rm proxy_lint` (PSR-12)

## Notes

- Change dev and prod together. Changing only dev is the most likely mistake. `BackendRuleWiringTest`
  is data-provided over both configurations, so it catches this.
- `AccessTokenCacheGuardMiddleware`'s behaviour does not change: it uses `skipCache()`, not a header.
  Only its docblock changes.
- Restoring the option only adds a handler key. It must not reorder `prependMiddlewares`.
