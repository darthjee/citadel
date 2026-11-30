<?php

namespace Tent\Middlewares\Tests;

use ErrorException;
use InvalidArgumentException;
use Iterator;
use PHPUnit\Framework\TestCase;
use Tent\Log\Logger;
use Tent\Log\LoggerInstance;
use Tent\Middlewares\CacheInvalidateHeaderMiddleware;
use Tent\Models\FolderLocation;
use Tent\Models\ProcessingRequest;
use Tent\Models\Response;
use Tent\Tests\Support\CacheFixtureBuilder;
use Tent\Tests\Support\JwtTestFactory;
use Tent\Tests\Support\RecordingCacheDirCleaner;
use Tent\Tests\Support\RecordingLoggerInstance;

/**
 * Unit tests for CacheInvalidateHeaderMiddleware.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 *
 * @SuppressWarnings(PHPMD.StaticAccess) build() is the factory contract used by
 *     Tent configurations.
 */
class CacheInvalidateHeaderMiddlewareTest extends TestCase
{
    private CacheFixtureBuilder $cache;

    private RecordingCacheDirCleaner $cleaner;

    private RecordingLoggerInstance $logger;

    private string $token;

    protected function setUp(): void
    {
        $this->cache = new CacheFixtureBuilder();
        $this->cleaner = new RecordingCacheDirCleaner(new FolderLocation($this->cache->location()));
        $this->logger = new RecordingLoggerInstance();
        $this->token = JwtTestFactory::expiringAt(time() + 900);
        Logger::setInstance($this->logger);
    }

    protected function tearDown(): void
    {
        Logger::setInstance(new LoggerInstance());
        $this->cache->cleanup();

        foreach ($this->logger->messages() as $message) {
            $this->assertStringNotContainsString($this->token, $message);
            $this->assertStringNotContainsString(explode('.', $this->token)[1], $message);
            $this->assertStringNotContainsStringIgnoringCase('access_token', $message);
            $this->assertStringNotContainsString('private_', $message);
        }
    }

    private function makeMiddleware(): CacheInvalidateHeaderMiddleware
    {
        return new CacheInvalidateHeaderMiddleware(
            $this->cache->location(),
            'X-Cache-Invalidate',
            $this->cleaner
        );
    }

    private function makeResponse(array $headers, string $method = 'PATCH', int $httpCode = 200): Response
    {
        return new Response([
            'body' => '{}',
            'httpCode' => $httpCode,
            'headers' => $headers,
            'request' => new ProcessingRequest([
                'requestMethod' => $method,
                'headers' => ['Cookie' => 'access_token=' . $this->token],
            ]),
        ]);
    }

    private function invalidate(string $paths, string $method = 'PATCH', int $httpCode = 200): Response
    {
        return $this->makeMiddleware()->processResponse(
            $this->makeResponse(["X-Cache-Invalidate: $paths"], $method, $httpCode)
        );
    }

    /**
     * Writes a private and a shared entry for the path.
     *
     * @return string[] The four files.
     */
    private function addEntries(string $path): array
    {
        return [
            ...$this->cache->addEntry($path, CacheFixtureBuilder::privateHash('alice')),
            ...$this->cache->addEntry($path, CacheFixtureBuilder::sharedHash('page=2')),
        ];
    }

    private function assertCleared(array $files): void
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

    private function sortedCleanedPaths(): array
    {
        $paths = $this->cleaner->paths();
        sort($paths);

        return $paths;
    }

    private function failOnWarnings(callable $action): void
    {
        set_error_handler(static function (int $severity, string $message): bool {
            if (!(error_reporting() & $severity)) {
                return false;
            }

            throw new ErrorException($message, 0, $severity);
        });

        try {
            $action();
        } finally {
            restore_error_handler();
        }
    }

