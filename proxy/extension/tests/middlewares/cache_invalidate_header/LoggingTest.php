<?php

namespace Tent\Middlewares\Tests\CacheInvalidateHeader;

use Tent\Tests\Support\CacheInvalidateHeaderTestCase;

/**
 * What CacheInvalidateHeaderMiddleware logs after a run.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class LoggingTest extends CacheInvalidateHeaderTestCase
{
    public function testLogsTheDurationWithoutAnyFileName(): void
    {
        $this->addEntries('todo.json');

        $this->invalidate('/todo');

        $messages = $this->logger->messages('debug');
        $this->assertMatchesRegularExpression(
            '/\Acache invalidation done — paths: 1, duration: [0-9.]+ ms\z/',
            end($messages)
        );
    }
}
