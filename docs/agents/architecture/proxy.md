# Architecture — Proxy

Tent (`darthjee/tent`) is the single entry point on port 3000 in both dev and prod. It's a
small PHP reverse proxy/static file server, entirely backend-language-agnostic — it just
proxies to `http://backend:8080` and `http://frontend:8080` by container link alias (dev) or a
host-specific `$backendHost`/`$staticRoot` pair (prod). See
[How to Use Tent](../external/how-to-use-tent.md) for the full rule/middleware/cache reference —
this page only covers how Citadel Placeholder configures it.

## Rule loading order

`configure.php` requires rule files in order — order matters, later rules act as catch-alls:

1. `rules/frontend.php` — dev: proxies to Vite (HMR); prod: serves static `dist/` output
2. `rules/backend.php` — routes every `*.json`-suffixed URL to the NestJS backend, with the
   [opt-in, per-caller cache](#backend-rule-opt-in-per-caller-cache)
3. `rules/redirects.php` — catch-all: `GET /path → /#/path` (302) — **must stay last**

There is no `rules/admin.php` — Citadel Placeholder has no admin UI (see `docs/agents/product.md`).

## Dev vs. prod configuration

`proxy/dev_configuration/` and `proxy/prod_configuration/` mirror the same rule shape, but
differ in where hosts/paths come from:

- **Dev** (`locals.php`): `$cacheFolder` only — hosts are hardcoded container link aliases
  (`http://backend:8080`, `http://frontend:8080`).
- **Prod** (`locals.php.sample`, real `locals.php` gitignored on the actual host):
  `$backendHost`, `$staticRoot`, `$cacheFolder` — since production isn't a docker-compose
  network, the backend (Render) and static assets (SSH host) live at real URLs/paths, not
  container aliases.

`$cacheFolder` is required in both: the backend rule passes it to the handler and to every cache
middleware, and without it every `*.json` request fails. The two `rules/backend.php` files must
stay identical apart from the backend host (and the prod file's extra `use` lines). The PHPUnit
suite loads both and checks it (`proxy/extension/tests/rules/backend_rule_wiring/`).

## Custom extension code

`proxy/extension/lib/` holds custom PHP classes extending Tent's own `Tent\Middlewares`/
`Tent\Cache` namespaces, wired up via `proxy/extension/loader.php`:

- `CacheControlMiddleware` — sets an explicit `Cache-Control: max-age=<N>` header (used by the
  static-serving prod frontend rule).
- `SetClientIpMiddleware` — overwrites `X-Forwarded-For` with Tent's own view of the client IP,
  so the backend can trust it.
- `TestHeaderMiddleware` — sample middleware demonstrating the extension pattern.
- `DomainHash` — derives a per-domain cache folder name (used internally by Tent's own caching).
- `AccessTokenRequestHasher` — per-caller cache key, from the `access_token` cookie as parsed by
  `AccessTokenCookie`.
- `CacheFolderWalker` — the shared cache-folder walk (no dot entries, no symbolic links) used by
  the invalidation and GC middlewares.
- `GcRunBudget` / `PrivateEntryRemover` — run budget and expiry rule of
  `PrivateCacheGcMiddleware`.
- `InvalidationPath` / `InvalidationTargets` — path validation and target expansion of
  `CacheInvalidateHeaderMiddleware`.
- `AccessTokenCacheGuardMiddleware` — keeps requests with an unusable token out of the cache.
- `CacheInvalidateHeaderMiddleware` — applies and strips the backend's `X-Cache-Invalidate`.
- `PrivateCacheGcMiddleware` — deletes old per-caller cache entries.

This is deliberately a **small, backend-agnostic** set. Don't add classes coupled to
application-specific concepts (e.g. file uploads, per-entity cache cleanup) without a product
decision backing it — see `proxy.md` in `.claude/agents/` for the full rule.

Extension classes live in Tent's own namespaces, so their names must be re-checked for collisions
with Tent's own classes on every Tent bump (a clash is a fatal "cannot declare class" error on
every request).

## Coding style

Proxy PHP follows **PSR-12**. The root `phpcs.xml` enforces it for `proxy/extension/lib`,
`proxy/extension/tests`, `proxy/dev_configuration` and `proxy/prod_configuration`. Codacy and
the `proxy_lint` CI job read the same ruleset, and you can check locally with
`docker-compose run --rm proxy_lint`.

**Size ceiling:** 300 lines per file under `proxy/extension/lib`. The root `phpcs.xml` enforces it
through `SlevomatCodingStandard.Files.FileLength`, counting every physical line (comments and
blank lines included), so `proxy_lint` locally, the `proxy_lint` CI job and Codacy all fail an
oversized file. A class that exceeds it is split by responsibility.

## Extension testing

The PHPUnit suite lives in `proxy/extension/tests/` and runs with
`docker-compose run --rm proxy_tests`. Test classes are grouped in one directory per subject, one
class per behaviour. Shared setup (traits, abstract test cases, data provider classes and test
doubles) lives in `tests/support/`, which has no autoloader: every new file there needs its own
`require_once` in `tests/bootstrap.php`, traits before their users and parents before children.

**Size ceiling:** 300 lines per file under `proxy/extension/tests` (support and integration-test
files included), enforced by the same `phpcs.xml` rule: a file that exceeds it is split by
behaviour, with the shared scaffolding moved to `tests/support/`.

## Backend rule: opt-in, per-caller cache

The backend decides what may be cached; the proxy stores a response only when asked to, and keys
it per caller. Cache classes, the header table, freshness, invalidation paths, known limits and
Navi are defined in [API Caching](./caching.md). This section covers the rule's wiring.

### Handler

On top of `type: default_proxy` and the backend `host`:

| Key | Value | Effect |
|---|---|---|
| `cache` | `$cacheFolder` | The same folder every cache middleware uses |
| `require_cache_header` | `X-Cache-Allow` | Only a `2xx` response (Tent's default `cacheCodes`) carrying it is stored |
| `request_hasher` | `Tent\Cache\AccessTokenRequestHasher` | [Per-caller key](./caching.md#cache-keys) for a valid token; the shared, query-only key without one |
| `skip_cache_header` | `X-Skip-Cache` | The opt-out, on both the request and the response; see below |

Tent's default excluded headers apply, so `Set-Cookie` is never stored.

**`X-Skip-Cache`.** Tent checks that header on both the request and the response (see
[`X-Skip-Cache` semantics](./caching.md#x-skip-cache-semantics)):

- **Response side:** the backend's opt-out for `never` routes, HEAD and writes. It wins over
  `X-Cache-Allow`, so a response carrying both is never stored on a miss.
- **Request side:** a client bypass. The request gets no cache read and no write, and existing
  entries are left untouched.
- A stale refresh by `CacheStalenessMiddleware` ignores both headers.

### Middleware order

The three extensions are `prependMiddlewares`, so they come ahead of the middlewares
`default_proxy` adds itself. Tent runs this order in both the request and the response phase:

| # | Middleware | Declared in | Role |
|---|---|---|---|
| 1 | `AccessTokenCacheGuardMiddleware` | `prependMiddlewares` | Skips the cache in-process (no read, write or refresh) for a duplicated, malformed, expired or undecodable token |
| 2 | `CacheInvalidateHeaderMiddleware` | `prependMiddlewares` | Clears the paths in `X-Cache-Invalidate` |
| 3 | `PrivateCacheGcMiddleware` | `prependMiddlewares` | [Garbage collection](#garbage-collection) |
| 4 | Host header handling | `default_proxy` | Moves `Host` to `X-Forwarded-Host` and sets the backend's |
| 5 | `FileCacheMiddleware` | `default_proxy` | Reads the cache on the request, stores the response |
| 6 | `SetClientIpMiddleware` | `middlewares` | Overwrites `X-Forwarded-For` |
| 7 | `CacheCleanupMiddleware` | `middlewares` | `clear => ['collection','entity']` on POST/PATCH/PUT/DELETE, before the backend is called |
| 8 | `CacheStalenessMiddleware` | `middlewares` | Serves entries older than `maxAgeSeconds => 10` while refreshing them |

- The guard must flag a request before `FileCacheMiddleware` reads the cache, and the
  invalidation header must be stripped before it stores the response headers.
- **Invalidation** acts only on a `2xx` response to a method other than GET/HEAD, and clears each
  listed path for every caller. The header is stripped from every response, and a client-sent copy
  from every request. See [Invalidation](./caching.md#invalidation).
- `CacheStalenessMiddleware`'s `maxAgeSeconds` is paired with the backend's
  `PUBLIC_MAX_AGE_SECONDS`; change both together.
- A cache hit ends the request phase at `FileCacheMiddleware`, so the later middlewares don't
  process that request. A stale refresh therefore replays the client's headers without the
  `X-Forwarded-For` overwrite. No cached route may depend on the client IP (such a route must be
  [`never`](./caching.md#cache-classes)).

### Garbage collection

`PrivateCacheGcMiddleware` is configured explicitly with `probability: 0.01`,
`maxAgeSeconds: 1200`, `maxFiles: 5000` and `maxMilliseconds: 200`. `maxAgeSeconds` must stay
greater than or equal to the access-token TTL, `CITADEL_PLACEHOLDER_ACCESS_TOKEN_TTL_MS`
(`DEFAULT_ACCESS_TOKEN_TTL_MS`, 15 minutes). What it deletes and the expected disk growth are in
[API Caching](./caching.md#garbage-collection).

**Latency tail:** the proxy runs on mod_php, which has no `fastcgi_finish_request()`, so the
request that wins the draw (about 1%) waits for the run, up to 200 ms.

## Rollout

CI releases the backend before the proxy: the CircleCI `release` job (proxy) requires
`build-and-release`, which blocks until Render reports the backend live.

Two versions must never be paired: an **old proxy**, without per-caller caching (it stores
responses under the shared, query-only key), and a **per-caller backend**, which sends
`X-Cache-Allow` without `X-Skip-Cache` on `user-scoped` responses. That pairing would store
`user-scoped` responses under the shared key and serve them to other callers. Two rules prevent it,
and neither is enforced in code or CI (see [API Caching](./caching.md#upgrade-and-rollback)):

- **Upgrade rule:** a proxy with per-caller caching (opt-in, keyed by token) must be live before a
  per-caller backend: upgrade the proxy in an earlier release, or deploy it first. A single release
  taking an old deployment straight to both does not meet this, because of the backend-first order
  above.
- **Rollback rule:** while a per-caller backend is live, never roll the proxy back to a version
  without per-caller caching without rolling the backend back first.

### Cache reset on deploy

`bin/deploy_frontend.sh release` swaps the whole remote directory and deletes the old one, so a
cache folder inside it starts empty on every deploy, with no extra step. `locals.php.sample` uses
`./cache`, which is inside it. The real value is only in the server's `locals.php`, so check it
there before releasing the opt-in rule:

- `$cacheFolder` inside the release directory: nothing to do;
- outside it: the `release` job needs an explicit step emptying it (it has none today).

Either way, the web server must be able to write to it: earlier releases let the handler cache
default to `./cache` whatever `$cacheFolder` said.

The cache holds per-caller bodies, so it must never be served or listed. The server's `.htaccess`
(copied over on deploy, not kept in the repository) must route every request to `index.php`, as
Tent's own does, with no directory listing.

See `.claude/agents/proxy.md` for the full rule-structure reference and local dev commands.
