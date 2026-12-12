# Update docs

Replace every reference to the old test root (`backend/src/tests/`, `src/tests/`) with `backend/tests/` (or `tests/` in backend-relative contexts), and update any explanation that says tests live inside `src/` or that coverage excludes `tests/**`. Also describe the new config shape where the docs describe it (Jest `rootDir`/`roots`, coverage scoped to `src/`, `tsconfig.build.json` compiling only `src/`, `yarn lint` covering `src tests`).

Use `grep -rn "src/tests" AGENTS.md .claude/agents docs/agents --include=*.md` (excluding `docs/agents/issues/` and `docs/agents/plans/`, which are historical) to find every occurrence; ~25 lines today.

## Files to Change

- `AGENTS.md` — module layout note (`tests live under backend/tests/<module>/`).
- `.claude/agents/backend.md` — test location.
- `docs/agents/folder-structure.md` — folder tree / description.
- `docs/agents/contributing.md` — where to put tests.
- `docs/agents/architecture/backend/testing.md` — test layout, Jest/coverage config description, layout guard.
- `docs/agents/architecture/backend/build-and-data-source.md` — build excludes / Dockerfile step.
- `docs/agents/architecture/modular-pattern.md`, `docs/agents/architecture/caching.md`, `docs/agents/architecture/owner-context.md`, `docs/agents/environment-variables.md`, `docs/agents/modules/pidgey.md` — spec path references.
