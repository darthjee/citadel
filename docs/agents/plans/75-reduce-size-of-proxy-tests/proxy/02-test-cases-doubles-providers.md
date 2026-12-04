# Test cases, doubles and providers

Add one abstract test case per original file, holding its `setUp`, `tearDown` and the private
helpers its successors share (now `protected`). `tearDown` keeps `CacheFixtureBuilder::cleanup()`,
the logger reset, the secret check where the class logs, and `Configuration::reset()` where the
original has it. `BackendRuleLeakTestCase` loads the dev rule with `gcProbability: 0.0`, replacing
`neverDrawTheGarbageCollection()`. `PrivateCacheInteractionTestCase::makeHandler()` stays
hand-built, with an explicit `probability: 0.0` default GC.

Turn the anonymous `SafeRemover` subclasses (recording, failing, already-gone, throwing) and the two
vanishing middlewares into named classes. Move the large providers: rejected paths and symlinked
roots to `CacheInvalidationPathCases`; GC draw, starting folder and invalid configuration to
`GcMiddlewareCases`; absent cookie, unusable headers, unusable tokens and invalid names to
`AccessTokenCookieCases`. Keep data set names unchanged. Small providers stay in the test classes.

## Files to Change
- `support/{PrivateCacheGc,CacheInvalidateHeader,BackendRuleLeak,PrivateCacheInteraction,BackendRuleWiring,AccessTokenCookie}TestCase.php` — new
- `support/{Recording,Failing,AlreadyGone,Throwing}SafeRemover.php` — new
- `support/VanishingGcMiddleware.php`, `support/VanishingInvalidationMiddleware.php` — new
- `support/CacheInvalidationPathCases.php`, `support/GcMiddlewareCases.php`, `support/AccessTokenCookieCases.php` — new
- `bootstrap.php` — one `require_once` per new file
