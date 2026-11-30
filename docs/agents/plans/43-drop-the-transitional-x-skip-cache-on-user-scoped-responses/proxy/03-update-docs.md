# Update proxy docs and agent definition

**`docs/agents/architecture/proxy.md`**

- Handler option table (~line 84): `skip_cache_header` becomes `X-Skip-Cache`.
- Replace the "**No `skip_cache_header`.**" block (~lines 88-93) with a short explanation:
  - `X-Skip-Cache` is checked on both the request and the response.
  - Response side: the backend's opt-out for `never`, HEAD and writes. It wins over `X-Cache-Allow`.
  - Request side: a client bypass. It gets no read and no write and leaves existing entries untouched.
  - A stale refresh ignores both headers.
- "Rollout" section (~lines 134-147): drop the transitional mixed-version table and the
  "#43 gate" paragraph. Keep the "Cache reset on deploy" subsection. Replace the rest with the
  standing rollback rule from [plan.md](../plan.md), plus one line that CI still releases the
  backend before the proxy.
- Update the guard row in the middleware-order table (~line 102) only if it mentions the header.

**`.claude/agents/proxy.md`**

- The "Cache bypass (`X-Skip-Cache`)" section (~lines 75-82) still describes the pre-#42 opt-out
  model ("Caching is opt-out: every other 2xx `*.json` response is shared-cached, keyed by path and
  query string only"). Rewrite it to the final model:
  - opt-in via `require_cache_header: X-Cache-Allow`;
  - per-caller key via `AccessTokenRequestHasher`;
  - `skip_cache_header: X-Skip-Cache` as the opt-out on the request and the response, which wins over allow;
  - the guard, invalidation and GC in `prependMiddlewares`.
- Keep the `CacheStalenessMiddleware`/`PUBLIC_MAX_AGE_SECONDS` pairing note and the pointer to `caching.md`.

## Files to Change

- `docs/agents/architecture/proxy.md`
- `.claude/agents/proxy.md`
