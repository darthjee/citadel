# Create the part files

Create `docs/agents/architecture/security/` with five files. Copy each slice of the original `security.md` verbatim, then promote headings one level (`##` → `#`, `###` → `##`; for `review-checklist.md`, `### Review checklist` → `# Review checklist`).

| Part | Slice of the original |
|---|---|
| `csrf.md` | `## CSRF` through the end of `### Rules for future changes` |
| `per-caller-cache.md` | `## Per-caller proxy cache` (the whole section) |
| `session-lookup-gate.md` | `## Session-lookup gate` with `Non-disclosure`, `Races`, `Accepted risks and costs` |
| `owner-scoped-data.md` | `## Owner-scoped data` through the end of `### What structural tests cannot catch` |
| `review-checklist.md` | `### Review checklist` to the end of the file |

Then fix links inside the parts only:

- In-document anchors become sibling links: `(#per-caller-proxy-cache)` → `(./per-caller-cache.md)` (in `csrf.md`, `session-lookup-gate.md`, `owner-scoped-data.md`), `(#session-lookup-gate)` → `(./session-lookup-gate.md)` (in `per-caller-cache.md`).
- Outbound links gain one `../`: `./caching.md` → `../caching.md`, `./caching.md#known-limits` → `../caching.md#known-limits`, `./owner-context.md` → `../owner-context.md`, `./owner-context.md#tests` → `../owner-context.md#tests`, `./owner-context.md#what-to-assert` → `../owner-context.md#what-to-assert`.
- The `What structural tests cannot catch` closing sentence mentions "the review checklist" in plain text; leave the wording, and only add a link (`[review checklist](./review-checklist.md)`) if the original already linked it (it does not, so no change).

## Files to Change
- `docs/agents/architecture/security/csrf.md` — new, CSRF section
- `docs/agents/architecture/security/per-caller-cache.md` — new, per-caller proxy cache section
- `docs/agents/architecture/security/session-lookup-gate.md` — new, session-lookup gate section
- `docs/agents/architecture/security/owner-scoped-data.md` — new, owner-scoped data minus the checklist
- `docs/agents/architecture/security/review-checklist.md` — new, the review checklist
