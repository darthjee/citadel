# Create the parts and the hub

Create `docs/agents/architecture/backend/` with the 8 parts from the mapping table in
[plan.md](../plan.md). Move the text verbatim. Each part gets a `# Architecture — Backend — <Topic>`
title and keeps each moved section as `##`. Its subsections keep their relative depth. Only these
things may change:

- heading levels
- relative link paths (one folder deeper: `./modular-pattern.md` → `../modular-pattern.md`,
  `../backend/routes/...` → `../../backend/routes/...`, and so on)
- intra-file anchors that now cross parts (for example a `#body-validation` reference from Owner
  context becomes `validation-and-route-ids.md#body-validation`)
- a duplicate replaced by a link

Stub sections stay stubs.

Rewrite `docs/agents/architecture/backend.md` as the hub:

- Keep the `# Architecture — Backend` title and the existing intro paragraph (NestJS + TypeORM +
  MySQL, links to Modular Pattern and the Auth module) as the purpose paragraph.
- Add a `## Parts` list with one bold-linked summary line per part, in the style of
  `docs/agents/modules/auth/organizations.md`.
- For Testing, the hub line names only the entry points (spec kinds, the integration harness,
  the `MIGRATIONS` list rule). The full harness description stays in `testing.md`.
- Keep in the hub any table whose value is a whole-area overview. Check the Layout and Owned
  tables sections; if a table is section-specific, it moves with its section.

## Files to Change

- `docs/agents/architecture/backend.md`: becomes the hub.
- `docs/agents/architecture/backend/stack.md`: new part.
- `docs/agents/architecture/backend/source-layout.md`: new part.
- `docs/agents/architecture/backend/owned-tables.md`: new part.
- `docs/agents/architecture/backend/build-and-data-source.md`: new part.
- `docs/agents/architecture/backend/validation-and-route-ids.md`: new part.
- `docs/agents/architecture/backend/guards.md`: new part.
- `docs/agents/architecture/backend/error-responses.md`: new part.
- `docs/agents/architecture/backend/testing.md`: new part.
