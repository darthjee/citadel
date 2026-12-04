# Issue: Reduce the size of proxy lib files

## Description

Behaviour-preserving refactor of the two oversized proxy middlewares, `PrivateCacheGcMiddleware` (385 lines) and `CacheInvalidateHeaderMiddleware` (308 lines), into focused `Tent\Cache` helpers under `proxy/extension/lib/cache/`, removing the duplicated cache-folder traversal and bringing both files decisively below the 300-line ceiling.

### Context

Issue: https://github.com/darthjee/citadel/issues/77 — "Reduce the size of proxy lib files", opened by darthjee on 2026-12-04.

Affected package: `proxy/extension/lib/`, the custom Tent extension.

Reference docs:
- https://github.com/darthjee/citadel/blob/main/docs/agents/contributing.md — definition of done, focused responsibilities, extract shared logic.
- https://github.com/darthjee/citadel/blob/main/docs/agents/architecture/proxy.md — extension class list, test layout, size ceiling and the Tent-bump collision rule.
- https://github.com/darthjee/citadel/blob/main/docs/agents/architecture/caching.md — cache classes, invalidation and garbage collection semantics that must not change.
- https://github.com/darthjee/citadel/blob/main/.claude/agents/proxy.md — proxy agent scope, PSR-12 checks and the `proxy_tests` invocation.
- https://github.com/darthjee/citadel/blob/main/AGENTS.md — 300 lines per file ceiling.

### Files in the sandbox

- (no files were attached)

## Problem

Two extension classes in the Tent proxy have grown past the point where a single class carries several unrelated responsibilities, and they duplicate each other's filesystem traversal code.

- `proxy/extension/lib/middlewares/PrivateCacheGcMiddleware.php` (385 lines) mixes five concerns: configuration parsing, probabilistic scheduling, lock acquisition, a budgeted filesystem walk, and the expiry rule for a cache entry (metadata before body).
- `proxy/extension/lib/middlewares/CacheInvalidateHeaderMiddleware.php` (308 lines) mixes four concerns: header parsing and stripping on both request and response, path validation, target expansion (a path without extension expands to `<path>.json`, `<path>` and every cached path under `<path>/`), and delegation to `CacheDirCleaner`.

Both classes build their own recursive iterator over the cache folder with the same defensive rules: dot entries and symbolic links are neither listed nor entered, and a folder that cannot be opened any more is skipped. The two implementations differ only in the filter applied to each entry (every entry versus directories only), so the same traversal logic is maintained twice.

The project already states the rule this issue enforces. `docs/agents/contributing.md` requires that classes and methods have clear, focused responsibilities, that a class taking on too many responsibilities be refactored, and that logic appearing in more than one handler be extracted into a shared helper rather than duplicated. `AGENTS.md` sets a ceiling of 300 lines per file for backend and frontend code, and `docs/agents/architecture/proxy.md` sets the same ceiling for `proxy/extension/tests`; the two files above exceed it and nothing states it for `proxy/extension/lib`.

The refactor is behaviour-preserving. It does not change configuration keys, headers, log messages, log levels, or the order in which operations run. Callers and configuration files are untouched.

## Current behaviour (reference)

