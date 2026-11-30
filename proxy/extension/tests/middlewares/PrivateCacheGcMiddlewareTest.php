<?php

namespace Tent\Middlewares\Tests;

use ErrorException;
use InvalidArgumentException;
use Iterator;
use PHPUnit\Framework\TestCase;
use ReflectionProperty;
use RuntimeException;
use Tent\Log\Logger;
use Tent\Log\LoggerInstance;
use Tent\Middlewares\PrivateCacheGcMiddleware;
use Tent\Models\ProcessingRequest;
use Tent\Models\Response;
use Tent\Tests\Support\CacheFixtureBuilder;
use Tent\Tests\Support\JwtTestFactory;
use Tent\Tests\Support\RecordingLoggerInstance;
use Tent\Utils\RemovalResult;
use Tent\Utils\SafeRemover;

/**
 * Unit tests for PrivateCacheGcMiddleware.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 *
 * @SuppressWarnings(PHPMD.StaticAccess) build() is the factory contract used by
 *     Tent configurations.
 */
class PrivateCacheGcMiddlewareTest extends TestCase
{
    private const MAX_AGE = 1200;

    private const LOCK_FILE = '.private_cache_gc.lock';

    private CacheFixtureBuilder $cache;

    private RecordingLoggerInstance $logger;

    private string $token;

    /**
     * @var callable[] Runs received by the scheduler.
     */
    private array $scheduled = [];

    private int $now;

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

