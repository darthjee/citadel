# Re-point inbound links

Point each inbound link at the part (and anchor) that now holds the section. Anchor slugs are unchanged because heading text is unchanged.

- `docs/agents/external/tent/cache-configuration.md`
  - line ~131: `./middlewares.md#cachecleanupmiddleware` → `./middlewares/cache-cleanup.md#cachecleanupmiddleware`
  - lines ~145, ~227 (×2: `#cachestalenessmiddleware` and the `sentinel_ttl_seconds` link), ~231: `./middlewares.md#cachestalenessmiddleware` → `./middlewares/cache-staleness.md#cachestalenessmiddleware`
  - line ~227: `./middlewares.md#failed-refreshes` → `./middlewares/cache-staleness.md#failed-refreshes`
  - line ~277: `middlewares.md#filterqueryparamsmiddleware` → `middlewares/request-rewriting.md#filterqueryparamsmiddleware`
- `docs/agents/external/tent/request-handlers.md` line ~37: `middlewares.md#filterqueryparamsmiddleware` → `middlewares/request-rewriting.md#filterqueryparamsmiddleware`
- `docs/agents/external/tent/reference/output-guard.md` line ~144: `./middlewares.md#cachestalenessmiddleware` → `../middlewares/cache-staleness.md#cachestalenessmiddleware` (the current `./middlewares.md` from inside `reference/` is itself broken; this fixes it).
- `docs/agents/external/how-to-use-tent.md` line ~16: keep the link to the hub, and make its class list agree with the hub — add the missing `CacheStalenessMiddleware`.

## Files to Change

- `docs/agents/external/tent/cache-configuration.md` — 6 links re-pointed.
- `docs/agents/external/tent/request-handlers.md` — 1 link re-pointed.
- `docs/agents/external/tent/reference/output-guard.md` — 1 link re-pointed (and fixed).
- `docs/agents/external/how-to-use-tent.md` — entry text agrees with the hub.