| Location | Behaviour today |
|---|---|
| https://github.com/darthjee/citadel/blob/main/proxy/extension/lib/middlewares/PrivateCacheGcMiddleware.php | Constants `LOCK_FILE`, `FILE_PATTERN`, `DEFAULTS`; properties `location`, `probability`, `maxAgeSeconds`, `maxFiles`, `maxMilliseconds`, `random`, `clock`, `scheduler`, `remover`. Methods: `__construct`, `build` (static factory), `processResponse` (public), `createIterator` (protected), `run`, `collectUnderLock`, `collect`, `topFolders`, `deleteExpired`, `deleteIfExpired` (private). |
| https://github.com/darthjee/citadel/blob/main/proxy/extension/lib/middlewares/CacheInvalidateHeaderMiddleware.php | Constants `DEFAULT_HEADER`, `PATH_PATTERN`, `READ_METHODS`, `CACHE_FOLDER`; properties `location`, `header`, `cleaner`. Methods: `__construct`, `build`, `processRequest` (public), `processResponse` (public), `createIterator` (protected), `isInvalidationHeader`, `isWrite`, `invalidate`, `isValidPath`, `clear`, `nestedCachedPaths`, `isWalkable` (private). |
| Both middlewares | `CacheInvalidateHeaderMiddleware::createIterator` filters on `!$entry->isLink() && $entry->isDir() && !str_starts_with($entry->getFilename(), '.')`; `PrivateCacheGcMiddleware::createIterator` filters on `!str_starts_with($entry->getFilename(), '.') && !$entry->isLink()` and yields files too. Same `RecursiveIteratorIterator::SELF_FIRST` with `CATCH_GET_CHILD` in both. |
| `PrivateCacheGcMiddleware::topFolders` | Scans the cache root, skips dot entries, links and non-directories, then rotates the list by `(int) (($this->random)() * count($folders))` so runs do not always start at the same folder. |
| `PrivateCacheGcMiddleware::deleteExpired` | Matches `FILE_PATTERN` against `private_<64 hex>.body.dat` / `.meta.json`, then deletes metadata first and the body only after the metadata is gone, so a live entry is never left broken. |
| `CacheInvalidateHeaderMiddleware::isValidPath` / `isWalkable` | `isValidPath` requires `PATH_PATTERN` (`#\A/[A-Za-z0-9._~/-]+\z#`), no `//`, no trailing `/`, and `FileUtils::hasSafeSegments`; `isWalkable` confirms each segment is a real folder, not a link and not a dot-folder, before walking. |
| https://github.com/darthjee/citadel/blob/main/proxy/extension/loader.php | Classes under `lib/` are loaded by an explicit `require_once` per file; there is no autoloader and no PSR-4 mapping. `lib/cache/` already holds `Tent\Cache` classes (`DomainHash`, `AccessTokenCookie`, `AccessTokenRequestHasher`) and `lib/middlewares/` holds `Tent\Middlewares` classes. |
| https://github.com/darthjee/citadel/blob/main/proxy/extension/tests/support/VanishingGcMiddleware.php | Named test double (since #75) extending `PrivateCacheGcMiddleware`; overrides `protected function createIterator(string $folder): Iterator` and iterates `parent::createIterator($folder)` while removing folders and files mid-walk. Used by `tests/middlewares/private_cache_gc/SafetyTest.php`. |
| https://github.com/darthjee/citadel/blob/main/proxy/extension/tests/support/VanishingInvalidationMiddleware.php | Named test double (since #75) extending `CacheInvalidateHeaderMiddleware`; overrides `protected function createIterator(string $root): Iterator`, yielding `parent::createIterator($root)` while deleting a folder right before it is opened. Used by `tests/middlewares/cache_invalidate_header/SafetyTest.php`. |
| https://github.com/darthjee/citadel/blob/main/proxy/extension/tests/middlewares/private_cache_gc/BuildTest.php | Reads the private properties `location`, `probability`, `maxAgeSeconds`, `maxFiles`, `maxMilliseconds` of `PrivateCacheGcMiddleware` through `ReflectionProperty`. |
| `proxy/extension/tests/` layout | One directory per subject, one class per behaviour (`tests/middlewares/private_cache_gc/*Test.php`, `tests/middlewares/cache_invalidate_header/*Test.php`); small subjects keep a single file (`tests/cache/DomainHashTest.php`). `tests/support/` holds only shared setup (traits, abstract test cases, data providers, test doubles), each listed with `require_once` in `tests/bootstrap.php`. |
| https://github.com/darthjee/citadel/blob/main/phpcs.xml | The PSR-12 ruleset applies to `proxy/extension/lib`, `proxy/extension/tests`, `proxy/dev_configuration` and `proxy/prod_configuration`. It enforces style only; it sets no file-length or complexity threshold. |

## Expected

