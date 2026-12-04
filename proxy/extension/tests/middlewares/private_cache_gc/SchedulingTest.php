<?php

namespace Tent\Middlewares\Tests\PrivateCacheGc;

use Tent\Middlewares\PrivateCacheGcMiddleware;
use Tent\Tests\Support\PrivateCacheGcTestCase;

/**
 * When PrivateCacheGcMiddleware schedules a run.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 *
 * @SuppressWarnings(PHPMD.StaticAccess) build() is the factory contract used by
 *     Tent configurations.
 */
class SchedulingTest extends PrivateCacheGcTestCase
{
    public function testSchedulesOnlyAndLeavesTheResponseUntouched(): void
    {
        $files = $this->addExpired('todo.json');
        $response = $this->makeResponse();

        $result = $this->makeMiddleware()->processResponse($response);

        $this->assertSame($response, $result);
        $this->assertSame('{}', $result->body());
        $this->assertSame(['Content-Type: application/json'], $result->headers());
        $this->assertCount(1, $this->scheduled);
        $this->assertKept($files);
    }

    /**
     * @dataProvider Tent\Tests\Support\GcMiddlewareCases::drawProvider
     */
    public function testSchedulesAccordingToTheDraw(float $probability, float $draw, int $runs): void
    {
        $this->makeMiddleware(['probability' => $probability, 'random' => static fn(): float => $draw])
            ->processResponse($this->makeResponse());

        $this->assertCount($runs, $this->scheduled);
    }

    public function testBuiltWithProbabilityZeroNeverSchedules(): void
    {
        $files = $this->addExpired('todo.json');
        $middleware = PrivateCacheGcMiddleware::build([
            'location' => $this->cache->location(),
            'probability' => 0,
        ]);

        for ($request = 0; $request < 100; $request++) {
            $middleware->processResponse($this->makeResponse());
        }

        $this->assertKept($files);
        $this->assertSame([], $this->logger->messages());
    }

    public function testDoesNothingWhenTheCacheDoesNotExist(): void
    {
        $this->makeMiddleware(['location' => $this->cache->location() . '/missing'])
            ->processResponse($this->makeResponse());

        $this->assertSame([], $this->scheduled);
    }

    /**
     * The working directory may change inside a shutdown function (Apache).
     */
    public function testResolvesARelativeLocationBeforeScheduling(): void
    {
        $files = $this->addExpired('todo.json');
        $previous = getcwd();

        try {
            chdir(dirname($this->cache->location()));
            $this->makeMiddleware(['location' => './cache'])->processResponse($this->makeResponse());
            chdir('/');
            $this->runScheduled();
        } finally {
            chdir($previous);
        }

        $this->assertDeleted($files);
    }
}