        foreach ($this->logger->messages() as $message) {
            $this->assertStringNotContainsString('private_', $message);
            $this->assertStringNotContainsString($this->token, $message);
        }
    }

    /**
     * Builds a middleware whose draw always wins and whose runs are captured.
     * Options are named after the constructor arguments.
     */
    private function makeMiddleware(array $options = []): PrivateCacheGcMiddleware
    {
        return new PrivateCacheGcMiddleware(...$options + [
            'location' => $this->cache->location(),
            'random' => static fn(): float => 0.0,
            'clock' => fn(): float => (float) $this->now,
            'scheduler' => function (callable $run): void {
                $this->scheduled[] = $run;
            },
        ]);
    }

    private function makeResponse(): Response
    {
        return new Response([
            'body' => '{}',
            'httpCode' => 200,
            'headers' => ['Content-Type: application/json'],
            'request' => new ProcessingRequest(['headers' => ['Cookie' => 'access_token=' . $this->token]]),
        ]);
    }

    /**
     * Processes a response and executes whatever got scheduled.
     */
    private function collect(?PrivateCacheGcMiddleware $middleware = null): void
    {
        ($middleware ?? $this->makeMiddleware())->processResponse($this->makeResponse());

        $this->runScheduled();
    }

    private function runScheduled(): void
    {
        set_error_handler(static function (int $severity, string $message): bool {
            if (!(error_reporting() & $severity)) {
                return false;
            }

            throw new ErrorException($message, 0, $severity);
        });

        try {
            foreach ($this->scheduled as $run) {
                $run();
            }
        } finally {
            restore_error_handler();
            $this->scheduled = [];
        }
    }

    private function old(): int
    {
        return $this->now - self::MAX_AGE - 60;
    }

    /**
     * @return string[] The files of an expired private entry.
     */
    private function addExpired(string $path, string $seed = 'caller'): array
    {
        return $this->cache->addEntry($path, CacheFixtureBuilder::privateHash($seed), $this->old());
    }

    /**
     * Writes expired private bodies without metadata, each a single file.
     *
     * @return string[] The files.
     */
    private function addOrphanBodies(string $folder, int $count): array
    {
        $files = [];

        for ($index = 0; $index < $count; $index++) {
            $hash = CacheFixtureBuilder::privateHash($folder . $index);
            $files[] = $this->cache->addFile("$folder/GET/$hash.body.dat", '{}', $this->old());
        }

        return $files;
    }

    private function countExisting(array $files): int
    {
        clearstatcache();

        return count(array_filter($files, 'file_exists'));
    }

    private function assertDeleted(array $files): void
    {
        foreach ($files as $file) {
            $this->assertFileDoesNotExist($file);
        }
    }

    private function assertKept(array $files): void
    {
        foreach ($files as $file) {
            $this->assertFileExists($file);
        }
    }

    private function assertSummary(int $visited, int $deleted): void
    {
        $messages = $this->logger->messages('debug');

        $this->assertMatchesRegularExpression(
            "/\Aprivate cache GC done — visited: $visited, deleted: $deleted, duration: [0-9.]+ ms\z/",
            (string) end($messages)
        );
    }

    public function testDeletesOnlyExpiredPrivateFiles(): void
    {
        $expired = [...$this->addExpired('todo.json'), ...$this->addExpired('orgs/1/users.json', 'bob')];
        $young = $this->cache->addEntry(
            'todo.json',
            CacheFixtureBuilder::privateHash('young'),
            $this->now - self::MAX_AGE + 60
        );
        $shared = $this->cache->addEntry('todo.json', CacheFixtureBuilder::sharedHash(), $this->old());
        $hash = CacheFixtureBuilder::privateHash('other');
        $lookalikes = [];

        foreach (
            [
                "$hash.body.dat.tmp-0123456789abcdef",
                "$hash.meta.json.refreshing",
                "x$hash.body.dat",
                "$hash.txt",
                'private_abc.body.dat',
                'private_' . str_repeat('g', 64) . '.meta.json',
                'domain_' . str_repeat('a', 64) . '.body.dat',
            ] as $name
        ) {
            $lookalikes[] = $this->cache->addFile("todo.json/GET/$name", '{}', $this->old());
        }

        $this->collect();

        $this->assertDeleted($expired);
        $this->assertKept([...$young, ...$shared, ...$lookalikes]);
        $this->assertDirectoryExists($this->cache->location() . '/orgs/1/users.json/GET');
        // An expired entry counts once: its sibling is gone when its turn comes.
        $this->assertSummary(13, 4);
    }

    public function testLeavesTheLockFileAlone(): void
    {
        $lock = $this->cache->addFile(self::LOCK_FILE, '', $this->old());
        $this->addExpired('todo.json');

        $this->collect();

        $this->assertFileExists($lock);
    }

    public function testRemovesTheMetadataBeforeTheBody(): void
    {
        [$body, $meta] = $this->addExpired('todo.json');
        $remover = new class extends SafeRemover {
            public array $removed = [];

            public function removeFile(string $path): RemovalResult
            {
                $this->removed[] = $path;

                return parent::removeFile($path);
            }
        };

        $this->collect($this->makeMiddleware(['remover' => $remover]));

        $this->assertSame([basename($meta), basename($body)], array_map('basename', $remover->removed));
    }

    public function testKeepsAnOldBodyWhoseMetadataIsYoung(): void
    {
        $hash = CacheFixtureBuilder::privateHash();
        $body = $this->cache->addFile("todo.json/GET/$hash.body.dat", '{}', $this->old());
        $meta = $this->cache->addFile("todo.json/GET/$hash.meta.json", '{}', $this->now);

        $this->collect();

        $this->assertKept([$body, $meta]);
    }

    public function testKeepsTheBodyWhenTheMetadataCannotBeRemoved(): void
    {
        $files = $this->addExpired('todo.json');
        $remover = new class extends SafeRemover {
            public function removeFile(string $path): RemovalResult
            {
                return RemovalResult::Failed;
            }
        };

        $this->collect($this->makeMiddleware(['remover' => $remover]));

        $this->assertKept($files);
        $this->assertSummary(2, 0);
    }

    public function testCountsOnlyTheFilesItRemoved(): void
    {
        $this->addOrphanBodies('todo.json', 2);
        $remover = new class extends SafeRemover {
            public function removeFile(string $path): RemovalResult
            {
                unlink($path);

                return RemovalResult::AlreadyGone;
            }
        };

        $this->collect($this->makeMiddleware(['remover' => $remover]));

        $this->assertSummary(2, 0);
    }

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

    public static function drawProvider(): array
    {
        return [
            'below the probability' => [0.5, 0.49, 1],
            'equal to the probability' => [0.5, 0.5, 0],
            'above the probability' => [0.01, 0.99, 0],
            'always' => [1.0, 0.999999, 1],
            'disabled' => [0.0, 0.0, 0],
        ];
    }

    /**
     * @dataProvider drawProvider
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

    public function testStopsAtTheFileBudgetAcrossFolders(): void
    {
        $files = [...$this->addOrphanBodies('a.json', 4), ...$this->addOrphanBodies('b.json', 4)];

        $this->collect($this->makeMiddleware(['maxFiles' => 6]));

        $this->assertSame(2, $this->countExisting($files));
        $this->assertSummary(6, 6);
    }

    /**
     * The clock advances 30 ms per reading: one at the start, then one before
     * each entry (the `GET` folder, then the files).
     */
    public function testStopsAtTheTimeBudget(): void
    {
        $files = $this->addOrphanBodies('a.json', 10);
        $ticks = 0;
        $clock = function () use (&$ticks): float {
            return $this->now + 0.03 * $ticks++;
        };

        $this->collect($this->makeMiddleware(['maxMilliseconds' => 100, 'clock' => $clock]));

        $this->assertSame(8, $this->countExisting($files));
        $this->assertSummary(2, 2);
    }

    public static function startingFolderProvider(): array
    {
        return [
            'first' => [0.0, 'a.json'],
            'second' => [0.34, 'b.json'],
            'last' => [0.99, 'c.json'],
        ];
    }

    /**
     * @dataProvider startingFolderProvider
     */
    public function testStartsFromARandomTopLevelFolder(float $second, string $start): void
    {
        $files = [];

        foreach (['a.json', 'b.json', 'c.json'] as $folder) {
            $files[$folder] = $this->addOrphanBodies($folder, 1)[0];
        }

        // First reading is the draw, second picks the folder.
        $readings = [0.0, $second];
        $random = static function () use (&$readings): float {
            return array_shift($readings);
        };

        $this->collect($this->makeMiddleware(['maxFiles' => 1, 'random' => $random]));

        $this->assertFileDoesNotExist($files[$start]);
        $this->assertSame(2, $this->countExisting($files));
    }

    public function testWrapsAroundToCoverEveryFolder(): void
    {
        $files = [];

        foreach (['a.json', 'b.json', 'c.json'] as $folder) {
            $files = [...$files, ...$this->addOrphanBodies($folder, 1)];
        }

        $readings = [0.0, 0.99];
        $random = static function () use (&$readings): float {
            return array_shift($readings);
        };

        $this->collect($this->makeMiddleware(['random' => $random]));

        $this->assertDeleted($files);
    }

    public function testNeverFollowsSymlinks(): void
    {
        $outside = $this->cache->outside();
        $hash = CacheFixtureBuilder::privateHash();
        mkdir($outside . '/GET');
        $targets = [$outside . "/GET/$hash.body.dat", $outside . "/GET/$hash.meta.json"];

        foreach ($targets as $target) {
            file_put_contents($target, '{}');
            touch($target, $this->old());
        }

        $this->cache->addFile('todo.json/GET/keep', '', $this->old());
        $location = $this->cache->location();
        $links = [
            $location . '/linked-top',
            $location . '/todo.json/linked-folder',
            $location . "/todo.json/GET/$hash.body.dat",
            $location . "/todo.json/GET/$hash.meta.json",
        ];
        symlink($outside, $links[0]);
        symlink($outside, $links[1]);
        symlink($targets[0], $links[2]);
        symlink($targets[1], $links[3]);

        $this->collect();

        $this->assertKept($targets);

        foreach ($links as $link) {
            $this->assertTrue(is_link($link));
        }
    }

    public function testKeepsAnOldBodyWhoseMetadataIsASymlink(): void
    {
        $hash = CacheFixtureBuilder::privateHash();
        $body = $this->cache->addFile("todo.json/GET/$hash.body.dat", '{}', $this->old());
        symlink($this->cache->outside() . '/missing', dirname($body) . "/$hash.meta.json");

        $this->collect();

        $this->assertFileExists($body);
    }

    public function testNeverEntersTheTrashNorOtherDotFolders(): void
    {
        $files = [
            ...$this->addExpired('.tent-trash/123.0123456789abcdef'),
            ...$this->addExpired('.hidden'),
            ...$this->addExpired('todo.json/.tent-trash'),
            ...$this->addExpired('todo.json/.hidden'),
        ];

        $this->collect();

        $this->assertKept($files);
        $this->assertSummary(0, 0);
    }

    public function testToleratesFilesAndFoldersVanishingMidWalk(): void
    {
        $this->addExpired('a/1.json');
        $this->addExpired('a/2.json');
        $this->addOrphanBodies('b.json', 3);
        $this->addExpired('c.json');
        $clock = fn(): float => (float) $this->now;
        $scheduler = function (callable $run): void {
            $this->scheduled[] = $run;
        };
        $middleware = new class (
            $this->cache->location(),
            random: static fn(): float => 0.0,
            clock: $clock,
            scheduler: $scheduler
        ) extends PrivateCacheGcMiddleware {
            public int $vanished = 0;

            protected function createIterator(string $folder): Iterator
            {
                // The whole top folder is gone before it gets opened.
                if (basename($folder) === 'c.json') {
                    CacheFixtureBuilder::removeTree($folder);
                    $this->vanished++;
                }

                foreach (parent::createIterator($folder) as $key => $entry) {
                    // A nested folder, then every file, goes right after being listed.
                    if ($entry->getFilename() === '1.json' || $entry->getFilename() === '2.json') {
                        CacheFixtureBuilder::removeTree($entry->getPathname());
                        $this->vanished++;
                    } elseif (!$entry->isDir()) {
                        unlink($entry->getPathname());
                        $this->vanished++;
                    }

                    yield $key => $entry;
                }
            }
        };

        $this->collect($middleware);

        $this->assertSame(6, $middleware->vanished);
        $this->assertSame([], $this->logger->messages('warn'));
        $this->assertSummary(0, 0);
    }

    public function testPrintsNothing(): void
    {
        $this->addExpired('todo.json');
        $this->expectOutputString('');

        $this->collect();
    }

    public function testPrintsNothingAndLogsOnlyTheClassWhenTheRunThrows(): void
    {
        $files = $this->addExpired('todo.json');
        $remover = new class extends SafeRemover {
            public function removeFile(string $path): RemovalResult
            {
                echo 'noise ' . $path;

                throw new RuntimeException('cannot remove ' . $path);
            }
        };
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

    private function configured(PrivateCacheGcMiddleware $middleware): array
    {
        $values = [];

        foreach (['location', 'probability', 'maxAgeSeconds', 'maxFiles', 'maxMilliseconds'] as $name) {
            $property = new ReflectionProperty(PrivateCacheGcMiddleware::class, $name);
            $property->setAccessible(true);
            $values[$name] = $property->getValue($middleware);
        }

        return $values;
    }

    public function testBuildAppliesTheDefaults(): void
    {
        $this->assertSame([
            'location' => './cache',
            'probability' => 0.01,
            'maxAgeSeconds' => 1200,
            'maxFiles' => 5000,
            'maxMilliseconds' => 200,
        ], $this->configured(PrivateCacheGcMiddleware::build(['location' => './cache'])));
    }

    public function testBuildHonoursEveryOption(): void
    {
        $options = [
            'location' => './other',
            'probability' => 1,
            'maxAgeSeconds' => 1,
            'maxFiles' => 2,
            'maxMilliseconds' => 3,
        ];

        $middleware = PrivateCacheGcMiddleware::build(
            $options + ['class' => PrivateCacheGcMiddleware::class]
        );

        $this->assertEquals($options, $this->configured($middleware));
    }

    public static function invalidConfigurationProvider(): array
    {
        $cases = [
            'missing location' => [[]],
            'empty location' => [['location' => '']],
            'blank location' => [['location' => ' ']],
            'null location' => [['location' => null]],
        ];
        $invalid = [
            'probability' => [-0.01, 1.01, NAN, '0.5', null],
            'maxAgeSeconds' => [0, -1, 1.5, '1200', null],
            'maxFiles' => [0, -1, 1.5, '5000', null],
            'maxMilliseconds' => [0, -1, 1.5, '200', null],
        ];

        foreach ($invalid as $option => $values) {
            foreach ($values as $value) {
                $label = $option . ' ' . var_export($value, true);
                $cases[$label] = [['location' => './cache', $option => $value]];
            }
        }

        return $cases;
    }

    /**
     * @dataProvider invalidConfigurationProvider
     */
    public function testBuildRejectsAnInvalidValue(array $attributes): void
    {
        $this->expectException(InvalidArgumentException::class);

        PrivateCacheGcMiddleware::build($attributes);
    }
}
