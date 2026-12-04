# Extract CacheFolderWalker

Create `proxy/extension/lib/cache/CacheFolderWalker.php`, a `final` class in namespace `Tent\Cache` with three static methods, and make both middlewares delegate to it.

```php
namespace Tent\Cache;

final class CacheFolderWalker
{
    /** Files and folders below $folder, parents first; dot entries and links skipped. */
    public static function entries(string $folder): Iterator;

    /** Folders only below $root, parents first; dot-folders and links skipped. */
    public static function folders(string $root): Iterator;

    /** @return string[] Direct, real, non-dot sub-folders of $root, in scandir order. */
    public static function topFolders(string $root): array;
}
```

- `entries()`: the exact body of today's `PrivateCacheGcMiddleware::createIterator()` — `RecursiveDirectoryIterator($folder, FilesystemIterator::SKIP_DOTS)`, filter `!str_starts_with($entry->getFilename(), '.') && !$entry->isLink()`, `RecursiveIteratorIterator::SELF_FIRST`, `RecursiveIteratorIterator::CATCH_GET_CHILD`.
- `folders()`: the exact body of today's `CacheInvalidateHeaderMiddleware::createIterator()` — filter `!$entry->isLink() && $entry->isDir() && !str_starts_with($entry->getFilename(), '.')`.
- Both may share one private static builder taking the predicate (`Closure`), as long as each predicate stays verbatim in its public method.
- `topFolders()`: the listing loop of today's `PrivateCacheGcMiddleware::topFolders()` (`@scandir($root) ?: []`, keep `!str_starts_with($name, '.') && !is_link($folder) && is_dir($folder)`), without the rotation.
- Both iterators still throw `UnexpectedValueException` when the root cannot be opened; document it with `@throws`.

Rewire the middlewares:

- `PrivateCacheGcMiddleware::createIterator(string $folder): Iterator` becomes `return CacheFolderWalker::entries($folder);` (keep its docblock, it is the test seam).
- `PrivateCacheGcMiddleware::topFolders()` keeps its name and the rotation: `$folders = CacheFolderWalker::topFolders($root);` then the same `$offset = (int) (($this->random)() * count($folders));` and `array_merge(array_slice(...), array_slice(...))`.
- `CacheInvalidateHeaderMiddleware::createIterator(string $root): Iterator` becomes `return CacheFolderWalker::folders($root);`.
- Remove the now-unused `use` imports (`FilesystemIterator`, `RecursiveCallbackFilterIterator`, `RecursiveDirectoryIterator`, `RecursiveIteratorIterator`) from both middlewares; keep `Iterator`, `SplFileInfo` and `UnexpectedValueException` where still used.
- Add `require_once __DIR__ . '/lib/cache/CacheFolderWalker.php';` to `proxy/extension/loader.php` after the existing `lib/cache/` lines and before the middlewares that use it.

Spec `proxy/extension/tests/cache/CacheFolderWalkerTest.php` (namespace `Tent\Cache\Tests`, `PHPUnit\Framework\TestCase`, fixtures through `Tent\Tests\Support\CacheFixtureBuilder` or a temp dir removed in `tearDown`):

- `entries()` yields a folder before its children, lists files too, skips dot entries and does not enter or list symbolic links (file link and folder link).
- `folders()` yields only directories, skips dot-folders and folder links.
- `topFolders()` returns only direct real non-dot folders (not files, not links), and `[]` for a missing root.
- `entries()`/`folders()` on a missing root throw `UnexpectedValueException`.
- A child folder removed after it is listed (during iteration) does not abort the walk.

## Files to Change

- `proxy/extension/lib/cache/CacheFolderWalker.php` — new helper.
- `proxy/extension/lib/middlewares/PrivateCacheGcMiddleware.php` — `createIterator()` and `topFolders()` delegate; unused imports removed.
- `proxy/extension/lib/middlewares/CacheInvalidateHeaderMiddleware.php` — `createIterator()` delegates; unused imports removed.
- `proxy/extension/loader.php` — `require_once` for the walker.
- `proxy/extension/tests/cache/CacheFolderWalkerTest.php` — new spec.
