# Verify by hand

No CI job checks docs. Run these by hand and state in the PR that they were done:

- `wc -l docs/agents/external/tent/middlewares.md docs/agents/external/tent/middlewares/*.md` — all under 300.
- Headings: `grep -h '^#' ` on the original (`git show origin/main:docs/agents/external/tent/middlewares.md`) vs. the hub + parts; every original heading text appears exactly once across the parts (hub-only `# Middlewares` and the new part titles excepted).
- Text: diff the concatenated parts against the original body to confirm only heading levels, link paths, titles and back links changed.
- Links: every relative link (and anchor) in the hub, the parts and the four edited inbound files resolves.
- Grep the repo for `middlewares.md` and for each old anchor (`#cachecleanupmiddleware`, `#cachestalenessmiddleware`, `#failed-refreshes`, `#filterqueryparamsmiddleware`) to catch missed inbound links, including `AGENTS.md`, `docs/agents/index.md`, `docs/agents/summary.md` and `.claude/agents/*.md`.

## Files to Change

- None (verification only).
