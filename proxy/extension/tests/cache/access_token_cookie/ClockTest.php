<?php

namespace Tent\Cache\Tests\AccessTokenCookie;

use Tent\Cache\AccessTokenCookie;
use Tent\Tests\Support\AccessTokenCookieTestCase;
use Tent\Tests\Support\JwtTestFactory;

/**
 * The clock of AccessTokenCookie.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class ClockTest extends AccessTokenCookieTestCase
{
    public function testDefaultClockIsTheCurrentTime(): void
    {
        $cookie = new AccessTokenCookie();
        $live = $this->makeRequest(['Cookie' => 'access_token=' . JwtTestFactory::expiringAt(time() + 900)]);
        $expired = $this->makeRequest(['Cookie' => 'access_token=' . JwtTestFactory::expiringAt(time() - 1)]);

        $this->assertSame(AccessTokenCookie::VALID, $cookie->state($live));
        $this->assertSame(AccessTokenCookie::UNUSABLE, $cookie->state($expired));
    }

    /**
     * A token expiring mid-request keeps its outcome for that request, for
     * every parser instance, so the guard and the hasher cannot disagree.
     */
    public function testOutcomeIsStableWithinARequest(): void
    {
        $now = self::NOW;
        $clock = static function () use (&$now): int {
            return $now;
        };
        $first = new AccessTokenCookie('access_token', $clock);
        $second = new AccessTokenCookie('access_token', $clock);
        $headers = ['Cookie' => 'access_token=' . JwtTestFactory::expiringAt(self::NOW + 1)];
        $request = $this->makeRequest($headers);

        $this->assertSame(AccessTokenCookie::VALID, $first->state($request));
        $now = self::NOW + 10;

        $this->assertSame(AccessTokenCookie::VALID, $second->state($request));
        $this->assertSame(AccessTokenCookie::UNUSABLE, $second->state($this->makeRequest($headers)));
    }
}
