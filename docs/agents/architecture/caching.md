# Architecture — API Caching Strategy

This page is the single source of truth for how Citadel Placeholder's API responses are cached. Other docs
(proxy, cache warmer, flow, auth routes) link here rather than restating the rules.

## Model: opt-in, per-caller caching

Tent's backend rule (`proxy/*_configuration/rules/backend.php`) routes every `*.json` URL to
the NestJS backend through `default_proxy`. Caching is **opt-in**: a response is stored only when
all of these hold:

- it is a `2xx` response (Tent's default `cacheCodes`);
- it carries the `X-Cache-Allow` header (the rule's `require_cache_header`);
- the request's access-token cookie is usable or absent (see [Cache keys](#cache-keys)).

Entries are stored under `<cache folder>/<request path>/<METHOD>`, under a key that separates
callers. The rule configures no `skip_cache_header`, so `X-Skip-Cache` plays no part in what it
stores, and a client-sent `X-Skip-Cache` does not bypass the cache. The rule wiring itself is
described in [Proxy](./proxy.md).

## Cache classes

Every API route belongs to exactly one cache class, declared on the backend with
`@CachePolicy(CacheClass.X)` (`backend/src/core/cache-policy.decorator.ts`). The enum lives in
`backend/src/core/cache-class.ts`. The decorator can be applied at controller level or at route
level; a route-level class overrides the controller's.

| Class | Enum | Proxy storage | Use it for | Examples |
|---|---|---|---|---|
| `public` | `CacheClass.Public` | Yes (shared between cookieless callers) | Data identical for every caller, readable by anyone | Reference data readable by anyone (none exist yet) |
| `user-scoped` | `CacheClass.UserScoped` | Yes, per caller only | Data that depends on who the caller is | `GET /orgs.json`, `GET /orgs/:orgId.json`; every owner-scoped route |
| `never` | `CacheClass.Never` | No | Auth, tokens, admin, and operational endpoints | Every `AuthController`, `AdminController` and `AuthorizationRequestController` route; `POST /orgs.json`, `PATCH /orgs/:orgId.json`; `GET /health.json`, `GET /ready.json` |

How to pick one:

- If the response differs by caller in any way (session, user id, role), it is **not** `public`.
- A `user-scoped` response may vary only by path, query string and the `access_token` cookie, the
  only things the cache path and key cover. A response that varies by anything else (another
  header or cookie, the client IP) must be `never`.
- Auth, token, and admin endpoints are always `never`.
- Operational endpoints (`health.json`, `ready.json`) are always `never`: they must always reach
  the backend, or a cached health/readiness check could report ok while the backend (or its
  database) is down.
- Owner-scoped controllers (`@OwnerScopedController()`) are `user-scoped`; a coverage spec
  forbids declaring an owner-scoped route `public`.
- When in doubt, choose `never`.

**Enforcement:** a backend spec walks every registered controller route and fails when a route
declares no class (`backend/src/core/tests/cache-policy.coverage.spec.ts`).
An undeclared route would send no cache header at all: Tent would not store it, but nobody would
have decided its cacheability, and browsers would get no `Cache-Control`. The `cache` agent also
reviews, read-only, that every endpoint declares a class and that `never`/`user-scoped`
endpoints send `X-Skip-Cache`.

## Response headers

The global `CachePolicyInterceptor` sets the headers from the route's class and the request's
method:

| Effective class / method | `X-Cache-Allow` | `X-Skip-Cache` | `Cache-Control` |
|---|---|---|---|
| `public`, GET | `true` | *(absent)* | `public, max-age=10` |
| `user-scoped`, GET | `true` | `true` (transitional, dropped in #43) | `private, no-store` |
| `public` / `user-scoped`, HEAD | *(absent)* | `true` | the class's own value |
| `never` (any method), and every method other than GET/HEAD | *(absent)* | `true` | `no-store` |
| no class declared (must never ship) | *(absent)* | *(absent)* | *(absent)* |

- **Writes are forced to `never`**, whatever class the route declares: only reads are cacheable.
  This is enforced in the backend interceptor rather than with a method matcher in the proxy rule.
- **HEAD is never opted in.** Tent stores it under its own method folder, which the nested-path
  scan of [`X-Cache-Invalidate`](#invalidation) (`GET` folders only) would miss.
- **Errors:** the headers are set **before** the handler runs, so errors thrown by pipes or the
  handler carry them too, `X-Cache-Allow` included. Only `2xx` responses are stored, so they never
  are. Rejections from global guards (`OriginGuard`, `JwtGuard`, `OwnerContextGuard`,
  `AdminGuard`) happen before interceptors and carry no cache headers.
- **The transitional `X-Skip-Cache`** on `user-scoped` GETs exists for rollout safety only: see
  [Rollout and the transitional header](#rollout-and-the-transitional-header).

### `Cache-Control` and proxy storage

`Cache-Control` is browser-facing; Tent decides what to store from `X-Cache-Allow`. So
`private, no-store` on a response the proxy stores is not a conflict: the proxy is Citadel
Placeholder's own origin layer, not a shared intermediary, and the replayed header still stops the
browser from storing the response.

## Cache keys

| Request's `access_token` cookie | Cache key | Effect |
|---|---|---|
| Valid (a single, well-formed JWT whose `exp` is in the future) | `private_` + `sha256(token\|query)` | Entries only that exact token can read |
| Absent | Tent's default, query-only key | Shared by every cookieless request |
| Unusable (duplicated, malformed, expired, undecodable) | none | The cache is neither read nor written |

- The key comes from the proxy's `AccessTokenRequestHasher`
  (`proxy/extension/lib/cache/AccessTokenRequestHasher.php`), and the unusable case from
  `AccessTokenCacheGuardMiddleware`. The backend supplies no key.
- It applies to **every** stored route, `public` ones included: a caller with a valid token gets
  per-caller entries, and cookie-bearing requests never read the shared key.
- A cookieless request to a `user-scoped` route gets a `401` (they all require the JWT), which is
  not stored.
- The proxy does **not** verify JWT signatures. The key hashes the whole token, so a forged token
  can only reach its own key; the backend answers it `401` and nothing is stored. Keying by user
  id (`sub`) instead would let a forged `sub` read another user's entries.
- JWTs are high-entropy, so the hash needs no salt, and the raw token never appears in a filename.
- Tent's default excluded headers (`Set-Cookie` among them) are never stored. Other response
  headers are replayed from the entry.

## Freshness

Tent's `CacheStalenessMiddleware` (`maxAgeSeconds => 10`) treats entries older than 10 seconds
as stale, `public` and `user-scoped` alike. A stale entry is **still served**, and refreshed from
the backend (stale-while-revalidate; on the shipped mod_php image the refresh runs before the
response is sent). There is no hard expiry. The refresh replays the original request, cookie
included, so it updates the same per-caller entry. It stores any `2xx` answer; a non-`2xx` answer
leaves the stale entry in place.

The backend's `PUBLIC_MAX_AGE_SECONDS` (`backend/src/core/cache-class.ts`) mirrors this value
for the `public` `Cache-Control: max-age`. Change both together.

## Invalidation

A successful write must not leave stale reads behind. Two mechanisms run, and both are kept:

| | `CacheCleanupMiddleware` | `X-Cache-Invalidate` |
|---|---|---|
| Phase | Request, before the write reaches the backend | Response, after a `2xx` write |
| Runs on | POST/PATCH/PUT/DELETE | Non-GET/HEAD responses listing paths |
| Clears | The write path's collection and entity folders (`clear => ['collection','entity']`) | The paths the backend lists |

- **Both clear a path for every caller** (and every query string).
- **Why both:** cleanup runs before the write, so a concurrent read can re-cache pre-write data.
  `X-Cache-Invalidate` runs after the write succeeded and closes that race. It also reaches other
  paths (a rename of `/orgs/3.json` changes `/orgs.json`, which cleanup does not touch). A GET
  still in flight when the invalidation runs can still store old data; this narrow race is
  accepted, and the next stale refresh corrects it.

The backend's global `CacheInvalidationInterceptor` (`core/cache-invalidation.interceptor.ts`)
emits `X-Cache-Invalidate`, a comma-separated list of absolute GET paths, on a `2xx` non-GET/HEAD
response; never on an error, and unsafe paths are dropped. The proxy
(`CacheInvalidateHeaderMiddleware`) clears them and strips the header, so clients never receive
it. A path with an extension clears that path alone; one without (`/orgs/3/todo`) clears
`<path>.json`, `<path>` and everything cached under `<path>/`. Finding the nested paths walks
folders, not per-caller entries, so the number of folders to clear does not grow with the number
of callers (deleting a folder still costs in proportion to the entries it holds).

| Declaration | Used by | Paths |
|---|---|---|
| `InvalidatesOwner()` (set by `@OwnerScopedController()`) | Every owner-scoped write (the `todo` writes) | `/todo`, or `/orgs/<id>/todo` |
| `InvalidatesPaths(organizationCreateInvalidation)` | `POST /orgs.json` | `/orgs.json` |
| `InvalidatesPaths(organizationRenameInvalidation)` | `PATCH /orgs/:orgId.json` | `/orgs.json`, `/orgs/<id>.json` |
| `InvalidatesPaths(organizationMembershipInvalidation)` | Membership and role writes (none exist yet) | `/orgs.json`, `/orgs/<id>.json` |
| `NoCacheInvalidation()` | `AuthController`, `AdminController`, `AuthorizationRequestController` | none |

Never invalidate `/orgs`: its recursive clear would wipe every organization's tree. The
`NoCacheInvalidation()` controllers change no cached read today (an organization response is only
`{ id, name, role, created_at, updated_at }`, and only `OrganizationService` writes memberships,
on create). A new `user-scoped` read exposing data they write must revisit that declaration.

### Coverage: fail closed

`backend/src/core/tests/cache-invalidation.coverage.spec.ts` fails the build when:

- **any** non-GET/HEAD route in the app, owner-scoped or not, declares none of
  `InvalidatesOwner()`, `InvalidatesPaths(build)` or `NoCacheInvalidation()`;
- a write route under `orgs/:orgId/members` does not use
  `InvalidatesPaths(organizationMembershipInvalidation)`
  (`backend/src/auth/organization-invalidation.ts`; when `:orgId` fails strict parsing it returns
  the list alone). Membership or role writes mounted elsewhere must use it too, but the spec cannot
  detect them.

### Personal paths are invalidated globally

Personal paths (e.g. `/todo/lists.json`) are shared by every user under per-caller keys, and
invalidation is path-based, so one user's personal `todo` write clears **every** user's personal
`todo` entries. `/orgs.json` behaves the same way. This is correct, but costs hit rate.

### Writes outside HTTP

Migrations, seeds and manual database edits emit no invalidation. Each affected entry serves one
stale read after the 10 s window, then refreshes. If that refresh gets a non-`2xx` (e.g. the
record was deleted), the stale entry stays until a write invalidates it, its token expires or the
garbage collector removes it.

## Garbage collection

Access tokens rotate (every 15 minutes by default), and each new token gets new keys, so old
per-caller entries are orphaned. `PrivateCacheGcMiddleware` runs on a fraction of responses
(`probability: 0.01`, bounded by `maxFiles: 5000` and `maxMilliseconds: 200`) and deletes
`private_*` files older than `maxAgeSeconds: 1200`. Shared entries are never touched.

- **Pairing:** the GC age must be **≥** the access-token TTL,
  `CITADEL_PLACEHOLDER_ACCESS_TOKEN_TTL_MS` (`DEFAULT_ACCESS_TOKEN_TTL_MS` in
  `backend/src/app.module.ts`, 900 s). A smaller age is safe but causes extra misses; the proxy
  cannot check it. Change them together.
- **Disk growth:** entries ≈ active tokens × `user-scoped` routes × query variants, and orphans
  are removed within about 20 minutes (given enough traffic to trigger runs).
- The latency cost of a run is described in [Proxy](./proxy.md).

## Hit-rate expectations

The cache helps one caller re-reading a route within a token's lifetime (e.g. SPA navigation
re-fetching `/orgs.json`). The first read after each token refresh misses, because a new token
means a new key. The gain is modest; this is mainly groundwork for the model.

## Known limits

- **Revoked session, unexpired token** (logout-everywhere, password change, admin revoke). The
  backend rejects the token (its `sid` is no longer active), but the proxy only checks `exp`. The
  caller's cached entries are served fresh for 10 s, then stale, because a refresh that gets a
  `401` does not evict the entry. **Accepted:** exposure is capped by the access-token TTL
  (15 minutes by default) and covers only what that user could read (their own data and their
  organizations'). Evicting on a failed refresh (darthjee/tent#306) is expected to reduce it to
  about 10 s. Tent 1.4.0's `CacheStalenessMiddleware` already accepts an `evictOn` list of status
  codes (none by default), which the backend rules do not set yet. A normal logout clears the
  cookie, so this mainly concerns a stolen token.
- **Lost organization access** (no such endpoint exists yet). `organizationMembershipInvalidation`
  clears the organization list and document, not the owner-scoped reads under `/orgs/<id>/`. A
  removed member could keep reading their own already-cached entries there (the refresh's `404`
  does not evict them) until a write to that subtree clears them or the token expires. This must
  be resolved before adding a member-removal endpoint, e.g. by also invalidating that subtree.

## Navi warm-up

Only `public` GET endpoints may be added to Navi's warm-up resources (`navi/resources/*.yml`).
`never` responses are never stored, and `user-scoped` ones are stored only under the requesting
token's key, so warming them helps no real caller and would need a real session. Warm-up runs
after tagged releases only. See [cache-warmer.md](../cache-warmer.md).

## Rollout and the transitional header

`user-scoped` GETs send `X-Skip-Cache` next to `X-Cache-Allow` so that any deploy order stays
safe:

| Combination | Result |
|---|---|
| Backend sending `X-Cache-Allow` + older opt-out proxy rule | The old rule honours `X-Skip-Cache`, so nothing per-caller is stored |
| Backend sending `X-Cache-Allow` + opt-in proxy rule | Per-caller caching is on |
| Older backend + opt-in proxy rule | No `X-Cache-Allow`, so nothing new is stored; existing entries keep refreshing under per-caller keys |

#43 drops the transitional header. It may only ship once the opt-in, per-caller proxy release is
live.
