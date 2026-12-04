<?php

namespace Tent\Cache\Tests;

use PHPUnit\Framework\TestCase;
use SplFileInfo;
use Tent\Cache\PrivateEntryRemover;
use Tent\Tests\Support\CacheFixtureBuilder;
use Tent\Tests\Support\FailingSafeRemover;
use Tent\Tests\Support\RecordingSafeRemover;
use Tent\Utils\SafeRemover;

/**
 * Unit tests for PrivateEntryRemover.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class PrivateEntryRemoverTest extends TestCase
{
    private const PATTERN = '/\A(private_[0-9a-f]{64})\.(?:body\.dat|meta\.json)\z/';

    private const CUTOFF = 100000;

    private CacheFixtureBuilder $cache;

    private RecordingSafeRemover $remover;

    protected function setUp(): void
    {
        $this->cache = new CacheFixtureBuilder();
        $this->remover = new RecordingSafeRemover();
    }

    protected function tearDown(): void
    {
        $this->cache->cleanup();
    }

    public function testExpiredEntryLosesItsMetadataThenItsBody(): void
    {
        [$body, $meta] = $this->addEntry(CacheFixtureBuilder::privateHash(), self::CUTOFF - 1);

        $this->assertSame(2, $this->removeExpired($body));
        $this->assertSame([$meta, $body], $this->remover->removed);
        $this->assertSame([], $this->cache->files());
    }

    public function testBodyOfAFreshMetadataIsKept(): void
    {
        [$body, $meta] = $this->addEntry(CacheFixtureBuilder::privateHash(), self::CUTOFF - 1);
        touch($meta, self::CUTOFF);

        $this->assertSame(0, $this->removeExpired($body));
        $this->assertSame([], $this->remover->removed);
        $this->assertFileExists($body);
    }

    public function testExpiredOrphanBodyIsRemoved(): void
    {
        [$body] = $this->cache->addOrphanBodies('orgs', 1, self::CUTOFF - 1);

        $this->assertSame(1, $this->removeExpired($body));
        $this->assertFileDoesNotExist($body);
    }

    public function testFreshOrphanBodyIsKept(): void
    {
        [$body] = $this->cache->addOrphanBodies('orgs', 1, self::CUTOFF);

        $this->assertSame(0, $this->removeExpired($body));
        $this->assertFileExists($body);
    }

    public function testSharedEntryIsIgnored(): void
    {
        [$body] = $this->addEntry(CacheFixtureBuilder::sharedHash(), self::CUTOFF - 1);

        $this->assertSame(0, $this->removeExpired($body));
        $this->assertSame([], $this->remover->removed);
    }

    public function testOtherFileNameIsIgnored(): void
    {
        $name = CacheFixtureBuilder::privateHash() . '.body.dat.bak';
        $file = $this->cache->addFile('orgs/GET/' . $name, '{}', self::CUTOFF - 1);

        $this->assertSame(0, $this->removeExpired($file));
        $this->assertSame([], $this->remover->removed);
    }

    public function testSymbolicLinkIsNeverRemoved(): void
    {
        $target = $this->cache->outside() . '/target.dat';
        file_put_contents($target, '{}');
        touch($target, self::CUTOFF - 1);
        $folder = $this->cache->location() . '/orgs';
        mkdir($folder);
        $link = $folder . '/' . CacheFixtureBuilder::privateHash() . '.body.dat';
        symlink($target, $link);

        $this->assertSame(0, $this->removeExpired($link));
        $this->assertTrue(is_link($link));
        $this->assertFileExists($target);
    }

    public function testFailedRemovalIsNotCounted(): void
    {
        [$body, $meta] = $this->addEntry(CacheFixtureBuilder::privateHash(), self::CUTOFF - 1);

        $this->assertSame(0, $this->removeExpired($body, new FailingSafeRemover()));
        $this->assertFileExists($meta);
        $this->assertFileExists($body);
    }

    /**
     * @return string[] The body and metadata file paths.
     */
    private function addEntry(string $hash, int $mtime): array
    {
        return $this->cache->addEntry('orgs', $hash, $mtime);
    }

    private function removeExpired(string $file, ?SafeRemover $remover = null): int
    {
        $entries = new PrivateEntryRemover($remover ?? $this->remover, self::PATTERN, self::CUTOFF);

        return $entries->removeExpired(new SplFileInfo($file));
    }
}
