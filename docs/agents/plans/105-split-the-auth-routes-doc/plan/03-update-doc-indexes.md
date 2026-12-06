# Update the doc indexes

Describe the new structure where the indexes cover this doc.

- `docs/agents/index.md`: under `- [Auth routes](backend/routes/auth.md)`, add four nested entries (one level deeper) for the parts: Classic endpoints, Device-authorization endpoints, Shared behavior, Access token cookie.
- `docs/agents/summary.md`: under the `[Routes]` entry, add an `[Auth routes]` sub-bullet in the same style as the existing `[Organization routes]` sub-bullet. Give it one or two lines describing the hub and naming its four parts with links, e.g. "Hub for `/auth/*.json`: controllers/services intro and source-file map, with parts for the classic endpoints, device-authorization endpoints, shared behavior (gate `401`, error codes, cache policy) and the access-token cookie."
- `AGENTS.md`: change it only if its documentation table lists this doc (it doesn't today). If it changes, bump `_Last updated:`.

## Files to Change
- `docs/agents/index.md`: nested part entries.
- `docs/agents/summary.md`: `Auth routes` sub-bullet.
