# Plan: Drop the transitional X-Skip-Cache on user-scoped responses

Issue: [43-drop-the-transitional-x-skip-cache-on-user-scoped-responses.md](../../issues/43-drop-the-transitional-x-skip-cache-on-user-scoped-responses.md)

## Overview

Remove the rollout scaffolding #42 left behind. The backend stops sending the transitional
`X-Skip-Cache` on `user-scoped` GETs, so they carry only `X-Cache-Allow`. Both proxy rules
restore `'skip_cache_header' => 'X-Skip-Cache'`, so a response-side skip again wins over allow, and
a client-sent `X-Skip-Cache` works again as a request-side bypass (accepted, tested and documented).
Tests are updated in place (no new spec file), and the docs plus agent definitions are rewritten to
the final model. One standing "never roll the proxy back past #42" rule is kept.

**Merge precondition (manual, not code):** the issue's Release gate. A tagged release containing
#42 (`7706821`) must be live in production and have passed the smoke check. As of 2026-11-30 it is
not met. The PR can be opened, but it must not merge before the gate is checked.

## Agents involved

- [backend](backend.md)
- [proxy](proxy.md)
- [cache](cache.md)

## Shared contracts

### Response headers after #43 (`CachePolicyInterceptor`)

| Effective class / method | `X-Cache-Allow` | `X-Skip-Cache` | `Cache-Control` |
|---|---|---|---|
| `public`, GET | `true` | *(absent)* | `public, max-age=10` |
| `user-scoped`, GET | `true` | ***(absent)*** (was `true`) | `private, no-store` |
| `public` / `user-scoped`, HEAD | *(absent)* | `true` | the class's own value |
| `never` (any method), and every method other than GET/HEAD | *(absent)* | `true` | `no-store` |
| no class declared | *(absent)* | *(absent)* | *(absent)* |

Only the `user-scoped` GET row changes.

### Proxy rule (`proxy/{dev,prod}_configuration/rules/backend.php`, identical shape)

- Handler gains `'skip_cache_header' => 'X-Skip-Cache'`.
- Unchanged: `require_cache_header: X-Cache-Allow`, `request_hasher: Tent\Cache\AccessTokenRequestHasher`,
  `prependMiddlewares` order (guard, invalidation, GC), `middlewares`.
- Semantics: a response carrying both `X-Cache-Allow` and `X-Skip-Cache` is never stored on a miss.
  A request carrying `X-Skip-Cache` gets no cache read and no write. Stale refreshes ignore both
  headers (Tent behaviour, documented only).

### Test fixture headers for a `user-scoped` response (proxy PHPUnit)

`Content-Type: application/json`, `X-Cache-Allow: true`, `Cache-Control: private, no-store`, with
no `X-Skip-Cache`.

### Standing rollback rule (docs wording, used by proxy.md and caching.md)

> Once the #43 backend is live, never roll the proxy back past #42 without rolling the backend back
> first: a pre-#42 proxy would store `user-scoped` responses under the shared, query-only key.

## Notes

- The issue text says `flow.md` needs a check only. It has no transition wording, so it needs no change.
- Vendored Tent docs under `docs/agents/external/tent/`, `redirects.php`, Navi config and the code
  samples under `docs/agents/specs/orgs/code_sample/` are out of scope.
- After `backend` and `proxy` finish, invoke `cache` in its read-only review role against the new
  table, as usual for cache-header changes.
