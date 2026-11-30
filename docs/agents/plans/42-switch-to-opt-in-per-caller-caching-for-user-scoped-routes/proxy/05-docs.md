# proxy.md

`docs/agents/architecture/proxy.md`: replace the "Cache bypass (`X-Skip-Cache`)" section with the
opt-in, per-caller model.

- `require_cache_header: X-Cache-Allow`, and no `skip_cache_header`. A client-sent `X-Skip-Cache`
  no longer bypasses the cache; the transitional response header is ignored by the new rule but
  honoured by old proxies.
- Per-caller key (`AccessTokenRequestHasher`), the guard (unusable tokens bypass in-process),
  invalidation (`X-Cache-Invalidate`: for every caller, stripped, only on 2xx writes), and GC
  (parameters, pairing with the token TTL).
- The **GC latency tail**: on mod_php there's no `fastcgi_finish_request()`, so the request that
  wins the GC draw (about 1%) waits up to 200 ms.
- Middleware order (`prependMiddlewares` ahead of `FileCacheMiddleware`), and that both rule files
  must stay identical apart from the host.
- The mixed-version table from the issue's Rollout section, and the #43 gate (drop the transitional
  header only once this proxy release is live).
- The deploy-time cache reset: every deploy swaps the release directory. State whether
  `$cacheFolder` is inside it, per the infra plan's server check.

## Files to Change

- `docs/agents/architecture/proxy.md`: opt-in, per-caller rule; GC tail; rollout.
