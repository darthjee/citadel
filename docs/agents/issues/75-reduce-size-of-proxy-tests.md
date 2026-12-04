# Reduce size of proxy tests

## Problem

The PHPUnit files that cover the Tent extension carry more fixture and assertion scaffolding than test scenarios. Six files hold 85 test methods between them, and in the four largest the private helpers (`makeMiddleware`, `makeResponse`, `collect`, `runScheduled`, `addEntries`, `assertKept`, `assertDeleted`, `assertCleared`, `failOnWarnings`, `property`, `middlewareList`) occupy a larger share of the file than the scenarios they support.

Current sizes, measured from the GitHub contents API on `main`:

| File | Bytes | Test methods |
| --- | --- | --- |
| `proxy/extension/tests/middlewares/PrivateCacheGcMiddlewareTest.php` | 22572 | 27 |
| `proxy/extension/tests/middlewares/CacheInvalidateHeaderMiddlewareTest.php` | 16831 | 21 |
| `proxy/extension/tests/integration/PrivateCacheInteractionTest.php` | 14960 | 7 |
| `proxy/extension/tests/integration/BackendRuleLeakTest.php` | 14669 | 9 |
| `proxy/extension/tests/rules/BackendRuleWiringTest.php` | 9947 | 8 |
| `proxy/extension/tests/cache/AccessTokenCookieTest.php` | 10482 | 13 |

The cost is not only line count. The same construction is repeated per file, and often per test method:

- the strict error handler (`set_error_handler` that throws `ErrorException`) appears in four files, with two different wrapper signatures (`runScheduled`, `failOnWarnings`);
- the response double is built inline with the same seven keys in three files;
- the backend cache headers (`X-Cache-Allow`, `X-Skip-Cache`, `Cache-Control`) are redeclared as class constants in two integration files;
- the per-caller cache key formula is recomputed in two files, independently of the production hasher;
- `assertKept` / `assertDeleted` / `assertCleared` are three names for the same loop.

Because it repeats, the scaffolding also drifts: `PrivateCacheGcMiddlewareTest` has 12 private helpers, `BackendRuleLeakTest` has 6, `PrivateCacheInteractionTest` has 8, and each new scenario copies whichever variant its file already had.

## Current behaviour (reference)

