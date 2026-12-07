# Redirect

## `RedirectMiddleware`

Rewrites the request path with a regex replacement and returns a `302` response immediately.

```php
[
    'class' => 'Tent\Middlewares\RedirectMiddleware',
    'pattern' => '/^\/old\/(.*)$/',
    'replacement' => '/new/$1'
]
```

If the regex matches, the middleware sets a `Location` header and short-circuits handler execution.

[← Back to Middlewares](../middlewares.md)
