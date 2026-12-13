# Middlewares

Middlewares sit between the incoming request and the handler. Each middleware can:

- **Modify the request** before it reaches the handler (change headers, rewrite paths, serve from cache).
- **Modify the response** before it is sent to the client (add headers, cache to disk).

Middlewares are applied in the order they appear in the configuration array.

## Parts

- **[File cache](middlewares/file-cache.md)** — `FileCacheMiddleware`: cache matchers, evicting error responses (`evictOn`), the cache file structure and the `.tent-trash` folder.
- **[Cache staleness](middlewares/cache-staleness.md)** — `CacheStalenessMiddleware`: options, when a refresh happens, failed refreshes, header filtering and the limitations of the refresh.
- **[Cache cleanup](middlewares/cache-cleanup.md)** — `CacheCleanupMiddleware`: deleting stale cache directories on writes, atomic invalidation and path safety.
- **[Request rewriting](middlewares/request-rewriting.md)** — `FilterQueryParamsMiddleware`, `SetHeadersMiddleware`, `RenameHeaderMiddleware` and `SetPathMiddleware`: changing the query string, headers and path before the handler runs.
- **[Redirect](middlewares/redirect.md)** — `RedirectMiddleware`: regex path rewrite answered with a `302`.

[← Back to How to Use darthjee/tent](../how-to-use-tent.md)
