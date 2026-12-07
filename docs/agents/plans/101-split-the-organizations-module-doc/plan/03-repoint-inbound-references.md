# Re-point inbound references

Re-point section-specific links to the part that now holds the section; generic "see Organizations" references keep the hub.

- `docs/agents/architecture/backend.md`: line ~104 (`auth_organizations` table row) → `../modules/auth/organizations/tables.md`; line ~210 `#the-port-binding` → `../modules/auth/organizations/service.md#the-port-binding`; line ~65 (tree comment naming the path) keeps the hub.
- `docs/agents/architecture/frontend.md` line ~80: `organizations.md#frontend` → `../modules/auth/organizations/frontend.md`.
- `docs/agents/architecture/owner-context.md`: line ~11 keeps the hub; line ~42 `#the-port-binding` → `organizations/service.md#the-port-binding`; line ~168 (role refresh on `403`) → `organizations/frontend.md#provider-hooks-and-controllers-componentscommonownercontext` (check the slug).
- `docs/agents/modules/auth/entities.md` line ~39: `organizations.md#tables` → `organizations/tables.md`.
- `docs/agents/architecture/security/owner-scoped-data.md`, `docs/agents/backend/routes/orgs.md`, `docs/agents/modules/auth.md`, `docs/agents/modules/auth/routes.md`, `docs/agents/modules/todo.md`, `docs/agents/product.md`, `docs/agents/specs.md`: review each; keep the hub unless the reference is clearly about one part (e.g. `modules/auth/routes.md` → `organizations/routes.md` if it is about the routes).
- `.claude/agents/architect.md` (line ~129) and `.claude/agents/product-owner.md` (line ~19): re-point to the right part if the reference is section-specific (product-owner likely → `organizations/model-and-roles.md`); otherwise keep the hub.

## Files to Change
- `docs/agents/architecture/backend.md`
- `docs/agents/architecture/frontend.md`
- `docs/agents/architecture/owner-context.md`
- `docs/agents/modules/auth/entities.md`
- `.claude/agents/architect.md`, `.claude/agents/product-owner.md` — if section-specific
- the other files listed above — only if a reference turns out to be section-specific
