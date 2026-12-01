<?php

namespace Tent\Integration\Tests;

use ErrorException;
use PHPUnit\Framework\TestCase;
use Tent\Cache\AccessTokenRequestHasher;
use Tent\Log\Logger;
use Tent\Log\LoggerInstance;
use Tent\Middlewares\AccessTokenCacheGuardMiddleware;
use Tent\Middlewares\CacheCleanupMiddleware;
use Tent\Middlewares\CacheInvalidateHeaderMiddleware;
use Tent\Middlewares\CacheStalenessMiddleware;
use Tent\Middlewares\PrivateCacheGcMiddleware;
use Tent\Models\FolderLocation;
use Tent\Models\ProcessingRequest;
use Tent\Models\Response;
use Tent\RequestHandlers\DefaultProxyRequestHandler;
use Tent\RequestHandlers\RequestHandler;
use Tent\Tests\Support\CacheFixtureBuilder;
use Tent\Tests\Support\FakeHttpClient;
use Tent\Tests\Support\JwtTestFactory;
use Tent\Tests\Support\RecordingLoggerInstance;

/**
 * Runs the per-caller cache extensions together with Tent's own proxy handler
 * and cache middlewares, configured and placed as the backend rule does.
 *
 * What depends on the shipped rule itself is covered by
 * {@see BackendRuleLeakTest}.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 *
 * @SuppressWarnings(PHPMD.StaticAccess) build() is the factory contract used by
 *     Tent configurations.
 */
class PrivateCacheInteractionTest extends TestCase
{
    private const HOST = 'http://backend:8080';

    private const QUERY = 'page=2';

    /**
     * The headers the backend sends on a `user-scoped` GET.
     */
    private const USER_SCOPED = [
        'Content-Type: application/json',
        'X-Cache-Allow: true',
        'Cache-Control: private, no-store',
    ];

    /**
     * The headers the backend sends on a `public` GET.
     */
    private const PUBLIC_CLASS = ['Content-Type: application/json', 'X-Cache-Allow: true'];

    private CacheFixtureBuilder $cache;

    private FakeHttpClient $upstream;

    private RecordingLoggerInstance $logger;

    protected function setUp(): void
    {
        $this->cache = new CacheFixtureBuilder();
        $this->upstream = new FakeHttpClient('upstream', 200, self::USER_SCOPED);
        $this->logger = new RecordingLoggerInstance();
        Logger::setInstance($this->logger);
        set_error_handler(static function (int $severity, string $message): bool {
            if (!(error_reporting() & $severity)) {
                return false;
            }

            throw new ErrorException($message, 0, $severity);
        });
    }

    protected function tearDown(): void
    {
        restore_error_handler();
        Logger::setInstance(new LoggerInstance());
        $this->cache->cleanup();

        foreach ($this->logger->messages() as $message) {
            $this->assertStringNotContainsString('private_', $message);
            $this->assertStringNotContainsString('access_token', $message);
        }
    }

    /**
     * Builds an opt-in caching proxy handler keyed per caller, with the guard,
     * the invalidation and the garbage collection prepended.
     *
     * @param PrivateCacheGcMiddleware|null $gc The collection to prepend; by default one which
     *                                          never runs, so that no test depends on a draw.
     */
    private function makeHandler(?PrivateCacheGcMiddleware $gc = null): DefaultProxyRequestHandler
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

    private function handle(
        RequestHandler $handler,
        array $headers = [],
        string $method = 'GET',
        string $path = '/todo.json'
    ): Response {
        return $handler->handleRequest(new ProcessingRequest([
            'requestMethod' => $method,
            'requestPath' => $path,
            'query' => self::QUERY,
            'headers' => $headers,
            'body' => '',
            'uploadedFiles' => [],
            'postFields' => [],
        ]));
    }

    private function token(int $subject = 1, int $expiresIn = 900): string
    {
        return JwtTestFactory::expiringAt(time() + $expiresIn, ['sub' => $subject]);
    }

    private function cookie(string $token): array
    {
        return ['Cookie' => "access_token=$token"];
    }

    private function privateKey(string $token): string
    {
        return 'private_' . hash('sha256', $token . '|' . self::QUERY);
    }

    private function body(string $path, string $key): string
    {
        return file_get_contents($this->cache->location() . "/$path/GET/$key.body.dat");
    }

