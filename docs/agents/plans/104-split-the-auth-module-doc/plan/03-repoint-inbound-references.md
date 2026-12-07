# Re-point inbound references

Point each reference that targets a specific section to the part that now holds it. Generic "the Auth module" references keep the hub.

| File | Reference | New target |
|---|---|---|
| `docs/agents/architecture/security/session-lookup-gate.md` | `../../modules/auth.md#session-lookup-gate` | `../../modules/auth/session-lookup-gate.md` |
| `docs/agents/architecture/security.md` | intro: "Per-module details (JWT, refresh tokens, admin authorization) live in `modules/auth.md`" | hub, or the `jwt-refresh-flow.md` / `admin-authorization.md` parts if that reads better |
| `docs/agents/modules/auth/user-approval.md` | `../auth.md` link listing "entities (`auth_users.status`, refresh-token sessions, ...)" | `entities.md` (or the matching part). The "Part of the Auth module" link keeps `../auth.md` |
| `docs/agents/modules/auth/organizations.md` | "Part of the [Auth module](../auth.md)" | unchanged (generic) |
| `docs/agents/architecture/backend.md` | "Column-level detail lives in `docs/agents/modules/auth.md`'s ..." | `docs/agents/modules/auth/entities.md` |
| `docs/agents/architecture/backend.md` | "`docs/agents/modules/auth.md`'s 'Admin authorization' section" | `docs/agents/modules/auth/admin-authorization.md` |
| `docs/agents/architecture/backend.md` | the intro line and the `src/` tree comment | unchanged (generic) |
| `docs/agents/architecture/frontend.md` | "`modules/auth.md`'s 'Device-authorization flow' section" | `docs/agents/modules/auth/device-authorization.md` |
| `docs/agents/architecture/frontend.md` | "`modules/auth.md`'s JWT/refresh-token flow" | `docs/agents/modules/auth/jwt-refresh-flow.md` |
| `docs/agents/architecture/frontend.md` | "backend contract behind all of this" (authorization-requests page) | `docs/agents/modules/auth/device-authorization.md` |
| `docs/agents/architecture/frontend.md` | "request/response contract" above the `AccountsClient` list | unchanged (covers classic + device routes) |
| `docs/agents/flow.md` | rotating refresh token "(see `docs/agents/modules/auth.md`)" | `docs/agents/modules/auth/jwt-refresh-flow.md` |
| `docs/agents/folder-structure.md`, `docs/agents/architecture/modular-pattern.md`, `docs/agents/product.md` | generic module references | unchanged |

When a plain-text mention changes its target, drop the section name if it is now redundant (e.g. "`modules/auth.md`'s 'Admin authorization' section" → "`docs/agents/modules/auth/admin-authorization.md`"). This is a reference rewrite, not moved text.

Before finishing, run `grep -rn 'modules/auth\.md\|\.\./auth\.md\|auth\.md#' --include='*.md' --include='*.yaml' . .claude`, excluding `docs/agents/issues/` and `docs/agents/plans/`. Every remaining hit must be a deliberate hub reference. That includes `.gitguardian.yaml` and anything in `.claude/agents/`.

## Files to Change

- `docs/agents/architecture/security/session-lookup-gate.md` — anchor link → part
- `docs/agents/architecture/security.md` — intro reference (if re-pointed)
- `docs/agents/modules/auth/user-approval.md` — entities link → `entities.md`
- `docs/agents/architecture/backend.md` — two section mentions → parts
- `docs/agents/architecture/frontend.md` — three section mentions → parts
- `docs/agents/flow.md` — refresh-token mention → `jwt-refresh-flow.md`
