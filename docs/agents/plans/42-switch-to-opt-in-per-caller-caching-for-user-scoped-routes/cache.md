# Cache Plan: Switch to opt-in, per-caller caching for user-scoped routes

Main plan: [plan.md](plan.md)

## Shared contracts

- **Relies on** the backend's header contract: only `public` GETs are shared-cacheable and
  warmable. `user-scoped` GETs carry `X-Cache-Allow` too, but they are cached **per caller** and
  must never be warmed (Navi has no `access_token`, so it would only hit the shared key and get
  `401`s).

## Implementation Steps

### Step 1 — Confirm Navi never warms user-scoped routes

Review `navi/navi_config.yaml` and `navi/resources/*.yml` (today only `clients.yml`, with no
resources; `issues.yml` is a commented-out TODO). Confirm that none targets a `user-scoped` route
(`/orgs.json`, `/orgs/:orgId.json`, `/todo/...`, `/orgs/:orgId/todo/...`). Record the result in
the PR. Add a comment in `navi_config.yaml`, next to the `include:` list, stating the rule: only
`public` routes may be warmed, and `user-scoped` routes are cached per caller and never warmed.

### Step 2 — Update cache-warmer.md

`docs/agents/cache-warmer.md`: replace "Per-user cache (upcoming)" with the shipped model.
`user-scoped` routes send `X-Cache-Allow` (plus the transitional `X-Skip-Cache` until #43) and are
cached per caller by the proxy, so Navi must never warm them. Update the link to `flow.md`, whose
"Per-user cache (upcoming)" heading the backend plan renames; coordinate on the new anchor. Remove
the line telling readers to use something "instead of `X-Skip-Cache`" if it no longer applies.

## Files to Change

- `navi/navi_config.yaml`: comment stating the warm-only-`public` rule.
- `docs/agents/cache-warmer.md`: per-user cache section and the `flow.md` anchor.

## Notes

- Read-only review duty (per this agent's role): confirm every `user-scoped` GET is declared
  `@CachePolicy(CacheClass.UserScoped)` and `never` routes still send `X-Skip-Cache` after the
  backend change. Report violations; don't fix them.
