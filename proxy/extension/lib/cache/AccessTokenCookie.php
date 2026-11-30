<?php

namespace Tent\Cache;

use InvalidArgumentException;
use stdClass;
use Tent\Models\RequestInterface;
use WeakMap;

/**
 * The single parser of the caller's access-token cookie, shared by
 * {@see AccessTokenRequestHasher} (which keys the cache on the token) and
 * {@see \Tent\Middlewares\AccessTokenCacheGuardMiddleware} (which skips the
 * cache), so the two can never disagree about a request.
 *
 * Each request has exactly one outcome. Expiration is judged at the time a
 * request is first evaluated, by whichever instance asks first, so a token
 * expiring mid-request cannot make the guard and the hasher disagree:
 *
 * - {@see self::ABSENT}: no cookie with the configured name is mentioned;
 * - {@see self::VALID}: exactly one well-formed value, holding a JWT whose
 *   payload decodes and whose `exp` is in the future;
 * - {@see self::UNUSABLE}: anything else. Such a request must never be cached.
 *
 * The cookie name is matched exactly and case-sensitively: `my_access_token`
 * and `access_token_v2` never match `access_token`. The value is used raw,
 * with no URL-decoding and no unquoting.
 *
 * A request carrying more than one `Cookie` header is unusable. Under mod_php
 * (the shipped image) Apache merges repeated `Cookie` headers into a single
 * `, `-separated value, so a header that mentions the cookie and contains `, `
 * (or that has a comma around the cookie) is unusable too.
 *
 * The JWT signature is deliberately not checked: the exact token string is the
 * cache key, so a forged token only ever reaches its own key.
 *
 * This class never logs anything.
 *
 * The default cookie name must match the backend's `ACCESS_TOKEN_COOKIE`.
 */
class AccessTokenCookie
{
    public const DEFAULT_COOKIE_NAME = 'access_token';

    public const ABSENT = 'ABSENT';
    public const VALID = 'VALID';
    public const UNUSABLE = 'UNUSABLE';

    private const HEADER_NAME = 'cookie';

    /**
     * @var WeakMap|null Time each request was first evaluated at, shared by every instance.
     */
    private static ?WeakMap $evaluationTimes = null;

    private string $cookieName;

    /**
     * @var callable Returns the current Unix time.
     */
    private $clock;

    /**
     * @param string        $cookieName Name of the cookie holding the access token.
     * @param callable|null $clock      Returns the current Unix time; defaults to `time()`.
     * @throws InvalidArgumentException If the cookie name is empty.
     */
    public function __construct(string $cookieName = self::DEFAULT_COOKIE_NAME, ?callable $clock = null)
    {
        if ($cookieName === '') {
            throw new InvalidArgumentException('cookie must be a non-empty string');
        }

        $this->cookieName = $cookieName;
        $this->clock = $clock ?? static fn(): int => time();
    }

    /**
     * Builds a parser from the attributes of a hasher or middleware
     * configuration.
     *
     * @param array $attributes Supports 'cookie' (defaults to `access_token`).
     * @return self The constructed parser.
     * @throws InvalidArgumentException If 'cookie' is given and is not a non-empty string.
     */
    public static function build(array $attributes): self
    {
        $cookieName = array_key_exists('cookie', $attributes)
            ? $attributes['cookie']
            : self::DEFAULT_COOKIE_NAME;

        if (!is_string($cookieName)) {
            throw new InvalidArgumentException('cookie must be a non-empty string');
        }

        return new self($cookieName);
    }

    /**
     * @param RequestInterface $request The request to inspect.
     * @return string One of {@see self::ABSENT}, {@see self::VALID} or {@see self::UNUSABLE}.
     */
    public function state(RequestInterface $request): string
    {
        return $this->parse($request)[0];
    }

    /**
     * @param RequestInterface $request The request to inspect.
     * @return string|null The raw cookie value when the state is {@see self::VALID}, null otherwise.
     */
    public function token(RequestInterface $request): ?string
    {
        return $this->parse($request)[1];
    }

    /**
     * @param RequestInterface $request The request to inspect.
     * @return array{0: string, 1: string|null} The state and, when valid, the token.
     */
    private function parse(RequestInterface $request): array
    {
        $headers = $this->cookieHeaders($request);

        if (count($headers) > 1) {
            return [self::UNUSABLE, null];
        }

        $header = $headers[0] ?? '';
        $mentions = $this->countMentions($header);

        if ($mentions === 0) {
            return [self::ABSENT, null];
        }

        if ($mentions > 1 || str_contains($header, ', ')) {
            return [self::UNUSABLE, null];
        }

        $token = $this->wellFormedValue($header);

        if ($token === null || !$this->isUnexpiredJwt($token, $this->evaluationTime($request))) {
            return [self::UNUSABLE, null];
        }

        return [self::VALID, $token];
    }

    /**
     * @return int|float The time the request was first evaluated at.
     */
    private function evaluationTime(RequestInterface $request): int|float
    {
        self::$evaluationTimes ??= new WeakMap();

        return self::$evaluationTimes[$request] ??= ($this->clock)();
    }

    /**
     * @param RequestInterface $request The request to inspect.
     * @return string[] The value of every `Cookie` header, matched case-insensitively.
     */
    private function cookieHeaders(RequestInterface $request): array
    {
        $values = [];

        foreach ($request->headers() as $name => $value) {
            if (strcasecmp((string) $name, self::HEADER_NAME) === 0) {
                $values[] = (string) $value;
            }
        }

        return $values;
    }

    /**
     * Counts how often the cookie is named, however badly formed: commas count
     * as separators here, and whitespace around the name is ignored.
     */
    private function countMentions(string $header): int
    {
        $mentions = 0;

        foreach (preg_split('/[;,]/', $header) as $segment) {
            if (trim(explode('=', $segment, 2)[0]) === $this->cookieName) {
                $mentions++;
            }
        }

        return $mentions;
    }

    /**
     * Returns the value of the `name=value` pair carrying exactly the cookie
     * name, or null when there is no such pair or its value is empty or holds
     * whitespace, commas, pipes or control characters. The pipe is the
     * delimiter {@see AccessTokenRequestHasher} puts between token and query.
     */
    private function wellFormedValue(string $header): ?string
    {
        foreach (explode(';', $header) as $pair) {
            $parts = explode('=', trim($pair), 2);

            if ($parts[0] === $this->cookieName) {
                $value = $parts[1] ?? '';

                return preg_match('/\A[^\x00-\x20,|\x7F]+\z/', $value) === 1 ? $value : null;
            }
        }

        return null;
    }

    /**
     * Whether the token has three segments, a decodable payload and a numeric
     * `exp` after the given time.
     */
    private function isUnexpiredJwt(string $token, int|float $now): bool
    {
        $segments = explode('.', $token);

        if (count($segments) !== 3) {
            return false;
        }

        $payload = $this->decodePayload($segments[1]);
        $expiresAt = $payload === null ? null : ($payload->exp ?? null);

        return (is_int($expiresAt) || is_float($expiresAt)) && $expiresAt > $now;
    }

    /**
     * @return stdClass|null The payload, or null unless it is a base64url-encoded JSON object.
     */
    private function decodePayload(string $segment): ?stdClass
    {
        if (preg_match('/\A[A-Za-z0-9_-]+\z/', $segment) !== 1 || strlen($segment) % 4 === 1) {
            return null;
        }

        $json = base64_decode(strtr($segment, '-_', '+/'), true);

        if ($json === false) {
            return null;
        }

        $payload = json_decode($json);

        return $payload instanceof stdClass ? $payload : null;
    }
}
