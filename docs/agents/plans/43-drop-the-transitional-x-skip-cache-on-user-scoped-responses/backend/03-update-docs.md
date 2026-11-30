# Update backend-facing docs

Remove the "plus the transitional `X-Skip-Cache` until #43" wording from the module, route and spec
docs. `user-scoped` GETs send `X-Cache-Allow` and `Cache-Control: private, no-store` only.

- `docs/agents/backend/routes/todo.md` ~line 10: drop "transitional `X-Skip-Cache` until #43".
- `docs/agents/modules/todo.md` ~line 123: drop "(plus the transitional `X-Skip-Cache` until #43)".
- `docs/agents/modules/auth/organizations.md` ~lines 84-85: drop "plus the transitional `X-Skip-Cache` until #43".
- `docs/agents/specs/orgs/caching.md` ~line 157: the `X-Skip-Cache` row becomes "The opt-out (`never`, HEAD, writes); wins over `X-Cache-Allow`. A client may also send it to bypass the cache".
- `docs/agents/specs/orgs/endpoints.md` ~line 192 and `docs/agents/specs/orgs/examples.md` ~line 376: verify they match the table in [plan.md](../plan.md) (`user-scoped` GETs: no `X-Skip-Cache`). `endpoints.md` already says "no" for the GETs.

Leave `docs/agents/modules/auth.md`, `docs/agents/backend/routes/auth.md` and `docs/agents/backend/routes/admin.md`
alone: their `X-Skip-Cache` mentions are about `never` routes.

## Files to Change

- `docs/agents/backend/routes/todo.md`
- `docs/agents/modules/todo.md`
- `docs/agents/modules/auth/organizations.md`
- `docs/agents/specs/orgs/caching.md`
- `docs/agents/specs/orgs/endpoints.md`, `docs/agents/specs/orgs/examples.md` (verify only)