- Every existing spec and support file in `proxy/extension/tests` passes without any edit, including `tests/support/VanishingGcMiddleware.php`, `tests/support/VanishingInvalidationMiddleware.php`, `tests/middlewares/private_cache_gc/*` and `tests/middlewares/cache_invalidate_header/*`.
- `docker-compose run --rm proxy_tests` is green.
- `docker-compose run --rm proxy_lint` reports no PSR-12 violation.
- `PrivateCacheGcMiddleware.php` and `CacheInvalidateHeaderMiddleware.php` end decisively below 300 lines (target: 260 or fewer), and every new helper stays well under the ceiling.
- Each helper has its own spec under `proxy/extension/tests/cache/`.
- No configuration file under `proxy/dev_configuration` or `proxy/prod_configuration` requires a change.
- The log strings produced on the same inputs are byte-identical to the ones produced before the refactor.
- `docs/agents/architecture/proxy.md` lists the new classes and states the 300-line ceiling for `proxy/extension/lib`.

## Solution

### Scope

In scope:

- `PrivateCacheGcMiddleware.php` and `CacheInvalidateHeaderMiddleware.php`, the new helper classes, their `require_once` lines in `loader.php`, and their specs.
- `docs/agents/architecture/proxy.md`: list the new classes in the "Custom extension code" section, and extend the 300-line size ceiling (a review criterion) to `proxy/extension/lib`.

Out of scope:

- `AccessTokenCookie.php` (251 lines) and every other `lib/` file: already under the ceiling.
- An automated file-length check for the proxy (phpcs/CI): a separate concern, tracked in #80.
- Header parsing shared with `CacheControlMiddleware`/`SetClientIpMiddleware` (see Design decisions).
- Any behaviour change, however small.

### Proposal

The extracted helpers go into the existing `proxy/extension/lib/cache/` directory, namespace `Tent\Cache`. Each helper is a plain, backend-agnostic class with small public methods; no helper extends `Middleware` and no helper prints.

```php
namespace Tent\Cache;

final class CacheFolderWalker
{
    public static function entries(string $folder): Iterator;   // files and folders, recursive
    public static function folders(string $folder): Iterator;   // folders only, recursive
    public static function topFolders(string $root): array;     // direct sub-folders, unrotated
}
```

Both middlewares keep their protected seam with the same signature they have today:

```php
protected function createIterator(string $folder): Iterator
{
    return CacheFolderWalker::entries($folder);
}
```

#### Semantics

1. `CacheFolderWalker::entries()` reproduces `PrivateCacheGcMiddleware::createIterator` exactly: `RecursiveDirectoryIterator` with `FilesystemIterator::SKIP_DOTS`, a `RecursiveCallbackFilterIterator` rejecting filenames starting with `.` and rejecting links, wrapped in `RecursiveIteratorIterator` with `SELF_FIRST` and `CATCH_GET_CHILD`.
2. `CacheFolderWalker::folders()` reproduces `CacheInvalidateHeaderMiddleware::createIterator` exactly: same construction, filter order `!$entry->isLink() && $entry->isDir() && !str_starts_with($entry->getFilename(), '.')`.
3. `CacheFolderWalker::topFolders()` reproduces the listing half of `PrivateCacheGcMiddleware::topFolders` (`@scandir`, skip dot names, links and non-directories, keep `scandir` order). The rotation by the injected `random` stays in the middleware.
4. `entries()`/`folders()` throw `UnexpectedValueException` when the root cannot be opened, as today. Callers keep their existing `catch (UnexpectedValueException)` blocks unchanged.
5. Iteration order does not change: `SELF_FIRST` means a folder is yielded before its children, and the existing callers depend on that.
6. Every internal walk still goes through the middleware's `createIterator()` — never through `CacheFolderWalker` directly — so the `Vanishing*` test doubles keep intercepting it.
7. `PrivateCacheGcMiddleware` keeps `LOCK_FILE`, `FILE_PATTERN`, `DEFAULTS`, `build()`, its constructor signature, its nine properties (the five configuration values are read by reflection in `BuildTest`) and the full validation messages.
8. `CacheInvalidateHeaderMiddleware` keeps `DEFAULT_HEADER`, `PATH_PATTERN`, `READ_METHODS`, `CACHE_FOLDER`, `build()`, its constructor signature, `processRequest()` and `processResponse()`.
9. Header handling stays inside the middlewares.
10. No new configuration key is accepted and no existing key changes type, default or validation message.

