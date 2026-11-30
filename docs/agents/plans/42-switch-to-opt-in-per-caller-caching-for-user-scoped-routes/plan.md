# Plan: Switch to opt-in, per-caller caching for user-scoped routes

Issue: [42-switch-to-opt-in-per-caller-caching-for-user-scoped-routes.md](../../issues/42-switch-to-opt-in-per-caller-caching-for-user-scoped-routes.md)

## Overview

Turn on the per-caller proxy cache that #41 shipped inert, in a single PR:

- **Backend:** emits `X-Cache-Allow` on `public`/`user-scoped` GETs, keeping the transitional
  `X-Skip-Cache` on `user-scoped`.
- **Proxy:** both backend rule files switch to opt-in (`require_cache_header`), with the
  per-caller hasher and the guard, invalidation and GC middlewares, and no `skip_cache_header`.

The invalidation audit lands first and becomes fail-closed. Rule-loading PHPUnit tests (which need
infra mounts) prove there are no cross-caller leaks. Docs describe the model, its known limits and
its costs.

Work order (the issue's gate): **backend 01** (invalidation audit), then the rest of backend, then
proxy, then cache. Infra's test mounts must land before proxy steps 02–04 can run.

## Agents involved

- [backend](backend.md): invalidation audit, cache headers, `CacheTokenService` removal, backend
  and caching docs.
- [infra](infra.md): mounts the proxy rule files into the proxy test container (docker-compose and
  CircleCI), plus the conditional deploy-time cache clear.
- [proxy](proxy.md): rule switch in both rule files, rule-loading helper, wiring and leak tests,
  `PrivateCacheInteractionTest` alignment, `proxy.md`.
- [cache](cache.md): confirms Navi never warms `user-scoped` routes; `cache-warmer.md`.

`security` (read-only) reviews the proxy rule wiring and the leak test before merge.

## Shared contracts

### Response cache headers (backend produces, proxy consumes)

Set by `CachePolicyInterceptor` before the handler runs, so error responses carry them too:

| Effective class / method | `X-Cache-Allow` | `X-Skip-Cache` | `Cache-Control` |
|---|---|---|---|
| `public`, GET | `true` | — | `public, max-age=10` |
| `user-scoped`, GET | `true` | `true` (transitional, dropped in #43) | `private, no-store` |
| `public`/`user-scoped`, HEAD | — | `true` | the class's own value |
| `never` (any method), and every non-GET/HEAD method | — | `true` | `no-store` |

- Header names are exported constants in `backend/src/core/cache-class.ts`:
  `CACHE_ALLOW_HEADER = 'X-Cache-Allow'` and `SKIP_CACHE_HEADER = 'X-Skip-Cache'`.
- HEAD keeps its declared class's `Cache-Control` and only loses `X-Cache-Allow`. Non-GET/HEAD
  writes are forced to `never`, as today.

### Proxy rule (both `proxy/dev_configuration/rules/backend.php` and `proxy/prod_configuration/rules/backend.php`)

- Handler: `type: default_proxy`, `host: $backendHost`, `cache: $cacheFolder`,
  `require_cache_header: 'X-Cache-Allow'`, `request_hasher: ['class' =>
  'Tent\\Cache\\AccessTokenRequestHasher']`, **no** `skip_cache_header`, default
  `excluded_headers`, default `cacheCodes` (`['2xx']`).
- Rule-level `prependMiddlewares`, in this order:
  1. `Tent\\Middlewares\\AccessTokenCacheGuardMiddleware`;
  2. `Tent\\Middlewares\\CacheInvalidateHeaderMiddleware` (`location: $cacheFolder`);
  3. `Tent\\Middlewares\\PrivateCacheGcMiddleware` (`location: $cacheFolder`, `probability: 0.01`,
     `maxAgeSeconds: 1200`, `maxFiles: 5000`, `maxMilliseconds: 200`).
- Rule-level `middlewares` (unchanged): `SetClientIpMiddleware`, `CacheCleanupMiddleware`
  (`clear: ['collection', 'entity']`), `CacheStalenessMiddleware` (`maxAgeSeconds: 10`). All
  `location`s are `$cacheFolder`.
- The two files stay identical apart from the backend host line (prod: `$backendHost`, dev:
  `'http://backend:8080'`) and the prod-only `use` lines.

### Paired constants (backend ↔ proxy, documented on both sides)

- `CacheStalenessMiddleware.maxAgeSeconds` (10) ↔ `PUBLIC_MAX_AGE_SECONDS` (10), already paired.
- `PrivateCacheGcMiddleware.maxAgeSeconds` (1200) ≥ `DEFAULT_ACCESS_TOKEN_TTL_MS` /
  `CITADEL_PLACEHOLDER_ACCESS_TOKEN_TTL_MS` (15 min = 900 s). A comment on each side names the
  other.

### Invalidation (backend produces, proxy consumes)

- `X-Cache-Invalidate` on a 2xx write lists comma-separated absolute GET paths. The proxy clears
  them for every caller and strips the header.
- New builder `organizationMembershipInvalidation(request)` returns
  `['/orgs.json', '/orgs/<orgId>.json']`, or only `['/orgs.json']` when `:orgId` fails strict
  parsing.

### Proxy test container layout (infra produces, proxy consumes)

- `proxy/dev_configuration/` is mounted/copied at `/var/www/html/test_rules/dev_configuration/`.
- `proxy/prod_configuration/` is mounted/copied at `/var/www/html/test_rules/prod_configuration/`.
- Both are available in docker-compose `proxy_tests` and in CircleCI `proxy_extension_tests`.