| Location | Behaviour today |
| --- | --- |
| [PrivateCacheGcMiddlewareTest.php](https://github.com/darthjee/citadel/blob/main/proxy/extension/tests/middlewares/PrivateCacheGcMiddlewareTest.php) | One class covering expiry, scheduling/draw, lock handling, file and time budgets, symlink and dot-folder safety, output and `build()` validation. 27 test methods, 3 data providers, 12 private helpers. |
| [CacheInvalidateHeaderMiddlewareTest.php](https://github.com/darthjee/citadel/blob/main/proxy/extension/tests/middlewares/CacheInvalidateHeaderMiddlewareTest.php) | One class covering subtree clearing, extension paths, cleaner argument list, header stripping and merging, path rejection (17 provider cases), symlink safety, trash exclusion, request-side stripping and `build()`. 21 test methods, 4 data providers, 8 private helpers. |
| [BackendRuleLeakTest.php](https://github.com/darthjee/citadel/blob/main/proxy/extension/tests/integration/BackendRuleLeakTest.php) | One class running the shipped dev backend rule against a fake upstream: caller isolation, cookie-less requests, error statuses, unusable cookies, opt-in matrix, client `X-Skip-Cache`, invalidation on write, `Set-Cookie` exclusion. 9 test methods, 4 data providers, 6 private helpers, plus a reflection-based `neverDrawTheGarbageCollection()`. |
| [PrivateCacheInteractionTest.php](https://github.com/darthjee/citadel/blob/main/proxy/extension/tests/integration/PrivateCacheInteractionTest.php) | One class composing the extensions with Tent's own middlewares: build from handler configuration, per-caller read/write, unusable cookies, stale refresh, deferred GC plus refresh, trash sharing with `CacheCleanupMiddleware`, invalidation header never cached. 7 test methods, 2 data providers, 8 private helpers. It rebuilds `DefaultProxyRequestHandler` by hand instead of reusing the shipped rule. |
| [AccessTokenCookieTest.php](https://github.com/darthjee/citadel/blob/main/proxy/extension/tests/cache/AccessTokenCookieTest.php) | One class covering cookie absence (9 provider cases), valid extraction, raw value preservation, unusable headers (19 cases), unusable tokens (15 cases), clock behaviour, custom cookie name and `build()`. 13 test methods, 4 data providers, 4 private helpers. |
| [BackendRuleWiringTest.php](https://github.com/darthjee/citadel/blob/main/proxy/extension/tests/rules/BackendRuleWiringTest.php) | One class checking the shipped rule configuration and the built handler: matchers, handler options, built cache defaults, middleware order, prepended middleware parameters, shared cache folder, extension parameters, dev/prod parity. 8 test methods, all with the `configurations` provider, 6 private helpers. |
| [bootstrap.php](https://github.com/darthjee/citadel/blob/main/proxy/extension/tests/bootstrap.php) | Requires `loader.php`, then `require_once` for each of the six support doubles, one line per file. There is no PSR-4 autoloader for `tests/support`, so a helper that is not listed here does not exist at runtime. |
| [phpunit.xml](https://github.com/darthjee/citadel/blob/main/proxy/extension/phpunit.xml) | A single `proxy-extension` testsuite pointing at `<directory>tests</directory>`, which PHPUnit scans recursively. Subdirectories are picked up without configuration. |
| [phpcs.xml](https://github.com/darthjee/citadel/blob/main/phpcs.xml) | Ruleset lists `proxy/extension/tests` as a `<file>`, with `<rule ref="PSR12"/>`. Any new subdirectory is covered automatically. |
| [contributing.md](https://github.com/darthjee/citadel/blob/main/docs/agents/contributing.md) | Already asks for a shared function or fixture "rather than repeating the same construction inline across test files", and for shared logic to be extracted instead of duplicated. |

## Proposal

Target tree. Directories group by subject; one class per file inside.

```
proxy/extension/tests/
  middlewares/
    PrivateCacheGcMiddlewareTest.php          (deleted)
    CacheInvalidateHeaderMiddlewareTest.php   (deleted)
    private_cache_gc/
      ExpiryTest.php
      SchedulingTest.php
      LockTest.php
      BudgetTest.php
      SafetyTest.php
      OutputTest.php
      BuildTest.php
    cache_invalidate_header/
      SubtreeClearingTest.php
      ResponseContractTest.php
      PathValidationTest.php
      SafetyTest.php
      RequestHeaderTest.php
      LoggingTest.php
      BuildTest.php
  integration/
    BackendRuleLeakTest.php                   (deleted)
    PrivateCacheInteractionTest.php           (deleted)
    backend_rule_leak/
      CallerIsolationTest.php
      CacheOptInTest.php
    private_cache_interaction/
      CompositionTest.php
      DeferralAndInvalidationTest.php
  rules/
    BackendRuleWiringTest.php                 (deleted)
    backend_rule_wiring/
      MatchersTest.php
      HandlerConfigTest.php
      BuiltMiddlewaresTest.php
      ParityTest.php
  cache/
    AccessTokenCookieTest.php                 (deleted)
    access_token_cookie/
      DetectionTest.php
      ValueHandlingTest.php
      RejectionTest.php
      ClockTest.php
      BuildTest.php
  support/
    (six existing doubles; CacheFixtureBuilder and BackendRuleLoader extended)
    StrictErrors.php                          (trait)
    SecretLogAssertions.php                   (trait)
    CacheEntryAssertions.php                  (trait)
    RequestFactory.php                        (class)
    CachePolicyHeaders.php                    (class)
    PrivateCacheGcTestCase.php                (abstract class)
    CacheInvalidateHeaderTestCase.php         (abstract class)
    BackendRuleLeakTestCase.php               (abstract class)
    PrivateCacheInteractionTestCase.php       (abstract class)
    BackendRuleWiringTestCase.php             (abstract class)
    AccessTokenCookieTestCase.php             (abstract class)
    CacheInvalidationPathCases.php            (class, providers)
    GcMiddlewareCases.php                     (class, providers)
    AccessTokenCookieCases.php                (class, providers)
    RecordingSafeRemover.php                  (class)
    FailingSafeRemover.php                    (class)
    AlreadyGoneSafeRemover.php                (class)
    ThrowingSafeRemover.php                   (class)
    VanishingGcMiddleware.php                 (class)
    VanishingInvalidationMiddleware.php        (class)
```

Namespaces follow the directory that already exists for each subject, so no file moves namespace root:

```php
// middlewares/private_cache_gc/ExpiryTest.php
namespace Tent\Middlewares\Tests\PrivateCacheGc;

// middlewares/cache_invalidate_header/SafetyTest.php
namespace Tent\Middlewares\Tests\CacheInvalidateHeader;

// integration/backend_rule_leak/CallerIsolationTest.php
namespace Tent\Integration\Tests\BackendRuleLeak;

// rules/backend_rule_wiring/MatchersTest.php
namespace Tent\Rules\Tests\BackendRuleWiring;

// cache/access_token_cookie/DetectionTest.php
namespace Tent\Cache\Tests\AccessTokenCookie;
```

The support classes stay in `Tent\Tests\Support`, like the six doubles that already live there.

### Semantics

1. The deleted files leave no test behind: every scenario that exists on `main` exists again in exactly one of the new classes, under `private_cache_gc/`, `cache_invalidate_header/`, `backend_rule_leak/`, `private_cache_interaction/`, `backend_rule_wiring/` or `access_token_cookie/`. Renaming a method is allowed; dropping a scenario is not.
2. `middlewares/private_cache_gc/` splits by the behaviour under test, at seven classes: expiry and deletion order (5 methods), scheduling and draw (5), lock handling (4), file and time budgets (4), symlink and dot-folder safety (4), output contract (2), `build()` (3).
3. `middlewares/cache_invalidate_header/` splits into seven classes: subtree clearing (5), response header contract (3), path validation (2), filesystem safety (6), request-side stripping (1), logging (1), `build()` (3).
4. `cache/access_token_cookie/` splits into five classes: detection (4), value handling (3), rejection (2), clock (2), `build()` (2).
5. `rules/backend_rule_wiring/` splits into four classes: matchers (1), handler configuration (3), built middlewares (3), dev/prod parity (1).
6. The two integration files split by responsibility, not by method count, because their methods are already coarse: `backend_rule_leak/` separates caller isolation (4) from the cache opt-in contract (5); `private_cache_interaction/` separates composition (3) from deferral and invalidation (4).
7. `makeHandler()` keeps building `DefaultProxyRequestHandler` by hand and moves into `PrivateCacheInteractionTestCase`. The interaction tests need a handler without the shipped staleness, cleanup and GC instances, so that they can inject their own clock, HTTP client, scheduler and order. The shipped wiring is already proven by the `backend_rule_wiring/` and `backend_rule_leak/` classes.
8. `neverDrawTheGarbageCollection()` moves into the loader: `BackendRuleLoader::load()` gains an optional last parameter, `?float $gcProbability = null`. When given, the loader overwrites the `probability` property of the built `PrivateCacheGcMiddleware` with its existing `write()` helper, and throws if the rule has no such middleware. `BackendRuleLeakTestCase` passes `0.0`. Reflection stays, but only in the loader, which already relies on it. With the default `null` the loaded rule is untouched, so the wiring tests still see `0.01`.
9. Data providers move with their subject, and the large ones move out of the test class into the provider classes in `support/`: rejected invalidation paths (17 cases) and symlinked roots (2) into `CacheInvalidationPathCases`; GC draw, starting folder and invalid configuration into `GcMiddlewareCases`; cookie absence (9), unusable headers (19), unusable tokens (15) and invalid names (3) into `AccessTokenCookieCases`.
10. Anonymous subclasses of `SafeRemover` (recording, failing, already-gone and throwing) and the anonymous middlewares used to simulate vanishing entries become named classes in `support/`.
11. Every new file in `support/` is added to `bootstrap.php`, one `require_once` line each, because that file is the only loader for `tests/support`.

### Helpers

| New helper | Replaces |
| --- | --- |
| `StrictErrors` (trait) | The `set_error_handler` + `restore_error_handler` blocks in `runScheduled`, `failOnWarnings` and both integration `setUp` methods. Exposes `rethrowWarnings(callable)` for one action, and an install/restore pair for the integration classes, which stay strict from `setUp` to `tearDown`. |
| `SecretLogAssertions` (trait) | The variants of the log check in `tearDown`. One assertion covering `private_`, `access_token` (case-insensitive) and, for each token passed in, the token and its payload segment. |
| `CacheEntryAssertions` (trait) | `assertKept`, `assertDeleted` in three files and `assertKept`/`assertCleared` in the invalidation file, under one pair of names. |
| `RequestFactory` (class) | The inline `new Response([...])` with seven keys in three files, and the inline `new ProcessingRequest([...])` with seven keys in both integration files. |
| `CachePolicyHeaders` (class) | The duplicated `USER_SCOPED`, `PUBLIC_CLASS` and `NEVER` constants in `BackendRuleLeakTest` and `PrivateCacheInteractionTest`: one place where the backend header contract is mirrored. Where the two `PUBLIC_CLASS` variants differ, the one with `Cache-Control: public, max-age=10` is kept. |
| `*TestCase` (abstract classes) | The `setUp`, `tearDown` and private helpers that the successor classes of one original file share (for example `makeMiddleware`, `collect`, `addExpired`, `handle`, `makeHandler`, `builtMiddlewares`). `PrivateCacheGcTestCase` holds the schedule-capturing construction. |
| Provider classes | The large static providers listed in semantics 9, out of the test classes. |

`CacheFixtureBuilder` gains three methods rather than being forked: an expired-entry writer that takes the age, an orphan-body writer for folders without metadata, and a per-caller key for a token and query. The existing `privateHash`, `sharedHash`, `addEntry`, `addFile`, `files`, `location`, `outside` and `removeTree` keep their signatures.

### Size ceiling

300 lines per file under `proxy/extension/tests` (support files included) and 400 per integration-test file, counted on the file, recorded in `docs/agents/architecture/proxy.md` under the extension-testing section. No automated check enforces it: the ceiling is a review criterion, and a file that exceeds it is split in the same way this issue splits the current six. Not all six exceed it today (`AccessTokenCookieTest` has 284 lines, `BackendRuleWiringTest` 277, `PrivateCacheInteractionTest` 389): those are split to separate behaviours and share scaffolding, not to satisfy the ceiling.

## Expected

- The six original files no longer exist; the 27 test classes and 20 new support files listed in the proposal tree exist.
- No file under `proxy/extension/tests` exceeds 300 lines, except the integration files, which stay under 400.
- `docker-compose run proxy_tests` passes, with no test skipped and no test marked incomplete.
- The suite reports the same number of tests as on `main`, and no fewer assertions.
- No `support/` class is referenced by a test without a matching `require_once` in `bootstrap.php`.
- `docker-compose run --rm proxy_lint` passes; PSR-12 already covers the new subdirectories through the `proxy/extension/tests` entry in `phpcs.xml`.
- No `@SuppressWarnings` annotation is added for a reason the split itself created.
- `proxy/extension/lib/` and the two rule configuration files are unchanged by this issue.
- `docs/agents/architecture/proxy.md` records the size ceiling, and its reference to `rules/BackendRuleWiringTest.php` points to `rules/backend_rule_wiring/`.
- No `{@see}` reference to a deleted test class remains.

## Design decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Files in scope | The four files named in the issue plus `AccessTokenCookieTest` (10482 bytes) and `BackendRuleWiringTest` (9947 bytes) | Both sit above 9 KB and carry the same duplicated scaffolding; splitting only the four would leave the helpers needed by the four unmoved. |
| Granularity, unit tests | One class per behaviour, 5 to 7 classes per original file | The four original files each mix between four and seven distinct behaviours, and a class per behaviour is what makes the ceiling of 300 lines reachable without inventing sub-classes of one method. |
| Granularity, integration tests | Responsibility instead of count: 2 classes per file | With 9 and 7 methods, a five-class split would produce classes of one or two methods and break the setup sharing that makes those tests readable. |
| Directory layout | Subject directory, one class per file inside | Matches the `cache/` and `rules/` precedent already in the repository, and keeps the subject name out of every class name. |
| Namespaces | Keep each subject's existing namespace root, add one segment | No file needs a new autoload path; PHPUnit discovers the files by directory, and `bootstrap.php` only loads `support/`. |
| Support namespace | `Tent\Tests\Support`, as the six existing doubles | Consistency with what is there; the collision risk with Tent's own classes on a Tent bump is already recorded in the proxy doc and is accepted. |
| What must not change | Behaviour only; renames and regrouping allowed, no scenario dropped | The issue is a size reduction, not a coverage review. |
| Shared setup | One abstract test case per original file, in `support/` | Without it, every split class would repeat `setUp`, `tearDown` and private helpers, and a forgotten cleanup or secret check would go unnoticed. |
| Interaction handler | Stays hand-built | Starting from the shipped rule would duplicate the three prepended extensions and add shipped staleness and cleanup instances next to the injected ones; removing them needs more reflection. |
| Per-caller key in tests | Computed independently of the production hasher, in one place | An independent formula fails when the production scheme changes; a derived one would follow it silently, and `PrivateCacheGcMiddleware` relies on the prefix. |
| Ceiling enforcement | Documented limit plus PR review, no automated check | A line-count spec would fail on legitimate provider-heavy files, and the repository has no such check today. |
| Where the ceiling is recorded | `docs/agents/architecture/proxy.md` | That page is the single reference for how this repository configures and tests the Tent extension. |
| Provider placement | Large providers become support classes; small ones stay in the test class | A 17-case provider inside a class obscures the class; a 2-case one reads better next to its method. |
| GC draw suppression | Optional loader parameter | The rule file builds the middleware as soon as it is required, and rule files do not change, so the override happens after the build, in the one class that already reflects into Tent objects. |

### Edge cases (pinned)

- A split class that would end up with a single method keeps that method; merging it into a neighbour would hide the behaviour boundary. This applies to `testTheRuleMatchesEveryJsonRequest` and `testBothRulesAreIdenticalApartFromTheHost`.
- The log secret check in `tearDown` is preserved: each `*TestCase` that logs calls the `SecretLogAssertions` method from its `tearDown`. A subclass that overrides `setUp` or `tearDown` calls the parent.
- `CacheFixtureBuilder::cleanup()` must still run in every `tearDown` of every class that creates a location, including the new provider-driven tests.
- A class that constructs the GC itself and needs it never to draw keeps the explicit `probability: 0.0` construction. The loader parameter is only for classes that load the shipped rule.
- `Configuration::reset()` in `BackendRuleWiringTest::tearDown` moves to `BackendRuleWiringTestCase::tearDown`, covering all four successor classes.
- Assertions in test methods move unchanged. Renaming a call to a shared helper (for example `assertCleared` to `assertDeleted`) is allowed; any other changed assertion needs a reason in the PR description. The unified secret check is stricter than some of today's variants; if it fails, report it rather than weakening it.

## Implementation notes

- Order the work so that no intermediate commit has a dangling helper: traits, support classes and abstract test cases first, provider classes second, splits third, deletion of the six originals last. Splitting first would require writing the same boilerplate many times and would defeat the purpose.
- `bootstrap.php` must be edited in the same commit that introduces each support class, listing traits before the classes that use them and parents before children. A missing `require_once` produces a class-not-found error rather than a silent skip, so the failure is loud, but it fails the whole run.
- The `Vanishing*` middlewares simulate a folder disappearing mid-walk by extending the production middleware and removing a directory before delegating. Keeping them named, in `support/`, prevents the anonymous-class trick from being reinvented per split class.
- The per-caller key (`private_` plus a SHA-256) stays computed in the tests, through the single `CacheFixtureBuilder` method, and is not derived from `AccessTokenRequestHasher`.
- Line counts shift with the split; do not target a specific byte count. The ceiling is on lines, because byte count moves with comment and formatting style.
- The `@SuppressWarnings(PHPMD.StaticAccess)` header stays on the classes that call `build()`, and on `BackendRuleLoader` usages, since it explains a factory contract rather than a defect.

## Testing

- `docker-compose run --rm proxy_tests` — the whole suite, the main gate. Record the `OK (N tests, M assertions)` line on `main` before any change and compare it at the end; both go in the PR description. Comparing PHPUnit's `--list-tests` output (method and data set names, allowing for renames) shows where a scenario went missing.
- `docker-compose run --rm proxy_lint` — PSR-12 over the new subdirectories; local only, no CI job.
- `proxy_extension_tests` in CircleCI — the job that runs the same suite on push, so a green local run is not sufficient on its own.
- Expected new spec files, by class: `Middlewares\Tests\PrivateCacheGc\{Expiry,Scheduling,Lock,Budget,Safety,Output,Build}Test`, `Middlewares\Tests\CacheInvalidateHeader\{SubtreeClearing,ResponseContract,PathValidation,Safety,RequestHeader,Logging,Build}Test`, `Integration\Tests\BackendRuleLeak\{CallerIsolation,CacheOptIn}Test`, `Integration\Tests\PrivateCacheInteraction\{Composition,DeferralAndInvalidation}Test`, `Rules\Tests\BackendRuleWiring\{Matchers,HandlerConfig,BuiltMiddlewares,Parity}Test`, `Cache\Tests\AccessTokenCookie\{Detection,ValueHandling,Rejection,Clock,Build}Test`.
- No new spec is required for the support classes or the new `BackendRuleLoader` parameter; they are exercised through the split classes, and the existing doubles set that precedent.

## Scope

In scope: the six listed test files, `tests/support/`, `tests/bootstrap.php` and `docs/agents/architecture/proxy.md`.

Out of scope: the other test files (all under the ceiling, even where they build a `Response` inline), production code, rule files, new scenarios, and an automated line-count check.

There is no runtime or backward-compatibility impact, since only tests and documentation change.

## Context

- Issue: [darthjee/citadel#75 — Reduce size of proxy tests](https://github.com/darthjee/citadel/issues/75).
- Affected module: the Tent extension test suite, `proxy/extension/tests/`, run by the `proxy_extension_tests` CI job.
- Reference docs: [Architecture — Proxy](https://github.com/darthjee/citadel/blob/main/docs/agents/architecture/proxy.md) (extension classes, PSR-12, the collision risk on a Tent bump), [Architecture — API Caching](https://github.com/darthjee/citadel/blob/main/docs/agents/architecture/caching.md) (the header contract the two integration files mirror), [Contributing](https://github.com/darthjee/citadel/blob/main/docs/agents/contributing.md) (the extract-shared-logic and keep-tests-readable rules).
