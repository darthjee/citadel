# Architecture — API Caching Strategy

This page is the single source of truth for how Citadel Placeholder's API responses are cached. Other docs
(proxy, cache warmer, flow, auth routes) link here rather than restating the rules.

## Model: opt-in, per-caller caching

Tent's backend rule (`proxy/*_configuration/rules/backend.php`) routes every `*.json` URL to
the NestJS backend through `default_proxy`. Caching is **opt-in**: a response is stored only when
all of these hold:

- it is a `2xx` response (Tent's default `cacheCodes`);
- it carries the `X-Cache-Allow` header (the rule's `require_cache_header`);
- neither the request nor the response carries `X-Skip-Cache` (the rule's `skip_cache_header`, see
  [`X-Skip-Cache` semantics](#x-skip-cache-semantics));
- the request's access-token cookie is usable or absent (see [Cache keys](#cache-keys)).

These conditions apply to storing on a miss; stale refreshes follow their own rule (see
[Freshness](#freshness)). Entries are stored under `<cache folder>/<request path>/<METHOD>`, under
a key that separates callers. The rule wiring itself is described in [Proxy](./proxy.md).

## Cache classes

Every API route belongs to exactly one cache class, declared on the backend with
`@CachePolicy(CacheClass.X)` (`backend/src/core/cache/cache-policy.decorator.ts`). The enum lives in
`backend/src/core/cache/cache-class.ts`. The decorator can be applied at controller level or at route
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
declares no class (`backend/tests/core/cache/cache-policy.coverage.spec.ts`).
An undeclared route would send no cache header at all: Tent would not store it, but nobody would
have decided its cacheability, and browsers would get no `Cache-Control`. The `cache` agent also
reviews, read-only, that every endpoint declares a class, that `never` endpoints send
`X-Skip-Cache`, and that `user-scoped` GETs send `X-Cache-Allow` without it (see
[Response headers](#response-headers)).

## Response headers

The global `CachePolicyInterceptor` sets the headers from the route's class and the request's
method:

| Effective class / method | `X-Cache-Allow` | `X-Skip-Cache` | `Cache-Control` |
|---|---|---|---|
| `public`, GET | `true` | *(absent)* | `public, max-age=10` |
| `user-scoped`, GET | `true` | *(absent)* | `private, no-store` |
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

### `X-Skip-Cache` semantics

The proxy's backend rules name `X-Skip-Cache` as their `skip_cache_header`, and Tent looks for it
on both sides:

- **Response side:** the opt-out. It wins over `X-Cache-Allow`: a response carrying both is never
  stored on a miss.
- **Request side:** a client may send it to force a fresh, unstored response. The cache is neither
  read nor written for that request, and existing entries are left untouched. This bypass is
  accepted behaviour.
- **Exception:** `CacheStalenessMiddleware` refreshes ignore both headers (Tent behaviour), so an
  existing entry keeps refreshing even if its route later responds with `X-Skip-Cache`, until a
  write [invalidates](#invalidation) it, the [garbage collector](#garbage-collection) removes it
  (per-caller entries only), or a deploy discards the cache.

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

The backend's `PUBLIC_MAX_AGE_SECONDS` (`backend/src/core/cache/cache-class.ts`) mirrors this value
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

The backend's global `CacheInvalidationInterceptor` (`core/cache/cache-invalidation.interceptor.ts`)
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

`backend/tests/core/cache/cache-invalidation.coverage.spec.ts` fails the build when:

- **any** non-GET/HEAD route in the app, owner-scoped or not, declares none of
  `InvalidatesOwner()`, `InvalidatesPaths(build)` or `NoCacheInvalidation()`;
- a write route under `orgs/:orgId/members` does not use
  `InvalidatesPaths(organizationMembershipInvalidation)`
  (`backend/src/auth/organization/organization-invalidation.ts`; when `:orgId` fails strict parsing it returns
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

## Owner-scoped and organization routes

Rules specific to [owner-scoped](./owner-context.md) data and the
[organization routes](../backend/routes/orgs.md):

- **Never `public`.** What matters is whether the body depends on the caller, not whether the URL
  carries an id. `GET /orgs/:orgId.json` returns the **caller's** `role`, so the same URL has a
  different body per member; `GET /orgs.json` is the caller's own list, and a shared entry would
  disclose other organizations' names and ids. Owner-scoped reads depend on the owner resolved from
  the caller. All of them are `user-scoped`.
- **`@OwnerScopedController()` bundles the cache decisions** with the mounting and scoping:
  `@CachePolicy(CacheClass.UserScoped)` and `InvalidatesOwner()` (a write clears the owner's whole
  `/<path>` or `/orgs/<id>/<path>` subtree). A route may narrow the class to `never`, never widen it
  to `public` (`owner-scoped.coverage.spec.ts`). The organization controller is not owner-scoped,
  so it declares its classes itself: `never` at controller level, `user-scoped` on the two GETs.
- **Organization writes** invalidate explicit paths: create clears `/orgs.json`; rename clears
  `/orgs.json` (it shows the name) and `/orgs/<id>.json`. Never `/orgs`.
- **Role changes.** The backend re-reads the role on every request, but a cached `/orgs.json` or
  `/orgs/<id>.json` keeps the role it was stored with. Any membership or role write must therefore
  declare `organizationMembershipInvalidation`, which clears both for every caller (the coverage
  spec enforces it under `orgs/:orgId/members`). On the frontend, a stale role is corrected by the
  `403` itself: `ApiClient` emits `permission:forbidden` and the org list is refetched once per
  burst. No such write exists yet: only `OrganizationService#create` writes memberships.
- **Adding a route:**

  | Route kind | Cache declaration |
  |---|---|
  | Owner-scoped read | inherited `user-scoped` from `@OwnerScopedController()` |
  | Owner-scoped write | inherited (forced to `never` as a write) and inherited `InvalidatesOwner()` |
  | Organization-surface read | `@CachePolicy(CacheClass.UserScoped)` |
  | Organization-surface write | `never` + `InvalidatesPaths(...)` listing every cached read it changes |
  | Membership or role write | `InvalidatesPaths(organizationMembershipInvalidation)` |
  | Anything whose body differs between two logged-in callers at the same URL | `user-scoped` or `never`, never `public` |

- **What caching does not protect.** Caching is a performance layer, not authorization, and a cache
  hit skips every backend guard: it only replays a response computed for the **same token**. So a
  role or membership change, or a revoked session, reaches already-cached entries only through
  invalidation, the stale refresh or the token's expiry (see [Known limits](#known-limits)).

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

## Upgrade and rollback

Two versions must never be paired: an **old proxy**, without per-caller caching (it stores
responses under the shared, query-only key), and a **per-caller backend**, which sends
`X-Cache-Allow` without `X-Skip-Cache` on `user-scoped` responses. That pairing would store
`user-scoped` responses under the shared key and serve them to other callers. Two rules prevent it.
Neither is enforced in code or CI:

- **Upgrade:** a proxy with per-caller caching (opt-in, keyed by token) must be live before a
  per-caller backend: upgrade the proxy in an earlier release, or deploy it first. CI releases the
  backend before the proxy (see [Proxy](./proxy.md#rollout)), so a single release taking an old
  deployment straight to both leaves the old proxy in front of the new backend until the proxy is
  swapped, or for as long as that swap fails.
- **Rollback:** while a per-caller backend is live, never roll the proxy back to a version without
  per-caller caching without rolling the backend back first.
