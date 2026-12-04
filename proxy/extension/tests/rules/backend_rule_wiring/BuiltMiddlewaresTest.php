<?php

namespace Tent\Rules\Tests\BackendRuleWiring;

use Tent\Cache\AccessTokenRequestHasher;
use Tent\Content\ExcludedHeaderFilter;
use Tent\Matchers\StatusCodeMatcher;
use Tent\Middlewares\AccessTokenCacheGuardMiddleware;
use Tent\Middlewares\CacheCleanupMiddleware;
use Tent\Middlewares\CacheInvalidateHeaderMiddleware;
use Tent\Middlewares\CacheStalenessMiddleware;
use Tent\Middlewares\FileCacheMiddleware;
use Tent\Middlewares\PrivateCacheGcMiddleware;
use Tent\Middlewares\RenameHeaderMiddleware;
use Tent\Middlewares\SetClientIpMiddleware;
use Tent\Middlewares\SetHeadersMiddleware;
use Tent\Models\FolderLocation;
use Tent\RequestHandlers\DefaultProxyRequestHandler;
use Tent\Tests\Support\BackendRuleWiringTestCase;

/**
 * What Tent builds from the shipped backend rules.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class BuiltMiddlewaresTest extends BackendRuleWiringTestCase
{
    /**
     * @dataProvider configurations
     */
    public function testTheBuiltCacheOptsInWithTentDefaultsOtherwise(string $configuration): void
    {
        $handler = $this->load($configuration)->handler();
        $cache = $this->builtMiddlewares($configuration)[FileCacheMiddleware::class];

        $this->assertInstanceOf(DefaultProxyRequestHandler::class, $handler);
        $this->assertSame(self::CACHE_FOLDER, $this->property($handler, 'cache'));
        $this->assertSame(self::CACHE_FOLDER, $this->property($cache, 'location')->basePath());
        $this->assertSame('X-Cache-Allow', $this->property($cache, 'requireCacheHeader'));
        $this->assertSame('X-Skip-Cache', $this->property($cache, 'skipCacheHeader'));
        $this->assertInstanceOf(AccessTokenRequestHasher::class, $this->property($cache, 'requestHasher'));
        $this->assertEquals([new StatusCodeMatcher(['2xx'])], $this->property($cache, 'matchers'));
        $this->assertEquals(
            new ExcludedHeaderFilter(ExcludedHeaderFilter::DEFAULT_EXCLUDED_HEADERS),
            $this->property($cache, 'headerFilter')
        );
    }

    /**
     * @dataProvider configurations
     */
    public function testTheExtensionsArePrependedAheadOfTheCache(string $configuration): void
    {
        $this->assertSame(
            [
                AccessTokenCacheGuardMiddleware::class,
                CacheInvalidateHeaderMiddleware::class,
                PrivateCacheGcMiddleware::class,
                RenameHeaderMiddleware::class,
                SetHeadersMiddleware::class,
                FileCacheMiddleware::class,
                SetClientIpMiddleware::class,
                CacheCleanupMiddleware::class,
                CacheStalenessMiddleware::class,
            ],
            array_map('get_class', $this->middlewareList($configuration))
        );
    }

    /**
     * @dataProvider configurations
     */
    public function testTheBuiltExtensionsReceiveTheirParameters(string $configuration): void
    {
        $middlewares = $this->builtMiddlewares($configuration);
        $invalidation = $middlewares[CacheInvalidateHeaderMiddleware::class];
        $gc = $middlewares[PrivateCacheGcMiddleware::class];
        $cleanup = $middlewares[CacheCleanupMiddleware::class];
        $staleness = $middlewares[CacheStalenessMiddleware::class];

        $this->assertSame(self::CACHE_FOLDER, $this->property($invalidation, 'location'));
        $this->assertEquals(new FolderLocation(self::CACHE_FOLDER), $this->property($cleanup, 'location'));
        $this->assertSame(self::CACHE_FOLDER, $this->property($gc, 'location'));
        $this->assertSame(0.01, $this->property($gc, 'probability'));
        $this->assertSame(1200, $this->property($gc, 'maxAgeSeconds'));
        $this->assertSame(5000, $this->property($gc, 'maxFiles'));
        $this->assertSame(200, $this->property($gc, 'maxMilliseconds'));
        $this->assertSame(10, $this->property($staleness, 'maxAgeSeconds'));
        $this->assertSame(self::host($configuration), $this->property($staleness, 'host'));
    }
}
