<?php

namespace Tent\Rules\Tests\BackendRuleWiring;

use Tent\Cache\AccessTokenRequestHasher;
use Tent\Middlewares\AccessTokenCacheGuardMiddleware;
use Tent\Middlewares\CacheCleanupMiddleware;
use Tent\Middlewares\CacheInvalidateHeaderMiddleware;
use Tent\Middlewares\CacheStalenessMiddleware;
use Tent\Middlewares\PrivateCacheGcMiddleware;
use Tent\Middlewares\SetClientIpMiddleware;
use Tent\Tests\Support\BackendRuleWiringTestCase;

/**
 * The handler configuration of the shipped backend rules.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class HandlerConfigTest extends BackendRuleWiringTestCase
{
    /**
     * An exact comparison, so that neither `cacheCodes` nor any header filtering
     * option can be added, and neither cache header option dropped, unnoticed.
     *
     * @dataProvider configurations
     */
    public function testTheHandlerIsConfiguredToOptInPerCaller(string $configuration): void
    {
        $handler = array_diff_key(
            $this->config($configuration),
            ['prependMiddlewares' => true, 'middlewares' => true]
        );

        $this->assertSame(
            [
                'type' => 'default_proxy',
                'host' => self::host($configuration),
                'cache' => self::CACHE_FOLDER,
                'require_cache_header' => 'X-Cache-Allow',
                'skip_cache_header' => 'X-Skip-Cache',
                'request_hasher' => ['class' => AccessTokenRequestHasher::class],
            ],
            $handler
        );
    }

    /**
     * @dataProvider configurations
     */
    public function testThePrependedMiddlewaresAreConfiguredExplicitly(string $configuration): void
    {
        $this->assertSame(
            [
                ['class' => AccessTokenCacheGuardMiddleware::class],
                ['class' => CacheInvalidateHeaderMiddleware::class, 'location' => self::CACHE_FOLDER],
                [
                    'class' => PrivateCacheGcMiddleware::class,
                    'location' => self::CACHE_FOLDER,
                    'probability' => 0.01,
                    'maxAgeSeconds' => 1200,
                    'maxFiles' => 5000,
                    'maxMilliseconds' => 200,
                ],
            ],
            $this->config($configuration)['prependMiddlewares']
        );
    }

    /**
     * Also the only check on the staleness location, which Tent does not keep.
     *
     * @dataProvider configurations
     */
    public function testTheOtherMiddlewaresUseTheSameCacheFolder(string $configuration): void
    {
        $this->assertSame(
            [
                ['class' => SetClientIpMiddleware::class],
                [
                    'class' => CacheCleanupMiddleware::class,
                    'location' => self::CACHE_FOLDER,
                    'clear' => ['collection', 'entity'],
                ],
                [
                    'class' => CacheStalenessMiddleware::class,
                    'location' => self::CACHE_FOLDER,
                    'host' => self::host($configuration),
                    'maxAgeSeconds' => 10,
                ],
            ],
            $this->config($configuration)['middlewares']
        );
    }
}
