<?php

namespace Tent\Tests\Support;

use PHPUnit\Framework\TestCase;
use Tent\Configuration;
use Tent\Log\Logger;
use Tent\Log\LoggerInstance;
use Tent\Models\Response;
use Tent\RequestHandlers\RequestHandler;

/**
 * Runs the shipped backend rule against a fake backend whose body depends on the
 * caller's cookie, with the garbage collection never drawing: the draw is random,
 * and a run would be left to PHPUnit's own shutdown.
 *
 * @SuppressWarnings(PHPMD.StaticAccess) The rule loader and Tent's logger are static.
 */
abstract class BackendRuleLeakTestCase extends TestCase
{
    use SecretLogAssertions;
    use StrictErrors;

    protected const PATH = '/orgs.json';

    protected CacheFixtureBuilder $cache;

    protected FakeHttpClient $upstream;

    protected RecordingLoggerInstance $logger;

    protected RequestHandler $handler;

    protected int $upstreamStatus = 200;

    protected array $upstreamHeaders = CachePolicyHeaders::USER_SCOPED;

    protected function setUp(): void
    {
        $this->cache = new CacheFixtureBuilder();
        $this->logger = new RecordingLoggerInstance();
        Logger::setInstance($this->logger);
        $this->upstream = new FakeHttpClient();
        $this->upstream->respondUsing(fn(array $request): array => [
            'body' => self::bodyFor($request['headers']),
            'httpCode' => $this->upstreamStatus,
            'headers' => $this->upstreamHeaders,
        ]);
        $this->handler = BackendRuleLoader::load(
            BackendRuleLoader::DEV,
            $this->cache->location(),
            $this->upstream,
            gcProbability: 0.0
        )->handler();
        $this->installStrictErrors();
    }

    protected function tearDown(): void
    {
        $this->restoreStrictErrors();
        Logger::setInstance(new LoggerInstance());
        Configuration::reset();
        $this->cache->cleanup();

        $this->assertNoSecretsLogged($this->logger->messages());
    }

    /**
     * @return string The body the fake backend gives to whoever sends these headers.
     */
    protected static function bodyFor(array $headers): string
    {
        $cookies = array_filter(
            $headers,
            static fn(string $name): bool => strcasecmp($name, 'Cookie') === 0,
            ARRAY_FILTER_USE_KEY
        );

        return 'body for ' . (implode(' + ', $cookies) ?: 'nobody');
    }

    protected function handle(array $headers = [], string $method = 'GET', string $path = self::PATH): Response
    {
        return $this->handler->handleRequest(RequestFactory::request($headers, $method, $path));
    }

    protected static function token(int $subject, int $expiresIn = 900): string
    {
        return JwtTestFactory::expiringAt(time() + $expiresIn, ['sub' => $subject]);
    }

    protected static function cookie(string $token): array
    {
        return ['Cookie' => "access_token=$token"];
    }

    protected static function privateKey(string $token): string
    {
        return CacheFixtureBuilder::callerKey($token);
    }

    protected static function sharedKey(): string
    {
        return CacheFixtureBuilder::sharedHash();
    }

    /**
     * @return string[] The files an entry of the read path is made of, sorted.
     */
    protected static function entryFiles(string ...$keys): array
    {
        $files = [];

        foreach ($keys as $key) {
            $files[] = "orgs.json/GET/$key.body.dat";
            $files[] = "orgs.json/GET/$key.meta.json";
        }

        sort($files);

        return $files;
    }

    protected function assertCachedFiles(array $expected): void
    {
        $this->assertSame($expected, array_keys($this->cache->files()));
    }

    protected function assertUpstreamRequests(int $expected): void
    {
        $this->assertCount($expected, $this->upstream->requests());
    }
}
