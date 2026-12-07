# Rewrite the hub

Replace the body of `docs/agents/external/tent/middlewares.md` so the original path stays valid as a hub:

- Keep the `# Middlewares` title and the verbatim intro (purpose paragraph, the two bullet points, the ordering sentence).
- Add one summary line per part with its link, in the style of `docs/agents/summary.md` (`- **[File cache](middlewares/file-cache.md)** — …`), listing the middleware classes each part covers so a reader can pick the right part without opening it. Order: file-cache, cache-staleness, cache-cleanup, request-rewriting, redirect.
- Keep the `[← Back to How to Use darthjee/tent](../how-to-use-tent.md)` footer.

There is no whole-area overview table in the original, so nothing else stays in the hub.

## Files to Change

- `docs/agents/external/tent/middlewares.md` — becomes the hub (~25 lines).
