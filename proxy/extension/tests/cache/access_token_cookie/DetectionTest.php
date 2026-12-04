<?php

namespace Tent\Cache\Tests\AccessTokenCookie;

use Tent\Cache\AccessTokenCookie;
use Tent\Tests\Support\AccessTokenCookieTestCase;

/**
 * How AccessTokenCookie finds the cookie.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class DetectionTest extends AccessTokenCookieTestCase
{
    /**
     * @dataProvider Tent\Tests\Support\AccessTokenCookieCases::absentProvider
     */
    public function testAbsent(array $headers): void
    {
        $this->assertOutcome(AccessTokenCookie::ABSENT, null, $headers);
    }

    public function testValidSingleCookie(): void
    {
        $token = self::liveToken();

        $this->assertOutcome(AccessTokenCookie::VALID, $token, ['Cookie' => 'access_token=' . $token]);
    }

    public function testValidAmongOtherCookiesAndExtraWhitespace(): void
    {
        $token = self::liveToken();

        $this->assertOutcome(AccessTokenCookie::VALID, $token, [
            'Cookie' => "theme=a,b;   access_token=$token  ;\taccess_token_v2=zzz; other=1",
        ]);
    }

    public function testHeaderNameIsCaseInsensitive(): void
    {
        $token = self::liveToken();

        $this->assertOutcome(AccessTokenCookie::VALID, $token, ['cOOkIe' => 'access_token=' . $token]);
    }
}
