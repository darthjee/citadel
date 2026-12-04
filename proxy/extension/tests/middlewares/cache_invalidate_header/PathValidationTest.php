<?php

namespace Tent\Middlewares\Tests\CacheInvalidateHeader;

use Tent\Tests\Support\CacheInvalidateHeaderTestCase;

/**
 * The paths CacheInvalidateHeaderMiddleware refuses.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class PathValidationTest extends CacheInvalidateHeaderTestCase
{
    /**
     * @dataProvider Tent\Tests\Support\CacheInvalidationPathCases::rejectedPathProvider
     */
    public function testRefusesAndLogsAnUnsafePath(string $path): void
    {
        $files = [...$this->addEntries('todo'), ...$this->addEntries('todo/1.json')];
        $files = [...$files, ...$this->addEntries('todo.json'), ...$this->addEntries('orgs.json')];

        $this->invalidate($path);

        $this->assertKept($files);
        $this->assertSame([], $this->cleaner->paths());
        $this->assertSame(
            ['cache invalidation refused — path: ' . json_encode($path, JSON_INVALID_UTF8_SUBSTITUTE)],
            $this->logger->messages()
        );
    }

    public function testARefusedPathDoesNotStopTheOthers(): void
    {
        $files = $this->addEntries('orgs.json');

        $this->invalidate('/, /orgs.json');

        $this->assertDeleted($files);
        $this->assertCount(1, $this->logger->messages('warn'));
    }
}
