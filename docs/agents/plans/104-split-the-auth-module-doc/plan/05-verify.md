# Verify by hand

No CI job checks docs, so run these checks by hand and report them in the PR:

1. `wc -l docs/agents/modules/auth.md docs/agents/modules/auth/*.md`: every file is under 300 lines.
2. Headings: compare `grep '^#'` on the original (`git show origin/main:docs/agents/modules/auth.md`) with the hub plus the new parts. Every original heading appears exactly once, with two exceptions: `# Module — Auth` stays in the hub, and `## CSRF protection` is replaced by a link. Ignore differences in `#` level and the new part titles.
3. Verbatim text: `diff` the original body against the concatenated parts in section-map order, with heading levels normalised. The only differences should be relative-link rewrites, part titles and the removed CSRF section.
4. Links: every relative link and anchor in the hub, the parts and every file touched in step 03 resolves.
5. Leftovers: grep for `modules/auth.md`, `../auth.md` and `auth.md#`. Only deliberate hub references remain.
6. In the PR description, list the CSRF section → link replacement and state that checks 1–5 were done by hand.

## Files to Change

- None (verification only)
