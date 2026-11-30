# Rule-loading test helper and rule wiring test

`DefaultProxyRequestHandler::build()` always passes a `null` HTTP client, so a rule loaded through
`Configuration::buildRule` can't be pointed at a fake upstream through its config. Add a support
class that loads a real rule file and swaps the client.

1. `proxy/extension/tests/support/BackendRuleLoader.php` (name is a suggestion):
   - `load(string $configuration, string $cacheFolder, ?HttpClientInterface $client = null): Rule`;
   - `$configuration` is `'dev_configuration'` or `'prod_configuration'`, resolved under
     `/var/www/html/test_rules/` (infra contract);
   - calls `Configuration::reset()`, sets `$backendHost` and `$cacheFolder` in the including scope,
     `require`s `rules/backend.php`, and returns the built rule;
   - when `$client` is given, replaces the handler's HTTP client via reflection (on the property
     `ProxyRequestHandler`'s constructor stores);
   - also exposes the raw config the test needs to inspect (handler parameters, middleware list
     and order, each middleware's `location` and GC parameters), via reflection or by
     instrumenting `Configuration`, whichever is least brittle against Tent 1.4.0;
   - register it in `proxy/extension/tests/bootstrap.php`.
2. `proxy/extension/tests/rules/BackendRuleWiringTest.php`. For **both** rule files, assert:
   - handler: `require_cache_header` is `X-Cache-Allow`; the hasher is `AccessTokenRequestHasher`;
     no `skip_cache_header`; default excluded headers; cache codes `['2xx']`;
   - `prependMiddlewares` order: guard, invalidation, GC, all ahead of `FileCacheMiddleware`;
   - GC parameters `0.01 / 1200 / 5000 / 200`;
   - every `location` (handler cache, `CacheCleanupMiddleware`, `CacheStalenessMiddleware`,
     invalidation, GC) equals `$cacheFolder`;
   - `CacheStalenessMiddleware.maxAgeSeconds` is 10;
   - the two files' configs are identical once the host is normalised.
   - Reset `Configuration` in `tearDown`.

## Files to Change

- `proxy/extension/tests/support/BackendRuleLoader.php`: new rule-loading helper.
- `proxy/extension/tests/bootstrap.php`: require the helper.
- `proxy/extension/tests/rules/BackendRuleWiringTest.php`: new wiring test.
