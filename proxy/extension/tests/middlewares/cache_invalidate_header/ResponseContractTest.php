<?php

namespace Tent\Middlewares\Tests\CacheInvalidateHeader;

use Tent\Tests\Support\CacheInvalidateHeaderTestCase;

/**
 * How CacheInvalidateHeaderMiddleware reads and strips the response header.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class ResponseContractTest extends CacheInvalidateHeaderTestCase
{
    public static function ignoredResponseProvider(): array
    {
        return [
            'redirect' => ['POST', 302],
            'client error' => ['POST', 422],
            'server error' => ['DELETE', 500],
            'informational' => ['PUT', 199],
            'GET' => ['GET', 200],
            'HEAD' => ['HEAD', 200],
            'lowercase get' => ['get', 200],
        ];
    }

    /**
     * @dataProvider ignoredResponseProvider
     */
    public function testClearsNothingButStripsTheHeader(string $method, int $httpCode): void
    {
        $files = $this->addEntries('todo.json');

        $response = $this->invalidate('/todo.json', $method, $httpCode);

        $this->assertKept($files);
        $this->assertSame([], $this->cleaner->paths());
        $this->assertSame([], $response->headers());
    }

    public function testStripsEveryHeaderLineAndKeepsTheOthers(): void
    {
        $response = $this->makeMiddleware()->processResponse($this->makeResponse([
            'Content-Type: application/json',
            'X-Cache-Invalidate: /a.json',
            'X-Skip-Cache: 1',
            'x-cache-invalidate:/b.json',
            'X-CACHE-INVALIDATE : /c.json',
            'X-Cache-Invalidate-Not: /d.json',
        ]));

        $this->assertSame([
            'Content-Type: application/json',
            'X-Skip-Cache: 1',
            'X-Cache-Invalidate-Not: /d.json',
        ], $response->headers());
        $this->assertSame(['/a.json', '/b.json', '/c.json'], $this->sortedCleanedPaths());
    }

    public function testMergesLinesAndIgnoresEmptyAndDuplicateEntries(): void
    {
        $this->makeMiddleware()->processResponse($this->makeResponse([
            'X-Cache-Invalidate: , /a.json ,, /b.json,',
            'X-Cache-Invalidate:',
            'X-Cache-Invalidate: /a.json',
        ]));

        $this->assertSame(['/a.json', '/b.json'], $this->sortedCleanedPaths());
        $this->assertSame([], $this->logger->messages('warn'));
    }
}
