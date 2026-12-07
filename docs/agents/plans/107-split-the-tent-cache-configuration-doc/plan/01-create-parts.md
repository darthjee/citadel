# Create the parts

Create `docs/agents/external/tent/cache-configuration/` with five files. Each starts with a `# <Part title>` heading, then the original sections moved **verbatim** (keeping their `##` level), and ends with `[← Back to Cache Configuration](../cache-configuration.md)`.

| File | Title | Original sections (in order) |
| --- | --- | --- |
| `basic-settings.md` | Basic Settings | Cache enabled (default), Cache disabled, Custom cache location and codes, Bypass cache with request header |
| `bypass-from-middleware.md` | Bypass Cache from a Middleware | Bypass cache from a middleware |
| `path-limits.md` | Path Limits | Path safety, Path length |
| `storage-filters.md` | Storage Filters | Require header before caching, Filter headers stored in cache |
| `manual-setup.md` | Manual Setup | Manual `FileCacheMiddleware` setup, Custom cache hash generator |

Where a part holds a single section whose heading equals the part title (`bypass-from-middleware.md`), keep the `## Bypass cache from a middleware` heading under the `#` title so the `#bypass-cache-from-a-middleware` anchor survives.

Re-path relative links in the moved text (one folder deeper):

- `./middlewares/...` and `middlewares/...` → `../middlewares/...`
- `./creating-request-hashers.md` → `../creating-request-hashers.md`
- `../../request-handlers.md#...` → `../../../request-handlers.md#...`
- The original `[← Back to How to Use darthjee/tent](../how-to-use-tent.md)` footer is not moved into any part (it stays in the hub).

## Files to Change
- `docs/agents/external/tent/cache-configuration/basic-settings.md` — new part
- `docs/agents/external/tent/cache-configuration/bypass-from-middleware.md` — new part
- `docs/agents/external/tent/cache-configuration/path-limits.md` — new part
- `docs/agents/external/tent/cache-configuration/storage-filters.md` — new part
- `docs/agents/external/tent/cache-configuration/manual-setup.md` — new part