    public function testClearsTheListedSubtreeForEveryCaller(): void
    {
        $cleared = [
            ...$this->addEntries('todo'),
            ...$this->addEntries('todo.json'),
            ...$this->addEntries('todo/1.json'),
            ...$this->addEntries('todo/1/items.json'),
        ];
        $kept = [
            ...$this->addEntries('todos.json'),
            ...$this->addEntries('todo-list/1.json'),
            ...$this->addEntries('orgs.json'),
        ];

        $this->invalidate('/todo');

        $this->assertCleared($cleared);
        $this->assertKept($kept);
    }

    public function testClearsOnlyItsOwnFolderForAPathWithAnExtension(): void
    {
        $cleared = $this->addEntries('orgs/1.json');
        $kept = [
            ...$this->addEntries('orgs.json'),
            ...$this->addEntries('orgs/2.json'),
            ...$this->addEntries('orgs/1/users.json'),
        ];

        $this->invalidate('/orgs/1.json');

        $this->assertCleared($cleared);
        $this->assertKept($kept);
    }

    public function testPassesExactlyTheExpectedPathsToTheCleaner(): void
    {
        $this->addEntries('todo');
        $this->addEntries('todo/1.json');
        $this->addEntries('todo/1/items.json');
        $this->addEntries('orgs/1.json');

        $this->invalidate('/todo, /orgs/1.json');

        $this->assertSame(
            ['/orgs/1.json', '/todo', '/todo.json', '/todo/1.json', '/todo/1/items.json'],
            $this->sortedCleanedPaths()
        );
    }

    public function testLeavesNonGetFoldersAlone(): void
    {
        $head = $this->cache->addEntry('todo/1.json', CacheFixtureBuilder::sharedHash(), null, 'HEAD');

        $this->invalidate('/todo');

        $this->assertKept($head);
    }

    public static function writeMethodProvider(): array
    {
        return [['POST'], ['PUT'], ['PATCH'], ['DELETE']];
    }

    /**
     * @dataProvider writeMethodProvider
     */
    public function testClearsOnEveryWriteMethod(string $method): void
    {
        $files = $this->addEntries('todo.json');

        $this->invalidate('/todo.json', $method, 204);

        $this->assertCleared($files);
    }

    public static function ignoredResponseProvider(): array
    {
        return [
            'redirect' => ['POST', 302],
            'client error' => ['POST', 422],
            'server error' => ['DELETE', 500],
            'informational' => ['PUT', 199],
            'GET' => ['GET', 200],
            'HEAD' => ['HEAD', 200],
            'lowercase get' => ['get', 200],
        ];
    }

    /**
     * @dataProvider ignoredResponseProvider
     */
    public function testClearsNothingButStripsTheHeader(string $method, int $httpCode): void
    {
        $files = $this->addEntries('todo.json');

        $response = $this->invalidate('/todo.json', $method, $httpCode);

        $this->assertKept($files);
        $this->assertSame([], $this->cleaner->paths());
        $this->assertSame([], $response->headers());
    }

    public function testStripsEveryHeaderLineAndKeepsTheOthers(): void
    {
        $response = $this->makeMiddleware()->processResponse($this->makeResponse([
            'Content-Type: application/json',
            'X-Cache-Invalidate: /a.json',
            'X-Skip-Cache: 1',
            'x-cache-invalidate:/b.json',
            'X-CACHE-INVALIDATE : /c.json',
            'X-Cache-Invalidate-Not: /d.json',
        ]));

        $this->assertSame([
            'Content-Type: application/json',
            'X-Skip-Cache: 1',
            'X-Cache-Invalidate-Not: /d.json',
        ], $response->headers());
        $this->assertSame(['/a.json', '/b.json', '/c.json'], $this->sortedCleanedPaths());
    }

    public function testMergesLinesAndIgnoresEmptyAndDuplicateEntries(): void
    {
        $this->makeMiddleware()->processResponse($this->makeResponse([
            'X-Cache-Invalidate: , /a.json ,, /b.json,',
            'X-Cache-Invalidate:',
            'X-Cache-Invalidate: /a.json',
        ]));

        $this->assertSame(['/a.json', '/b.json'], $this->sortedCleanedPaths());
        $this->assertSame([], $this->logger->messages('warn'));
    }

