# Turn the original into the hub

Rewrite `docs/agents/external/tent/cache-configuration.md` in the style of `tent/middlewares.md`:

1. `# Cache Configuration`
2. A short purpose paragraph: how the `default_proxy` file cache is enabled, disabled, customized, bypassed and filtered, plus manual `FileCacheMiddleware` setup.
3. `## Parts` with one bold-linked summary line per part, e.g. `- **[Basic settings](cache-configuration/basic-settings.md)** — enabling, disabling, custom location and cacheable codes, bypassing by request header.`
4. The existing `[← Back to How to Use darthjee/tent](../how-to-use-tent.md)` footer.

No whole-area overview table exists in the original, so nothing else stays in the hub.

Then check that the `Cache Configuration` entry in `docs/agents/external/how-to-use-tent.md` (line 17) agrees with the hub summary; adjust its wording only if they disagree. It keeps linking to the hub.

## Files to Change
- `docs/agents/external/tent/cache-configuration.md` — becomes the hub
- `docs/agents/external/how-to-use-tent.md` — entry summary aligned with the hub, if needed
