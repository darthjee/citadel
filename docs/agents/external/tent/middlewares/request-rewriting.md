# Request rewriting

## `FilterQueryParamsMiddleware`

Filters the request's query string against a configured list of parameter names, before it reaches the handler.

```php
[
    'class'  => 'Tent\Middlewares\FilterQueryParamsMiddleware',
    'params' => ['id', 'page'],
    'mode'   => 'allow' // optional, defaults to 'allow'
]
```

- **`params`** (optional) — top-level query parameter names to allow/deny. Defaults to `[]`.
- **`mode`** (optional) — `'allow'` (default) keeps only the listed `params`; `'deny'` removes the listed `params` and keeps everything else. Any other value throws `\InvalidArgumentException`.

Only top-level parameter names are matched — listing `a` matches both `a[]=1` (array-style) and `a[b]=1` (nested-key style). Parameters not present in the query string have no effect, and a request with no query string is left unchanged.

Place it **before** `FileCacheMiddleware` so the cache key (derived by `QueryRequestHasher`) reflects the already-filtered query string. `default_proxy`'s `filter_query_params` option does this automatically — see [Request Handlers](../request-handlers.md#default_proxy--recommended-proxy-handler).

---

## `SetHeadersMiddleware`

Injects or overrides request headers before the request is forwarded to the backend.

```php
[
    'class' => 'Tent\Middlewares\SetHeadersMiddleware',
    'headers' => [
        'Host'            => 'backend.internal',
        'X-Custom-Header' => 'value'
    ]
]
```

Common uses: setting `Host`, injecting auth tokens, adding routing headers.

---

## `RenameHeaderMiddleware`

Copies the value of one request header to a new name and removes the original.

```php
[
    'class' => 'Tent\Middlewares\RenameHeaderMiddleware',
    'from'  => 'Host',
    'to'    => 'X-Forwarded-Host'
]
```

This is typically paired with `SetHeadersMiddleware`: first preserve the original header, then overwrite it with the correct upstream value. `default_proxy` does this pair automatically.

---

## `SetPathMiddleware`

Rewrites the request path before it reaches the handler.

```php
[
    'class' => 'Tent\Middlewares\SetPathMiddleware',
    'path' => '/index.html'
]
```

Primarily used with `StaticFileHandler` to map `/` to `/index.html` for single-page applications.

[← Back to Middlewares](../middlewares.md)
