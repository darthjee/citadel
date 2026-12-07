# Verify by hand

No CI job checks docs, so run these by hand:

1. `wc -l docs/agents/architecture/backend.md docs/agents/architecture/backend/*.md`: every file under 300 lines.
2. Compare headings: `git show HEAD~N:docs/agents/architecture/backend.md | grep '^#'` against
   `grep -h '^#' docs/agents/architecture/backend/*.md`. Every original heading appears exactly
   once (ignoring level changes and the new part titles), and none is lost or duplicated.
3. Every relative link in the touched files resolves, including `#anchors` (GitHub slug rules).
4. `grep -rn 'architecture/backend\.md' . --exclude-dir=node_modules`: only hub-level references
   remain (code comments, `Makefile`, whole-doc links), and no `backend.md#<anchor>` remains whose
   section moved.
5. Before opening the PR, remove `docs/agents/issues/102-*` and `docs/agents/plans/102-*` (planning artifacts), as the sibling PRs did.
6. State in the PR description that these checks were done by hand.

## Files to Change

- None; verification only (plus removing the planning artifacts).
