# Split the middleware tests

Move every scenario into one successor class, assertions unchanged apart from renamed helper calls.
Keep the `@SuppressWarnings(PHPMD.StaticAccess)` header on classes calling `build()`. Each file
stays within 300 lines.

`PrivateCacheGcMiddlewareTest` (27 methods, namespace `Tent\Middlewares\Tests\PrivateCacheGc`):
- `ExpiryTest`: deletes only expired private files, metadata before body, young metadata,
  metadata cannot be removed, counts only removed files.
- `SchedulingTest`: schedules only, draw, probability zero, missing cache, relative location.
- `LockTest`: lock file left alone, lock held, lock released, symlinked lock path.
- `BudgetTest`: file budget, time budget, random starting folder, wrap around.
- `SafetyTest`: symlinks, symlinked metadata, dot folders, vanishing mid-walk.
- `OutputTest`: prints nothing (both methods). `BuildTest`: the three `build()` methods.

`CacheInvalidateHeaderMiddlewareTest` (21 methods, namespace
`Tent\Middlewares\Tests\CacheInvalidateHeader`):
- `SubtreeClearingTest`: listed subtree, path with extension, cleaner paths, non-GET folders,
  every write method.
- `ResponseContractTest`: strips on ignored responses, strips every line, merges lines.
- `PathValidationTest`: unsafe path, refused path does not stop others.
- `SafetyTest`: missing folder, missing location, symlinks below, symlinked folder, dot folders,
  vanishing folder.
- `RequestHeaderTest`: client header. `LoggingTest`: duration log. `BuildTest`: the three
  `build()` methods.

## Files to Change
- `middlewares/private_cache_gc/{Expiry,Scheduling,Lock,Budget,Safety,Output,Build}Test.php` — new
- `middlewares/cache_invalidate_header/{SubtreeClearing,ResponseContract,PathValidation,Safety,RequestHeader,Logging,Build}Test.php` — new
