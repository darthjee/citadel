# Reference

Quick-reference tables for the `darthjee/tent` image and its configuration, followed by links to one page per long topic.

## Container paths

| Path inside container          | Purpose                                      |
|--------------------------------|----------------------------------------------|
| `/var/www/html/configuration/` | PHP rule files (mount your config here)      |
| `/var/www/html/static/`        | Static files served by `StaticFileHandler`   |
| `./cache` (default, relative)  | File cache written by `FileCacheMiddleware`  |
| `/etc/apache2/tent.d/`         | Apache overrides (`*.conf`; mount a file or a directory), for example for the [access log](./reference/access-log.md), the [PHP log level](./reference/php-error-output.md#overriding-the-defaults) and the [server identity](./reference/server-identity.md). Loads last in `conf-enabled`, so it wins over `TENT_ACCESS_LOG_FORMAT`, the image's other Apache settings and the distribution's `conf-enabled` settings |
| `/usr/local/etc/php/conf.d/tent.ini` | Production PHP settings shipped by the `darthjee/tent` image. Do not mount over it; add a [`zz-*.ini` file](./reference/php-error-output.md#overriding-the-defaults) |
| `/etc/apache2/conf-enabled/00-tent-0-php-log-level.conf` | Log level shipped by the `darthjee/tent` image (`LogLevel warn php:info`). Override it through `/etc/apache2/tent.d/` |
| `/etc/apache2/conf-enabled/zz-tent-0-server-identity.conf` | [Server identity](./reference/server-identity.md) shipped by the `darthjee/tent` image (`ServerTokens Prod`, `ServerSignature Off`). Override it through `/etc/apache2/tent.d/` |

## Handlers

| `type`          | Class                          | What it does |
|-----------------|--------------------------------|--------------|
| `default_proxy` | `DefaultProxyRequestHandler`   | Proxy with automatic Host header fix and file cache |
| `proxy`         | `ProxyRequestHandler`          | Bare proxy — no default middlewares |
| `static`        | `StaticFileHandler`            | Serve files from a local directory |

## Middlewares

| Class                                   | What it does |
|-----------------------------------------|--------------|
| `Tent\Middlewares\FileCacheMiddleware`   | Cache upstream responses to disk; serve on subsequent requests |
| `Tent\Middlewares\CacheCleanupMiddleware` | Delete stale cache directories on `POST`/`PATCH`/`PUT`/`DELETE` |
| `Tent\Middlewares\FilterQueryParamsMiddleware` | Allow-list or deny-list query parameters before forwarding |
| `Tent\Middlewares\SetHeadersMiddleware` | Set or override request headers before forwarding |
| `Tent\Middlewares\RenameHeaderMiddleware` | Move a header value to a different header name |
| `Tent\Middlewares\SetPathMiddleware`    | Rewrite the request path before the handler runs |
| `Tent\Middlewares\RedirectMiddleware`   | Rewrite path using regex and return a 302 response |

## Cache matchers

| Class                              | What it does |
|------------------------------------|--------------|
| `Tent\Matchers\StatusCodeMatcher`  | Cache only responses matching specified status codes or patterns (`'2xx'`, `200`, `301`) |
| `Tent\Matchers\RequestMethodMatcher` | Cache only requests with specified HTTP methods (`GET`, `HEAD`) |

## Rule matchers

| `type`        | Behavior                                        |
|---------------|-------------------------------------------------|
| `exact`       | Match URI exactly                               |
| `begins_with` | Match URI prefix                                |
| `ends_with`   | Match URI suffix                                |
| `regex`       | Match URI with regular expression pattern       |

## Topics

- [Access log](./reference/access-log.md) — `TENT_ACCESS_LOG_FORMAT` presets, the safe format, drop-in overrides and what can still be logged.
- [Server identity](./reference/server-identity.md) — the `Server` header and `X-Powered-By` defaults, how to restore the version details, upstream headers.
- [Stray output (output guard)](./reference/output-guard.md) — `TENT_OUTPUT_GUARD`, log lines, headers already sent, failed requests and what the guard does not cover.
- [PHP error output](./reference/php-error-output.md) — where diagnostics go, overriding the defaults, log access and rotation, source-tarball deployments.
- [Upgrade notes](./reference/upgrade-notes.md) — what changes, and how to restore previous behavior, when you upgrade.

[← Back to How to Use darthjee/tent](../how-to-use-tent.md)
