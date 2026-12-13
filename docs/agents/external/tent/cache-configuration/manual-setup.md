# Manual setup

## Manual `FileCacheMiddleware` setup

When using `proxy` instead of `default_proxy`, configure `FileCacheMiddleware` explicitly. A cache hit skips every request middleware listed after it, and a [`CacheStalenessMiddleware`](../middlewares/cache-staleness.md#cachestalenessmiddleware) refresh does not include their changes either, so list the ones the upstream needs, such as the `Host` header ones, **before** it:

```php
Configuration::buildRule([
    'handler' => [
        'type' => 'proxy',
        'host' => 'http://api:3000'
    ],
    'matchers' => [
        ['method' => 'GET', 'uri' => '/api/', 'type' => 'begins_with']
    ],
    'middlewares' => [
        // Fix the Host header for the backend
        [
            'class' => 'Tent\Middlewares\RenameHeaderMiddleware',
            'from'  => 'Host',
            'to'    => 'X-Forwarded-Host'
        ],
        [
            'class'   => 'Tent\Middlewares\SetHeadersMiddleware',
            'headers' => ['Host' => 'api']
        ],
        // Then cache — short-circuits on hit, skipping the backend entirely
        [
            'class'                 => 'Tent\Middlewares\FileCacheMiddleware',
            'location'              => './cache',
            'require_cache_header'  => 'X-Cache-Allow',
            'matchers' => [
                [
                    'class'     => 'Tent\Matchers\StatusCodeMatcher',
                    'httpCodes' => ['2xx']
                ],
                [
                    'class'          => 'Tent\Matchers\RequestMethodMatcher',
                    'requestMethods' => ['GET']
                ]
            ]
        ]
    ]
]);
```

## Custom cache hash generator

By default, the cache key for a request is a SHA-256 hash of its query string only (`Tent\Cache\QueryRequestHasher`). Pass a `request_hasher` option (a `class` key, following the same pattern as matchers) to derive the cache key from other request data instead — for example, to key cached responses per authenticated caller via a request header:

> **Tip**: To keep noisy or irrelevant query parameters (e.g. tracking params) out of the cache key entirely, configure `filter_query_params` on `default_proxy` — see [`FilterQueryParamsMiddleware`](../middlewares/request-rewriting.md#filterqueryparamsmiddleware). It runs before `FileCacheMiddleware`, so the hash reflects the already-filtered query string.

```php
Configuration::buildRule([
    'handler' => [
        'type'           => 'default_proxy',
        'host'           => 'http://api:3000',
        'request_hasher' => [
            'class'      => 'Tent\Cache\HeaderAwareRequestHasher',
            'headerName' => 'X-Tenant-Id'
        ]
    ],
    'matchers' => [
        ['method' => 'GET', 'uri' => '/api/', 'type' => 'begins_with']
    ]
]);
```

The same option is available on a manual `FileCacheMiddleware` entry:

```php
[
    'class'          => 'Tent\Middlewares\FileCacheMiddleware',
    'location'       => './cache',
    'request_hasher' => [
        'class'      => 'Tent\Cache\HeaderAwareRequestHasher',
        'headerName' => 'X-Tenant-Id'
    ]
]
```

See [Creating Request Hashers](../creating-request-hashers.md) for the full `RequestHasher` interface, security guidance, and a complete custom-hasher example.

[← Back to Cache Configuration](../cache-configuration.md)
