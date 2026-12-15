# Update the docs and document the convention

Update the cited paths, keeping each doc's own style (`backend/src/auth/…` or `auth/…`).

Then add the convention to `source-layout.md`:

- auth source files live in `backend/src/auth/<area>/`, with the same area names as `backend/tests/auth/<area>/`;
- the root keeps only the module, controller and service that span several areas, next to `dto/`, `entities/` and `events/`;
- a file used by several areas goes to the area that owns the concept, and `shared/` is only for standalone utilities with no owning feature;
- other modules stay flat; area folders are for a module that has outgrown a flat root.

Add `session/` and `shared/` to its file tree. Show only what exists now: the other areas arrive with their own issues. The three pages that describe the module structure get one line each pointing to `source-layout.md`.

## Files to Change
- `docs/agents/architecture/backend/source-layout.md` — convention and file tree
- `docs/agents/architecture/modular-pattern.md` — one line under "Standard module structure"
- `docs/agents/folder-structure.md` — the `src/auth/` row
- `.claude/agents/backend.md` — one line under "Standard module structure"
- `docs/agents/environment-variables.md` — `auth-response.ts`
- `docs/agents/architecture/security/csrf.md` — `auth-response.ts`
- `docs/agents/backend/routes/admin.md` — `auth-response.ts`, `token.service.ts`
- `docs/agents/backend/routes/auth.md` — `session-status.service.ts`, `assert-any-field-present.ts`
- `docs/agents/backend/routes/auth/access-token-cookie.md` — `auth-response.ts`
- `docs/agents/modules/auth/session-lookup-gate.md` — `session.service.ts`