    public function testAMissingFolderIsANoOp(): void
    {
        $kept = $this->addEntries('orgs.json');

        $this->failOnWarnings(fn() => $this->invalidate('/missing, /missing/1.json, /orgs/1/missing'));

        $this->assertKept($kept);
        $this->assertSame([], $this->logger->messages('warn'));
    }

    public function testAMissingCacheLocationIsANoOp(): void
    {
        $this->cache->cleanup();

        $this->failOnWarnings(fn() => $this->invalidate('/todo'));

        $this->assertSame([], $this->logger->messages('warn'));
    }

    public function testDoesNotFollowSymlinksBelowTheSubtree(): void
    {
        $target = $this->cache->outside() . '/target';
        mkdir($target . '/GET', 0755, true);
        file_put_contents($target . '/GET/file', 'survives');
        $inside = $this->addEntries('other/1.json');
        $this->addEntries('todo/1.json');
        symlink($target, $this->cache->location() . '/todo/outside');
        symlink($this->cache->location() . '/other', $this->cache->location() . '/todo/inside');

        $this->invalidate('/todo');

        $this->assertFileExists($target . '/GET/file');
        $this->assertKept($inside);
        $this->assertSame(['/todo', '/todo.json', '/todo/1.json'], $this->sortedCleanedPaths());
    }

    public static function symlinkedRootProvider(): array
    {
        return [
            'the folder itself' => ['/link', 'link'],
            'an intermediate folder' => ['/link/nested', 'link'],
        ];
    }

    /**
     * @dataProvider symlinkedRootProvider
     */
    public function testDoesNotWalkThroughASymlinkedFolder(string $path, string $link): void
    {
        $kept = $this->addEntries('other/nested/1.json');
        symlink($this->cache->location() . '/other', $this->cache->location() . '/' . $link);

        $this->invalidate($path);

        $this->assertKept($kept);
        $this->assertSame([$path, $path . '.json'], $this->sortedCleanedPaths());
    }

    public function testNeverWalksTheTrashOrOtherDotFolders(): void
    {
        $trashed = [
            ...$this->addEntries('.tent-trash/123.abc/todo.json'),
            ...$this->addEntries('todo/.tent-trash/1.json'),
            ...$this->addEntries('todo/.hidden/1.json'),
        ];

        $this->invalidate('/todo, /.tent-trash, /.tent-trash/123.abc, /.Tent-Trash/123.abc/todo.json');

        $this->assertKept($trashed);
        $this->assertSame(['/todo', '/todo.json'], $this->sortedCleanedPaths());
    }

    public function testToleratesAFolderVanishingMidWalk(): void
    {
        $this->addEntries('todo/a/1.json');
        $this->addEntries('todo/b/1.json');
        $vanishing = $this->cache->location() . '/todo/a';
        $middleware = new class (
            $this->cache->location(),
            'X-Cache-Invalidate',
            $this->cleaner
        ) extends CacheInvalidateHeaderMiddleware {
            public string $vanishing = '';

            public bool $vanished = false;

            protected function createIterator(string $root): Iterator
            {
                foreach (parent::createIterator($root) as $key => $folder) {
                    // Deleted after being listed, right before it gets opened.
                    if ($folder->getPathname() === $this->vanishing) {
                        CacheFixtureBuilder::removeTree($this->vanishing);
                        $this->vanished = true;
                    }

                    yield $key => $folder;
                }
            }
        };
        $middleware->vanishing = $vanishing;
        $response = $this->makeResponse(['X-Cache-Invalidate: /todo']);

        $this->failOnWarnings(fn() => $middleware->processResponse($response));

        $this->assertTrue($middleware->vanished);
        $this->assertSame(['/todo', '/todo.json', '/todo/b/1.json'], $this->sortedCleanedPaths());
        $this->assertSame([], $this->logger->messages('warn'));
    }

