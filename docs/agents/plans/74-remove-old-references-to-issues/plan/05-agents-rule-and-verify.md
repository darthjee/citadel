# Add the AGENTS.md rule and verify

1. In `AGENTS.md`, `## Documentation` section, right after the file table (~line 119, before `### Issues`), add a short paragraph: permanent docs (everything under `docs/agents/` except `issues/`, `plans/` and active spec folders, plus `.claude/agents/` and the root instruction files) describe current or planned behavior. They never cite the issue, PR or commit that introduced something. Upstream issues that track a pending external change are the exception. Link to [Specs](docs/agents/specs.md) for the fold rule.
2. Run the verification grep from the repo root (read-only; plain `grep` on the host is fine since it isn't a package manager or language runtime):

   ```sh
   grep -rnE 'github\.com/[^ )]*/(issues|pull|commit)/|(^|[^A-Za-z0-9/&])#[0-9]+' \
     docs/agents AGENTS.md CLAUDE.md README.md .claude/agents \
     --exclude-dir=issues --exclude-dir=plans --exclude-dir=specs
   ```

   The only matches should be the allowed exceptions: `darthjee/tent#306` in `architecture/caching.md` and the `#0`/`#1`/`parameter #1` lines in `external/tent/reference.md`. Fix any other match the same way as steps 01–04.

## Files to Change
- `AGENTS.md` — add the documentation rule.
