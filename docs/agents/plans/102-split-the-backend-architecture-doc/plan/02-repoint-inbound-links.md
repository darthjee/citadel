# Re-point inbound links

Point each inbound reference at the part that holds its target, and rewrite anchors against
that part. A reference to the doc as a whole keeps pointing at the hub.

- `AGENTS.md:28` ("module classification"): check the sentence. If it means the whole doc, keep the hub.
- `AGENTS.md:89`: same check.
- `docs/agents/architecture.md:13`: describes the whole doc, so it keeps the hub. It may name the new parts in its summary line.
- `docs/agents/architecture/owner-context.md:111`: `./backend.md#body-validation` → `./backend/validation-and-route-ids.md#body-validation`.
- `docs/agents/architecture/modular-pattern.md:4` ("stack/layout"): hub, or `backend/stack.md` plus `backend/source-layout.md`.
- `docs/agents/architecture/modular-pattern.md:45` ("Routing convention"): `architecture/backend/validation-and-route-ids.md`.
- `docs/agents/architecture/modular-pattern.md:90` ("one documented DI exception"): `architecture/backend/validation-and-route-ids.md` (Dependency injection only).
- `docs/agents/architecture/frontend.md:223` (`## Error responses`): `architecture/backend/error-responses.md`.
- `docs/agents/backend/routes/orgs.md:89`: `../../architecture/backend.md#error-responses` → `../../architecture/backend/error-responses.md#error-responses`.
- `docs/agents/contributing.md:81` ("full stack/layout"): hub, or the stack/layout parts.
- `docs/agents/modules/auth/organizations.md:10`: `../../architecture/backend.md#owner-context` → `../../architecture/backend/guards.md#owner-context`.
- `docs/agents/modules/auth/routes.md:9` (routing convention): `docs/agents/architecture/backend/validation-and-route-ids.md`.
- `docs/agents/modules/auth/testing.md:17` (Testing): `architecture/backend/testing.md`.
- `docs/agents/modules/todo.md:171`: generic "Backend architecture" link, so it keeps the hub.
- `docs/agents/environment-variables.md:125` (backend image never published): `docs/agents/architecture/backend/build-and-data-source.md`, if the Build section holds that statement; otherwise keep the hub.
- `docs/agents/folder-structure.md:30` (`src/app.module.ts` root module): `docs/agents/architecture/backend/source-layout.md`.
- `.claude/agents/infra.md:65` (leaf images not published): the part holding the image/build statement, most likely `build-and-data-source.md`.

Do not touch code comments under `backend/src/**` or the `Makefile`.

After editing, grep for `architecture/backend.md#` and `backend.md#` to catch anchors that still
point at the hub.

## Files to Change

- `AGENTS.md`
- `docs/agents/architecture.md`
- `docs/agents/architecture/owner-context.md`
- `docs/agents/architecture/modular-pattern.md`
- `docs/agents/architecture/frontend.md`
- `docs/agents/backend/routes/orgs.md`
- `docs/agents/contributing.md`
- `docs/agents/modules/auth/organizations.md`
- `docs/agents/modules/auth/routes.md`
- `docs/agents/modules/auth/testing.md`
- `docs/agents/environment-variables.md`
- `docs/agents/folder-structure.md`
- `.claude/agents/infra.md`
