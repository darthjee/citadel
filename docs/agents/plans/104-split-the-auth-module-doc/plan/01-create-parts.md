# Create the parts

Create nine files under `docs/agents/modules/auth/`, each holding its sections of `docs/agents/modules/auth.md` **verbatim** (see the section map in [../plan.md](../plan.md)):

| File | Content |
|---|---|
| `routes.md` | `## Routes` intro + classic route table + following notes, then `### Organization routes` |
| `admin-user-routes.md` | `### Admin tool routes (AdminController, /admin prefix)` |
| `entities.md` | `## Entities (auth_ table prefix)`, including the `RevokedReason` table |
| `jwt-refresh-flow.md` | `## JWT/refresh-token flow` bullets, including the last one ("Registration also logs in"); not the `### Session-lookup gate` subsection |
| `session-lookup-gate.md` | `### Session-lookup gate` |
| `device-authorization.md` | `## Device-authorization flow` and its subsections (Entity, Device-authorization routes, Status machine, Poll-token contract, Enumeration safety, Hardening limits) |
| `admin-authorization.md` | `## Admin authorization` |
| `events.md` | `` ## `user.registered` event `` and `` ## `password-recovery.requested` event `` |
| `testing.md` | `## Testing` |

Rules:

- Each file starts with one `#` title (the section heading promoted to `#`). Promote the subheadings by the same amount. For files that combine two sections at different levels (`routes.md`, `events.md`), use a `#` title that names the part, and keep the original headings as `##`.
- Rewrite relative links for the new depth. Links currently in the file:
  - `../backend/...` → `../../backend/...`
  - `../architecture/...` → `../../architecture/...`
  - `auth/user-approval.md[#...]` → `user-approval.md[#...]`
  - `auth/organizations.md[#tables]` → `organizations.md[#tables]`
- In-file cross-references that now cross parts: `jwt-refresh-flow.md` says "see 'Session-lookup gate' below" and "Through the gate below". Leave the text verbatim; a link to `session-lookup-gate.md` may be added only if the issue's rules allow it (relative link paths only), so prefer leaving it as is.
- Plain-text path mentions such as `docs/agents/environment-variables.md` are repo-rooted and stay unchanged.

## Files to Change

- `docs/agents/modules/auth/routes.md` — new
- `docs/agents/modules/auth/admin-user-routes.md` — new
- `docs/agents/modules/auth/entities.md` — new
- `docs/agents/modules/auth/jwt-refresh-flow.md` — new
- `docs/agents/modules/auth/session-lookup-gate.md` — new
- `docs/agents/modules/auth/device-authorization.md` — new
- `docs/agents/modules/auth/admin-authorization.md` — new
- `docs/agents/modules/auth/events.md` — new
- `docs/agents/modules/auth/testing.md` — new
