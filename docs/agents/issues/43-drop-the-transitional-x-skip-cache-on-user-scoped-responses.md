# Issue: Drop the transitional X-Skip-Cache on user-scoped responses

## Context

Epic: #33 (Per-user cache: Tent per-caller caching and X-Cache-Invalidate support). This is sub-issue 4 of 4. Depends on #42 (switch to opt-in, per-caller caching), merged as `7706821` and released to production. See [Release gate](#release-gate).

Agents involved: backend, proxy, cache.

Reference documentation: [API Caching](https://github.com/darthjee/citadel/blob/main/docs/agents/architecture/caching.md), [Proxy](https://github.com/darthjee/citadel/blob/main/docs/agents/architecture/proxy.md), [Tent cache configuration](https://github.com/darthjee/citadel/blob/main/docs/agents/external/tent/cache-configuration.md), [Tent request handlers](https://github.com/darthjee/citadel/blob/main/docs/agents/external/tent/request-handlers.md).

Scope boundaries: see [Scope](#scope).

## Problem

Sub-issue 3 of epic #33 (#42, merged) switched the backend proxy rule from opt-out to opt-in caching and turned on per-caller caching for `user-scoped` routes. To stay safe while pre-#42 proxies drain out of rotation, that change carries deliberate duplication:

- every `user-scoped` **GET** response carries both `X-Cache-Allow` and a transitional `X-Skip-Cache` (HEAD is never opted in and carries only `X-Skip-Cache`);
- the rule configures **no** `skip_cache_header` at all, so whether a response is stored is decided by `X-Cache-Allow` alone;
- `require_cache_header: X-Cache-Allow` gates the write;
- `AccessTokenCacheGuardMiddleware` bypasses the cache for an unusable token through Tent's in-process `ProcessingRequest::skipCache()` flag (Tent >= 1.3.0, darthjee/tent#310). It uses no header.

The duplication has exactly one audience: an old proxy that still reads `X-Skip-Cache` as its response-side opt-out. While such a proxy is live, a `user-scoped` response carrying only `X-Cache-Allow` would be shared-cached by it under the query-only key and served to other callers. Production runs a single proxy, deployed per tagged release. Once a release containing #42 is live (see [Release gate](#release-gate)), no such proxy can remain, and the scaffolding turns into dead weight with four concrete costs:

1. Two sources of truth for one decision. A reader of `backend/src/core/cache-policy.interceptor.ts` cannot tell whether `X-Skip-Cache` is still load-bearing on `user-scoped` responses.
2. `X-Skip-Cache` no longer means opt-out at the proxy, so a client that sends it gets no bypass, even though Tent's documented `skip_cache_header` contract says any request carrying that header skips cache reads and writes. A documented capability silently disappears for the whole duration of the transition.
3. The `cache` agent's review rule ("every `user-scoped` endpoint sends `X-Skip-Cache`") stops matching the shipped model, so the review either reports false findings or gets ignored.
4. The docs describe the transition instead of the model, which is the failure mode `docs/agents/architecture/caching.md` exists to prevent.

This sub-issue removes the scaffolding and restores `X-Skip-Cache` as the response-side opt-out, so it wins over `X-Cache-Allow` again.

## Current behaviour (reference)

State of `main` after #42 merged.

| Location | Behaviour today |
| --- | --- |
| [backend/src/core/cache-class.ts](https://github.com/darthjee/citadel/blob/main/backend/src/core/cache-class.ts) | Defines `CacheClass` (`public` / `user-scoped` / `never`), `CACHE_ALLOW_HEADER = 'X-Cache-Allow'`, `SKIP_CACHE_HEADER = 'X-Skip-Cache'` (its comment describes the transitional role on `user-scoped`) and `PUBLIC_MAX_AGE_SECONDS = 10`. |
| [backend/src/core/cache-policy.interceptor.ts](https://github.com/darthjee/citadel/blob/main/backend/src/core/cache-policy.interceptor.ts) | Global interceptor. Sets headers **before** the handler runs, so handler errors carry them. Any method other than GET/HEAD is forced to `never`. `public` and `user-scoped` **GET** set `X-Cache-Allow`. HEAD is never opted in, because Tent stores it under its own method folder, which the `X-Cache-Invalidate` nested-path scan (GET folders only) would miss. It gets `X-Skip-Cache` plus its class's `Cache-Control`. `user-scoped` GET also sets the transitional `X-Skip-Cache`, from a single `|| cacheClass === CacheClass.UserScoped` branch. |
| [backend/src/core/cache-policy.decorator.ts](https://github.com/darthjee/citadel/blob/main/backend/src/core/cache-policy.decorator.ts) | `@CachePolicy(CacheClass.X)` stores `CACHE_CLASS_KEY` metadata at controller or route level; route wins. |
| [backend/src/core/cache-invalidation.interceptor.ts](https://github.com/darthjee/citadel/blob/main/backend/src/core/cache-invalidation.interceptor.ts) | Emits `X-Cache-Invalidate` in a `tap`, only on 2xx non-GET/HEAD, only for `InvalidatesOwner()` / `InvalidatesPaths()`; drops unsafe paths. |
| [backend/src/app.module.ts](https://github.com/darthjee/citadel/blob/main/backend/src/app.module.ts) | Registers `CachePolicyInterceptor` and `CacheInvalidationInterceptor` as `APP_INTERCEPTOR`, after the `APP_GUARD` chain. |
| [backend/src/core/tests/cache-policy.interceptor.spec.ts](https://github.com/darthjee/citadel/blob/main/backend/src/core/tests/cache-policy.interceptor.spec.ts) | Table-driven (`ALLOW` / `SKIP` / `*_CONTROL` fragments) exact header sets per class and method, including the HEAD rows and a dedicated "never opts a HEAD request in" case. The `user-scoped` GET row currently expects `ALLOW` + `SKIP`. |
| [backend/src/core/tests/cache-policy.coverage.spec.ts](https://github.com/darthjee/citadel/blob/main/backend/src/core/tests/cache-policy.coverage.spec.ts) | Walks every registered controller route and fails when a route declares no cache class. Mirrors the opt-out rationale. |
| [proxy/dev_configuration/rules/backend.php](https://github.com/darthjee/citadel/blob/main/proxy/dev_configuration/rules/backend.php) | `default_proxy` to `http://backend:8080`, `require_cache_header: X-Cache-Allow`, `request_hasher: AccessTokenRequestHasher`, **no `skip_cache_header`**. Matcher `uri .json ends_with`. `prependMiddlewares`: `AccessTokenCacheGuardMiddleware`, `CacheInvalidateHeaderMiddleware`, `PrivateCacheGcMiddleware`. `middlewares`: `SetClientIp`, `CacheCleanup` (`collection`,`entity`), `CacheStaleness` (`maxAgeSeconds 10`). The header docblock explains why there is no `skip_cache_header` ("a client-sent X-Skip-Cache does not bypass the cache"). |
| [proxy/prod_configuration/rules/backend.php](https://github.com/darthjee/citadel/blob/main/proxy/prod_configuration/rules/backend.php) | Same shape and docblock, `$backendHost` instead of the container alias. Any change must be mirrored in both files. |
| [proxy/extension/lib/middlewares/AccessTokenCacheGuardMiddleware.php](https://github.com/darthjee/citadel/blob/main/proxy/extension/lib/middlewares/AccessTokenCacheGuardMiddleware.php) | Calls `$request->skipCache()` when the access-token cookie is unusable. It adds, removes and rewrites no header. Its docblock says a client-sent `X-Skip-Cache` is not honoured because the rule configures no `skip_cache_header`. |
| [proxy/extension/tests/rules/BackendRuleWiringTest.php](https://github.com/darthjee/citadel/blob/main/proxy/extension/tests/rules/BackendRuleWiringTest.php) | Exact comparison of the rule's options, and `assertNull(skipCacheHeader)`. |
| [proxy/extension/tests/integration/BackendRuleLeakTest.php](https://github.com/darthjee/citadel/blob/main/proxy/extension/tests/integration/BackendRuleLeakTest.php) | In-process leak test through the real rule. Includes `testAClientSentSkipCacheHeaderDoesNotBypassTheCache`, and fixtures sending `X-Cache-Allow` + `X-Skip-Cache` on `user-scoped` responses. |
| [proxy/extension/tests/integration/PrivateCacheInteractionTest.php](https://github.com/darthjee/citadel/blob/main/proxy/extension/tests/integration/PrivateCacheInteractionTest.php) | `USER_SCOPED` fixture = `X-Cache-Allow` + `X-Skip-Cache`. |
| [proxy/prod_configuration/locals.php.sample](https://github.com/darthjee/citadel/blob/main/proxy/prod_configuration/locals.php.sample) | `$cacheFolder = './cache'` - the cache lives inside the deployed directory. |
| [proxy/extension/loader.php](https://github.com/darthjee/citadel/blob/main/proxy/extension/loader.php) | Requires the extension classes, including the hasher, guard, invalidation and GC classes from #42. |
| [bin/deploy_frontend.sh](https://github.com/darthjee/citadel/blob/main/bin/deploy_frontend.sh) | `run_release` performs an atomic swap: `mv $SSH_REMOTE_DIR $SSH_REMOTE_DIR_old_<ts> && mv <temp> $SSH_REMOTE_DIR && rm -rf $SSH_REMOTE_DIR_old_<ts>`. Because `$cacheFolder` is `./cache` inside that directory, every release already discards the whole proxy cache. |
| [docs/agents/external/tent/cache-configuration.md](https://github.com/darthjee/citadel/blob/main/docs/agents/external/tent/cache-configuration.md) | Documents `skip_cache_header` as a **request or response** header ("Any request containing this header skips cache reads and writes"), `require_cache_header` as response-only, and that `skip_cache_header` wins when both appear in a response. |
| [docs/agents/external/tent/request-handlers.md](https://github.com/darthjee/citadel/blob/main/docs/agents/external/tent/request-handlers.md) | Option table for `default_proxy`: `skip_cache_header` = "Request header name that bypasses cache read/write when present"; `require_cache_header` = "Response header name required for a response to be cached (checked on the response only)". |
| [docs/agents/architecture/caching.md](https://github.com/darthjee/citadel/blob/main/docs/agents/architecture/caching.md) | Declares itself the single source of truth. Documents the opt-in, per-caller model, a header table whose `user-scoped` GET row says "`true` (transitional, dropped in #43)", a bullet on the transitional header, and a "Rollout and the transitional header" section with the #43 gate. |
| [docs/agents/architecture/proxy.md](https://github.com/darthjee/citadel/blob/main/docs/agents/architecture/proxy.md) | Explains why the rule names no `skip_cache_header` (the transitional header). Has a "Rollout" section with a mixed-version table ("New backend + old proxy") and the "#43 gate". |
| [docs/agents/cache-warmer.md](https://github.com/darthjee/citadel/blob/main/docs/agents/cache-warmer.md) | Mentions "a transitional `X-Skip-Cache` that the current proxy rule ignores and that #43…" drops, plus the rule that `user-scoped` routes are never warmed. |
| [docs/agents/flow.md](https://github.com/darthjee/citadel/blob/main/docs/agents/flow.md) | Rewritten to the per-caller model by #42. Has no transition wording, so no change is expected. Verify only. |
| [.claude/agents/cache.md](https://github.com/darthjee/citadel/blob/main/.claude/agents/cache.md) | Read-only review rule: every endpoint declares a class, and `user-scoped`/`never` routes plus every non-GET/HEAD route must end up with the expected headers. It must be re-checked against the post-#43 table. |
| [AGENTS.md](https://github.com/darthjee/citadel/blob/main/AGENTS.md) | Conventions: English docs and comments, max 300 lines per file, complexity 10, every command through docker-compose. |

## Expected

- `user-scoped` GET responses no longer carry `X-Skip-Cache`; they carry `X-Cache-Allow`.
- `never` responses, HEAD responses of any class, and every non-GET/HEAD response still carry `X-Skip-Cache` and no `X-Cache-Allow`.
- `X-Skip-Cache` wins over `X-Cache-Allow` in both proxy rules (dev and prod), proven by a test, not by inspection.
- A response carrying both headers is never written to the cache on a miss, for any caller. Stale refreshes are excluded: Tent ignores both headers there (see Edge cases).
- `architecture/caching.md`'s rollout content is replaced by one standing rule: once #43's backend is live, the proxy is never rolled back past #42 unless the backend is rolled back first.
- Every item of the [Release gate](#release-gate) is checked before the #43 PR merges. The gate is manual and recorded in this issue description only.
- `cache-policy.interceptor.spec.ts` asserts the header table above for every class and method, including "no `X-Skip-Cache` on `user-scoped`".
- The exact header matrix in `cache-policy.interceptor.spec.ts` fails if a `user-scoped` GET ever sends `X-Skip-Cache` again. `BackendRuleLeakTest` proves the skip-over-allow precedence and the client-side bypass through the real rule.
- The docs that describe the transition (`architecture/caching.md`: header table, transitional bullet, "Rollout and the transitional header" section; `architecture/proxy.md`: the no-`skip_cache_header` explanation and the "Rollout" section; `cache-warmer.md`) no longer describe one, because there is none left to describe. `flow.md` is checked and needs no change.
- The code comments that mention the transition or #43 are updated: `cache-class.ts`, `cache-policy.interceptor.ts`, both rule docblocks, and `AccessTokenCacheGuardMiddleware`'s docblock.
- `.claude/agents/cache.md` review rule matches the shipped model.
- No cache-directory wipe is added anywhere: the atomic swap in `bin/deploy_frontend.sh` already replaces the directory that contains `./cache`.

## Proposal

`backend/src/core/cache-class.ts` already declares both header names (since #42). Only the `SKIP_CACHE_HEADER` comment changes, dropping the transitional wording:

```ts
// Header read by Tent as `require_cache_header`: a response is only stored when it carries this.
export const CACHE_ALLOW_HEADER = 'X-Cache-Allow';

// Header read by Tent as `skip_cache_header`. Checked on the request AND on the response;
// when both are present on a response, this header wins and nothing is stored.
export const SKIP_CACHE_HEADER = 'X-Skip-Cache';

// Mirrors Tent's CacheStalenessMiddleware maxAgeSeconds.
export const PUBLIC_MAX_AGE_SECONDS = 10;
```

`cache-policy.interceptor.ts` keeps its current shape - headers applied before the handler, non-GET/HEAD forced to `never` - with this table:

| Class | Method | `X-Cache-Allow` | `X-Skip-Cache` | `Cache-Control` |
| --- | --- | --- | --- | --- |
| `public` | GET | `true` | absent | `public, max-age=10` |
| `user-scoped` | GET | `true` | **absent** (present only during the transition) | `private, no-store` |
| `public` / `user-scoped` | HEAD | absent | `true` | the class's own value (unchanged) |
| `never` | GET/HEAD | absent | `true` | `no-store` |
| any class | other than GET/HEAD | absent | `true` | `no-store` |
| no class declared | any | absent | absent | absent |

`proxy/dev_configuration/rules/backend.php` and `proxy/prod_configuration/rules/backend.php` keep `require_cache_header: X-Cache-Allow`, the per-caller `request_hasher`, and the guard, invalidation and GC middlewares. They restore the option below, and their header docblocks drop the "deliberately no skip_cache_header" paragraph:

```php
'skip_cache_header' => 'X-Skip-Cache'
```

### Semantics

1. A `user-scoped` GET response is stored only if it carries `X-Cache-Allow`, keyed per caller by the `request_hasher`. That is unchanged from #42.
2. A response carrying both `X-Cache-Allow` and `X-Skip-Cache` is **never** stored, whatever the class. `skip_cache_header` wins over `require_cache_header`.
3. `never` responses, HEAD responses and every non-GET/HEAD response keep sending `X-Skip-Cache` only: they are neither stored nor read, and the restore changes nothing for them.
4. `user-scoped` GET responses stop sending `X-Skip-Cache`, which is the actual point of the issue: after #43 the header means one thing again, everywhere.
5. Restoring `skip_cache_header` re-enables the request-side bypass for any client that sends `X-Skip-Cache`. This follows directly from the Tent option being bidirectional, and it is what the rule did before #42.
6. The unusable-token guard is unaffected. It flags the request with Tent's in-process `skipCache()` and uses no header, so restoring `skip_cache_header` neither collides with it nor changes its placement in `prependMiddlewares`.

### Reply shape after the change, per class

| Request | Stored? | Served from cache? |
| --- | --- | --- |
| `public` GET, no headers | yes, shared | yes |
| `user-scoped` GET, `X-Cache-Allow`, own caller | yes, `private_*` | yes |
| `user-scoped` GET, `X-Cache-Allow` + `X-Skip-Cache` | no | no |
| `user-scoped` 401 | no (`X-Cache-Allow` absent) | no |
| any request sending `X-Skip-Cache` | no | no |

## Design decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Which header carries the response-side opt-out after #43 | `X-Skip-Cache`, restored as `skip_cache_header` | It is a Tent-native, already documented option. Leaving the rule without a `skip_cache_header` (as #42 does) would keep the backend emitting a header that the proxy ignores. |
| `never` and non-GET/HEAD | Unchanged: `X-Skip-Cache` only | Nothing about the transition applies to them; touching them widens the diff for no gain. |
| `Cache-Control` for `user-scoped` | Stays `private, no-store` | Explicitly out of scope for #43. It is browser-facing guidance and does not affect Tent's decision, so changing it here would mix a caching-policy question into a cleanup issue. |
| Where the release-cycle gate lives | Issue description only, nothing in code | It is a manual precondition about deployed state, not a property the code can assert. Encoding it would produce a check that can only lie. |
| Scope of the spec work | Update the existing specs only; no new spec file | The interceptor matrix is exact, so one row change both proves the new table and blocks the old shape from returning. Precedence is a proxy property, proven by a new `optInProvider` row in `BackendRuleLeakTest`. A route-walking backend spec would duplicate the matrix. |
| Client-sent `X-Skip-Cache` | Accepted as a request-side bypass, tested and documented | Comes with Tent's bidirectional `skip_cache_header`. It can only reduce caching, no caller sends it today, and rejecting it would need a new header-stripping middleware. |
| Cache wipe on deploy | None added | The atomic swap in `bin/deploy_frontend.sh` already discards the whole deployed directory, and `$cacheFolder` is `./cache` inside it. A separate wipe step would duplicate work and add its own failure mode. |
| Docs treatment | Remove the transition description, do not keep it as history. Keep only the standing "never roll the proxy back past #42 while the #43 backend is live" rule | `caching.md` is declared the single source of truth for the current model; git history is the record of what the transition was. The rollback rule is still true after #43, so it stays. |
| Rollback past #42 | Documented rule, not enforced in code | Enforcing it would mean the backend keeps emitting a signal for pre-#42 proxies, which is the transition this issue removes. |
| Per-caller `request_hasher`, invalidation and GC | Untouched | Out of scope in the issue text and unrelated to the header restore. |

### Edge cases (pinned)

- **Mixed versions during the #43 rollout.** CI releases the backend first: the CircleCI `release` job (proxy) requires `build-and-release`, which waits for Render to report the backend live. A #42 proxy receiving a #43 backend (the normal deploy window, or a proxy rollback) sees `X-Cache-Allow` only, has no `skip_cache_header`, and stores per caller. That is correct, because #42's hasher is already live in it. A #43 proxy receiving a #42 backend (a Render rollback) sees both headers and skips, so nothing new is stored for `user-scoped`, and existing entries keep refreshing per caller. That is also correct. No combination leaks, which is why #43 needs no ordering constraint of its own beyond the release gate.
- **`public` routes.** None exist today. When one does, it sets `X-Cache-Allow` and no skip header, in both models; #43 does not change it.
- **Handler errors.** `CachePolicyInterceptor` sets headers before the handler runs, so a `user-scoped` 500 carries `X-Cache-Allow` and no `X-Skip-Cache`. It is still not stored, because `cacheCodes` defaults to `2xx`. Verified in `request-handlers.md`, not assumed.
- **Guard rejections.** `OriginGuard`, `JwtGuard`, `OwnerContextGuard`, `AdminGuard` run before interceptors and carry neither header. Still harmless: only 2xx is cached.
- **Health and readiness.** `GET /health.json` and `GET /ready.json` stay `never`. A cached readiness check could report ok with the backend or its database down.
- **`DomainHash`.** Not used by any rule, so no `domain_*` folders exist to reconcile.
- **A client sending `X-Skip-Cache`.** This works again as a bypass (see the decision below). It can only reduce caching; it cannot cause a read or a write. It also never triggers a stale refresh, because Tent refreshes only responses served from cache, and a flagged request never is.
- **Stale refreshes ignore the storage headers.** `CacheStalenessMiddleware` stores any 2xx refresh response and ignores `require_cache_header` and a response-side `skip_cache_header` (`docs/agents/external/tent/middlewares.md`, "What is stored"). So "skip wins over allow" governs the **first write on a miss** only. An entry that already exists keeps refreshing even if its route later responds with `X-Skip-Cache`, for example after a class change from `user-scoped` to `never`, until a write invalidates it, GC removes it, or the deploy swap discards the cache. This predates #43 and is not changed here. It is documented in `architecture/caching.md` and gets no test of its own, because it is Tent behaviour. A refresh replays the headers of the request that hit the entry, and a request carrying `X-Skip-Cache` never hits, so a refresh cannot carry a client-sent `X-Skip-Cache` either.
- **Rolling back across two releases.** After #43, a `user-scoped` GET carries only `X-Cache-Allow`. A proxy rolled back to **before #42** (no `require_cache_header`, query-only key, `X-Skip-Cache` as the only opt-out) would store those responses under the shared key and serve them to other callers. Rolling the proxy back one release (to the #42 rule) is safe: it stores per caller. Rolling the backend back is also safe: both headers again, so nothing new is stored. **Rule:** once #43's backend is live, never roll the proxy back past #42 without rolling the backend back first. This is documented in the rollout notes of `architecture/caching.md` / `architecture/proxy.md` (which replace the transition description) and not enforced in code, because enforcing it would mean keeping part of the transition alive.

### Client-sent `X-Skip-Cache` (decided)

Restoring `skip_cache_header` re-enables `X-Skip-Cache` as an inbound bypass. **This is accepted as intended Tent behaviour**, and it is tested and documented, not just tolerated.

- **Why accept it.** Tent's `skip_cache_header` applies to both the request and the response and cannot be split. Rejecting the request side would need a new prepend middleware to strip the inbound header, which is new code to block a header that no caller sends today (nothing in `frontend/src` or `navi/` sets it).
- **Why it is safe.** A flagged request gets no cache read and no write, so it can neither be served another caller's entry nor overwrite one, including its own. Its only effect is forcing that one request to the backend. A client can already do that by changing the query string, which is part of the cache key, so this adds no new load vector.
- **Tests.** `BackendRuleLeakTest::testAClientSentSkipCacheHeaderDoesNotBypassTheCache` is replaced by its opposite: with the caller's entry already cached, a request carrying `X-Skip-Cache` reaches the upstream (upstream count increments), gets a fresh body, and leaves the existing entry's files unchanged. A follow-up request without the header is served from cache again. `BackendRuleWiringTest` asserts `skip_cache_header === 'X-Skip-Cache'` for both the dev and prod rules.
- **Docs.** `architecture/caching.md` and `architecture/proxy.md` state that a client may send `X-Skip-Cache` to force a fresh, unstored response. The rule docblocks and `AccessTokenCacheGuardMiddleware`'s docblock drop the "a client-sent X-Skip-Cache does not bypass the cache" wording.

#### Resolved by what #42 shipped

- *How the guard keeps skipping once `X-Skip-Cache` is Tent's `skip_cache_header` again.* #42 never used a header marker. The guard calls `ProcessingRequest::skipCache()` (darthjee/tent#310), which blocks both the read and the write from `prependMiddlewares`. There is nothing to redesign.
- *Whether the guard is reachable in production.* This was framed around the backend's `RequestContextMiddleware`, which is NestJS and unrelated to Tent's middleware chain. The guard's placement in `prependMiddlewares` is already covered by `BackendRuleWiringTest` and `BackendRuleLeakTest` and is not touched here.

## Release gate

A manual precondition about deployed state, checked by the maintainer before the #43 PR merges. It is recorded here only, never in code. #43 may ship in the very next tagged release after the one carrying #42.

- [ ] A tagged release containing #42 (`7706821`) is live in production: Render reports the backend live, and the CircleCI proxy `release` job for that tag is green. (As of 2026-11-30, the latest tag `0.0.1` predates #42, so the gate is **not** met yet.)
- [ ] A production smoke through the proxy shows the opt-in model working. Logged in, `GET /orgs.json` twice: the response carries `X-Cache-Allow`, and the second request is served from a `private_*` entry.
- [ ] #42 has not been rolled back in production, and no proxy rollback past #42 is planned.

Once the gate is met, the only backward-compatibility hazard left is the rollback rule in Edge cases: after #43 is live, never roll the proxy back past #42 without rolling the backend back first.

No client-facing compatibility changes. No caller sends `X-Skip-Cache` today, so the restored request-side bypass changes nothing in practice. Navi never warms `user-scoped` routes. Responses keep their bodies, status codes and `Cache-Control`.

## Scope

### In scope

- **Backend:** drop the transitional `X-Skip-Cache` on `user-scoped` GET in `backend/src/core/cache-policy.interceptor.ts`; update the comments in `cache-class.ts` and the interceptor; update the specs.
- **Proxy:** restore `skip_cache_header: X-Skip-Cache` in **both** `proxy/dev_configuration/rules/backend.php` and `proxy/prod_configuration/rules/backend.php`; update their docblocks and `AccessTokenCacheGuardMiddleware`'s docblock; update `BackendRuleWiringTest`, `BackendRuleLeakTest` and the `PrivateCacheInteractionTest` fixtures.
- **Docs:** `docs/agents/architecture/caching.md`, `docs/agents/architecture/proxy.md` and `docs/agents/cache-warmer.md` lose the transition wording and gain the client-side bypass, the stale-refresh exception and the rollback rule. `docs/agents/flow.md` is checked.
- **Agent:** the review rule in `.claude/agents/cache.md` matches the post-#43 header table.

### Out of scope

- Invalidation, GC, the per-caller `request_hasher`, `AccessTokenCacheGuardMiddleware`'s behaviour, and the cache key: untouched.
- `Cache-Control` values, including `user-scoped` `private, no-store`.
- Opting HEAD in: it stays opted out, because of the `X-Cache-Invalidate` nested-path scan (GET folders only).
- Changing Tent so that stale refreshes honour `require_cache_header` / `skip_cache_header`: that is upstream, and here it is documented only.
- Adding callers that send `X-Skip-Cache`: neither the frontend nor Navi sends it today, and #43 adds none.
- Navi configuration and the warm-up set: `user-scoped` routes are still never warmed.
- Other proxy rules (`redirects.php` keeps its own `skip_cache_header`) and the vendored Tent docs under `docs/agents/external/tent/`.
- Any cache wipe on deploy.

## Implementation notes

- **Two rule files, one change.** `proxy/dev_configuration/rules/backend.php` and `proxy/prod_configuration/rules/backend.php` are shape-identical. Changing only dev is the most likely mistake in this issue; both are covered by the rule-wiring test only if the test loads both.
- **One branch, one deletion.** The constants already live in `cache-class.ts` and the specs already use them. In the interceptor, the change is dropping `|| cacheClass === CacheClass.UserScoped` (and its comment) from the `SKIP_CACHE_HEADER` condition.
- **Proxy fixtures follow the backend.** The `user-scoped` fixtures in `BackendRuleLeakTest` and `PrivateCacheInteractionTest` (`X-Cache-Allow` + `X-Skip-Cache`) drop `X-Skip-Cache`. Otherwise, once `skip_cache_header` is restored, they would stop storing anything and the per-caller assertions would fail for the wrong reason. `BackendRuleWiringTest`'s `assertNull(skipCacheHeader)` becomes `assertSame('X-Skip-Cache', ...)`.
- **Placement survives.** The guard, invalidation and GC middlewares stay in `prependMiddlewares` ahead of Tent's `FileCacheMiddleware`. #43 changes one handler option; it must not disturb that ordering, which is what lets the guard prevent a read.
- **No backend capability change.** `X-Cache-Allow` emission and the per-caller hasher are untouched. This is a removal plus one option restore, which is why the diff should be small; if the interceptor diff grows beyond one header line, something else is being changed by accident.
- **Line budget and lint.** 300 lines per file, complexity 10, ESLint flat config. The interceptor is well under; the risk is a spec rewrite that exceeds it.
- **PSR-12.** Any edit inside `proxy/` must pass `docker-compose run --rm proxy_lint`.
- **`.claude/agents/cache.md` is stale in three places.** (1) The frontmatter `description` and (2) the "Cache-class review" intro both say every `user-scoped` endpoint sends `X-Skip-Cache`. (3) The **Backend** bullet requires `user-scoped` routes to "end up with `X-Skip-Cache: true`". After #43 the rule must be: `public`/`user-scoped` GET end up with `X-Cache-Allow` and **no** `X-Skip-Cache`; `never`, every HEAD and every non-GET/HEAD route end up with `X-Skip-Cache` and no `X-Cache-Allow`. Any route that sets or strips either header by hand instead of going through `CachePolicyInterceptor` is flagged. The **Proxy** bullet already says `rules/backend.php` sets `'skip_cache_header' => 'X-Skip-Cache'`, which is false since #42 and true again after #43. Extend it to also require `require_cache_header: X-Cache-Allow` and the per-caller `request_hasher` on that rule.
- **Header assertions are exact.** `cache-policy.interceptor.spec.ts` compares the full header set per `MATRIX` row (`toEqual` plus `toHaveBeenCalledTimes`), so dropping `...SKIP` from the `user-scoped` GET row needs no separate negative assertion.

## Testing

No new spec file is added. The existing specs already have the right shape, and each guarantee below is proven where it can be observed.

### Backend (Jest, `docker-compose run --rm citadel_placeholder_tests yarn test`)

- `backend/src/core/tests/cache-policy.interceptor.spec.ts`: change **one `MATRIX` row**, `[CacheClass.UserScoped, 'GET', { ...ALLOW, ...PRIVATE_CONTROL }]` (drop `...SKIP`). Each row is asserted with `toEqual` on the full header set plus `toHaveBeenCalledTimes`, so the transitional header coming back fails as a tight diff, and that is the regression guard for this issue. Every other row (`public` GET, every HEAD, `never`, writes) is unchanged. Keep the wired-globally block (controller-level inheritance, route-level override, non-GET forcing).
- `backend/src/core/tests/cache-policy.coverage.spec.ts`: no change. Its rationale already describes the opt-in model since #42.
- **Not added:** a dedicated `cache-transition-removal.spec.ts`. The interceptor's output depends only on class and method, not on the route, so walking every `user-scoped` route would duplicate the matrix. The skip-over-allow precedence is a proxy property that a backend spec cannot observe.

### Proxy (PHPUnit, `docker-compose run --rm proxy_tests`)

- `proxy/extension/tests/rules/BackendRuleWiringTest.php`, already parameterised over both `dev_configuration` and `prod_configuration`: the exact handler-config comparison gains `'skip_cache_header' => 'X-Skip-Cache'`, and `assertNull(skipCacheHeader)` becomes `assertSame('X-Skip-Cache', ...)`. The rest is unchanged (`require_cache_header`, hasher, `prependMiddlewares` order).
- `proxy/extension/tests/integration/BackendRuleLeakTest.php`:
  - `USER_SCOPED` fixture: drop `X-Skip-Cache: true`, matching the backend.
  - `optInProvider`: add an `'X-Cache-Allow + X-Skip-Cache' => [..., false]` row. This is the **precedence proof**: a response carrying both headers is never stored, through the real rule.
  - Replace `testAClientSentSkipCacheHeaderDoesNotBypassTheCache` with its opposite: with the caller's entry cached, a request carrying `X-Skip-Cache` reaches the upstream (upstream count increments), gets a fresh body, and leaves the existing entry's files unchanged. A follow-up request without the header is served from cache again.
  - All other cases (per-caller isolation, no cookie, 401 never stored, unusable token, invalidation, no `Set-Cookie` replay) are unchanged and must still pass.
- `proxy/extension/tests/integration/PrivateCacheInteractionTest.php`: `USER_SCOPED` fixture drops `X-Skip-Cache: true`. Otherwise the restored `skip_cache_header` would stop it storing anything and the per-caller assertions would fail for the wrong reason.
- PSR-12: `docker-compose run --rm proxy_lint`. `BackendRuleLeakTest.php` is already over 300 lines. That limit is ESLint-enforced for backend and frontend only, and these changes only add a few lines.

### Manual

- End to end through a live `citadel_placeholder_proxy` on port 3000, not against the backend directly. Log in and load `GET /orgs.json` twice: the first response carries `X-Cache-Allow` and no `X-Skip-Cache`, and the second is served from `cache/orgs.json/GET/private_*.body.dat`.
- Repeat the request with `X-Skip-Cache: true`: it reaches the backend (visible in backend logs), and the `private_*` entry's files keep their modification time.
