# Cache Configuration

How the `default_proxy` file cache is enabled, disabled, customized and bypassed, which requests it refuses to cache because of their path, how it decides which responses and headers are stored, and how to set up `FileCacheMiddleware` by hand when using the low-level `proxy` handler.

## Parts

- **[Basic settings](cache-configuration/basic-settings.md)** — cache enabled by default, disabling it, a custom cache location and cacheable codes, and bypassing it with a request header (`skip_cache_header`).
- **[Bypass cache from a middleware](cache-configuration/bypass-from-middleware.md)** — calling `skipCache()` from a custom middleware, why it must be declared in `prependMiddlewares`, and the load-amplification warning.
- **[Path limits](cache-configuration/path-limits.md)** — path safety (dot segments, NUL bytes, the symbolic-link trust boundary) and path length limits under which a request is proxied but never cached.
- **[Storage filters](cache-configuration/storage-filters.md)** — gating cache writes on a response header (`require_cache_header`) and filtering which headers are stored (default exclusions, `additional_excluded_headers`, allow mode).
- **[Manual setup](cache-configuration/manual-setup.md)** — configuring `FileCacheMiddleware` explicitly with the `proxy` handler, and a custom cache hash generator (`request_hasher`).

[← Back to How to Use darthjee/tent](../how-to-use-tent.md)
