<?php

// Disable PHP's automatic session cache-limiter header before anything else
// runs. By default (`nocache` in the base darthjee/tent image), PHP injects
// its own `Cache-Control` header whenever a session is started, colliding
// with whatever the proxy's own middleware/backend sets and producing a
// duplicate `Cache-Control` header on the response. Disabling it here makes
// the proxy's own middleware/backend the single source of truth for
// `Cache-Control`.
session_cache_limiter('');

require_once __DIR__ . '/lib/middlewares/TestHeaderMiddleware.php';
require_once __DIR__ . '/lib/middlewares/CacheControlMiddleware.php';
require_once __DIR__ . '/lib/middlewares/SetClientIpMiddleware.php';
require_once __DIR__ . '/lib/cache/DomainHash.php';
require_once __DIR__ . '/lib/cache/AccessTokenCookie.php';
require_once __DIR__ . '/lib/cache/AccessTokenRequestHasher.php';
require_once __DIR__ . '/lib/cache/CacheFolderWalker.php';
require_once __DIR__ . '/lib/cache/GcRunBudget.php';
require_once __DIR__ . '/lib/cache/PrivateEntryRemover.php';
require_once __DIR__ . '/lib/cache/InvalidationPath.php';
require_once __DIR__ . '/lib/cache/InvalidationTargets.php';
require_once __DIR__ . '/lib/middlewares/AccessTokenCacheGuardMiddleware.php';
require_once __DIR__ . '/lib/middlewares/CacheInvalidateHeaderMiddleware.php';
require_once __DIR__ . '/lib/middlewares/PrivateCacheGcMiddleware.php';
