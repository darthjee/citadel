# Remove originals, document and verify

Delete the six original files. In `docs/agents/architecture/proxy.md`, record the ceiling (300 lines
per file under `proxy/extension/tests`, 400 per integration-test file; a review criterion with no
automated check) in a section on extension testing, creating it if absent, and point the
`rules/BackendRuleWiringTest.php` reference to `rules/backend_rule_wiring/`.

Verify:
- `docker-compose run --rm proxy_tests`: same test count as the baseline, no fewer assertions, no
  skipped or incomplete tests. Compare `--list-tests` output, allowing for renames.
- `docker-compose run --rm proxy_lint` passes.
- Line ceilings hold, and no reference to a deleted class remains.
- No change under `proxy/extension/lib/` or the rule configurations.

Put the before and after `OK (...)` lines in the PR description, with a reason for any changed
assertion. If the stricter secret check fails, report it instead of weakening it.

## Files to Change
- `middlewares/PrivateCacheGcMiddlewareTest.php`, `middlewares/CacheInvalidateHeaderMiddlewareTest.php`,
  `integration/BackendRuleLeakTest.php`, `integration/PrivateCacheInteractionTest.php`,
  `rules/BackendRuleWiringTest.php`, `cache/AccessTokenCookieTest.php` — deleted
- `docs/agents/architecture/proxy.md` (repository root path) — ceiling and updated reference
