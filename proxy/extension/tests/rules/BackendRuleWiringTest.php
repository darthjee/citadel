<?php

namespace Tent\Rules\Tests;

use PHPUnit\Framework\TestCase;
use Tent\Cache\AccessTokenRequestHasher;
use Tent\Configuration;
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
use Tent\Models\Rule;
use Tent\RequestHandlers\DefaultProxyRequestHandler;
use Tent\RequestHandlers\RequestHandler;
use Tent\Tests\Support\BackendRuleLoader;

/**
 * Checks the wiring of the shipped backend rules, both as configured and as
 * Tent builds them.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class BackendRuleWiringTest extends TestCase
{
    /**
     * Deliberately not Tent's default `./cache`, so that a location left to the
     * default cannot pass.
     */
    private const CACHE_FOLDER = '/tmp/backend_rule_wiring_cache';

    private const DEV_HOST = 'http://backend:8080';

    protected function tearDown(): void
    {
        Configuration::reset();
    }

    private function load(string $configuration): Rule
    {
        return BackendRuleLoader::load($configuration, self::CACHE_FOLDER);
    }

    private function config(string $configuration): array
    {
        return BackendRuleLoader::handlerConfig($this->load($configuration));
    }

    /**
     * @return array<class-string, object> The built middlewares, by class.
     */
    private function builtMiddlewares(string $configuration): array
    {
        $middlewares = [];

        foreach ($this->middlewareList($configuration) as $middleware) {
            $middlewares[get_class($middleware)] = $middleware;
        }

        return $middlewares;
    }

    /**
     * @return object[] The built middlewares, in the order Tent runs them.
     */
    private function middlewareList(string $configuration): array
    {
        return BackendRuleLoader::read(
            $this->load($configuration)->handler(),
            RequestHandler::class,
            'middlewares'
        );
    }

    private function property(object $object, string $property): mixed
    {
        return BackendRuleLoader::read($object, get_class($object), $property);
    }

    private static function host(string $configuration): string
    {
        return $configuration === BackendRuleLoader::DEV ? self::DEV_HOST : BackendRuleLoader::BACKEND_HOST;
    }

    public static function configurations(): array
    {
        return BackendRuleLoader::configurations();
    }

    /**
     * @dataProvider configurations
     */
    public function testTheRuleMatchesEveryJsonRequest(string $configuration): void
    {
        $this->assertSame(
            [['uri' => '.json', 'type' => 'ends_with']],
            BackendRuleLoader::matchersConfig($this->load($configuration))
        );
    }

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

    public function testBothRulesAreIdenticalApartFromTheHost(): void
    {
        $normalised = [];

        foreach ([BackendRuleLoader::DEV, BackendRuleLoader::PROD] as $configuration) {
            $rule = $this->load($configuration);
            $config = [
                'handler' => BackendRuleLoader::handlerConfig($rule),
                'matchers' => BackendRuleLoader::matchersConfig($rule),
                'name' => $rule->name(),
            ];
            $replaced = 0;

            array_walk_recursive(
                $config,
                static function (mixed &$value) use ($configuration, &$replaced): void {
                    if ($value === self::host($configuration)) {
                        $value = '<host>';
                        $replaced++;
                    }
                }
            );

            // The handler and the stale refresh both reach the backend.
            $this->assertSame(2, $replaced, $configuration);
            $normalised[] = $config;
        }

        $this->assertSame($normalised[0], $normalised[1]);
    }
}
