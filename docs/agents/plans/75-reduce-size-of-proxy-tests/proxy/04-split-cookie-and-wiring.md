# Split the cookie and wiring tests

`AccessTokenCookieTest` (13 methods, namespace `Tent\Cache\Tests\AccessTokenCookie`):
- `DetectionTest`: absent, single cookie, among other cookies, case-insensitive header name.
- `ValueHandlingTest`: raw value, float expiration, custom cookie name.
- `RejectionTest`: unusable headers, unusable tokens.
- `ClockTest`: default clock, stable outcome within a request.
- `BuildTest`: default name, invalid name.

`BackendRuleWiringTest` (8 methods, namespace `Tent\Rules\Tests\BackendRuleWiring`):
- `MatchersTest`: matches every JSON request.
- `HandlerConfigTest`: handler options, prepended configuration, other middlewares' cache folder.
- `BuiltMiddlewaresTest`: built cache defaults, middleware order, extension parameters.
- `ParityTest`: dev and prod identical apart from the host.

These load the rule without `gcProbability`, so they still see `0.01`.

## Files to Change
- `cache/access_token_cookie/{Detection,ValueHandling,Rejection,Clock,Build}Test.php` — new
- `rules/backend_rule_wiring/{Matchers,HandlerConfig,BuiltMiddlewares,Parity}Test.php` — new
