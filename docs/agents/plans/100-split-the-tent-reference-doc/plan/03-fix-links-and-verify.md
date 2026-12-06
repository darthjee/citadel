# Fix inbound links and verify

Update the inbound links:
- `docs/agents/external/how-to-use-tent.md`: change the Reference entry so that it matches the hub. It keeps pointing at `./tent/reference.md` and names the tables plus the five parts, with each part linked where the wording names it (for example `[access log](./tent/reference/access-log.md)`).
- `docs/agents/external/tent/extending-tent.md`, line 81: change `./reference.md#overriding-the-defaults` to `./reference/php-error-output.md#overriding-the-defaults`.

Grep the repository, excluding `docs/agents/issues` and `docs/agents/plans`, for `tent/reference.md`, `reference.md#` and each moved anchor, to find any missed inbound links. Check `.claude/agents/*.md`, `AGENTS.md`, `docs/agents/index.md` and `docs/agents/summary.md`. Change them only if they point at this doc. Code comments and the `Makefile` keep pointing at the hub.

Then run these checks by hand and record them in the PR description:
- `wc -l` on the hub and the five parts. All should be under 300.
- Compare the headings before and after. Compare `git show main:docs/agents/external/tent/reference.md` with the new files, ignoring heading levels and the code-block lines `# safe` and `# combined`. No heading may be lost or duplicated.
- Every relative link and anchor in the touched files resolves.
- State in the PR that these checks were done by hand.

## Files to Change
- `docs/agents/external/how-to-use-tent.md` — the Reference entry
- `docs/agents/external/tent/extending-tent.md` — the `#overriding-the-defaults` link
