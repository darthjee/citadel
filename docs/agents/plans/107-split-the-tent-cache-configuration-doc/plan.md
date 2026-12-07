# Plan: Split the Tent cache configuration doc

Issue: [107-split-the-tent-cache-configuration-doc.md](../../issues/107-split-the-tent-cache-configuration-doc.md)

## Overview

Split the 310-line `docs/agents/external/tent/cache-configuration.md` into a hub plus five parts under `docs/agents/external/tent/cache-configuration/`, following the shape used for the Tent middlewares split (#106). Text moves verbatim; only headings, relative links, hub lines and footers change. Docs-only change, owned by the architect.

## Context

- Original headings (all `##` under `# Cache Configuration`): Cache enabled (default), Cache disabled, Custom cache location and codes, Bypass cache with request header, Bypass cache from a middleware, Path safety, Path length, Require header before caching, Filter headers stored in cache, Manual `FileCacheMiddleware` setup, Custom cache hash generator.
- Precedent: `docs/agents/external/tent/middlewares.md` (hub with `## Parts` list and `[← Back to How to Use darthjee/tent](../how-to-use-tent.md)` footer) and its parts, each ending with `[← Back to Middlewares](../middlewares.md)`.
- Inbound links found by `grep -rn cache-configuration`: `external/how-to-use-tent.md:17` (hub), `tent/middlewares/cache-cleanup.md:14` (`#path-safety`), `tent/middlewares/cache-staleness.md:82` (`#bypass-cache-from-a-middleware`) and `:113` (`#filter-headers-stored-in-cache`). `docs/agents/external.md` mentions it only in prose. `AGENTS.md`, `docs/agents/index.md`, `docs/agents/summary.md` and `.claude/agents/*.md` do not reference this doc.

## Steps

- [01 — Create the parts](plan/01-create-parts.md)
- [02 — Turn the original into the hub](plan/02-write-hub.md)
- [03 — Re-point inbound links and verify](plan/03-inbound-links-and-verify.md)

## Notes

- No CI job checks docs; verification is manual and must be stated in the PR.
- All parts are expected well under 300 lines (~40–80 each).
- The in-page `[Path safety](#path-safety)` link in Path length stays as is, since both sections land in `path-limits.md`.
