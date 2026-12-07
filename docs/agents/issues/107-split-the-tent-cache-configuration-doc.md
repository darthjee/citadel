# Issue: Split the Tent cache configuration doc

## Description

`docs/agents/external/tent/cache-configuration.md` has 310 lines, over the 300-line ceiling for agent docs. Split it into a hub plus parts, so an agent only pays for the topic it needs. One PR for this file only. This follows the same pattern as the Tent middlewares split (#106).

## Expected Behavior

### Proposed parts

Under `docs/agents/external/tent/cache-configuration/`, one file per concern, mapping every heading of the original:

| Part | Original sections | Approx. lines |
| --- | --- | --- |
| `basic-settings.md` | Cache enabled (default), Cache disabled, Custom cache location and codes, Bypass cache with request header | ~70 |
| `bypass-from-middleware.md` | Bypass cache from a middleware | ~50 |
| `path-limits.md` | Path safety, Path length | ~40 |
| `storage-filters.md` | Require header before caching, Filter headers stored in cache | ~70 |
| `manual-setup.md` | Manual `FileCacheMiddleware` setup, Custom cache hash generator | ~80 |

### Hub

The original path stays valid and becomes the hub, in the style of `docs/agents/external/tent/middlewares.md`: the `# Cache Configuration` title, a purpose paragraph, a `## Parts` list with one summary line per part and its link, then the existing `[← Back to How to Use darthjee/tent](../how-to-use-tent.md)` footer. Any table whose value is a whole-area overview stays in the hub.

Each part ends with a `[← Back to Cache Configuration](../cache-configuration.md)` footer, like the middlewares parts.

### Inbound links

- `docs/agents/external/how-to-use-tent.md` (line 17): its entry keeps pointing at the hub and its summary must agree with the hub.
- `docs/agents/external/tent/middlewares/cache-cleanup.md`: `../cache-configuration.md#path-safety` → `../cache-configuration/path-limits.md#path-safety`.
- `docs/agents/external/tent/middlewares/cache-staleness.md`: `../cache-configuration.md#bypass-cache-from-a-middleware` → `bypass-from-middleware.md`, and `../cache-configuration.md#filter-headers-stored-in-cache` → `storage-filters.md`.
- `docs/agents/external.md` only mentions "cache-configuration changes" in prose; no link to change.

### Outbound links

The moved text is one folder deeper, so its relative links are re-pathed: `./middlewares/...` → `../middlewares/...`, `./creating-request-hashers.md` → `../creating-request-hashers.md`, `../../request-handlers.md` → `../../../request-handlers.md`. The in-page `#path-safety` link in Path length stays as is, since both sections land in `path-limits.md`.

## Solution

### Rules for the split

- The parts live in a sibling folder named after the original file, one file per concern.
- Text moves verbatim: no rewording, merging or dropping. Only heading levels, relative link paths, the new hub lines, the footers and any duplicate replaced by a link may change. Stub sections stay stubs.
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

- Agents load only the cache topic they need instead of the whole 310-line guide.
- The doc set is back under the 300-line ceiling, consistent with the other split Tent docs.
