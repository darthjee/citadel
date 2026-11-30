<?php

namespace Tent\Cache\Tests;

use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use Tent\Cache\AccessTokenRequestHasher;
use Tent\Cache\QueryRequestHasher;
use Tent\Cache\RequestHasher;
use Tent\Log\Logger;
use Tent\Log\LoggerInstance;
use Tent\Models\ProcessingRequest;
use Tent\Tests\Support\JwtTestFactory;
use Tent\Tests\Support\RecordingLoggerInstance;

/**
 * Unit tests for AccessTokenRequestHasher.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 *
 * @SuppressWarnings(PHPMD.StaticAccess) build() is the factory contract used by
 *     Tent configurations.
 */
class AccessTokenRequestHasherTest extends TestCase
{
    private RecordingLoggerInstance $logger;

    protected function setUp(): void
    {
        $this->logger = new RecordingLoggerInstance();
        Logger::setInstance($this->logger);
    }

    protected function tearDown(): void
    {
        $this->assertSame([], $this->logger->messages(), 'the hasher must never log');
        Logger::setInstance(new LoggerInstance());
    }

    private function makeRequest(?string $token, string $query = '', string $cookie = 'access_token'): ProcessingRequest
    {
        $headers = $token === null ? [] : ['Cookie' => "$cookie=$token"];

        return new ProcessingRequest(['headers' => $headers, 'query' => $query]);
    }

    private function token(int $subject = 1): string
    {
        return JwtTestFactory::expiringAt(time() + 900, ['sub' => $subject]);
    }

    private function hashOf(?string $token, string $query = ''): string
    {
        return (new AccessTokenRequestHasher())->hash($this->makeRequest($token, $query));
    }

    public function testIsARequestHasher(): void
    {
        $this->assertInstanceOf(RequestHasher::class, new AccessTokenRequestHasher());
    }

    public function testKeyIsThePrefixedHashOfTokenDelimiterAndQuery(): void
    {
        $token = $this->token();

        $this->assertSame('private_' . hash('sha256', $token . '|page=2'), $this->hashOf($token, 'page=2'));
    }

    public function testSameTokenAndQueryGiveTheSameKey(): void
    {
        $token = $this->token();

        $this->assertSame($this->hashOf($token, 'page=2'), $this->hashOf($token, 'page=2'));
    }

    public function testDifferentTokensGiveDifferentKeys(): void
    {
        $this->assertNotSame($this->hashOf($this->token(1)), $this->hashOf($this->token(2)));
    }

    public function testDifferentQueriesGiveDifferentKeys(): void
    {
        $token = $this->token();

        $this->assertNotSame($this->hashOf($token, 'page=1'), $this->hashOf($token, 'page=2'));
    }

    /**
     * Both pairs concatenate to the same string without the delimiter.
     */
    public function testDelimiterPreventsBoundaryCollisions(): void
    {
        $token = $this->token();

        $this->assertNotSame($this->hashOf($token . 'AB', 'C'), $this->hashOf($token . 'A', 'BC'));
    }

    public function testKeyIsFilesystemSafeAndHidesTheToken(): void
    {
        $token = $this->token();
        $key = $this->hashOf($token, 'page=2');

        $this->assertMatchesRegularExpression('/\Aprivate_[0-9a-f]{64}\z/', $key);
        $this->assertStringNotContainsString($token, $key);
    }

    public function testWithoutTheCookieTheKeyIsTentsDefault(): void
    {
        $request = $this->makeRequest(null, 'page=2');

        $this->assertSame(
            (new QueryRequestHasher())->hash($request),
            (new AccessTokenRequestHasher())->hash($request)
        );
    }

    public function testBuildDefaultsToTheAccessTokenCookie(): void
    {
        $token = $this->token();

        $this->assertSame(
            $this->hashOf($token, 'page=2'),
            AccessTokenRequestHasher::build([])->hash($this->makeRequest($token, 'page=2'))
        );
    }

    public function testBuildHonoursTheCookieOption(): void
    {
        $hasher = AccessTokenRequestHasher::build(['cookie' => 'session']);

        $this->assertStringStartsWith(
            'private_',
            $hasher->hash($this->makeRequest($this->token(), '', 'session'))
        );
        $this->assertStringStartsNotWith('private_', $hasher->hash($this->makeRequest($this->token())));
    }

    public function testBuildRejectsAnEmptyCookie(): void
    {
        $this->expectException(InvalidArgumentException::class);

        AccessTokenRequestHasher::build(['cookie' => '']);
    }
}
