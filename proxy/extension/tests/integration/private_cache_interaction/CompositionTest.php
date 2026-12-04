<?php

namespace Tent\Integration\Tests\PrivateCacheInteraction;

use Tent\Cache\AccessTokenRequestHasher;
use Tent\Middlewares\AccessTokenCacheGuardMiddleware;
use Tent\Middlewares\CacheInvalidateHeaderMiddleware;
use Tent\Middlewares\PrivateCacheGcMiddleware;
use Tent\RequestHandlers\DefaultProxyRequestHandler;
use Tent\RequestHandlers\RequestHandler;
use Tent\Tests\Support\CachePolicyHeaders;
use Tent\Tests\Support\JwtTestFactory;
use Tent\Tests\Support\PrivateCacheInteractionTestCase;

/**
 * Builds the per-caller cache extensions together with Tent's own proxy handler,
 * and reads and writes through it.
 *
 * What depends on the shipped rule itself is covered by
 * {@see \Tent\Integration\Tests\BackendRuleLeak\CallerIsolationTest}.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 *
 * @SuppressWarnings(PHPMD.StaticAccess) build() is the factory contract used by
 *     Tent configurations.
 */
class CompositionTest extends PrivateCacheInteractionTestCase
{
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

        $this->upstream->answerWith('for alice', 200, CachePolicyHeaders::USER_SCOPED);
        $this->handle($handler, $this->cookie($alice));
        $this->upstream->answerWith('for bob', 200, CachePolicyHeaders::USER_SCOPED);
        $this->assertSame('for bob', $this->handle($handler, $this->cookie($bob))->body());
        $this->upstream->answerWith('for nobody', 200, CachePolicyHeaders::PUBLIC_CLASS);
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
        $this->assertSame(CachePolicyHeaders::USER_SCOPED, $response->headers());
        // Only Tent's own Host handling changes what the client sent.
        $this->assertEquals(
            ['Cookie' => $cookie, 'X-Forwarded-Host' => 'localhost', 'Host' => 'backend:8080'],
            $this->upstream->requests()[0]['headers']
        );
    }
}
