# Turn security.md into the hub

Replace the body of `docs/agents/architecture/security.md` after the intro. Keep `# Security` and the intro paragraph (lines 1–5 of the original) verbatim; its `../modules/auth.md` link is unchanged because the hub stays at the same path. Below it, add a `## Parts` list with one 1–2 line summary per part, in the style of `docs/agents/summary.md` (`- **[Name](security/<file>.md)** — summary`), in this order: CSRF, Per-caller proxy cache, Session-lookup gate, Owner-scoped data, Review checklist. Summaries describe what the part covers; they are new hub lines, not copies of the parts' text.

No table stays in the hub (the original has no whole-area overview table).

## Files to Change
- `docs/agents/architecture/security.md` — becomes the hub (title, intro, part list)
