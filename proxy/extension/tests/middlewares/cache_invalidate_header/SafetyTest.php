<?php

namespace Tent\Middlewares\Tests\CacheInvalidateHeader;

use Tent\Tests\Support\CacheInvalidateHeaderTestCase;
use Tent\Tests\Support\VanishingInvalidationMiddleware;

/**
 * CacheInvalidateHeaderMiddleware against missing, linked, hidden and vanishing folders.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class SafetyTest extends CacheInvalidateHeaderTestCase
{
    public function testAMissingFolderIsANoOp(): void
    {
        $kept = $this->addEntries('orgs.json');

        $this->rethrowWarnings(fn() => $this->invalidate('/missing, /missing/1.json, /orgs/1/missing'));

        $this->assertKept($kept);
        $this->assertSame([], $this->logger->messages('warn'));
    }

    public function testAMissingCacheLocationIsANoOp(): void
    {
        $this->cache->cleanup();

        $this->rethrowWarnings(fn() => $this->invalidate('/todo'));

        $this->assertSame([], $this->logger->messages('warn'));
    }

    public function testDoesNotFollowSymlinksBelowTheSubtree(): void
    {
        $target = $this->cache->outside() . '/target';
        mkdir($target . '/GET', 0755, true);
        file_put_contents($target . '/GET/file', 'survives');
        $inside = $this->addEntries('other/1.json');
        $this->addEntries('todo/1.json');
        symlink($target, $this->cache->location() . '/todo/outside');
        symlink($this->cache->location() . '/other', $this->cache->location() . '/todo/inside');

        $this->invalidate('/todo');

        $this->assertFileExists($target . '/GET/file');
        $this->assertKept($inside);
        $this->assertSame(['/todo', '/todo.json', '/todo/1.json'], $this->sortedCleanedPaths());
    }

    /**
     * @dataProvider Tent\Tests\Support\CacheInvalidationPathCases::symlinkedRootProvider
     */
    public function testDoesNotWalkThroughASymlinkedFolder(string $path, string $link): void
    {
        $kept = $this->addEntries('other/nested/1.json');
        symlink($this->cache->location() . '/other', $this->cache->location() . '/' . $link);

        $this->invalidate($path);

        $this->assertKept($kept);
        $this->assertSame([$path, $path . '.json'], $this->sortedCleanedPaths());
    }

    public function testNeverWalksTheTrashOrOtherDotFolders(): void
    {
        $trashed = [
            ...$this->addEntries('.tent-trash/123.abc/todo.json'),
            ...$this->addEntries('todo/.tent-trash/1.json'),
            ...$this->addEntries('todo/.hidden/1.json'),
        ];

        $this->invalidate('/todo, /.tent-trash, /.tent-trash/123.abc, /.Tent-Trash/123.abc/todo.json');

        $this->assertKept($trashed);
        $this->assertSame(['/todo', '/todo.json'], $this->sortedCleanedPaths());
    }

    public function testToleratesAFolderVanishingMidWalk(): void
    {
        $this->addEntries('todo/a/1.json');
        $this->addEntries('todo/b/1.json');
        $vanishing = $this->cache->location() . '/todo/a';
        $middleware = new VanishingInvalidationMiddleware(
            $this->cache->location(),
            'X-Cache-Invalidate',
            $this->cleaner
        );
        $middleware->vanishing = $vanishing;
        $response = $this->makeResponse(['X-Cache-Invalidate: /todo']);

        $this->rethrowWarnings(fn() => $middleware->processResponse($response));

        $this->assertTrue($middleware->vanished);
        $this->assertSame(['/todo', '/todo.json', '/todo/b/1.json'], $this->sortedCleanedPaths());
        $this->assertSame([], $this->logger->messages('warn'));
    }
}
