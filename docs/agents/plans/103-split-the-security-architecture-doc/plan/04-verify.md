# Verify by hand

No CI job checks docs, so run these checks locally (plain `grep`/`wc`/`diff`, no package manager) and state in the PR that they were done by hand:

1. `wc -l docs/agents/architecture/security.md docs/agents/architecture/security/*.md` — every file under 300 lines.
2. Headings: list `^#` lines of the original (`git show origin/main:docs/agents/architecture/security.md`) and of the five parts; after normalising the level, every original heading except the `# Security` title appears exactly once across the parts.
3. Verbatim text: concatenate the parts in order, normalise heading levels and the rewritten links, and `diff` against the original body (after the intro) — the only differences are the link rewrites from step 01.
4. Links: every relative link in the hub, the parts and the files from step 03 resolves to an existing file, and every anchor (`#known-limits`, `#tests`, `#what-to-assert`, ...) matches a heading in its target.
5. Grep for leftovers: `grep -rn 'security.md#' docs .claude` and `grep -rn 'architecture/security.md' docs .claude` — only hub-level references remain (`architecture.md`, and any code comment or `Makefile` mention).

## Files to Change
- none (verification only; record the results in the PR description)