    public static function rejectedPathProvider(): array
    {
        return [
            'root' => ['/'],
            'relative' => ['todo.json'],
            'absolute URL' => ['http://example.com/todo.json'],
            'dot segment' => ['/todo/./1.json'],
            'parent segment' => ['/todo/../orgs.json'],
            'trailing parent segment' => ['/todo/..'],
            'double slash' => ['/todo//1.json'],
            'leading double slash' => ['//todo.json'],
            'trailing slash' => ['/todo/'],
            'query string' => ['/todo.json?page=1'],
            'fragment' => ['/todo.json#top'],
            'percent-encoding' => ['/todo/%2e%2e/orgs.json'],
            'space' => ['/to do.json'],
            'backslash' => ['/todo\\1.json'],
            'wildcard' => ['/todo/*'],
            'control character' => ["/todo\n.json"],
            'invalid UTF-8' => ["/todo\xff.json"],
        ];
    }

    /**
     * @dataProvider rejectedPathProvider
     */
    public function testRefusesAndLogsAnUnsafePath(string $path): void
    {
        $files = [...$this->addEntries('todo'), ...$this->addEntries('todo/1.json')];
        $files = [...$files, ...$this->addEntries('todo.json'), ...$this->addEntries('orgs.json')];

        $this->invalidate($path);

        $this->assertKept($files);
        $this->assertSame([], $this->cleaner->paths());
        $this->assertSame(
            ['cache invalidation refused — path: ' . json_encode($path, JSON_INVALID_UTF8_SUBSTITUTE)],
            $this->logger->messages()
        );
    }

    public function testARefusedPathDoesNotStopTheOthers(): void
    {
        $files = $this->addEntries('orgs.json');

        $this->invalidate('/, /orgs.json');

        $this->assertCleared($files);
        $this->assertCount(1, $this->logger->messages('warn'));
    }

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

    public function testRemovesAClientSentHeaderFromTheRequest(): void
    {
        $request = new ProcessingRequest(['headers' => [
            'Cookie' => 'access_token=' . $this->token,
            'X-Cache-Invalidate' => '/todo',
            'x-cache-invalidate' => '/orgs',
            'X-Other' => 'kept',
        ]]);

        $result = $this->makeMiddleware()->processRequest($request);

        $this->assertSame(
            ['Cookie' => 'access_token=' . $this->token, 'X-Other' => 'kept'],
            $result->headers()
        );
        $this->assertSame([], $this->cleaner->paths());
    }

    public function testBuildDefaultsTheHeaderAndTheCleaner(): void
    {
        $files = $this->addEntries('todo.json');
        $middleware = CacheInvalidateHeaderMiddleware::build(['location' => $this->cache->location() . '/']);

        $response = $middleware->processResponse($this->makeResponse(['X-Cache-Invalidate: /todo']));

        $this->assertCleared($files);
        $this->assertSame([], $response->headers());
    }

    public function testBuildHonoursTheHeaderOption(): void
    {
        $files = $this->addEntries('todo.json');
        $middleware = CacheInvalidateHeaderMiddleware::build([
            'location' => $this->cache->location(),
            'header' => 'X-Purge',
        ]);

        $response = $middleware->processResponse(
            $this->makeResponse(['X-Purge: /todo.json', 'X-Cache-Invalidate: /other.json'])
        );

        $this->assertCleared($files);
        $this->assertSame(['X-Cache-Invalidate: /other.json'], $response->headers());
    }

    public static function invalidConfigurationProvider(): array
    {
        return [
            'missing location' => [[]],
            'null location' => [['location' => null]],
            'empty location' => [['location' => '']],
            'blank location' => [['location' => '  ']],
            'empty header' => [['location' => './cache', 'header' => '']],
            'null header' => [['location' => './cache', 'header' => null]],
        ];
    }

    /**
     * @dataProvider invalidConfigurationProvider
     */
    public function testBuildRejectsAnInvalidConfiguration(array $attributes): void
    {
        $this->expectException(InvalidArgumentException::class);

        CacheInvalidateHeaderMiddleware::build($attributes);
    }
}