#### Extraction boundaries

| Helper | Absorbs | Consumed by | How it is built |
|---|---|---|---|
| `CacheFolderWalker` | Traversal construction, the dot-entry/symlink guards, the top-folder listing | Both middlewares, through the retained `createIterator()` seam (and `topFolders()` for the GC) | Static |
| `PrivateEntryRemover` | `FILE_PATTERN` matching, metadata-before-body deletion order, both `clearstatcache` calls, `SafeRemover`/`RemovalResult` counting (`deleteExpired` + `deleteIfExpired`) | `PrivateCacheGcMiddleware` | Built per run in `collect()` from the middleware's existing `remover` and the run's cutoff; no new constructor argument |
| `GcRunBudget` | Start time, deadline and cutoff arithmetic from `clock`, `maxFiles`, `maxMilliseconds`, `maxAgeSeconds`; the visited counter and the "files or time exhausted" decision; elapsed time for the final log line | `PrivateCacheGcMiddleware` | Built per run in `collect()` from the existing properties and `clock` |
| `InvalidationPath` | `isValidPath()` validation and `isWalkable()` segment checking | `CacheInvalidateHeaderMiddleware` | Static (`isValid($path)`, `isWalkable($location, $path)`) |
| `InvalidationTargets` | The trash-folder skip, path-with-extension versus path-without-extension expansion, and the nested `GET` folder scan (`clear()` minus the `cleanPath` loop, plus `nestedCachedPaths()`) | `CacheInvalidateHeaderMiddleware` | Built with the location and an iterator factory `fn(string $root): Iterator => $this->createIterator($root)`, so the test seam keeps working |

The lock handling in the GC stays inside `collectUnderLock()`: it is four statements and one `is_link` guard, and moving it would force a new collaborator into the constructor. `run()`, with its `ob_start()`/`ob_end_clean()` pair and `fastcgi_finish_request()` call, stays in the middleware.

#### Scan boundaries

`PrivateCacheGcMiddleware` and `CacheInvalidateHeaderMiddleware` are the only classes inspected for the shared walker. `CacheControlMiddleware` (100 lines) and `SetClientIpMiddleware` (104 lines) were checked and do not participate: they share only the case-insensitive name comparison idiom, and they operate on different objects — `Response` raw `Name: value` lines versus the `ProcessingRequest` header map accessed through `removeHeader()`/`setHeader()`.

### Alternative solutions considered

| Alternative | Verdict |
|---|---|
| Extract only the walker and the entry remover | Rejected. The GC would land around 300 lines (most of the file is docblock), not decisively below, and the budget arithmetic would stay mixed into the walk loop. |
| Keep `nestedCachedPaths()` in the invalidation middleware and extract only `InvalidationPath` | Rejected. It brings the file under 300 lines, but the expansion rule (one of the four concerns named in Problem) stays in the middleware. Passing an iterator factory to `InvalidationTargets` costs one closure and keeps the seam. |
| New `lib/support/` directory for the helpers | Rejected. Every other `lib/` directory maps to one namespace (`cache/` → `Tent\Cache`, `middlewares/` → `Tent\Middlewares`), and "support" already means test-only scaffolding in `tests/support/`. All five helpers deal with the cache folder, so `lib/cache/` fits. |
| Single walker with a `bool $foldersOnly` flag | Rejected. Two factories keep the predicate difference explicit and each predicate verbatim. |
| Turning the helpers into constructor-injected collaborators | Rejected. It would change constructor signatures, which `build()` callers and the test doubles rely on. Per-run construction inside `collect()`/`clear()` keeps the signatures. |

### Design decisions

