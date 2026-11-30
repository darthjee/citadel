# Update the proxy tests

No new test file.

**`proxy/extension/tests/rules/BackendRuleWiringTest.php`** (data-provided over both configurations)

- The exact handler-config comparison in `testTheHandlerIsConfiguredToOptInPerCaller` gains
  `'skip_cache_header' => 'X-Skip-Cache'`. Update the docblock near line 110 that mentions
  `skip_cache_header` among the excluded keys.
- `assertNull($this->property($cache, 'skipCacheHeader'))` (~line 146) becomes
  `assertSame('X-Skip-Cache', ...)`.

**`proxy/extension/tests/integration/BackendRuleLeakTest.php`**

- `USER_SCOPED` fixture: drop `'X-Skip-Cache: true'`.
- `optInProvider`: add a row such as
  `'X-Cache-Allow + X-Skip-Cache' => [['Content-Type: application/json', 'X-Cache-Allow: true', 'X-Skip-Cache: true'], false]`.
  This is the precedence proof through the real rule: nothing is stored, and the upstream is hit twice.
- Replace `testAClientSentSkipCacheHeaderDoesNotBypassTheCache` with its opposite, for example
  `testAClientSentSkipCacheHeaderBypassesTheCacheWithoutTouchingTheEntry`. Prime the caller's entry,
  record the entry files' contents and modification times, then send the same cookie plus
  `X-Skip-Cache: true`. Assert that the upstream was hit (count 2), the body is fresh, and the entry
  files are unchanged. Then send without the header and assert it is served from cache (count stays 2).
  Update the test's docblock ("The rule has no `skip_cache_header`.").
- All other cases must still pass unchanged.

**`proxy/extension/tests/integration/PrivateCacheInteractionTest.php`**

- `USER_SCOPED` constant (~line 47): drop `'X-Skip-Cache: true'`. Otherwise, with `skip_cache_header`
  restored, nothing is stored and the per-caller assertions fail for the wrong reason.
- Check the case around lines 342-354, which sends `X-Skip-Cache` and asserts the stripped headers. Keep
  its intent and adjust it only if it runs through the backend rule's handler config.

Leave `AccessTokenCacheGuardMiddlewareTest.php` (~lines 133-141) and
`CacheInvalidateHeaderMiddlewareTest.php` (~lines 250-258) alone: they test the middlewares in
isolation and stay valid.

`BackendRuleLeakTest.php` is already over 300 lines. That limit is ESLint-enforced for JS/TS only,
so do not split the file for this change.

## Files to Change

- `proxy/extension/tests/rules/BackendRuleWiringTest.php`
- `proxy/extension/tests/integration/BackendRuleLeakTest.php`
- `proxy/extension/tests/integration/PrivateCacheInteractionTest.php`
