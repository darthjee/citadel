<?php

namespace Tent\Middlewares\Tests\CacheInvalidateHeader;

use InvalidArgumentException;
use Tent\Middlewares\CacheInvalidateHeaderMiddleware;
use Tent\Tests\Support\CacheInvalidateHeaderTestCase;

/**
 * CacheInvalidateHeaderMiddleware::build().
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 *
 * @SuppressWarnings(PHPMD.StaticAccess) build() is the factory contract used by
 *     Tent configurations.
 */
class BuildTest extends CacheInvalidateHeaderTestCase
{
    public function testBuildDefaultsTheHeaderAndTheCleaner(): void
    {
        $files = $this->addEntries('todo.json');
        $middleware = CacheInvalidateHeaderMiddleware::build(['location' => $this->cache->location() . '/']);

        $response = $middleware->processResponse($this->makeResponse(['X-Cache-Invalidate: /todo']));

        $this->assertDeleted($files);
        $this->assertSame([], $response->headers());
    }

    public function testBuildHonoursTheHeaderOption(): void
    {
        $files = $this->addEntries('todo.json');
        $middleware = CacheInvalidateHeaderMiddleware::build([
            'location' => $this->cache->location(),
            'header' => 'X-Purge',
        ]);

        $response = $middleware->processResponse(
            $this->makeResponse(['X-Purge: /todo.json', 'X-Cache-Invalidate: /other.json'])
        );

        $this->assertDeleted($files);
        $this->assertSame(['X-Cache-Invalidate: /other.json'], $response->headers());
    }

    public static function invalidConfigurationProvider(): array
    {
        return [
            'missing location' => [[]],
            'null location' => [['location' => null]],
            'empty location' => [['location' => '']],
            'blank location' => [['location' => '  ']],
            'empty header' => [['location' => './cache', 'header' => '']],
            'null header' => [['location' => './cache', 'header' => null]],
        ];
    }

    /**
     * @dataProvider invalidConfigurationProvider
     */
    public function testBuildRejectsAnInvalidConfiguration(array $attributes): void
    {
        $this->expectException(InvalidArgumentException::class);

        CacheInvalidateHeaderMiddleware::build($attributes);
    }
}
