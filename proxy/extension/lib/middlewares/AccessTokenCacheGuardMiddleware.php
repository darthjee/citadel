<?php

namespace Tent\Middlewares;

use InvalidArgumentException;
use Tent\Cache\AccessTokenCookie;
use Tent\Models\ProcessingRequest;

/**
 * Keeps requests with an unusable access-token cookie out of the cache.
 *
 * When {@see AccessTokenCookie} reports the cookie as unusable (duplicated,
 * malformed, expired or undecodable), the request is flagged with
 * {@see ProcessingRequest::skipCache()}, so it gets no cache read nor write and
 * never falls back to the shared key. Requests with a valid token, or with no
 * access-token cookie at all, are left alone.
 *
 * The flag is proxy-internal and one-way: no header is added, removed or
 * rewritten, so a client can neither see the decision nor influence it. A
 * client-sent `X-Skip-Cache` is not handled here: Tent only honours it on a
 * rule configuring `skip_cache_header`, which the citadel backend rule does
 * not, so there it does not bypass the cache. Responses pass through
 * unchanged, and nothing is ever logged.
 *
 * Requires Tent 1.3.0 or later (`skipCache()`).
 *
 * It must be wired in `prependMiddlewares`, so that it runs before
 * `FileCacheMiddleware` reads the cache.
 *
 * The default cookie name must match the backend's `ACCESS_TOKEN_COOKIE`, and
 * {@see \Tent\Cache\AccessTokenRequestHasher} must be configured with the same
 * `cookie`.
 *
 * ## Usage in configuration
 *
 * ```php
 * 'prependMiddlewares' => [
 *     ['class' => 'Tent\\Middlewares\\AccessTokenCacheGuardMiddleware']
 * ]
 * ```
 */
class AccessTokenCacheGuardMiddleware extends Middleware
{
    private AccessTokenCookie $cookie;

    /**
     * @param AccessTokenCookie|null $cookie Parser of the access-token cookie.
     */
    public function __construct(?AccessTokenCookie $cookie = null)
    {
        $this->cookie = $cookie ?? new AccessTokenCookie();
    }

    /**
     * Builds the middleware from its configuration.
     *
     * @param array $attributes Supports 'cookie' (defaults to `access_token`).
     * @return self The constructed middleware.
     * @throws InvalidArgumentException If 'cookie' is given and is not a non-empty string.
     */
    public static function build(array $attributes): self
    {
        return new self(AccessTokenCookie::build($attributes));
    }

    /**
     * Skips the cache when the access-token cookie is unusable.
     *
     * @param ProcessingRequest $request The incoming request.
     * @return ProcessingRequest The same request, headers untouched.
     */
    public function processRequest(ProcessingRequest $request): ProcessingRequest
    {
        if ($this->cookie->state($request) === AccessTokenCookie::UNUSABLE) {
            $request->skipCache();
        }

        return $request;
    }
}
