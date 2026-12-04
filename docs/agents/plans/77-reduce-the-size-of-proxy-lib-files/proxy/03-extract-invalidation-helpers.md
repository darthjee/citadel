# Extract InvalidationPath and InvalidationTargets

Move path validation and target expansion out of `CacheInvalidateHeaderMiddleware`, keeping header handling, logging and the `cleanPath` calls in the middleware.

## `proxy/extension/lib/cache/InvalidationPath.php`

```php
namespace Tent\Cache;

final class InvalidationPath
{
    /** Today's isValidPath(), with the pattern passed by the middleware. */
    public static function isValid(string $path, string $pattern): bool;

    /** Today's isWalkable(): every segment below $location is a real, non-link, non-dot folder. */
    public static function isWalkable(string $location, string $path): bool;
}
```

- `isValid()` is verbatim: `preg_match($pattern, $path) === 1 && !str_contains($path, '//') && !str_ends_with($path, '/') && FileUtils::hasSafeSegments($path)`.
- `isWalkable()` is verbatim, starting from `$folder = $location`.
- `PATH_PATTERN` stays a used constant of the middleware: `InvalidationPath::isValid($path, self::PATH_PATTERN)`.

## `proxy/extension/lib/cache/InvalidationTargets.php`

```php
namespace Tent\Cache;

final class InvalidationTargets
{
    /**
     * @param string  $location     Cache location, without trailing slash.
     * @param string  $cacheFolder  Name of the method folder to look for (`GET`).
     * @param Closure $walk         fn(string $root): Iterator — the middleware's createIterator().
     */
    public function __construct(string $location, string $cacheFolder, Closure $walk);

    /** @return string[] The request paths to clear for a valid path; [] for the trash folder. */
    public function forPath(string $path): array;
}
```

- `forPath()` is today's `clear()` minus the `cleanPath` loop: the `strcasecmp(explode('/', $path)[1], CacheTrash::NAME) === 0` early return (now returning `[]`), `$targets = [$path]`, and for a path without extension `array_unique([$path . '.json', $path, ...$this->nestedCachedPaths($path)])`, keeping the "collected before clearing" comment.
- A private `nestedCachedPaths()` is today's, verbatim, except that it calls `InvalidationPath::isWalkable($this->location, $path)` and iterates `($this->walk)($this->location . $path)`, with the same `catch (UnexpectedValueException)`.

## Rewire `CacheInvalidateHeaderMiddleware`

- In `invalidate()`, build once per call: `$targets = new InvalidationTargets($this->location, self::CACHE_FOLDER, fn(string $root): Iterator => $this->createIterator($root));`. The closure is what keeps `VanishingInvalidationMiddleware` in the loop; never pass `CacheFolderWalker::folders(...)` directly.
- Replace `$this->isValidPath($path)` with `InvalidationPath::isValid($path, self::PATH_PATTERN)`; the refusal warning and its `json_encode(..., JSON_INVALID_UTF8_SUBSTITUTE)` stay in the middleware.
- `clear($path)` becomes `foreach ($targets->forPath($path) as $target) { $this->cleaner->cleanPath($target); }` (pass `$targets` in). `$cleared++` keeps counting a trash path, exactly as today.
- Delete `isValidPath()`, `nestedCachedPaths()` and `isWalkable()`; drop unused imports (`CacheTrash`, `FileUtils`, `UnexpectedValueException` if no longer used).
- `processRequest()`, `processResponse()`, `build()`, the constructor, constants, properties and class docblock stay unchanged.
- Add `require_once` lines for `InvalidationPath.php` and `InvalidationTargets.php` (in that order) in `loader.php`, before the middlewares.

## Specs

`proxy/extension/tests/cache/InvalidationPathTest.php` (namespace `Tent\Cache\Tests`; reuse `Tent\Tests\Support\CacheInvalidationPathCases` providers if they fit):

- `isValid()` accepts `/orgs/1.json`, `/todo`, `/a-b_c.d~e`.
- `isValid()` rejects `//x`, `/x/`, `/./x`, `/x/..`, `x` (no leading `/`) and `/` alone.
- `isWalkable()` is true for nested real folders, false when a segment is missing, a symbolic link or a dot-folder.

`proxy/extension/tests/cache/InvalidationTargetsTest.php`, on a fixture cache tree:

- A path with an extension yields exactly `[$path]`, without walking (factory not called).
- A path without extension yields `<path>.json`, `<path>` and every nested folder holding a `GET` folder, without duplicates.
- A path whose first segment is the trash folder (any case) yields `[]`.
- A non-walkable path yields only `<path>.json` and `<path>`.
- The walk goes through the injected factory (a recording closure sees the root).
- A root that vanished (factory throws `UnexpectedValueException`) yields only `<path>.json` and `<path>`.

## Files to Change

- `proxy/extension/lib/cache/InvalidationPath.php` — new helper.
- `proxy/extension/lib/cache/InvalidationTargets.php` — new helper.
- `proxy/extension/lib/middlewares/CacheInvalidateHeaderMiddleware.php` — `invalidate()`/`clear()` use the helpers; moved methods and unused imports removed.
- `proxy/extension/loader.php` — two `require_once` lines.
- `proxy/extension/tests/cache/InvalidationPathTest.php` — new spec.
- `proxy/extension/tests/cache/InvalidationTargetsTest.php` — new spec.
