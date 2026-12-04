# Baseline and shared helpers

Before changing anything, run `docker-compose run --rm proxy_tests` and keep the
`OK (N tests, M assertions)` line, plus the output of the same service run with PHPUnit's
`--list-tests`. Both are compared in step 06.

Then add the shared helpers, in namespace `Tent\Tests\Support`:

- `StrictErrors`: `rethrowWarnings(callable)` plus an install/restore pair for whole-test strictness.
- `SecretLogAssertions`: one assertion over logged messages for `private_`, `access_token`
  (case-insensitive) and each given token and its payload segment.
- `CacheEntryAssertions`: `assertKept` and `assertDeleted`.
- `RequestFactory`: builds the `Response` and `ProcessingRequest` doubles.
- `CachePolicyHeaders`: `USER_SCOPED`, `PUBLIC_CLASS` (with `Cache-Control: public, max-age=10`)
  and `NEVER`.
- `CacheFixtureBuilder`: add an expired-entry writer taking the age, an orphan-body writer and a
  per-caller key for a token and query, computed independently of `AccessTokenRequestHasher`.
  Existing signatures stay.
- `BackendRuleLoader::load()`: add a last parameter `?float $gcProbability = null`. When given,
  overwrite `probability` on the built `PrivateCacheGcMiddleware` through `write()`, and throw if
  there is none.

## Files to Change
- `support/StrictErrors.php`, `support/SecretLogAssertions.php`, `support/CacheEntryAssertions.php`,
  `support/RequestFactory.php`, `support/CachePolicyHeaders.php` — new
- `support/CacheFixtureBuilder.php`, `support/BackendRuleLoader.php` — extended
- `bootstrap.php` — one `require_once` per new file
