# Verify size, names and the full suite

Run every check through docker-compose / docker, never PHP on the host.

1. Full suite: `docker-compose run --rm proxy_tests` — green, with the existing `tests/middlewares/private_cache_gc/*`, `tests/middlewares/cache_invalidate_header/*` and `tests/support/*` untouched (`git diff --stat origin/main -- proxy/extension/tests` shows only new files under `tests/cache/`).
2. Style: `docker-compose run --rm proxy_lint` — no PSR-12 violation.
3. Size: `wc -l proxy/extension/lib/middlewares/PrivateCacheGcMiddleware.php proxy/extension/lib/middlewares/CacheInvalidateHeaderMiddleware.php proxy/extension/lib/cache/*.php` — both middlewares at 260 lines or fewer, every new file and every new spec under 300.
4. Name collisions against Tent 1.4.0: `docker run --rm darthjee/tent:1.4.0 sh -c 'grep -rlE "(class|interface|trait|enum) (CacheFolderWalker|GcRunBudget|PrivateEntryRemover|InvalidationPath|InvalidationTargets)\b" /var/www/html --include=*.php --exclude-dir=extension'` prints nothing. Rename and re-run steps 1–3 on a hit.
5. Loader: every new `lib/cache/*.php` file has exactly one `require_once` in `proxy/extension/loader.php`, before the middlewares.

## Files to Change

- None (verification only); fix whatever file a failing check points to.
