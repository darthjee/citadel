<?php

namespace Tent\Tests\Support;

use PHPUnit\Framework\TestCase;
use Tent\Log\Logger;
use Tent\Log\LoggerInstance;
use Tent\Middlewares\PrivateCacheGcMiddleware;
use Tent\Models\Response;

/**
 * Shared setup of the PrivateCacheGcMiddleware tests.
 */
abstract class PrivateCacheGcTestCase extends TestCase
{
    use CacheEntryAssertions;
    use SecretLogAssertions;
    use StrictErrors;

    protected const MAX_AGE = 1200;

    protected const LOCK_FILE = '.private_cache_gc.lock';

    protected CacheFixtureBuilder $cache;

    protected RecordingLoggerInstance $logger;

    protected string $token;

    /**
     * @var callable[] Runs received by the scheduler.
     */
    protected array $scheduled = [];

    protected int $now;

    protected function setUp(): void
    {
        $this->cache = new CacheFixtureBuilder();
        $this->logger = new RecordingLoggerInstance();
        $this->token = JwtTestFactory::expiringAt(time() + 900);
        $this->scheduled = [];
        $this->now = time();
        Logger::setInstance($this->logger);
    }

    protected function tearDown(): void
    {
        Logger::setInstance(new LoggerInstance());
        $this->cache->cleanup();

        $this->assertNoSecretsLogged($this->logger->messages(), $this->token);
    }

    /**
     * @param array $options Overrides, named after the constructor arguments.
     * @return array Constructor arguments of a middleware whose draw always wins
     *               and whose runs are captured.
     */
    protected function middlewareArguments(array $options = []): array
    {
        return $options + [
            'location' => $this->cache->location(),
            'random' => static fn(): float => 0.0,
            'clock' => fn(): float => (float) $this->now,
            'scheduler' => function (callable $run): void {
                $this->scheduled[] = $run;
            },
        ];
    }

    protected function makeMiddleware(array $options = []): PrivateCacheGcMiddleware
    {
        return new PrivateCacheGcMiddleware(...$this->middlewareArguments($options));
    }

    protected function makeResponse(): Response
    {
        return RequestFactory::response(
            ['Content-Type: application/json'],
            RequestFactory::request(['Cookie' => 'access_token=' . $this->token])
        );
    }

    /**
     * Processes a response and executes whatever got scheduled.
     */
    protected function collect(?PrivateCacheGcMiddleware $middleware = null): void
    {
        ($middleware ?? $this->makeMiddleware())->processResponse($this->makeResponse());

        $this->runScheduled();
    }

    protected function runScheduled(): void
    {
        try {
            $this->rethrowWarnings(function (): void {
                foreach ($this->scheduled as $run) {
                    $run();
                }
            });
        } finally {
            $this->scheduled = [];
        }
    }

    protected function old(): int
    {
        return $this->now - self::MAX_AGE - 60;
    }

    /**
     * @return string[] The files of an expired private entry.
     */
    protected function addExpired(string $path, string $seed = 'caller'): array
    {
        return $this->cache->addExpiredEntry(
            $path,
            CacheFixtureBuilder::privateHash($seed),
            self::MAX_AGE + 60,
            $this->now
        );
    }

    /**
     * @return string[] Expired private bodies without metadata, each a single file.
     */
    protected function addOrphanBodies(string $folder, int $count): array
    {
        return $this->cache->addOrphanBodies($folder, $count, $this->old());
    }

    protected function assertSummary(int $visited, int $deleted): void
    {
        $messages = $this->logger->messages('debug');

        $this->assertMatchesRegularExpression(
            "/\Aprivate cache GC done — visited: $visited, deleted: $deleted, duration: [0-9.]+ ms\z/",
            (string) end($messages)
        );
    }
}
