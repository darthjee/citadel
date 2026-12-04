<?php

namespace Tent\Cache\Tests\AccessTokenCookie;

use Tent\Cache\AccessTokenCookie;
use Tent\Tests\Support\AccessTokenCookieTestCase;
use Tent\Tests\Support\JwtTestFactory;

/**
 * What AccessTokenCookie does with the value it finds.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class ValueHandlingTest extends AccessTokenCookieTestCase
{
    /**
     * The value is neither URL-decoded nor unquoted.
     */
    public function testRawValueIsPreserved(): void
    {
        [$header, $payload] = explode('.', self::liveToken());
        $token = "\"$header.$payload.sig%20%3D=\"";

        $this->assertOutcome(AccessTokenCookie::VALID, $token, ['Cookie' => 'access_token=' . $token]);
    }

    public function testFloatExpirationIsAccepted(): void
    {
        $token = JwtTestFactory::expiringAt(self::NOW + 0.5);

        $this->assertOutcome(AccessTokenCookie::VALID, $token, ['Cookie' => 'access_token=' . $token]);
    }

    public function testCustomCookieName(): void
    {
        $token = self::liveToken();
        $cookie = $this->makeCookie('session');

        $this->assertSame($token, $cookie->token($this->makeRequest(['Cookie' => "session=$token"])));
        $this->assertSame(
            AccessTokenCookie::ABSENT,
            $cookie->state($this->makeRequest(['Cookie' => "access_token=$token"]))
        );
    }
}