| Decision | Choice | Rationale |
|---|---|---|
| Location of extracted classes | Existing `proxy/extension/lib/cache/` | One directory per namespace, as today; avoids reusing "support", which means test scaffolding in this project. |
| Namespace | `Tent\Cache` for all five helpers | They all operate on the cache folder. Every name must be checked for collisions against the Tent image before committing and on each Tent bump, as `docs/agents/architecture/proxy.md` already requires. |
| Target file size | 300 lines, documented for `lib/` too | Same ceiling as backend, frontend and proxy tests. A review convention, not a linter rule, because `phpcs.xml` configures PSR-12 only. |
| Shared walker versus duplicated walkers | One `CacheFolderWalker` with two recursive factories plus `topFolders()` | The traversal construction is identical; only the entry predicate differs. |
| Faithful ordering of the two existing predicates | Each filter expression kept verbatim inside its factory | A rewritten but logically equivalent predicate would change which `SplFileInfo` methods run, and the specs assert behaviour on concurrent deletion. |
| `createIterator()` seam | Kept in both middlewares as a one-line delegation, and the only path any walk goes through | `VanishingGcMiddleware` and `VanishingInvalidationMiddleware` override it and call `parent::createIterator()`. |
| How helpers reach the seam | `InvalidationTargets` receives an iterator factory closure; the GC walk loop stays in `collect()` | Moving a walk into a helper without the closure would silently bypass the test doubles. |
| Helper construction | Static helpers, or per-run instances built from existing properties | No constructor signature changes; `BuildTest` reflection on the five configuration properties keeps working. |
| Header handling shared with `CacheControlMiddleware` | Not extracted | Different parsing on malformed lines (`explode(':', $line, 2)` versus `strstr($headerLine, ':', true)`); unifying them would change behaviour. |
| Lock handling | Stays in the GC | Too small to justify a collaborator; the `is_link` guard is already covered by specs. |
| Behavioural contract | No observable change | Configuration keys, defaults, validation messages, headers, log text, log level and operation order stay identical. |

#### Edge cases (pinned)

- A cache folder that disappears between listing and opening continues to be skipped silently, through `CATCH_GET_CHILD` and the existing `catch (UnexpectedValueException)` blocks.
- A symbolic link named `private_<hash>.body.dat` is still never removed, because the helpers keep the `is_link` checks.
- A lock file that is a symbolic link still aborts the run with the existing warning, and the lock file is still never created through a link.
- `maxFiles` keeps counting every visited file, including entries that do not match `FILE_PATTERN`, so the budget is consumed exactly as it is today.
- `GcRunBudget` calls the injected `clock` exactly as often and in the same order as `collect()` does today (once at start; once per yielded entry, only when `maxFiles` is not yet reached, because the `||` short-circuits; once for the final log line), so specs driving a sequenced fake clock see the same values.
- `random` is still called once in `processResponse()` for the draw and once in `topFolders` for the rotation, in that order.
- Body-only orphans, whose metadata is already gone, are still deleted by the same rule: `deleteIfExpired` on the body runs only after the metadata is confirmed absent.
- A path without extension keeps expanding to `<path>.json`, `<path>` and every nested `GET` folder, deduplicated with `array_unique`, with targets collected before any deletion starts.
- A path whose first segment is the Tent trash folder (case-insensitive) is still ignored.
- A refused path is still logged with the same `json_encode(..., JSON_INVALID_UTF8_SUBSTITUTE)` form, from the middleware.
- An invalid or missing `location` still raises `InvalidArgumentException` with the same message.

### Performance & security

- Invalidation runs synchronously before the response reaches the client, with no time budget. The extraction adds no filesystem call: `InvalidationTargets` only reorganises the existing `isWalkable` check and scan. Static helpers and one closure per call are the only additions.
- The GC is registered as a shutdown function, so any output from the helpers would be appended to the response body. The `ob_start()`/`ob_end_clean()` pair in `run()` stays exactly where it is, and no helper may print or emit a warning naming a path (the `@filemtime`/`@scandir` silencing moves with the code).
- The path-safety checks (`PATH_PATTERN`, `//`, trailing `/`, `FileUtils::hasSafeSegments`, per-segment link/dot/dir checks) move verbatim into `InvalidationPath`; none is relaxed or reordered.
- A new class name colliding with a Tent class is a fatal error on every request; the collision check below is mandatory.

