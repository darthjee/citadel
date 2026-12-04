<?php

namespace Tent\Tests\Support;

use PHPUnit\Framework\TestCase;
use Tent\Cache\AccessTokenRequestHasher;
use Tent\Log\Logger;
use Tent\Log\LoggerInstance;
use Tent\Middlewares\AccessTokenCacheGuardMiddleware;
use Tent\Middlewares\CacheInvalidateHeaderMiddleware;
use Tent\Middlewares\PrivateCacheGcMiddleware;
use Tent\Models\Response;
use Tent\RequestHandlers\DefaultProxyRequestHandler;
use Tent\RequestHandlers\RequestHandler;

/**
 * Runs the per-caller cache extensions together with Tent's own proxy handler
 * and cache middlewares, configured and placed as the backend rule does.
 */
abstract class PrivateCacheInteractionTestCase extends TestCase
{
    use CacheEntryAssertions;
    use SecretLogAssertions;
    use StrictErrors;

    protected const HOST = 'http://backend:8080';

    protected const QUERY = 'page=2';

    protected CacheFixtureBuilder $cache;

    protected FakeHttpClient $upstream;

    protected RecordingLoggerInstance $logger;

    protected function setUp(): void
    {
        $this->cache = new CacheFixtureBuilder();
        $this->upstream = new FakeHttpClient('upstream', 200, CachePolicyHeaders::USER_SCOPED);
        $this->logger = new RecordingLoggerInstance();
        Logger::setInstance($this->logger);
        $this->installStrictErrors();
    }

    protected function tearDown(): void
    {
        $this->restoreStrictErrors();
        Logger::setInstance(new LoggerInstance());
        $this->cache->cleanup();

        $this->assertNoSecretsLogged($this->logger->messages());
    }

    /**
     * Builds an opt-in caching proxy handler keyed per caller, with the guard,
     * the invalidation and the garbage collection prepended.
     *
     * @param PrivateCacheGcMiddleware|null $gc The collection to prepend; by default one which
     *                                          never runs, so that no test depends on a draw.
     */
    protected function makeHandler(?PrivateCacheGcMiddleware $gc = null): DefaultProxyRequestHandler
    {
        $handler = new DefaultProxyRequestHandler(
            self::HOST,
            $this->cache->location(),
            ['2xx'],
            $this->upstream,
            'X-Skip-Cache',
            new AccessTokenRequestHasher(),
            null,
            'X-Cache-Allow'
        );
        $handler->prependMiddleware($gc ?? new PrivateCacheGcMiddleware($this->cache->location(), probability: 0.0));
        $handler->prependMiddlewares([
            ['class' => AccessTokenCacheGuardMiddleware::class],
            [
                'class' => CacheInvalidateHeaderMiddleware::class,
                'location' => $this->cache->location(),
            ],
        ]);

        return $handler;
    }

    protected function handle(
        RequestHandler $handler,
        array $headers = [],
        string $method = 'GET',
        string $path = '/todo.json'
    ): Response {
        return $handler->handleRequest(RequestFactory::request($headers, $method, $path, self::QUERY));
    }

    protected function token(int $subject = 1, int $expiresIn = 900): string
    {
        return JwtTestFactory::expiringAt(time() + $expiresIn, ['sub' => $subject]);
    }

    protected function cookie(string $token): array
    {
        return ['Cookie' => "access_token=$token"];
    }

    protected function privateKey(string $token): string
    {
        return CacheFixtureBuilder::callerKey($token, self::QUERY);
    }

    protected function body(string $path, string $key): string
    {
        return file_get_contents($this->cache->location() . "/$path/GET/$key.body.dat");
    }
}
