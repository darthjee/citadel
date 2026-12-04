# Extract GcRunBudget and PrivateEntryRemover

Move the run-budget arithmetic and the entry-expiry rule out of `PrivateCacheGcMiddleware`, built per run inside `collect()` so no constructor changes.

## `proxy/extension/lib/cache/GcRunBudget.php`

```php
namespace Tent\Cache;

final class GcRunBudget
{
    /** Reads the clock once: the start of the run. */
    public function __construct(callable $clock, int $maxFiles, int $maxMilliseconds, int $maxAgeSeconds);

    /** Modification times strictly below this are expired: start - maxAgeSeconds. */
    public function cutoff(): float;

    /** True once maxFiles files were visited or, otherwise, the clock reached start + maxMilliseconds / 1000. */
    public function isExhausted(): bool;

    public function countVisit(): void;

    public function visited(): int;

    /** Reads the clock once: (now - start) * 1000. */
    public function elapsedMilliseconds(): float;
}
```

- `isExhausted()` must be exactly `$this->visited >= $this->maxFiles || ($this->clock)() >= $this->deadline`: the `||` short-circuit is what keeps the clock-reading count identical to today.
- Keep today's expressions verbatim: `$deadline = $startedAt + $this->maxMilliseconds / 1000;`, `$cutoff = $startedAt - $this->maxAgeSeconds;`, `(($this->clock)() - $startedAt) * 1000`.

## `proxy/extension/lib/cache/PrivateEntryRemover.php`

```php
namespace Tent\Cache;

final class PrivateEntryRemover
{
    public function __construct(SafeRemover $remover, string $filePattern, float $cutoff);

    /** @return integer Files removed for the private entry $file belongs to (0, 1 or 2). */
    public function removeExpired(SplFileInfo $file): int;
}
```

- `removeExpired()` is today's `deleteExpired()`, and a private `removeIfExpired(string $path): int` is today's `deleteIfExpired()`, moved verbatim: same `preg_match` on `$file->getFilename()`, metadata first, `clearstatcache(true, $meta)`, body only when `!file_exists($meta) && !is_link($meta)`, `clearstatcache(true, $path)`, `is_link`/`is_file` guard, `@filemtime`, `$modified === false || $modified >= $cutoff`, `RemovalResult::Removed` counting.
- The pattern is passed in by the middleware (`self::FILE_PATTERN`), so `FILE_PATTERN` stays a used constant of `PrivateCacheGcMiddleware`.

## Rewire `PrivateCacheGcMiddleware::collect()`

```php
private function collect(string $root): void
{
    $budget = new GcRunBudget($this->clock, $this->maxFiles, $this->maxMilliseconds, $this->maxAgeSeconds);
    $entries = new PrivateEntryRemover($this->remover, self::FILE_PATTERN, $budget->cutoff());
    $deleted = 0;

    foreach ($this->topFolders($root) as $folder) {
        try {
            foreach ($this->createIterator($folder) as $entry) {
                if ($budget->isExhausted()) {
                    break 2;
                }

                if ($entry->isFile()) {
                    $budget->countVisit();
                    $deleted += $entries->removeExpired($entry);
                }
            }
        } catch (UnexpectedValueException) {
            // The folder vanished before it could be opened.
            continue;
        }
    }

    Logger::debug(sprintf(
        'private cache GC done — visited: %d, deleted: %d, duration: %.1f ms',
        $budget->visited(),
        $deleted,
        $budget->elapsedMilliseconds()
    ));
}
```

- The budget is built before `topFolders()` runs, so the start-time clock reading still precedes the rotation's `random` call, as today.
- Delete `deleteExpired()` and `deleteIfExpired()` from the middleware; drop imports that become unused (`RemovalResult`, possibly `SplFileInfo`). Keep `SafeRemover` (constructor) and `AccessTokenRequestHasher` (constant).
- `run()`, `collectUnderLock()`, `processResponse()`, `build()`, the constructor, all properties and the class docblock stay as they are.
- Add `require_once` lines for `GcRunBudget.php` and `PrivateEntryRemover.php` in `loader.php`, with the other `lib/cache/` helpers, before the middlewares.

## Specs

`proxy/extension/tests/cache/GcRunBudgetTest.php` (namespace `Tent\Cache\Tests`), with a scripted fake clock:

- `cutoff()` is start minus `maxAgeSeconds`.
- `isExhausted()` turns true when the clock reaches start + `maxMilliseconds` / 1000, not before.
- `isExhausted()` turns true after `maxFiles` `countVisit()` calls, without reading the clock (assert the clock call count).
- `elapsedMilliseconds()` reports (now − start) × 1000; `visited()` counts visits.

`proxy/extension/tests/cache/PrivateEntryRemoverTest.php`, using `CacheFixtureBuilder` and the existing `RecordingSafeRemover` / `FailingSafeRemover` doubles where they fit:

- An expired `private_<64 hex>` metadata file is removed, then its body; returns 2.
- A body whose metadata still exists (fresh) is left in place.
- An expired body-only orphan is removed; a fresh one is kept.
- A file not matching the pattern (shared entry, other name) is ignored.
- A symbolic link named like a private body is never removed.
- A removal that does not return `RemovalResult::Removed` is not counted.

## Files to Change

- `proxy/extension/lib/cache/GcRunBudget.php` — new helper.
- `proxy/extension/lib/cache/PrivateEntryRemover.php` — new helper.
- `proxy/extension/lib/middlewares/PrivateCacheGcMiddleware.php` — `collect()` uses the helpers; expiry methods and unused imports removed.
- `proxy/extension/loader.php` — two `require_once` lines.
- `proxy/extension/tests/cache/GcRunBudgetTest.php` — new spec.
- `proxy/extension/tests/cache/PrivateEntryRemoverTest.php` — new spec.
