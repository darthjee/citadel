<?php

namespace Tent\Middlewares\Tests\CacheInvalidateHeader;

use Tent\Tests\Support\CacheFixtureBuilder;
use Tent\Tests\Support\CacheInvalidateHeaderTestCase;

/**
 * Which entries CacheInvalidateHeaderMiddleware clears.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class SubtreeClearingTest extends CacheInvalidateHeaderTestCase
{
    public function testClearsTheListedSubtreeForEveryCaller(): void
    {
        $cleared = [
            ...$this->addEntries('todo'),
            ...$this->addEntries('todo.json'),
            ...$this->addEntries('todo/1.json'),
            ...$this->addEntries('todo/1/items.json'),
        ];
        $kept = [
            ...$this->addEntries('todos.json'),
            ...$this->addEntries('todo-list/1.json'),
            ...$this->addEntries('orgs.json'),
        ];

        $this->invalidate('/todo');

        $this->assertDeleted($cleared);
        $this->assertKept($kept);
    }

    public function testClearsOnlyItsOwnFolderForAPathWithAnExtension(): void
    {
        $cleared = $this->addEntries('orgs/1.json');
        $kept = [
            ...$this->addEntries('orgs.json'),
            ...$this->addEntries('orgs/2.json'),
            ...$this->addEntries('orgs/1/users.json'),
        ];

        $this->invalidate('/orgs/1.json');

        $this->assertDeleted($cleared);
        $this->assertKept($kept);
    }

    public function testPassesExactlyTheExpectedPathsToTheCleaner(): void
    {
        $this->addEntries('todo');
        $this->addEntries('todo/1.json');
        $this->addEntries('todo/1/items.json');
        $this->addEntries('orgs/1.json');

        $this->invalidate('/todo, /orgs/1.json');

        $this->assertSame(
            ['/orgs/1.json', '/todo', '/todo.json', '/todo/1.json', '/todo/1/items.json'],
            $this->sortedCleanedPaths()
        );
    }

    public function testLeavesNonGetFoldersAlone(): void
    {
        $head = $this->cache->addEntry('todo/1.json', CacheFixtureBuilder::sharedHash(), null, 'HEAD');

        $this->invalidate('/todo');

        $this->assertKept($head);
    }

    public static function writeMethodProvider(): array
    {
        return [['POST'], ['PUT'], ['PATCH'], ['DELETE']];
    }

    /**
     * @dataProvider writeMethodProvider
     */
    public function testClearsOnEveryWriteMethod(string $method): void
    {
        $files = $this->addEntries('todo.json');

        $this->invalidate('/todo.json', $method, 204);

        $this->assertDeleted($files);
    }
}
