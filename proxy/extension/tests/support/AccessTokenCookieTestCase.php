<?php

namespace Tent\Tests\Support;

use PHPUnit\Framework\TestCase;
use Tent\Cache\AccessTokenCookie;
use Tent\Log\Logger;
use Tent\Log\LoggerInstance;
use Tent\Models\ProcessingRequest;

/**
 * Shared setup of the AccessTokenCookie tests.
 */
abstract class AccessTokenCookieTestCase extends TestCase
{
    protected const NOW = AccessTokenCookieCases::NOW;

    protected RecordingLoggerInstance $logger;

    protected function setUp(): void
    {
        $this->logger = new RecordingLoggerInstance();
        Logger::setInstance($this->logger);
    }

    protected function tearDown(): void
    {
        Logger::setInstance(new LoggerInstance());
    }

    protected function makeCookie(string $name = 'access_token'): AccessTokenCookie
    {
        return new AccessTokenCookie($name, static fn(): int => self::NOW);
    }

    protected function makeRequest(array $headers): ProcessingRequest
    {
        return new ProcessingRequest(['headers' => $headers]);
    }

    protected static function liveToken(): string
    {
        return AccessTokenCookieCases::liveToken();
    }

    /**
     * Asserts the request's outcome, that no token is handed out unless it is
     * valid, and that nothing was logged.
     */
    protected function assertOutcome(string $state, ?string $token, array $headers): void
    {
        $request = $this->makeRequest($headers);
        $cookie = $this->makeCookie();

        $this->assertSame($state, $cookie->state($request));
        $this->assertSame($token, $cookie->token($request));
        $this->assertSame([], $this->logger->messages());
    }
}
