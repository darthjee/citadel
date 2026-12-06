# Verify by hand

No CI job checks docs, so run these checks and record the results in the PR description, stating they were done by hand.

1. **Sizes**: `wc -l docs/agents/backend/routes/auth.md docs/agents/backend/routes/auth/*.md`. Every file must be under 300 lines (hub ≈ 50, classic ≈ 135).
2. **Headings**: compare `git show origin/main:docs/agents/backend/routes/auth.md | grep '^#'` with the headings of the hub plus parts, ignoring the level. Every original heading must appear exactly once. The only new ones are the two endpoint-part H1s and the hub's summary-list heading.
3. **Verbatim**: diff the original text against the concatenated hub + parts, ignoring heading-level changes, back-link lines, summary lines and rewritten link paths. There must be no other changes.
4. **Links**: for every relative link in the touched files, check that the target file exists and that the anchor matches a heading slug in it.
5. **Missed inbound links**: `grep -rn 'routes/auth\.md\|auth\.md#' --exclude-dir=node_modules .`. Each hit must be either intended to point at the hub or already re-pointed. Check `.claude/agents/`, `AGENTS.md`, code comments and the `Makefile` too.

## Files to Change
- None. This step only verifies; the results go in the PR description.
