# Proxy Plan: Switch to opt-in, per-caller caching for user-scoped routes

Main plan: [plan.md](plan.md)

## Shared contracts

- **Consumes the backend headers**: store only responses carrying `X-Cache-Allow`. A `user-scoped`
  GET also carries `X-Skip-Cache`, which the new rule must **not** treat as a skip, so the rule has
  no `skip_cache_header`. HEAD, `never` and writes send only `X-Skip-Cache`, so they're never
  stored.
- **The rule config is exactly the main plan's "Proxy rule" contract** (handler keys,
  `prependMiddlewares` order, explicit GC parameters, every `location` = `$cacheFolder`), identical
  in both rule files apart from the host.
- **GC `maxAgeSeconds` (1200)** is paired with the backend's `DEFAULT_ACCESS_TOKEN_TTL_MS`
  (15 min). The rule comment names it.
- **Relies on infra** for the rule files mounted at
  `/var/www/html/test_rules/{dev,prod}_configuration/` in the test container.

## Steps

- [01 — Switch both backend rules to opt-in, per-caller caching](proxy/01-rule-switch.md)
- [02 — Rule-loading test helper and rule wiring test](proxy/02-rule-wiring-test.md)
- [03 — In-process leak test on the real rule](proxy/03-leak-test.md)
- [04 — Align PrivateCacheInteractionTest with the new rule](proxy/04-align-interaction-test.md)
- [05 — proxy.md](proxy/05-docs.md)

## CI Checks

- `proxy`: `docker-compose run proxy_tests` (CI job: `proxy_extension_tests`)
- `proxy`: `docker-compose run proxy_lint` (PSR-12 via root `phpcs.xml`; Codacy reads the same
  ruleset)

## Notes

- Steps 02–04 need the infra plan's test mounts.
- `security` reviews steps 01–03 before merge.
- The leak test and `PrivateCacheInteractionTest` must not duplicate each other. The leak test
  covers what depends on the rule (wiring, header semantics end to end).
  `PrivateCacheInteractionTest` covers how the extensions behave together (GC, stale refresh,
  trash sharing).
