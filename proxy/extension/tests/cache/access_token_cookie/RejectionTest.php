<?php

namespace Tent\Cache\Tests\AccessTokenCookie;

use Tent\Cache\AccessTokenCookie;
use Tent\Tests\Support\AccessTokenCookieTestCase;

/**
 * The headers and tokens AccessTokenCookie finds unusable.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class RejectionTest extends AccessTokenCookieTestCase
{
    /**
     * @dataProvider Tent\Tests\Support\AccessTokenCookieCases::unusableHeadersProvider
     */
    public function testUnusableHeaders(array $headers): void
    {
        $this->assertOutcome(AccessTokenCookie::UNUSABLE, null, $headers);
    }

    /**
     * @dataProvider Tent\Tests\Support\AccessTokenCookieCases::unusableTokenProvider
     */
    public function testUnusableTokens(string $token): void
    {
        $this->assertOutcome(AccessTokenCookie::UNUSABLE, null, ['Cookie' => 'access_token=' . $token]);
    }
}
