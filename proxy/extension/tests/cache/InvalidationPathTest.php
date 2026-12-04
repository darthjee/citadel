<?php

namespace Tent\Cache\Tests;

use PHPUnit\Framework\TestCase;
use Tent\Cache\InvalidationPath;
use Tent\Tests\Support\CacheFixtureBuilder;
use Tent\Tests\Support\CacheInvalidationPathCases;

/**
 * Unit tests for InvalidationPath.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 *
 * @SuppressWarnings(PHPMD.StaticAccess) InvalidationPath is a stateless static
 *     helper, without collaborators to substitute.
 */
class InvalidationPathTest extends TestCase
{
    private const PATTERN = '#\A/[A-Za-z0-9._~/-]+\z#';

    private CacheFixtureBuilder $cache;

    protected function setUp(): void
    {
        $this->cache = new CacheFixtureBuilder();
        $this->cache->addFile('orgs/1/repos/file.json');
        $this->cache->addFile('orgs/.hidden/file.json');
        symlink($this->cache->location() . '/orgs', $this->cache->location() . '/link');
    }

    protected function tearDown(): void
    {
        $this->cache->cleanup();
    }

    public static function acceptedPathProvider(): array
    {
        return [
            'with an extension' => ['/orgs/1.json'],
            'without an extension' => ['/todo'],
            'every punctuation allowed' => ['/a-b_c.d~e'],
        ];
    }

    public static function unwalkablePathProvider(): array
    {
        return [
            'missing folder' => ['/missing'],
            'missing nested folder' => ['/orgs/2'],
            'a file' => ['/orgs/1/repos/file.json'],
            'symbolic link' => ['/link'],
            'below a symbolic link' => ['/link/1'],
            'dot-folder' => ['/orgs/.hidden'],
        ];
    }

    /**
     * @dataProvider acceptedPathProvider
     */
    public function testAcceptsPath(string $path): void
    {
        $this->assertTrue(InvalidationPath::isValid($path, self::PATTERN));
    }

    /**
     * @dataProvider \Tent\Tests\Support\CacheInvalidationPathCases::rejectedPathProvider
     * @see CacheInvalidationPathCases
     */
    public function testRejectsPath(string $path): void
    {
        $this->assertFalse(InvalidationPath::isValid($path, self::PATTERN));
    }

    public function testNestedRealFoldersAreWalkable(): void
    {
        $this->assertTrue(InvalidationPath::isWalkable($this->cache->location(), '/orgs/1/repos'));
    }

    /**
     * @dataProvider unwalkablePathProvider
     */
    public function testPathIsNotWalkable(string $path): void
    {
        $this->assertFalse(InvalidationPath::isWalkable($this->cache->location(), $path));
    }
}
