# Issue: Switch to opt-in, per-caller caching for user-scoped routes

## Description

Part of epic #33 (per-user cache). Switch the backend proxy rule from opt-out to **opt-in** caching
and turn on per-caller caching for `user-scoped` routes. The backend and proxy changes ship in the
same change. This sub-issue also covers the invalidation audit, the cache-warmer check and the docs,
so the shipped model is correct and documented from day one.

Depends on: the inert per-caller proxy extensions (#41, sub-issue 2 of #33). **Hard ordering
constraint:** the per-caller hasher must be live in the proxy before any `user-scoped` response
carries `X-Cache-Allow` **without** the transitional `X-Skip-Cache`. This sub-issue keeps that
header, so it is safe in any deploy order; the constraint gates #43, which may only ship once this
proxy release is live (see [Rollout](#rollout)).

Agents involved: backend, proxy, cache, security, infra.

## Problem

- The backend proxy rule today shared-caches every 2xx `*.json` response by a query-only key unless
  it carries `X-Skip-Cache`. Per-caller data cannot be cached, so every `user-scoped` route
  (`GET /orgs.json`, `GET /orgs/:orgId.json`, the owner-scoped `todo` module) always hits the backend.
- The backend already emits `X-Cache-Invalidate` on writes (from #26), but the proxy ignores it and
  forwards it to the client.

## Expected Behavior

### Backend

- Port `cache-class.ts` / `cache-policy.interceptor.ts` from `docs/agents/specs/orgs/code_sample/`:
  - `public` GET: `X-Cache-Allow`;
  - `user-scoped` GET: `X-Cache-Allow` **plus the transitional `X-Skip-Cache`**, keeping
    `Cache-Control: private, no-store`;
  - `never`, and every method other than GET (**including HEAD**): only `X-Skip-Cache`. HEAD is
    excluded because Tent stores it under its own method folder, which `X-Cache-Invalidate`'s
    nested-path scan (GET folders only) would miss. See [Edge cases](#edge-cases).
- Remove the unused `CacheTokenService` (`backend/src/core/cache-token.service.ts`), its spec and
  its references in docs/specs. In particular, correct `docs/agents/specs/orgs/caching.md`, which
  still says `CacheTokenService` supplies the per-caller key: the proxy hasher derives it from the
  `access_token` cookie instead.
- Document the pairing between the GC age (≥ `CITADEL_PLACEHOLDER_ACCESS_TOKEN_TTL_MS`) and
  `DEFAULT_ACCESS_TOKEN_TTL_MS`, like the existing `maxAgeSeconds` ↔ `PUBLIC_MAX_AGE_SECONDS` pairing.

### Proxy (`proxy/dev_configuration/rules/backend.php` and `proxy/prod_configuration/rules/backend.php`)

Both rule files change identically (they differ only in the backend host).

- `require_cache_header: X-Cache-Allow`.
- The per-caller `request_hasher`.
- Pass `'cache' => $cacheFolder` to the handler explicitly. Today it relies on Tent's default
  `./cache` matching the `$cacheFolder` given to the middlewares.
- **No `skip_cache_header`** (drop the current `X-Skip-Cache`). Tent checks that header on both the
  request and the response, so keeping it would refuse every `user-scoped` response (they carry the
  transitional `X-Skip-Cache`) and nothing would be cached until #43. Storing is governed by
  `X-Cache-Allow` alone. Unusable tokens are handled in-process by the guard (`skipCache()`).
  - Consequence: a client-sent `X-Skip-Cache` no longer bypasses the cache. Nothing in `frontend/`,
    `navi/` or `scripts/` sends it.
  - Update `AccessTokenCacheGuardMiddleware`'s docblock, which says a client-sent `X-Skip-Cache` is
    honoured through the rule's `skip_cache_header`.
- The guard, invalidation and GC middlewares in `prependMiddlewares`, ahead of Tent's
  `FileCacheMiddleware`.
- Leave the default `excluded_headers` (`Set-Cookie`, etc.) as they are.
- `user-scoped` uses the same `CacheStalenessMiddleware` `maxAgeSeconds` (10 s) as `public`.
- Clear the proxy cache directory once on deploy of this release (see [Rollout](#rollout)).

### Rollout

In CircleCI, the proxy `release` job `requires: build-and-release`, which blocks until Render reports
the backend live. So production always goes new backend first, then new proxy. Every mix stays safe:

| Combination | When it happens | Result |
|---|---|---|
| New backend + old proxy | Between the backend going live and the proxy swap, or a proxy rollback | The old rule honours the transitional `X-Skip-Cache`, so nothing per-caller is stored. |
| New backend + new proxy | Steady state | Per-caller caching is on. |
| Old backend + new proxy | Render rollback | No `X-Cache-Allow`, so nothing new is stored. Existing entries keep refreshing (Tent's refresh ignores `require_cache_header`), still under per-caller keys, so there's no leak. |

**#43 gate:** dropping the transitional `X-Skip-Cache` may only ship once this proxy release is live.

**Clearing the cache on deploy:** `bin/deploy_frontend.sh release` swaps the whole remote directory
(moves the new one in, `rm -rf`s the old one). The dev `$cacheFolder` is `./cache`, inside that
directory. Prod's `locals.php` lives only on the server, so verify where its `$cacheFolder` points:

- inside the release directory: every deploy already starts with an empty cache, so no extra step is
  needed. Document that.
- outside it: add an explicit clear step to the `release` job.

**Pre-switch server check (security):** in the same look at the server, verify that prod's
`.htaccess` (copied from the server on deploy, not kept in the repo) routes every request to
`index.php`, as Tent's own `.htaccess` does, with no directory listing, so the cache folder is never
served directly. In dev the cache is `/var/www/html/cache`, inside the web root. Per-caller bodies
there would be readable to anyone who could list the `private_<sha256>` filenames.

### Performance & security

- **GC parameters set explicitly** in the rule (`probability: 0.01`, `maxAgeSeconds: 1200`,
  `maxFiles: 5000`, `maxMilliseconds: 200`) rather than left to defaults. A comment pairs
  `maxAgeSeconds` with `DEFAULT_ACCESS_TOKEN_TTL_MS` / `CITADEL_PLACEHOLDER_ACCESS_TOKEN_TTL_MS`
  (15 min; GC age must be ≥ it).
- **GC latency tail**, documented in `architecture/proxy.md`: the proxy runs on mod_php with no
  `fastcgi_finish_request()`, so the request that wins the GC draw (about 1%) waits up to 200 ms.
- **Disk growth** (documented): entries ≈ active tokens × `user-scoped` routes × query variants.
  Tokens rotate every 15 min, so entries become orphans within about 20 min and the GC removes them.
- **Hit-rate expectations** (documented): the cache helps one caller re-reading a route within a
  token's lifetime (e.g. SPA navigation re-fetching `/orgs.json`). The first read after each token
  refresh misses. The gain is modest; this is mainly groundwork for the model.
- **Invalidation cost**: the nested-path scan walks folders, not per-caller files, so it doesn't
  grow with the number of callers.
- **Cache key strength**: `sha256(token|query)`. JWTs are high-entropy, so no salt is needed.
- **Stored headers**: Tent's default `excluded_headers` strip `Set-Cookie`. Other headers (e.g. CORS)
  are replayed only to the same token.
- **`Cache-Control: private, no-store` vs proxy storage**: they don't conflict. The proxy is
  citadel's own origin layer, not a shared intermediary, and the replayed header still stops the
  browser from storing. State this in `architecture/caching.md`.
- **Security review**: the security agent reviews the rule wiring and the leak test before merge.

### Invalidation audit

- Every write that changes a `user-scoped` read declares the correct `X-Cache-Invalidate` paths.
- Membership/role writes (now or in the future) invalidate `/orgs/:orgId` and `/orgs.json`, enforced
  by `cache-invalidation.coverage.spec.ts`.

Current state, audited (`user-scoped` reads: `/orgs.json`, `/orgs/:orgId.json`, the `todo` GETs):

| Write | Invalidates | Status |
|---|---|---|
| `POST /orgs.json` | `/orgs.json` | ✅ |
| `PATCH /orgs/:orgId.json` | `/orgs.json` + `/orgs/:orgId.json` | ✅ |
| `todo` writes (8 routes) | owner prefix (`/todo` or `/orgs/:id/todo`) via `@OwnerScopedController` | ✅ |
| `auth/*`, `admin/*`, `authorization-requests/*` | nothing | ✅. An org response is only `{id, name, role, created_at, updated_at}`, and only `OrganizationService` writes memberships (on create). |

No membership or role endpoints exist yet. Changes:

- **Fail-closed coverage**: widen `cache-invalidation.coverage.spec.ts` from owner-scoped writes to
  **every** non-GET route in the app. Each must declare `InvalidatesOwner()`,
  `InvalidatesPaths(...)` or `NoCacheInvalidation()`.
  - Add a class-level `@NoCacheInvalidation()` to `AuthController`, `AdminController` and
    `AuthorizationRequestController`.
  - Add a fixture proving an undeclared write on a plain (non-owner-scoped) controller is flagged.
- **Membership builder**: add `organizationMembershipInvalidation(request)` to
  `organization-invalidation.ts`, returning `/orgs.json` + `/orgs/:orgId.json` (strict `:orgId`
  parsing, list only on failure, like `organizationRenameInvalidation`). Unit-test it now, for future
  membership endpoints.
- **Convention check** in the coverage spec: any write route under `orgs/:orgId/members` must use
  `organizationMembershipInvalidation`, with a fixture proving the check fires.
- **Documented in `architecture/caching.md`**:
  - Invalidating a personal path is global: personal paths (e.g. `/todo/lists.json`) are shared by
    every user under per-caller keys, and invalidation is path-based, so one user's todo write clears
    every user's personal todo entries. Correct, but a hit-rate cost.
  - Writes outside HTTP (migrations, seeds, manual DB edits) emit no invalidation. Each affected
    entry serves one stale read after the 10 s window, then refreshes.

### Cache warmer

- Confirm that `navi/navi_config.yaml` / `navi/resources/*.yml` never warm `user-scoped` routes.

### Docs

- Update `architecture/caching.md`, `architecture/proxy.md`, `flow.md` (replace "Per-user cache
  (upcoming)") and `cache-warmer.md` to describe the opt-in, per-caller model, invalidation semantics,
  GC and the transitional headers.
- `architecture/caching.md` also documents the known limits and the reasoning in
  [Edge cases](#edge-cases): revoked-session exposure, the token-refresh miss, and why both
  `CacheCleanupMiddleware` and `X-Cache-Invalidate` are kept.

### Edge cases

Decided:

- **Revoked session, unexpired token** (logout-everywhere, password change, admin revoke): the
  backend rejects the token (its `sid` is no longer active), but the proxy only checks `exp`. The
  caller's cached entries are served fresh for 10 s, then stale, because a refresh that gets a
  `401` does not evict the entry (darthjee/tent#306). **Accepted and documented as a known limit:**
  exposure is capped by the access-token TTL (15 min by default) and covers only the revoked
  user's own data. darthjee/tent#306 later reduces it to about 10 s. Normal logout clears the
  cookie, so this mainly concerns a stolen token.
- **HEAD**: never gets `X-Cache-Allow` (see Backend above).

Already safe; document or test only:

- **Token refresh mid-session**: a new token means a new key, so the first read after a refresh
  misses the cache. Old entries are orphaned and removed by the GC.
- **Error responses**: the interceptor sets headers before the handler, so 4xx/5xx carry
  `X-Cache-Allow` too. Tent only stores `2xx` (`cacheCodes` defaults to `['2xx']`), so they are
  never stored.
- **No cookie**: uses the shared query-only key. Every `user-scoped` route requires the JWT, so it
  returns a `401`, which is not stored. Cookie-bearing requests never read the shared key.
- **Forged JWT with a future `exp`**: the proxy doesn't verify signatures, but the key hashes the
  whole token, so a forged token can't reach anyone else's entry. The backend returns `401`, so
  nothing is stored.
- **`CacheCleanupMiddleware` + `X-Cache-Invalidate`**: cleanup runs in the request phase, before
  the write, so a concurrent read can re-cache pre-write data. `X-Cache-Invalidate` runs in the
  response phase and closes that race. Both clear the path for every caller, so both stay.
- **Stale refresh**: replays the request with the original cookie and refreshes the same
  per-caller entry (already covered by #41's `PrivateCacheInteractionTest`).

## Solution

### Alternatives considered

The approach (opt-in, cached in the proxy, keyed by the whole token) was settled in epic #33, and #41
shipped its extensions. Rejected alternatives, for reviewers:

- **Keep opt-out, add only the per-caller hasher**: fails open. A route that's missing its policy, or
  a response path that forgets `X-Skip-Cache`, would be cached. Opt-in fails closed.
- **Key by user id (`sub`) instead of the whole token**: survives token refresh, but the proxy doesn't
  verify JWT signatures, so a forged `sub` would read another user's entries. It would only be safe if
  the proxy held the signing secrets, including the previous keys during rotation.
- **Cache in the backend, after `JwtGuard`**: revocation-aware and can key by `sub` safely, but adds
  infrastructure, duplicates Tent's role, and still costs the backend the request.
- **Browser-only caching** (`Cache-Control: private, max-age`, or ETag/304): no server-side leak
  surface, but writes can't invalidate it. A user's own write would be followed by stale reads for
  `max-age` unless the frontend busts the cache on every write. ETag/304 still costs a full backend
  round trip. Server-side `X-Cache-Invalidate` handles that centrally.

### Scope

This sub-issue ships as **a single PR**. The backend `X-Cache-Allow` change and the proxy rule switch
must land together. The invalidation audit, the cache-warmer check, the docs and the
`CacheTokenService` removal are small, and they keep the shipped model correct and documented from
day one, so they stay in.

Work order inside the PR:

1. **Invalidation audit first**, as a gate before the switch. Once `user-scoped` reads are cached,
   any write missing `X-Cache-Invalidate` would serve stale data for up to 10 s.
2. Backend cache headers (`X-Cache-Allow`) and the `CacheTokenService` removal.
3. Proxy rule switch (both rule files).
4. Cache-warmer check and docs.

### Tests

- **Test infrastructure**: mount (docker-compose `proxy_tests`) and copy (CircleCI
  `proxy_extension_tests`) `proxy/dev_configuration` and `proxy/prod_configuration` into the proxy
  test container, so the rule files can be loaded.
- **Rule-loading helper**: a test support class that calls `Configuration::reset()`, sets
  `$backendHost` and `$cacheFolder`, `require`s a rule file, and swaps in #41's `FakeHttpClient` on
  the resulting handler via reflection. This is needed because `DefaultProxyRequestHandler::build()`
  always passes a `null` HTTP client. Chosen over a real `php -S` upstream for speed and determinism.
- **Rule wiring (PHPUnit)**: load **both** rule files and assert their configuration is identical
  apart from the host. Also assert:
  - `require_cache_header`, the hasher class, and no `skip_cache_header`;
  - the guard, invalidation and GC middlewares prepended ahead of `FileCacheMiddleware`;
  - the explicit GC parameters;
  - every cache location (handler, cleanup, staleness, invalidation, GC) equals `$cacheFolder`.
- **In-process leak test (PHPUnit)**: run the real backend rule (through the helper) against a fake
  upstream whose body depends on the cookie, with no docker stack. It covers only what depends on the
  rule; extension internals stay in `PrivateCacheInteractionTest`. Assert:
  - callers A and B get their own bodies, both fresh and from cache;
  - a request with no cookie writes no per-caller entry, and a `user-scoped` `401`, `403`, `404` or
    `500` is never stored, even though it carries `X-Cache-Allow`;
  - an expired or ambiguous token neither reads nor writes the cache;
  - a response without `X-Cache-Allow` is never stored, and one with `X-Skip-Cache` + `X-Cache-Allow`
    is stored per caller;
  - an `X-Cache-Invalidate` write clears both callers' entries;
  - a per-caller entry never replays a `Set-Cookie` header.
- **Update `PrivateCacheInteractionTest`** (#41): its hand-built `makeHandler()` uses `X-Skip-Cache`
  as the skip header and no `require_cache_header`, a configuration that will no longer exist. Align
  it with the new rule (no skip header, `X-Cache-Allow` required). It stays the test for the
  extensions working together (GC, stale refresh, trash sharing).
- **Backend (Jest)**:
  - `cache-policy.interceptor.spec.ts` (headers per class and method, including HEAD getting only
    `X-Skip-Cache`);
  - `cache-policy.coverage.spec.ts` (rationale updated to the opt-in model);
  - `cache-invalidation.coverage.spec.ts` (membership rule);
  - one e2e on the real `GET /orgs.json` asserting `X-Cache-Allow` + `X-Skip-Cache` +
    `Cache-Control: private, no-store`, and HEAD getting only `X-Skip-Cache`.
- **Manual check in the PR**, on the dev docker stack:
  - two users each read `/orgs.json` twice;
  - two `private_*` entries appear under `docker_volumes/proxy_cache`;
  - a write clears both;
  - the client never receives `X-Cache-Invalidate`.

All suites run through docker-compose.

### Out of scope

- Dropping the transitional `X-Skip-Cache` (#43, sub-issue 4 of #33, one release cycle later).
- Evicting a stale entry when a background refresh fails (Tent-level, darthjee/tent#306).
- Moving any route to `public` (none exist today).
- Further splitting this issue into separate PRs.

## Benefits

- `user-scoped` reads (`/orgs.json`, `/orgs/:orgId.json`, `todo`) can be served from the proxy per
  caller instead of always hitting the backend.
- Caching fails closed: only responses explicitly marked `X-Cache-Allow` are stored, and every write
  must declare its invalidation.
- Writes invalidate cached reads centrally (`X-Cache-Invalidate`), and the header no longer leaks to
  clients.
- Rollout stays safe in any deploy order, and the model, its known limits and its costs are
  documented from day one.
