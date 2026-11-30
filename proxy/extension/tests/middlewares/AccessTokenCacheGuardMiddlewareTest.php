<?php

namespace Tent\Middlewares\Tests;

use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use Tent\Cache\AccessTokenCookie;
use Tent\Log\Logger;
use Tent\Log\LoggerInstance;
use Tent\Middlewares\AccessTokenCacheGuardMiddleware;
use Tent\Models\ProcessingRequest;
use Tent\Models\Response;
use Tent\Tests\Support\JwtTestFactory;
use Tent\Tests\Support\RecordingLoggerInstance;

/**
 * Unit tests for AccessTokenCacheGuardMiddleware.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 *
 * @SuppressWarnings(PHPMD.StaticAccess) build() is the factory contract used by
 *     Tent configurations.
 */
class AccessTokenCacheGuardMiddlewareTest extends TestCase
{
    private const NOW = 1_800_000_000;

    private RecordingLoggerInstance $logger;

    protected function setUp(): void
    {
        $this->logger = new RecordingLoggerInstance();
        Logger::setInstance($this->logger);
    }

    protected function tearDown(): void
    {
        $this->assertSame([], $this->logger->messages(), 'the guard must never log');
        Logger::setInstance(new LoggerInstance());
    }

    private function makeMiddleware(): AccessTokenCacheGuardMiddleware
    {
        return new AccessTokenCacheGuardMiddleware(
            new AccessTokenCookie('access_token', static fn(): int => self::NOW)
        );
    }

    /**
     * Runs the request side and asserts that no header changed.
     */
    private function process(
        array $headers,
        ?AccessTokenCacheGuardMiddleware $middleware = null
    ): ProcessingRequest {
        $request = new ProcessingRequest(['headers' => $headers]);

        $result = ($middleware ?? $this->makeMiddleware())->processRequest($request);

        $this->assertSame($request, $result);
        $this->assertSame($headers, $result->headers());

        return $result;
    }

    private static function liveToken(): string
    {
        return JwtTestFactory::expiringAt(self::NOW + 900);
    }

    public static function unusableProvider(): array
    {
        $token = self::liveToken();
        $other = JwtTestFactory::expiringAt(self::NOW + 901);
        $header = JwtTestFactory::encode('{"alg":"HS256"}');
        $payload = JwtTestFactory::encode('{"exp":' . (self::NOW + 900) . '}');
        $cookie = static fn(string $value): array => ['Cookie' => "access_token=$value"];

        return [
            'duplicate with different values' => [
                ['Cookie' => "access_token=$token; access_token=$other"],
            ],
            'duplicate with identical values' => [
                ['Cookie' => "access_token=$token; access_token=$token"],
            ],
            'empty value' => [$cookie('')],
            'no equals sign' => [['Cookie' => 'access_token']],
            'space around equals' => [['Cookie' => "access_token =$token"]],
            'two Cookie headers' => [['Cookie' => "access_token=$token", 'cookie' => 'theme=dark']],
            'merged Cookie headers' => [['Cookie' => "theme=dark, access_token=$token"]],
            'two segments' => [$cookie("$header.$payload")],
            'bad base64url' => [$cookie("$header.$payload!.sig")],
            'non-JSON payload' => [$cookie(JwtTestFactory::withPayload('not json'))],
            'missing exp' => [$cookie(JwtTestFactory::withPayload('{}'))],
            'string exp' => [$cookie(JwtTestFactory::expiringAt((string) (self::NOW + 900)))],
            'exp equal to now' => [$cookie(JwtTestFactory::expiringAt(self::NOW))],
            'exp before now' => [$cookie(JwtTestFactory::expiringAt(self::NOW - 1))],
        ];
    }

    /**
     * @dataProvider unusableProvider
     */
    public function testSkipsTheCacheForAnUnusableCookie(array $headers): void
    {
        $this->assertTrue($this->process($headers)->cacheSkipped());
    }

    public static function cacheableProvider(): array
    {
        $token = self::liveToken();

        return [
            'valid single cookie' => [['Cookie' => "access_token=$token; theme=dark"]],
            'no header' => [[]],
            'other cookies only' => [['Cookie' => 'theme=dark']],
            'prefixed name' => [['Cookie' => 'my_access_token=']],
            'suffixed name' => [['Cookie' => 'access_token_v2=garbage']],
        ];
    }

    /**
     * @dataProvider cacheableProvider
     */
    public function testLeavesTheCacheEnabled(array $headers): void
    {
        $this->assertFalse($this->process($headers)->cacheSkipped());
    }

    public function testClientSkipCacheHeaderIsLeftInPlaceAndNotActedUpon(): void
    {
        $request = $this->process(['X-Skip-Cache' => '1']);

        $this->assertFalse($request->cacheSkipped());
        $this->assertSame(['X-Skip-Cache' => '1'], $request->headers());
    }

    public function testClientSkipCacheHeaderSurvivesASkippedRequest(): void
    {
        $request = $this->process(['X-Skip-Cache' => '1', 'Cookie' => 'access_token=']);

        $this->assertTrue($request->cacheSkipped());
    }

    public function testResponsePassesThroughUnchanged(): void
    {
        $response = new Response([
            'body' => '{}',
            'httpCode' => 200,
            'headers' => ['Content-Type: application/json'],
            'request' => new ProcessingRequest(['headers' => ['Cookie' => 'access_token=']]),
        ]);

        $result = $this->makeMiddleware()->processResponse($response);

        $this->assertSame($response, $result);
        $this->assertSame('{}', $result->body());
        $this->assertSame(200, $result->httpCode());
        $this->assertSame(['Content-Type: application/json'], $result->headers());
    }

    public function testBuildDefaultsToTheAccessTokenCookie(): void
    {
        $middleware = AccessTokenCacheGuardMiddleware::build([]);

        $this->assertTrue($this->process(['Cookie' => 'access_token='], $middleware)->cacheSkipped());
        $this->assertFalse($this->process(['Cookie' => 'session='], $middleware)->cacheSkipped());
    }

    public function testBuildHonoursTheCookieOption(): void
    {
        $middleware = AccessTokenCacheGuardMiddleware::build(['cookie' => 'session']);

        $this->assertTrue($this->process(['Cookie' => 'session='], $middleware)->cacheSkipped());
        $this->assertFalse($this->process(['Cookie' => 'access_token='], $middleware)->cacheSkipped());
    }

    public function testBuildRejectsAnEmptyCookie(): void
    {
        $this->expectException(InvalidArgumentException::class);

        AccessTokenCacheGuardMiddleware::build(['cookie' => '']);
    }
}
