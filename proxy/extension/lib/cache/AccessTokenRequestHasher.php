<?php

namespace Tent\Cache;

use InvalidArgumentException;
use Tent\Models\RequestInterface;

/**
 * Cache-key hasher giving each caller its own cache entries.
 *
 * When {@see AccessTokenCookie} reports a valid access-token cookie, the key is
 * `private_` followed by `sha256(<token> + '|' + <query>)`. The delimiter keeps
 * the boundary between token and query unambiguous. In every other case the key
 * is Tent's default, query-only one ({@see QueryRequestHasher}), shared by all
 * callers. The raw token never appears in a key, and so never in a filename.
 *
 * A request with an unusable cookie must never be cached: that is enforced by
 * {@see \Tent\Middlewares\AccessTokenCacheGuardMiddleware}, which has to be
 * wired in `prependMiddlewares` of any handler using this hasher. This class is
 * only a key function, and never logs anything.
 *
 * The default cookie name must match the backend's `ACCESS_TOKEN_COOKIE`, and
 * the guard must be configured with the same `cookie`.
 *
 * The `private_` prefix and the delimiter are deliberately not configurable:
 * {@see \Tent\Middlewares\PrivateCacheGcMiddleware} relies on the prefix to
 * find the entries it may delete.
 *
 * ## Usage in configuration
 *
 * ```php
 * 'handler' => [
 *     'type' => 'default_proxy',
 *     'host' => 'http://backend:80',
 *     'request_hasher' => ['class' => 'Tent\\Cache\\AccessTokenRequestHasher']
 * ]
 * ```
 */
class AccessTokenRequestHasher implements RequestHasher
{
    /**
     * Prefix of every per-caller cache key.
     */
    public const KEY_PREFIX = 'private_';

    private const DELIMITER = '|';

    private AccessTokenCookie $cookie;

    private QueryRequestHasher $sharedHasher;

    /**
     * @param AccessTokenCookie|null $cookie Parser of the access-token cookie.
     */
    public function __construct(?AccessTokenCookie $cookie = null)
    {
        $this->cookie = $cookie ?? new AccessTokenCookie();
        $this->sharedHasher = new QueryRequestHasher();
    }

    /**
     * Builds the hasher from its configuration.
     *
     * @param array $params Supports 'cookie' (defaults to `access_token`).
     * @return self The constructed hasher.
     * @throws InvalidArgumentException If 'cookie' is given and is not a non-empty string.
     */
    public static function build(array $params): self
    {
        return new self(AccessTokenCookie::build($params));
    }

    /**
     * @param RequestInterface $request The request to derive the key from.
     * @return string The per-caller key for a valid access token, the shared key otherwise.
     */
    public function hash(RequestInterface $request): string
    {
        $token = $this->cookie->token($request);

        if ($token === null) {
            return $this->sharedHasher->hash($request);
        }

        return self::KEY_PREFIX . hash('sha256', $token . self::DELIMITER . $request->query());
    }
}
