# Re-point inbound references

Update every reference to the old file so it targets the part that now holds the content.

| File | Today | Becomes |
|---|---|---|
| `docs/agents/architecture/backend.md` | `./security.md#csrf` | `./security/csrf.md` |
| `docs/agents/architecture/owner-context.md` | `./security.md#owner-scoped-data` | `./security/owner-scoped-data.md` |
| `docs/agents/architecture/owner-context.md` | `./security.md#review-checklist` | `./security/review-checklist.md` |
| `docs/agents/modules/auth.md` | `../architecture/security.md#csrf` (link text shows the old path too) | `../architecture/security/csrf.md`, and update the visible path text to match |
| `docs/agents/modules/auth.md` | `../architecture/security.md#session-lookup-gate` | `../architecture/security/session-lookup-gate.md` |
| `docs/agents/modules/auth/user-approval.md` | `../../architecture/security.md#session-lookup-gate` | `../../architecture/security/session-lookup-gate.md` |
| `docs/agents/modules/auth/organizations.md` | `../../architecture/security.md#owner-scoped-data` | `../../architecture/security/owner-scoped-data.md` |
| `docs/agents/specs.md` (Organizations row) | `architecture/security.md` | `architecture/security/owner-scoped-data.md` (link text too) |
| `docs/agents/environment-variables.md` (allowlist row, plain text) | `docs/agents/architecture/security.md` | `docs/agents/architecture/security/csrf.md` |
| `docs/agents/backend/routes/auth.md` (plain text, response time) | `docs/agents/architecture/security.md` | `docs/agents/architecture/security/session-lookup-gate.md` (section `Non-disclosure`) |

Do not change:

- `docs/agents/architecture.md` — keeps linking the hub; its description still matches.
- `docs/agents/specs.md` line ~45 — `security.md` there is a generic example file name, not this doc.
- `docs/agents/folder-structure.md` — its `security.md` is the security agent file.

Then grep the whole repo (excluding `node_modules`, `docs/agents/issues`, `docs/agents/plans`) for `architecture/security.md`, `security.md#` and `./security.md` to catch anything missed. If a `.claude/agents/*.md` reference turns up, re-point it to the right part; code comments and the `Makefile` keep pointing at the hub. If `AGENTS.md` changes, bump its `_Last updated:` line.

## Files to Change
- `docs/agents/architecture/backend.md` — CSRF link
- `docs/agents/architecture/owner-context.md` — owner-scoped data and review checklist links
- `docs/agents/modules/auth.md` — CSRF and session-lookup gate links
- `docs/agents/modules/auth/user-approval.md` — session-lookup gate link
- `docs/agents/modules/auth/organizations.md` — owner-scoped data link
- `docs/agents/specs.md` — Organizations row
- `docs/agents/environment-variables.md` — plain-text path
- `docs/agents/backend/routes/auth.md` — plain-text path
