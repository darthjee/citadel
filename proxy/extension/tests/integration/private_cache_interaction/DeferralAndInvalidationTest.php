<?php

namespace Tent\Integration\Tests\PrivateCacheInteraction;

use Tent\Middlewares\CacheCleanupMiddleware;
use Tent\Middlewares\CacheStalenessMiddleware;
use Tent\Middlewares\PrivateCacheGcMiddleware;
use Tent\Models\FolderLocation;
use Tent\Tests\Support\CacheFixtureBuilder;
use Tent\Tests\Support\CachePolicyHeaders;
use Tent\Tests\Support\FakeHttpClient;
use Tent\Tests\Support\PrivateCacheInteractionTestCase;

/**
 * How the deferred runs and the invalidation of the per-caller cache extensions
 * behave next to Tent's own cache middlewares.
 *
 * What depends on the shipped rule itself is covered by
 * {@see \Tent\Integration\Tests\BackendRuleLeak\CacheOptInTest}.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 *
 * @SuppressWarnings(PHPMD.StaticAccess) build() is the factory contract used by
 *     Tent configurations.
 */
class DeferralAndInvalidationTest extends PrivateCacheInteractionTestCase
{
    public function testAStaleHitRefreshesIntoTheSamePrivateEntry(): void
    {
        $token = $this->token();
        $refresh = new FakeHttpClient('refreshed', 200, CachePolicyHeaders::USER_SCOPED);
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
            new FakeHttpClient('refreshed', 200, CachePolicyHeaders::USER_SCOPED),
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
            [...CachePolicyHeaders::PUBLIC_CLASS, 'X-Cache-Invalidate: /orgs.json']
        );
        $handler = $this->makeHandler();

        $miss = $this->handle($handler);
        $hit = $this->handle($handler);

        $this->assertCount(1, $this->upstream->requests());
        $this->assertSame(CachePolicyHeaders::PUBLIC_CLASS, $miss->headers());
        $this->assertStringNotContainsStringIgnoringCase('X-Cache-Invalidate', implode("\n", $hit->headers()));
        $meta = $this->cache->files()['todo.json/GET/' . hash('sha256', self::QUERY) . '.meta.json'];
        $this->assertStringNotContainsStringIgnoringCase('X-Cache-Invalidate', $meta);
        $this->assertFileExists($kept[0]);
    }
}
