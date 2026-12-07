# Update index and summary

- `docs/agents/index.md`: under `- [Auth](modules/auth.md)`, nest the nine parts in the hub order. Nest the existing `User approval` and `Organizations` entries under Auth as well, matching how `Auth routes` nests its parts.
- `docs/agents/summary.md`: rewrite the `**[Auth](modules/auth.md)**` entry as a hub description that links the parts, in the style of the `**[Auth routes](backend/routes/auth.md)**` entry ("Hub for ... with parts for the [routes](...), [admin user routes](...), ..."). Keep the `User approval` and `Organizations` entries.
- `AGENTS.md`: it does not list `modules/auth.md` today, so no change is expected. If it turns out to describe this doc, update it and bump its `_Last updated:` line to the date of the change.

## Files to Change

- `docs/agents/index.md` — nest the new parts under Auth
- `docs/agents/summary.md` — the Auth entry becomes a hub description with part links
