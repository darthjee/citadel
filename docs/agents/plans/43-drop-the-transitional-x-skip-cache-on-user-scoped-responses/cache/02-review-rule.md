# Align the cache-header review rule in agent definitions

**`.claude/agents/cache.md`** is stale in three places, plus its Proxy bullet:

1. The frontmatter `description`, and
2. the "Cache-class review (read-only)" intro, both say every `user-scoped` endpoint sends `X-Skip-Cache`.
3. The **Backend** bullet requires "`user-scoped`/`never` routes, and any non-GET/HEAD route, must end up
   with `X-Skip-Cache: true`".

Rewrite them to the post-#43 rule:

- `public`/`user-scoped` GET end up with `X-Cache-Allow` and **no** `X-Skip-Cache`.
- `never` routes (operational ones such as `health.json` included), every HEAD and every
  non-GET/HEAD route end up with `X-Skip-Cache` and no `X-Cache-Allow`.
- Flag any route that sets or strips either header by hand instead of going through `CachePolicyInterceptor`.

The **Proxy** bullet says `rules/backend.php` sets `'skip_cache_header' => 'X-Skip-Cache'`. That was
false since #42 and is true again after #43. Extend it to also require `require_cache_header: X-Cache-Allow`
and the per-caller `request_hasher` on that rule, in both `dev_configuration` and `prod_configuration`.

**Related agent definitions** (wording only, same model):

- `.claude/agents/security.md` ~line 59: "Is any cached route (missing `X-Skip-Cache`) serving
  user-specific data?" becomes a check that any route serving user-specific data is either `never`
  or `user-scoped` (per-caller key), never `public`.
- `.claude/agents/architect.md` ~lines 35 and 90: "`X-Skip-Cache` review" becomes "cache-header
  review", and "flag any endpoint that should carry `X-Skip-Cache` but doesn't" becomes "flag any
  endpoint whose cache class or headers don't match `caching.md`".
- `.claude/agents/backend.md` ~line 128 ("never set `X-Skip-Cache` or `Cache-Control` by hand"):
  verify only, since it is still true. Add `X-Cache-Allow` to the list.

## Files to Change

- `.claude/agents/cache.md`
- `.claude/agents/security.md`
- `.claude/agents/architect.md`
- `.claude/agents/backend.md` (one-word addition)
