<?php

namespace Tent\Middlewares\Tests\PrivateCacheGc;

use InvalidArgumentException;
use ReflectionProperty;
use Tent\Middlewares\PrivateCacheGcMiddleware;
use Tent\Tests\Support\PrivateCacheGcTestCase;

/**
 * PrivateCacheGcMiddleware::build().
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 *
 * @SuppressWarnings(PHPMD.StaticAccess) build() is the factory contract used by
 *     Tent configurations.
 */
class BuildTest extends PrivateCacheGcTestCase
{
    private function configured(PrivateCacheGcMiddleware $middleware): array
    {
        $values = [];

        foreach (['location', 'probability', 'maxAgeSeconds', 'maxFiles', 'maxMilliseconds'] as $name) {
            $property = new ReflectionProperty(PrivateCacheGcMiddleware::class, $name);
            $property->setAccessible(true);
            $values[$name] = $property->getValue($middleware);
        }

        return $values;
    }

    public function testBuildAppliesTheDefaults(): void
    {
        $this->assertSame([
            'location' => './cache',
            'probability' => 0.01,
            'maxAgeSeconds' => 1200,
            'maxFiles' => 5000,
            'maxMilliseconds' => 200,
        ], $this->configured(PrivateCacheGcMiddleware::build(['location' => './cache'])));
    }

    public function testBuildHonoursEveryOption(): void
    {
        $options = [
            'location' => './other',
            'probability' => 1,
            'maxAgeSeconds' => 1,
            'maxFiles' => 2,
            'maxMilliseconds' => 3,
        ];

        $middleware = PrivateCacheGcMiddleware::build(
            $options + ['class' => PrivateCacheGcMiddleware::class]
        );

        $this->assertEquals($options, $this->configured($middleware));
    }

    /**
     * @dataProvider Tent\Tests\Support\GcMiddlewareCases::invalidConfigurationProvider
     */
    public function testBuildRejectsAnInvalidValue(array $attributes): void
    {
        $this->expectException(InvalidArgumentException::class);

        PrivateCacheGcMiddleware::build($attributes);
    }
}
