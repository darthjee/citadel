# Issue: Split the Tent middlewares doc

## Description

`docs/agents/external/tent/middlewares.md` has 352 lines, over the 300-line ceiling for agent docs. Split it into a hub plus parts, so an agent only pays for the topic it needs. One PR for this file only.

The same rules were already applied to the Tent reference doc in #100; follow that split as the model.

## Solution

### Proposed parts

Under `docs/agents/external/tent/middlewares/`, one per `##` section group of the original (line ranges as of today):

| Part | Original sections | Approx. lines |
|------|-------------------|---------------|
| `file-cache.md` | `FileCacheMiddleware` (cache matchers, `evictOn`, cache file structure, `.tent-trash`) | ~71 |
| `cache-staleness.md` | `CacheStalenessMiddleware` (options, when a refresh happens, failed refreshes, header filtering, limitations) | ~142 |
| `cache-cleanup.md` | `CacheCleanupMiddleware` | ~43 |
| `request-rewriting.md` | `FilterQueryParamsMiddleware`, `SetHeadersMiddleware`, `RenameHeaderMiddleware`, `SetPathMiddleware` | ~70 |
| `redirect.md` | `RedirectMiddleware` | ~15 |

The intro (purpose paragraph and ordering note, lines 1–10) stays in the hub.

### Inbound links

- `docs/agents/external/how-to-use-tent.md` — its `Middlewares` entry points at the hub and must agree with it (today it omits `CacheStalenessMiddleware`; the list must match the hub's parts).
- `docs/agents/external/tent/cache-configuration.md` — `#cachecleanupmiddleware`, `#cachestalenessmiddleware` (×3), `#failed-refreshes`, `#filterqueryparamsmiddleware`.
- `docs/agents/external/tent/reference/output-guard.md` (the Tent reference doc, split in #100) — `#cachestalenessmiddleware`.
- `docs/agents/external/tent/request-handlers.md` — `#filterqueryparamsmiddleware`.

`AGENTS.md`, `docs/agents/index.md`, `docs/agents/summary.md` and `.claude/agents/*.md` do not link this doc today; update them only if a grep during the work finds a reference.

### Rules for the split

- The original path stays valid and becomes the hub: a purpose paragraph, then one summary line per part with its link (in the style of `docs/agents/summary.md`). Any table whose value is a whole-area overview stays in the hub.
- The parts live in a sibling folder named after the original file, one file per concern.
- Text moves verbatim: no rewording, merging or dropping. Only heading levels, relative link paths, the new hub lines and any duplicate replaced by a link may change. Stub sections stay stubs.
- Every heading of the original ends up in exactly one part.
- Hub and parts stay under 300 lines (`wc -l`), best effort. A part may exceed it if splitting further would fragment one topic; say why in the PR.
- Inbound links point at the right part, not the hub, when the exact target is known. Anchors are rewritten against the part that now holds the section.
- `AGENTS.md`, `docs/agents/index.md` and `docs/agents/summary.md` describe the new structure where they cover this doc. Bump the `_Last updated:` line of `AGENTS.md` if it changes.
- In `.claude/agents/*.md`, re-point references to the right part. Code comments and the `Makefile` keep pointing at the hub.

### Verification (manual, no CI job checks docs)

- `wc -l` on the hub and every part.
- Compare the headings before and after: none lost, none duplicated.
- Every relative link in the touched files resolves, including anchors.
- Grep the repository for the old path and its anchors to find missed inbound links.
- State in the PR that these checks were done by hand.

## Benefits

Agents loading Tent middleware docs pay only for the middleware they need (e.g. ~43 lines for cache cleanup instead of 352), and the doc set gets back under the 300-line ceiling.
