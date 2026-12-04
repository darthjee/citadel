<?php

namespace Tent\Cache\Tests;

use Iterator;
use PHPUnit\Framework\TestCase;
use Tent\Cache\CacheFolderWalker;
use Tent\Tests\Support\CacheFixtureBuilder;
use UnexpectedValueException;

/**
 * Unit tests for CacheFolderWalker.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 *
 * @SuppressWarnings(PHPMD.StaticAccess) CacheFolderWalker is a stateless static
 *     helper over the filesystem, exercised here against a real fixture.
 */
class CacheFolderWalkerTest extends TestCase
{
    private CacheFixtureBuilder $cache;

    protected function setUp(): void
    {
        $this->cache = new CacheFixtureBuilder();
        $this->cache->addFile('a/b/file.json');
        $this->cache->addFile('a/.dot-file');
        $this->cache->addFile('.dot-folder/file.json');
        $this->cache->addFile('top-file.json');

        $outside = $this->cache->outside();
        file_put_contents($outside . '/target.json', '{}');
        symlink($outside, $this->cache->location() . '/folder-link');
        symlink($outside . '/target.json', $this->cache->location() . '/a/file-link');
    }

    protected function tearDown(): void
    {
        $this->cache->cleanup();
    }

    public function testEntriesListsFoldersAndFilesSkippingDotsAndLinks(): void
    {
        $names = $this->names(CacheFolderWalker::entries($this->cache->location()));

        $this->assertEqualsCanonicalizing(['a', 'a/b', 'a/b/file.json', 'top-file.json'], $names);
    }

    public function testEntriesYieldsFoldersBeforeTheirChildren(): void
    {
        $names = $this->names(CacheFolderWalker::entries($this->cache->location()));

        $this->assertLessThan(array_search('a/b', $names, true), array_search('a', $names, true));
        $this->assertLessThan(array_search('a/b/file.json', $names, true), array_search('a/b', $names, true));
    }

    public function testFoldersListsOnlyRealNonDotFolders(): void
    {
        $names = $this->names(CacheFolderWalker::folders($this->cache->location()));

        $this->assertSame(['a', 'a/b'], $names);
    }

    public function testTopFoldersListsDirectRealNonDotFolders(): void
    {
        $this->cache->addFile('c/file.json');
        $root = $this->cache->location();

        $this->assertSame([$root . '/a', $root . '/c'], CacheFolderWalker::topFolders($root));
    }

    public function testTopFoldersOfAMissingRootIsEmpty(): void
    {
        $this->assertSame([], CacheFolderWalker::topFolders($this->cache->location() . '/missing'));
    }

    public function testEntriesOfAMissingRootThrows(): void
    {
        $this->expectException(UnexpectedValueException::class);

        CacheFolderWalker::entries($this->cache->location() . '/missing');
    }

    public function testFoldersOfAMissingRootThrows(): void
    {
        $this->expectException(UnexpectedValueException::class);

        CacheFolderWalker::folders($this->cache->location() . '/missing');
    }

    public function testEntriesSurvivesAFolderRemovedDuringTheWalk(): void
    {
        $this->assertWalkSurvivesRemoval(CacheFolderWalker::entries($this->cache->location()));
    }

    public function testFoldersSurvivesAFolderRemovedDuringTheWalk(): void
    {
        $this->assertWalkSurvivesRemoval(CacheFolderWalker::folders($this->cache->location()));
    }

    /**
     * Removes the fixture folder `a/b` right after it is listed, before it gets
     * opened.
     */
    private function assertWalkSurvivesRemoval(Iterator $entries): void
    {
        $vanishing = $this->cache->location() . '/a/b';
        $seen = [];

        foreach ($entries as $entry) {
            if ($entry->getPathname() === $vanishing) {
                CacheFixtureBuilder::removeTree($vanishing);
            }

            $seen[] = $entry->getPathname();
        }

        $this->assertContains($vanishing, $seen);
        $this->assertNotContains($vanishing . '/file.json', $seen);
        $this->assertDirectoryDoesNotExist($vanishing);
    }

    /**
     * @return string[] The walked paths, relative to the cache location, in order.
     */
    private function names(Iterator $entries): array
    {
        $names = [];

        foreach ($entries as $entry) {
            $names[] = substr($entry->getPathname(), strlen($this->cache->location()) + 1);
        }

        return $names;
    }
}
