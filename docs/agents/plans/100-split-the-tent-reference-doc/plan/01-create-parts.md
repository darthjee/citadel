# Create the five parts

Create `docs/agents/external/tent/reference/` and move each long section from `reference.md` into its own file. Move the text verbatim. Only heading levels and link paths may change.

- `access-log.md`: `## Access log` and its subsections (`TENT_ACCESS_LOG_FORMAT`, Safe format, Drop-in overrides, What can still be logged).
- `server-identity.md`: `## Server identity` (Restoring the version details, Upstream headers).
- `output-guard.md`: `## Stray output` (`TENT_OUTPUT_GUARD`, Log lines, Headers already sent, Failed requests with Failure log lines and Error reporters, What the guard does not cover).
- `php-error-output.md`: `## PHP error output` (Where diagnostics go, Overriding the defaults, Log access and rotation, Source-tarball deployments with Environment variables), without `### Upgrade note`.
- `upgrade-notes.md`: `### Upgrade note`, including all four "When you upgrade…" blocks and the restore table.

In every part, move each heading up one level so that the section's title is the file's `#` heading. Rewrite in-page links (`](#…)`) that now point to another part as `./<part>.md#anchor`. Those that stay in the same part remain `#anchor`. Known cross-part targets include `#php-error-output`, `#failed-requests`, `#failure-log-lines`, `#log-lines`, `#stray-output`, `#server-identity`, `#restoring-the-version-details`, `#overriding-the-defaults` and `#where-diagnostics-go`. Run `grep -n '](#'` on each part to find them all. End each part with a back-link to the hub: `[← Back to Reference](../reference.md)`.

## Files to Change
- `docs/agents/external/tent/reference/access-log.md` — new
- `docs/agents/external/tent/reference/server-identity.md` — new
- `docs/agents/external/tent/reference/output-guard.md` — new
- `docs/agents/external/tent/reference/php-error-output.md` — new
- `docs/agents/external/tent/reference/upgrade-notes.md` — new
