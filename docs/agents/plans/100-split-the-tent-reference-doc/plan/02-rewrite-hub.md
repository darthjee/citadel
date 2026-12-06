# Rewrite reference.md as the hub

Keep `# Reference` and add a short purpose paragraph after it. The paragraph says that the hub holds the quick-reference tables and links to one part per long topic. Keep the five tables verbatim, in their current order: Container paths, Handlers, Middlewares, Cache matchers, Rule matchers.

In the Container paths table, rewrite the anchors that now live in parts: `#access-log` becomes `./reference/access-log.md`, `#overriding-the-defaults` becomes `./reference/php-error-output.md#overriding-the-defaults`, and `#server-identity` becomes `./reference/server-identity.md`.

Add a `## Topics` section with one summary line per part, in the style of `docs/agents/summary.md`, in this order: access log, server identity, output guard, PHP error output, upgrade notes. Keep the back-link `[← Back to How to Use darthjee/tent](../how-to-use-tent.md)` at the end. The hub should come to about 80 lines.

## Files to Change
- `docs/agents/external/tent/reference.md` — becomes the hub
