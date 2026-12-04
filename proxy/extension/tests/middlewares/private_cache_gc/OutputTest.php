<?php

namespace Tent\Middlewares\Tests\PrivateCacheGc;

use Tent\Tests\Support\PrivateCacheGcTestCase;
use Tent\Tests\Support\ThrowingSafeRemover;

/**
 * What a PrivateCacheGcMiddleware run prints and logs.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class OutputTest extends PrivateCacheGcTestCase
{
    public function testPrintsNothing(): void
    {
        $this->addExpired('todo.json');
        $this->expectOutputString('');

        $this->collect();
    }

    public function testPrintsNothingAndLogsOnlyTheClassWhenTheRunThrows(): void
    {
        $files = $this->addExpired('todo.json');
        $remover = new ThrowingSafeRemover();
        $level = ob_get_level();
        $this->expectOutputString('');

        $this->collect($this->makeMiddleware(['remover' => $remover]));

        $this->assertSame($level, ob_get_level());
        $this->assertKept($files);
        $this->assertSame(
            ['private cache GC failed — RuntimeException'],
            $this->logger->messages()
        );

        $lock = fopen($this->cache->location() . '/' . self::LOCK_FILE, 'c');
        $this->assertTrue(flock($lock, LOCK_EX | LOCK_NB), 'the lock must be released');
        fclose($lock);
    }
}