    public function testEveryExtensionBuildsFromAHandlerConfiguration(): void
    {
        $handler = RequestHandler::build([
            'type' => 'default_proxy',
            'host' => self::HOST,
            'cache' => $this->cache->location(),
            'require_cache_header' => 'X-Cache-Allow',
            'skip_cache_header' => 'X-Skip-Cache',
            'request_hasher' => ['class' => AccessTokenRequestHasher::class],
            'prependMiddlewares' => [
                ['class' => AccessTokenCacheGuardMiddleware::class],
                [
                    'class' => CacheInvalidateHeaderMiddleware::class,
                    'location' => $this->cache->location(),
                ],
                [
                    'class' => PrivateCacheGcMiddleware::class,
                    'location' => $this->cache->location(),
                ],
            ],
        ]);

        $this->assertInstanceOf(DefaultProxyRequestHandler::class, $handler);
    }

    public function testEachCallerReadsAndWritesItsOwnEntry(): void
    {
        $handler = $this->makeHandler();
        $alice = $this->token(1);
        $bob = $this->token(2);

        $this->upstream->answerWith('for alice', 200, self::USER_SCOPED);
        $this->handle($handler, $this->cookie($alice));
        $this->upstream->answerWith('for bob', 200, self::USER_SCOPED);
        $this->assertSame('for bob', $this->handle($handler, $this->cookie($bob))->body());
        $this->upstream->answerWith('for nobody', 200, self::PUBLIC_CLASS);
        $this->assertSame('for nobody', $this->handle($handler)->body());

        $this->assertSame('for alice', $this->handle($handler, $this->cookie($alice))->body());
        $this->assertSame('for bob', $this->handle($handler, $this->cookie($bob))->body());
        $this->assertCount(3, $this->upstream->requests());
        $this->assertSame('for alice', $this->body('todo.json', $this->privateKey($alice)));
        $this->assertSame('for nobody', $this->body('todo.json', hash('sha256', self::QUERY)));
    }

    public static function unusableCookieProvider(): array
    {
        $token = JwtTestFactory::expiringAt(time() + 900);

        return [
            'expired' => ['access_token=' . JwtTestFactory::expiringAt(time() - 1)],
            'undecodable' => ['access_token=garbage'],
            'duplicated' => ["access_token=$token; access_token=$token"],
            'merged headers' => ["theme=dark, access_token=$token"],
        ];
    }

    /**
     * @dataProvider unusableCookieProvider
     */
    public function testAnUnusableCookieNeitherReadsNorWritesTheCache(string $cookie): void
    {
        $this->cache->addEntry('todo.json', hash('sha256', self::QUERY));
        $this->cache->addFile('todo.json/GET/' . hash('sha256', self::QUERY) . '.body.dat', 'shared');
        $before = $this->cache->files();

        $response = $this->handle($this->makeHandler(), ['Cookie' => $cookie, 'Host' => 'localhost']);

        $this->assertSame('upstream', $response->body());
        $this->assertSame($before, $this->cache->files());
        $this->assertSame(self::USER_SCOPED, $response->headers());
        // Only Tent's own Host handling changes what the client sent.
        $this->assertEquals(
            ['Cookie' => $cookie, 'X-Forwarded-Host' => 'localhost', 'Host' => 'backend:8080'],
            $this->upstream->requests()[0]['headers']
        );
    }

    public function testAStaleHitRefreshesIntoTheSamePrivateEntry(): void
    {
        $token = $this->token();
        $refresh = new FakeHttpClient('refreshed', 200, self::USER_SCOPED);
        $handler = $this->makeHandler();
        $handler->addMiddleware(new CacheStalenessMiddleware(
            new FolderLocation($this->cache->location()),
            10,
            self::HOST,
            $refresh,
            static fn(callable $task) => $task(),
            clock: static fn(): int => time() + 100
        ));
        $this->cache->addFile('todo.json/GET/' . hash('sha256', self::QUERY) . '.body.dat', 'shared');
        $this->handle($handler, $this->cookie($token));

        $response = $this->handle($handler, $this->cookie($token));

        $this->assertSame('upstream', $response->body());
        $this->assertSame($this->cookie($token)['Cookie'], $refresh->requests()[0]['headers']['Cookie']);
        $this->assertSame('refreshed', $this->body('todo.json', $this->privateKey($token)));
        $this->assertSame('shared', $this->body('todo.json', hash('sha256', self::QUERY)));
        $this->assertCount(3, $this->cache->files());
    }

    public static function deferralProvider(): array
    {
        return [
            'mod_php: refresh first, GC at shutdown' => [false, false],
            'mod_php: GC prepended, as in the rule' => [false, true],
            'PHP-FPM: both deferred, refresh first' => [true, false],
            'PHP-FPM: both deferred, GC prepended as in the rule' => [true, true],
        ];
    }

