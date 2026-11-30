# Cache Plan: Drop the transitional X-Skip-Cache on user-scoped responses

Main plan: [plan.md](plan.md)

## Shared contracts

The post-#43 header table in [plan.md](plan.md#response-headers-after-43-cachepolicyinterceptor)
(`user-scoped` GET: `X-Cache-Allow`, no `X-Skip-Cache`), the restored
`skip_cache_header: X-Skip-Cache` on both backend proxy rules, and the standing rollback rule.
No Navi configuration changes: `user-scoped` routes are still never warmed.

## Steps

- [01 — Rewrite the caching strategy docs](cache/01-caching-docs.md)
- [02 — Align the cache-header review rule in agent definitions](cache/02-review-rule.md)

## Notes

- `docs/agents/architecture/caching.md` declares itself the single source of truth. Remove the
  transition description rather than keeping it as history, except for the standing rollback rule.
- After `backend` and `proxy` finish, run the usual read-only cache-class review against the new
  rule. It should come back clean.
