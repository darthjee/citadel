# Plan: Split the Tent middlewares doc

Issue: [106-split-the-tent-middlewares-doc.md](../../issues/106-split-the-tent-middlewares-doc.md)

## Overview

Turn `docs/agents/external/tent/middlewares.md` (352 lines) into a short hub plus five parts under `docs/agents/external/tent/middlewares/`, moving text verbatim, then re-point every inbound link and anchor to the part that now holds its section. Docs-only, one PR, owned by the architect (no specialist agent's scope covers `docs/agents/external/`).

## Context

Same split rules as #100 (Tent reference doc → `reference.md` + `reference/`). Section map of the original (line numbers as of `origin/main` at planning time):

| Lines | Heading(s) | Destination |
|-------|------------|-------------|
| 1–10 | `# Middlewares` intro + `---` | hub |
| 12–82 | `## FileCacheMiddleware` → `### Cache matchers`, `### Evicting error responses (evictOn)`, `### Cache file structure`, `#### The .tent-trash folder` | `middlewares/file-cache.md` |
| 83–224 | `## CacheStalenessMiddleware` → `### Options`, `### When a refresh happens`, `### Failed refreshes`, `### Header filtering`, `### Limitations of the refresh` | `middlewares/cache-staleness.md` |
| 225–267 | `## CacheCleanupMiddleware` | `middlewares/cache-cleanup.md` |
| 268–337 | `## FilterQueryParamsMiddleware`, `## SetHeadersMiddleware`, `## RenameHeaderMiddleware`, `## SetPathMiddleware` | `middlewares/request-rewriting.md` |
| 338–351 | `## RedirectMiddleware` | `middlewares/redirect.md` |
| 352 | `[← Back to How to Use darthjee/tent]` footer | hub (parts get a back link to the hub) |

## Steps

- [01 — Create the five parts](plan/01-create-parts.md)
- [02 — Rewrite the hub](plan/02-rewrite-hub.md)
- [03 — Re-point inbound links](plan/03-repoint-inbound-links.md)
- [04 — Verify by hand](plan/04-verify.md)

## Notes

- Two links in the original are already broken: lines 214 and 285 use `../../request-handlers.md` (resolves to `docs/agents/request-handlers.md`, which does not exist). From inside `middlewares/`, the correct path is `../request-handlers.md`; fixing it falls under "relative link paths may change". Mention it in the PR.
- Intra-doc anchors that cross parts must become cross-file links: line 73 (`#cachestalenessmiddleware`, file-cache → cache-staleness) and line 229 (`#the-tent-trash-folder`, cache-cleanup → file-cache). Anchors inside the same part (`#options`, `#when-a-refresh-happens`, `#failed-refreshes`, `#limitations-of-the-refresh`) stay as-is.
- `AGENTS.md`, `docs/agents/index.md`, `docs/agents/summary.md` and `.claude/agents/*.md` do not reference this doc today; touch them only if step 04's grep finds something. `proxy/` code uses class names, not doc paths, so nothing there changes.
- No CI job checks docs; all checks are manual and must be stated in the PR.
