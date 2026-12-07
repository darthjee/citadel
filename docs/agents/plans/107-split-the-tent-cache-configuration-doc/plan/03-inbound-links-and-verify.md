# Re-point inbound links and verify

Update inbound links to the part now holding each section:

- `docs/agents/external/tent/middlewares/cache-cleanup.md`: `../cache-configuration.md#path-safety` → `../cache-configuration/path-limits.md#path-safety`
- `docs/agents/external/tent/middlewares/cache-staleness.md`: `../cache-configuration.md#bypass-cache-from-a-middleware` → `../cache-configuration/bypass-from-middleware.md#bypass-cache-from-a-middleware`; `../cache-configuration.md#filter-headers-stored-in-cache` → `../cache-configuration/storage-filters.md#filter-headers-stored-in-cache`

`AGENTS.md`, `docs/agents/index.md`, `docs/agents/summary.md` and `.claude/agents/*.md` don't reference this doc, so they need no change (re-check with grep).

Manual verification (report in the PR that it was done by hand):

- `wc -l` on the hub and the five parts — all under 300.
- Diff the `##` headings of the original (`git show origin/main:docs/agents/external/tent/cache-configuration.md`) against the union of the parts: none lost, none duplicated.
- Every relative link (and anchor) in the touched files resolves.
- `grep -rn 'cache-configuration.md#'` across the repo returns no link into the hub with an anchor.

## Files to Change
- `docs/agents/external/tent/middlewares/cache-cleanup.md` — re-point `#path-safety` link
- `docs/agents/external/tent/middlewares/cache-staleness.md` — re-point two anchor links
