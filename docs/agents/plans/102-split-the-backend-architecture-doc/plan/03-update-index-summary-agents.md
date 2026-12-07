# Update index, summary and AGENTS.md

Make `docs/agents/index.md` and `docs/agents/summary.md` describe the new structure where they
cover this doc. Today neither lists `architecture/backend.md` directly; it is reached through the
Architecture hub entry. Add a `Backend architecture` entry with its parts under `## Architecture`
in both files, following the sub-list style the organizations split (#101) used in `summary.md`.
Skip this only if the sibling architecture docs are deliberately left out of both lists.

If `AGENTS.md` changed (here or in step 02), bump its `_Last updated:` line to the commit date.

## Files to Change

- `docs/agents/index.md`: list the backend architecture hub and its parts.
- `docs/agents/summary.md`: one summary line for the hub that links each part.
- `AGENTS.md`: bump `_Last updated:` if it changed.
