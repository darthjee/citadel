# Reword the proxy/backend upgrade and rollback rules

Both sections state the same two rules using issue numbers #42 (proxy that caches user-scoped responses per caller) and #43 (backend that no longer sends the transitional `X-Skip-Cache` on user-scoped responses). Keep the rules (derived projects may still need that upgrade) and describe both sides by behavior:

- Define the two sides once at the top of each section, e.g. "an **old proxy** (one that stores every response under the shared, query-only key) and a **per-caller backend** (one that sends `X-Cache-Allow` without `X-Skip-Cache` on `user-scoped` responses)". Check the exact header semantics against the surrounding text in `caching.md` and `proxy.md` so the wording matches the current behavior.
- Risk sentence: an old proxy in front of a per-caller backend would store `user-scoped` responses under the shared key and serve them to other callers.
- **Upgrade:** a proxy with per-caller caching must be live before a per-caller backend: upgrade the proxy in an earlier release, or deploy it first. CI releases the backend first, so a single release that takes an old deployment straight to both does not meet this.
- **Rollback:** while a per-caller backend is live, never roll the proxy back to a version without per-caller caching unless the backend is rolled back first.
- Keep "neither is enforced in code or CI" and the cross-links between the two pages.

## Files to Change
- `docs/agents/architecture/proxy.md` — "Rollout" section (~lines 136-149): replace #42/#43 with the behavioral wording.
- `docs/agents/architecture/caching.md` — "Upgrade and rollback" section (~lines 283-295): same rewording. Leave `darthjee/tent#306` (~line 266) untouched.
