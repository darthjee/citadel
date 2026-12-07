# Create the five parts

Create `docs/agents/external/tent/middlewares/` and move each section group of the original into its part, verbatim (see the section map in [plan.md](../plan.md)).

- Each part opens with a `#` title naming its concern, then the moved sections. Heading levels may be raised by one where needed so each part has one `#` title (e.g. `## FileCacheMiddleware` stays `##` under a `# File cache` title, or becomes the `#` title — pick one convention and apply it to all five parts, as #100 did for `reference/`). Keep the heading **text** unchanged so anchors keep their slugs.
- Rewrite relative links for the one-level-deeper location: `./cache-configuration.md#…` → `../cache-configuration.md#…`; the broken `../../request-handlers.md#…` (lines 214, 285) → `../request-handlers.md#…`.
- Cross-part anchors: in `file-cache.md`, `#cachestalenessmiddleware` → `cache-staleness.md#cachestalenessmiddleware`; in `cache-cleanup.md`, `#the-tent-trash-folder` → `file-cache.md#the-tent-trash-folder`.
- End each part with a back link to the hub: `[← Back to Middlewares](../middlewares.md)`.
- No rewording, merging or dropping of any text.

## Files to Change

- `docs/agents/external/tent/middlewares/file-cache.md` — new; original lines 12–82.
- `docs/agents/external/tent/middlewares/cache-staleness.md` — new; original lines 83–224.
- `docs/agents/external/tent/middlewares/cache-cleanup.md` — new; original lines 225–267.
- `docs/agents/external/tent/middlewares/request-rewriting.md` — new; original lines 268–337.
- `docs/agents/external/tent/middlewares/redirect.md` — new; original lines 338–351.
