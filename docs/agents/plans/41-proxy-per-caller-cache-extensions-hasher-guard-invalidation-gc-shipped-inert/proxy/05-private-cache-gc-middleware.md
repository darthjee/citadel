# Probabilistic private-cache GC

Create `Tent\Middlewares\PrivateCacheGcMiddleware extends Middleware` (issue: Expected Behavior #4,
Edge cases #11–#13, Interaction #6, Performance #3, Configuration surface).

- `processResponse`: draw from the injected random source. When `draw < probability`, register a
  shutdown function that does the following:
  1. Call `fastcgi_finish_request()` when it exists. It is safe if the staleness refresher already
     called it. On the shipped mod_php image it does not exist, so the client waits for this run
     (issue: Edge cases #13).
  2. Take a non-blocking `flock` on `<location>/.private_cache_gc.lock`, which is a class constant.
     If the lock is not acquired, skip this run.
  3. Starting from a random top-level folder of `<location>` (wrapping around), walk files without
     following symlinks. Stop at `maxFiles` visited or `maxMilliseconds` elapsed, both measured with
     the injected clock.
     - Skip `.tent-trash` (`Tent\Content\CacheTrash::NAME`) and every other dot-entry, both as a
       starting folder and during the walk. Use a `RecursiveCallbackFilterIterator`, so they are
       never descended into.
     - A folder vanishing mid-walk (`UnexpectedValueException`) ends that branch silently.
  4. Only files matching `^private_[0-9a-f]{64}\.(body\.dat|meta\.json)$` whose mtime is older than
     `maxAgeSeconds` are candidates. Delete the meta file before the body, through Tent's
     `Tent\Utils\SafeRemover::removeFile()`. Count only `RemovalResult::Removed`. Tent's own
     `warn` on a real failure may name the file; this is accepted (issue: Edge cases #11).
  5. Leave empty folders. Never touch shared entries, young files or the lock file.
  6. Log counts (visited and deleted) and the duration only, never filenames.
  7. Never print anything: output from a shutdown function is appended to the response body. Wrap
     the run in `try`/`catch (\Throwable)` and log the failure class only.

  Return the response unchanged.
- `probability: 0` never registers anything.
- Constructor-injected: the random source, the clock, a "scheduler" (defaulting to
  `register_shutdown_function`), so tests can run the job synchronously, and an optional
  `SafeRemover` (defaulting to `new SafeRemover()`).
- `static build(array $attributes)`. Each invalid value throws `InvalidArgumentException`.

  | Option | Default | Valid values |
  |---|---|---|
  | `location` | — (required) | non-empty |
  | `probability` | `0.01` | 0–1 |
  | `maxAgeSeconds` | `1200` | > 0 |
  | `maxFiles` | `5000` | > 0 |
  | `maxMilliseconds` | `200` | > 0 |

- The docblock notes:
  - keep `maxAgeSeconds` ≥ `CITADEL_PLACEHOLDER_ACCESS_TOKEN_TTL_MS`;
  - on mod_php (the shipped `darthjee/tent` image) the client of a request that wins the draw waits
    for the run, up to `maxMilliseconds`; under PHP-FPM it runs after the response is flushed.

Tests (`tests/middlewares/PrivateCacheGcMiddlewareTest.php`):

- deletes only old `private_*` body and meta files;
- leaves shared entries, young private files and the lock file alone;
- does nothing when the draw misses;
- `probability: 0` never schedules;
- a run skips while the lock is held by another handle;
- stops at the `maxFiles` and `maxMilliseconds` budgets (fake clock);
- never follows symlinks;
- never enters `.tent-trash` (old `private_*` files placed there survive) or another dot-folder;
- tolerates files and folders vanishing mid-walk, with no warning;
- prints nothing (assert with `expectOutputString('')`), even when the run throws;
- emits no log line containing `private_` or a token;
- `build()` defaults and each invalid value.

## Files to Change
- `proxy/extension/lib/middlewares/PrivateCacheGcMiddleware.php` — new middleware.
- `proxy/extension/tests/middlewares/PrivateCacheGcMiddlewareTest.php` — new tests.