    /**
     * Shutdown functions run in registration order, which the schedulers here
     * reproduce with a queue. The GC registers first when prepended, and after
     * the refresh when it follows the staleness middleware.
     *
     * @dataProvider deferralProvider
     */
    public function testGarbageCollectionAndAStaleRefreshBothComplete(bool $deferred, bool $gcPrepended): void
    {
        $token = $this->token();
        $shutdown = [];
        $defer = static function (callable $task) use (&$shutdown): void {
            $shutdown[] = $task;
        };
        $staleness = new CacheStalenessMiddleware(
            new FolderLocation($this->cache->location()),
            10,
            self::HOST,
            new FakeHttpClient('refreshed', 200, self::USER_SCOPED),
            $deferred ? $defer : static fn(callable $task) => $task(),
            clock: static fn(): int => time() + 100
        );
        $gc = new PrivateCacheGcMiddleware(
            $this->cache->location(),
            probability: 1.0,
            scheduler: $defer
        );
        $this->handle($this->makeHandler(), $this->cookie($token));
        $key = $this->privateKey($token);
        $expired = time() - 3600;
        $other = $this->cache->addEntry('orgs.json', CacheFixtureBuilder::privateHash('other'), $expired);

        // The entry about to be served stale is itself old enough to be collected.
        touch($this->cache->location() . "/todo.json/GET/$key.body.dat", $expired);
        touch($this->cache->location() . "/todo.json/GET/$key.meta.json", $expired);

        $handler = $this->makeHandler($gcPrepended ? $gc : null);
        $handler->addMiddleware($staleness);

        if (!$gcPrepended) {
            $handler->addMiddleware($gc);
        }

        $response = $this->handle($handler, $this->cookie($token));

        foreach ($shutdown as $task) {
            $task();
        }

        $this->assertSame('upstream', $response->body());
        $this->assertCount($deferred ? 2 : 1, $shutdown);
        $this->assertFileDoesNotExist($other[0]);
        $this->assertFileDoesNotExist($other[1]);
        $this->assertSame('refreshed', $this->body('todo.json', $key));
        $this->assertFileExists($this->cache->location() . "/todo.json/GET/$key.meta.json");
        $this->assertSame([], $this->logger->messages('warn'));
    }

    public function testInvalidationAndCacheCleanupShareTheTrashWithoutWarnings(): void
    {
        $handler = $this->makeHandler();
        $handler->addMiddleware(CacheCleanupMiddleware::build([
            'location' => $this->cache->location(),
            'clear' => ['collection', 'entity'],
        ]));
        $paths = ['orgs', 'orgs/1.json', 'orgs.json'];

        foreach ($paths as $path) {
            $this->cache->addEntry($path, CacheFixtureBuilder::sharedHash());
        }

        $trash = $this->cache->location() . '/.tent-trash';
        $trashedByCleanup = false;
        // As the backend does, the write is not opted into the cache.
        $this->upstream->answerWith('', 200, [
            'X-Skip-Cache: true',
            'X-Cache-Invalidate: /orgs/1.json, /orgs.json',
        ]);
        $this->upstream->onRequest(function () use ($trash, &$trashedByCleanup): void {
            $trashedByCleanup = is_dir($trash);
            CacheFixtureBuilder::removeTree($trash);
        });

        $response = $this->handle($handler, [], 'PATCH', '/orgs/1.json');

        $this->assertTrue($trashedByCleanup, 'the cleanup goes through the trash');
        $this->assertDirectoryExists($trash, 'the invalidation goes through the trash');
        $this->assertSame(['X-Skip-Cache: true'], $response->headers());
        $this->assertSame([], $this->cache->files());

        foreach ($paths as $path) {
            $this->assertDirectoryDoesNotExist($this->cache->location() . "/$path/GET");
        }

        $this->assertSame([], $this->logger->messages('warn'));
    }

    public function testACachedGetResponseNeverKeepsTheInvalidationHeader(): void
    {
        $kept = $this->cache->addEntry('orgs.json', CacheFixtureBuilder::sharedHash());
        $this->upstream->answerWith(
            'upstream',
            200,
            [...self::PUBLIC_CLASS, 'X-Cache-Invalidate: /orgs.json']
        );
        $handler = $this->makeHandler();

        $miss = $this->handle($handler);
        $hit = $this->handle($handler);

        $this->assertCount(1, $this->upstream->requests());
        $this->assertSame(self::PUBLIC_CLASS, $miss->headers());
        $this->assertStringNotContainsStringIgnoringCase('X-Cache-Invalidate', implode("\n", $hit->headers()));
        $meta = $this->cache->files()['todo.json/GET/' . hash('sha256', self::QUERY) . '.meta.json'];
        $this->assertStringNotContainsStringIgnoringCase('X-Cache-Invalidate', $meta);
        $this->assertFileExists($kept[0]);
    }
}
