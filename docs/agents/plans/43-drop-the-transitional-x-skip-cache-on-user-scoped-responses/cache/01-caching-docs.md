# Rewrite the caching strategy docs

**`docs/agents/architecture/caching.md`**

- "Response headers" table (~line 63): the `user-scoped`, GET row's `X-Skip-Cache` cell becomes
  *(absent)*.
- Remove the bullet "**The transitional `X-Skip-Cache`** on `user-scoped` GETs exists for rollout
  safety only …" (~lines 76-77).
- Add, near the header table or the proxy-rule description, a short "`X-Skip-Cache` semantics" note:
  - Response side: the opt-out, which wins over `X-Cache-Allow` (a response with both is never stored on a miss).
  - Request side: a client may send it to force a fresh, unstored response (no read, no write, existing entries untouched).
  - Exception: `CacheStalenessMiddleware` refreshes ignore both headers, so an existing entry keeps refreshing even if its route later responds with `X-Skip-Cache`, until a write invalidates it, GC removes it, or a deploy discards the cache.
- Replace the "Rollout and the transitional header" section (~lines 229-241) with a short "Rollback"
  section holding only the standing rule from [plan.md](../plan.md).
- Grep the file for any other "transitional" or "#43" mention and remove it.

**`docs/agents/cache-warmer.md`**

- "Per-caller cache" (~lines 20-24): drop ", plus a transitional `X-Skip-Cache` that the current
  proxy rule ignores and that #43 drops". The rest of the section (never warm `user-scoped`) stays.

**`docs/agents/summary.md`** (and `docs/agents/index.md`, if affected): update the abstract of
`caching.md`/`proxy.md` only if it mentions the transition.

## Files to Change

- `docs/agents/architecture/caching.md`
- `docs/agents/cache-warmer.md`
- `docs/agents/summary.md` (only if it mentions the transition)
