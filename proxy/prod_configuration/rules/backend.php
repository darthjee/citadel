<?php

/**
 * Backend routing rules.
 * Forwards all .json requests to the NestJS backend.
 *
 * This rule is the opt-in API cache: Tent stores only 2xx .json responses
 * carrying the X-Cache-Allow header, which the backend sets on `public` and
 * `user-scoped` GETs through its @CachePolicy() decorator. Entries are keyed
 * per caller by the access_token cookie (and the query), or by the query alone
 * when there is no such cookie.
 *
 * X-Skip-Cache is the opt-out (skip_cache_header), checked on both the request
 * and the response. A response carrying it is never stored, even with
 * X-Cache-Allow (skip wins). A request carrying it skips the cache read and
 * write, a deliberate client bypass that can only reduce caching. Stale
 * refreshes by CacheStalenessMiddleware ignore both headers (Tent behaviour).
 *
 * Prepended middlewares, ahead of Tent's FileCacheMiddleware:
 * - AccessTokenCacheGuardMiddleware bypasses the cache, in-process, for an
 *   unusable (duplicated, malformed or expired) token;
 * - CacheInvalidateHeaderMiddleware clears, for every caller, the paths listed
 *   by X-Cache-Invalidate on a successful write, and strips that header;
 * - PrivateCacheGcMiddleware deletes old per-caller entries. On mod_php the
 *   request winning the draw (1%) waits for the run, up to maxMilliseconds.
 *
 * Paired constants (backend/src/core/cache/cache-class.ts and the access-token TTL):
 * - CacheStalenessMiddleware's maxAgeSeconds must stay in sync with the
 *   backend's PUBLIC_MAX_AGE_SECONDS; change both together.
 * - PrivateCacheGcMiddleware's maxAgeSeconds (1200) must stay greater than or
 *   equal to the backend's DEFAULT_ACCESS_TOKEN_TTL_MS /
 *   CITADEL_PLACEHOLDER_ACCESS_TOKEN_TTL_MS (15 minutes).
 *
 * Full strategy: docs/agents/architecture/caching.md
 */

use Tent\Configuration;
use Tent\Models\Rule;
use Tent\Handlers\ProxyRequestHandler;
use Tent\Models\Server;
use Tent\Models\RequestMatcher;

Configuration::buildRule([
    'handler' => [
        'type' => 'default_proxy',
        'host' => $backendHost,
        'cache' => $cacheFolder,
        'require_cache_header' => 'X-Cache-Allow',
        'skip_cache_header' => 'X-Skip-Cache',
        'request_hasher' => ['class' => 'Tent\\Cache\\AccessTokenRequestHasher']
    ],
    'matchers' => [
        ['uri' => '.json', 'type' => 'ends_with']
    ],
    'prependMiddlewares' => [
        [
            'class' => 'Tent\\Middlewares\\AccessTokenCacheGuardMiddleware'
        ],
        [
            'class'    => 'Tent\\Middlewares\\CacheInvalidateHeaderMiddleware',
            'location' => $cacheFolder
        ],
        [
            'class'           => 'Tent\\Middlewares\\PrivateCacheGcMiddleware',
            'location'        => $cacheFolder,
            'probability'     => 0.01,
            'maxAgeSeconds'   => 1200,
            'maxFiles'        => 5000,
            'maxMilliseconds' => 200
        ]
    ],
    'middlewares' => [
        [
            'class' => 'Tent\\Middlewares\\SetClientIpMiddleware'
        ],
        [
            'class'    => 'Tent\\Middlewares\\CacheCleanupMiddleware',
            'location' => $cacheFolder,
            'clear'    => ['collection', 'entity']
        ],
        [
            'class' => 'Tent\\Middlewares\\CacheStalenessMiddleware',
            'location' => $cacheFolder,
            'host' => $backendHost,
            'maxAgeSeconds' => 10
        ]
    ]
]);
