<?php

namespace Tent\Cache\Tests;

use Iterator;
use PHPUnit\Framework\TestCase;
use Tent\Cache\CacheFolderWalker;
use Tent\Cache\InvalidationTargets;
use Tent\Tests\Support\CacheFixtureBuilder;
use UnexpectedValueException;

/**
 * Unit tests for InvalidationTargets.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 *
 * @SuppressWarnings(PHPMD.StaticAccess) CacheFolderWalker is a stateless static
 *     helper, standing for the walk the middleware injects.
 */
class InvalidationTargetsTest extends TestCase
{
    private CacheFixtureBuilder $cache;

    /**
     * @var string[] Roots received by the walk factory, in order.
     */
    private array $walked = [];

    protected function setUp(): void
    {
        $this->cache = new CacheFixtureBuilder();
        $this->cache->addEntry('/orgs/1', CacheFixtureBuilder::sharedHash());
        $this->cache->addEntry('/orgs/1', CacheFixtureBuilder::privateHash());
        $this->cache->addEntry('/orgs/1/repos.json', CacheFixtureBuilder::sharedHash());
        $this->cache->addEntry('/orgs/1/repos/2.json', CacheFixtureBuilder::sharedHash());
        $this->cache->addEntry('/orgs/1/drafts', CacheFixtureBuilder::sharedHash(), null, 'POST');
    }

    protected function tearDown(): void
    {
        $this->cache->cleanup();
    }

    public static function trashPathProvider(): array
    {
        return [
            'the folder itself' => ['/.tent-trash'],
            'below it' => ['/.tent-trash/orgs.json'],
            'in another case' => ['/.Tent-Trash/orgs'],
        ];
    }

    public function testPathWithAnExtensionStandsForItselfWithoutWalking(): void
    {
        $this->assertSame(['/orgs/1/repos.json'], $this->targets()->forPath('/orgs/1/repos.json'));
        $this->assertSame([], $this->walked);
    }

    public function testPathWithoutAnExtensionExpandsToEveryCachedPathBelow(): void
    {
        $targets = $this->targets()->forPath('/orgs/1');

        $this->assertEqualsCanonicalizing(
            ['/orgs/1.json', '/orgs/1', '/orgs/1/repos.json', '/orgs/1/repos/2.json'],
            array_values($targets)
        );
        $this->assertSame(['/orgs/1.json', '/orgs/1'], array_slice(array_values($targets), 0, 2));
    }

    public function testWalkGoesThroughTheInjectedFactory(): void
    {
        $this->targets()->forPath('/orgs/1');

        $this->assertSame([$this->cache->location() . '/orgs/1'], $this->walked);
    }

    /**
     * @dataProvider trashPathProvider
     */
    public function testTrashFolderHasNoTarget(string $path): void
    {
        $this->assertSame([], $this->targets()->forPath($path));
        $this->assertSame([], $this->walked);
    }

    public function testUnwalkablePathIsNotWalked(): void
    {
        $this->assertSame(['/missing.json', '/missing'], $this->targets()->forPath('/missing'));
        $this->assertSame([], $this->walked);
    }

    public function testVanishedRootLeavesThePathItself(): void
    {
        $targets = new InvalidationTargets(
            $this->cache->location(),
            'GET',
            static function (string $root): Iterator {
                throw new UnexpectedValueException('gone ' . $root);
            }
        );

        $this->assertSame(['/orgs/1.json', '/orgs/1'], $targets->forPath('/orgs/1'));
    }

    /**
     * @return InvalidationTargets Targets over the fixture, recording the walks.
     */
    private function targets(): InvalidationTargets
    {
        return new InvalidationTargets(
            $this->cache->location(),
            'GET',
            function (string $root): Iterator {
                $this->walked[] = $root;

                return CacheFolderWalker::folders($root);
            }
        );
    }
}
