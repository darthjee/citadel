<?php

namespace Tent\Cache\Tests\AccessTokenCookie;

use InvalidArgumentException;
use Tent\Cache\AccessTokenCookie;
use Tent\Tests\Support\AccessTokenCookieTestCase;
use Tent\Tests\Support\JwtTestFactory;

/**
 * AccessTokenCookie::build().
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class BuildTest extends AccessTokenCookieTestCase
{
    /**
     * @SuppressWarnings(PHPMD.StaticAccess) build() is the factory contract
     *     used by Tent configurations.
     */
    public function testBuildDefaultsToAccessToken(): void
    {
        $token = JwtTestFactory::expiringAt(time() + 900);
        $cookie = AccessTokenCookie::build([]);

        $this->assertSame($token, $cookie->token($this->makeRequest(['Cookie' => "access_token=$token"])));
    }

    /**
     * @SuppressWarnings(PHPMD.StaticAccess) build() is the factory contract
     *     used by Tent configurations.
     *
     * @dataProvider Tent\Tests\Support\AccessTokenCookieCases::invalidCookieNameProvider
     */
    public function testBuildRejectsInvalidCookieName(mixed $name): void
    {
        $this->expectException(InvalidArgumentException::class);

        AccessTokenCookie::build(['cookie' => $name]);
    }
}
