<?php

namespace Tent\Tests\Support;

use PHPUnit\Framework\TestCase;
use Tent\Log\Logger;
use Tent\Log\LoggerInstance;
use Tent\Middlewares\CacheInvalidateHeaderMiddleware;
use Tent\Models\FolderLocation;
use Tent\Models\Response;

/**
 * Shared setup of the CacheInvalidateHeaderMiddleware tests.
 */
abstract class CacheInvalidateHeaderTestCase extends TestCase
{
    use CacheEntryAssertions;
    use SecretLogAssertions;
    use StrictErrors;

    protected CacheFixtureBuilder $cache;

    protected RecordingCacheDirCleaner $cleaner;

    protected RecordingLoggerInstance $logger;

    protected string $token;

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

        $this->assertNoSecretsLogged($this->logger->messages(), $this->token);
    }

    protected function makeMiddleware(): CacheInvalidateHeaderMiddleware
    {
        return new CacheInvalidateHeaderMiddleware(
            $this->cache->location(),
            'X-Cache-Invalidate',
            $this->cleaner
        );
    }

    protected function makeResponse(array $headers, string $method = 'PATCH', int $httpCode = 200): Response
    {
        return RequestFactory::response(
            $headers,
            RequestFactory::request(['Cookie' => 'access_token=' . $this->token], $method),
            $httpCode
        );
    }

    protected function invalidate(string $paths, string $method = 'PATCH', int $httpCode = 200): Response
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
    protected function addEntries(string $path): array
    {
        return [
            ...$this->cache->addEntry($path, CacheFixtureBuilder::privateHash('alice')),
            ...$this->cache->addEntry($path, CacheFixtureBuilder::sharedHash('page=2')),
        ];
    }

    protected function sortedCleanedPaths(): array
    {
        $paths = $this->cleaner->paths();
        sort($paths);

        return $paths;
    }
}