### Implementation notes

- `proxy/extension/loader.php` lists classes with explicit `require_once`; there is no autoloader. Each new file in `lib/cache/` needs its own `require_once` line, placed before the middleware that uses it. Missing this entry produces a fatal "class not found" on every request.
- Before committing, check each new class name (`CacheFolderWalker`, `PrivateEntryRemover`, `GcRunBudget`, `InvalidationPath`, `InvalidationTargets`) against the classes shipped in the `darthjee/tent` image (through `docker-compose`, never on the host). Rename on a clash.
- New helper specs go to `proxy/extension/tests/cache/<Helper>Test.php`, namespace matching the existing `tests/cache/` specs. If a helper's spec outgrows 300 lines, split it into `tests/cache/<helper_snake_case>/` by behaviour, as `access_token_cookie/` does. Any new shared double goes to `tests/support/` with its `require_once` in `tests/bootstrap.php`; reuse `CacheFixtureBuilder` and the `*SafeRemover` doubles first.
- `deleteExpired` uses `clearstatcache(true, $path)` around the metadata check. Moving that logic into `PrivateEntryRemover` must keep both cache-clearing calls, or an expired-then-recreated entry can be mishandled.
- Keep the refactor in its own commit, separate from any behaviour change, as `docs/agents/contributing.md` requires. The doc update can be a separate commit in the same PR.
- After the change, the affected folder is `proxy/`, so the local checks are `docker-compose run --rm proxy_tests` and `docker-compose run --rm proxy_lint`.

### Testing

Existing specs are the behavioural safety net and must pass unmodified (see Expected). New unit specs cover each helper in isolation:

`proxy/extension/tests/cache/CacheFolderWalkerTest.php`
- `entries()` yields folders before their children, skips dot entries and skips symbolic links.
- `folders()` yields only directories and applies the link and dot filters.
- `topFolders()` lists only direct, real, non-dot sub-folders, and returns an empty list for a missing root.
- A root that cannot be opened raises `UnexpectedValueException`.
- A child removed during iteration does not abort the walk.

`proxy/extension/tests/cache/PrivateEntryRemoverTest.php`
- A `private_<64 hex>` metadata file past the cutoff is removed, and the body is removed afterwards.
- A body whose metadata still exists is left in place.
- A body-only orphan past the cutoff is removed; a fresh one is kept.
- Files not matching `FILE_PATTERN` are ignored.
- A symbolic link is never removed.
- Removal failures are not counted.

`proxy/extension/tests/cache/GcRunBudgetTest.php`
- The deadline follows `maxMilliseconds` from the injected clock.
- The cutoff follows `maxAgeSeconds` from the injected clock.
- Exhausting `maxFiles` ends the run; exhausting time ends the run.

`proxy/extension/tests/cache/InvalidationPathTest.php`
- Accepts `/orgs/1.json`, `/todo`, `/a-b_c.d~e`.
- Rejects `//`, a trailing `/`, a `.` or `..` segment, a path without a leading `/`, and `/` alone.
- `isWalkable` refuses a segment that is a link, a dot-folder or missing.

`proxy/extension/tests/cache/InvalidationTargetsTest.php`
- A path with an extension produces exactly one target.
- A path without extension produces `<path>.json`, `<path>` and each nested `GET` folder, without duplicates.
- The trash folder is skipped.
- The walk goes through the injected iterator factory.

## Benefits

- Each class has one focused responsibility, as `docs/agents/contributing.md` requires.
- The cache-folder traversal and its symlink/dot-entry guards live in one place, so a fix applies to both middlewares.
- Path validation, target expansion, entry expiry and run budgeting become unit-testable in isolation.
- Both middlewares fall under the 300-line ceiling, now documented for `proxy/extension/lib` (automation tracked in #80).
