# Align PrivateCacheInteractionTest with the new rule

`PrivateCacheInteractionTest::makeHandler()` (#41) builds its handler with `'X-Skip-Cache'` as the
skip header and no `require_cache_header`, a configuration that will no longer exist. Align it with
the shipped rule so it keeps testing a realistic setup:

- pass `null` as the skip header and `'X-Cache-Allow'` as `require_cache_header` (check the
  `DefaultProxyRequestHandler` constructor's argument order in Tent 1.4.0);
- prepend the GC middleware too, if it isn't already, in the same order as the rule;
- make the fake upstream send `X-Cache-Allow` (plus `X-Skip-Cache` where a case models a
  `user-scoped` route) wherever a case expects storage;
- review each case's expectations and keep every scenario it covers (GC, stale refresh into the
  same private entry, trash sharing between invalidation and cleanup, a cached GET never keeping
  the invalidation header). Don't move cases that belong to the new leak test.

## Files to Change

- `proxy/extension/tests/integration/PrivateCacheInteractionTest.php`: `makeHandler()` and upstream
  headers aligned with the new rule.
