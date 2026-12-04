<?php

namespace Tent\Middlewares\Tests\PrivateCacheGc;

use Tent\Tests\Support\PrivateCacheGcTestCase;

/**
 * The lock held by a PrivateCacheGcMiddleware run.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class LockTest extends PrivateCacheGcTestCase
{
    public function testLeavesTheLockFileAlone(): void
    {
        $lock = $this->cache->addFile(self::LOCK_FILE, '', $this->old());
        $this->addExpired('todo.json');

        $this->collect();

        $this->assertFileExists($lock);
    }

    public function testSkipsTheRunWhileAnotherHoldsTheLock(): void
    {
        $files = $this->addExpired('todo.json');
        $lock = fopen($this->cache->location() . '/' . self::LOCK_FILE, 'c');
        $this->assertTrue(flock($lock, LOCK_EX | LOCK_NB));

        try {
            $this->collect();
            $this->assertKept($files);
            $this->assertSame([], $this->logger->messages());
        } finally {
            fclose($lock);
        }

        $this->collect();

        $this->assertDeleted($files);
    }

    public function testReleasesTheLockAfterTheRun(): void
    {
        $this->collect();

        $lock = fopen($this->cache->location() . '/' . self::LOCK_FILE, 'c');
        $this->assertTrue(flock($lock, LOCK_EX | LOCK_NB));
        fclose($lock);
    }

    public function testSkipsTheRunWhenTheLockPathIsASymlink(): void
    {
        $files = $this->addExpired('todo.json');
        $target = $this->cache->outside() . '/lock-target';
        $link = $this->cache->location() . '/' . self::LOCK_FILE;
        symlink($target, $link);

        $this->collect();

        $this->assertKept($files);
        $this->assertFileDoesNotExist($target);
        $this->assertTrue(is_link($link));
        $this->assertSame(
            ['private cache GC skipped — lock file is a symbolic link'],
            $this->logger->messages()
        );
    }
}
