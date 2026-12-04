# Split the integration tests

Each file stays within 400 lines. Update class docblocks so `{@see}` references point to successors.

`BackendRuleLeakTest` (namespace `Tent\Integration\Tests\BackendRuleLeak`):
- `CallerIsolationTest`: own body per caller, request without cookie, unusable cookie, seeded
  per-caller entry.
- `CacheOptInTest`: user-scoped error, opt-in matrix, client `X-Skip-Cache`, invalidation on
  write, no `Set-Cookie` replay.

`PrivateCacheInteractionTest` (namespace `Tent\Integration\Tests\PrivateCacheInteraction`):
- `CompositionTest`: build from configuration, per-caller entry, unusable cookie.
- `DeferralAndInvalidationTest`: stale refresh, GC plus refresh, shared trash, invalidation header
  never cached.

## Files to Change
- `integration/backend_rule_leak/{CallerIsolation,CacheOptIn}Test.php` — new
- `integration/private_cache_interaction/{Composition,DeferralAndInvalidation}Test.php` — new
