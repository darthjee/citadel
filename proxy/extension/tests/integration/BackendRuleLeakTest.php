<?php

namespace Tent\Integration\Tests;

use ErrorException;
use PHPUnit\Framework\TestCase;
use Tent\Configuration;
use Tent\Log\Logger;
use Tent\Log\LoggerInstance;
use Tent\Middlewares\PrivateCacheGcMiddleware;
use Tent\Models\ProcessingRequest;
use Tent\Models\Response;
use Tent\RequestHandlers\RequestHandler;
use Tent\Tests\Support\BackendRuleLoader;
use Tent\Tests\Support\CacheFixtureBuilder;
use Tent\Tests\Support\FakeHttpClient;
use Tent\Tests\Support\JwtTestFactory;
use Tent\Tests\Support\RecordingLoggerInstance;

/**
 * Runs the shipped backend rule against a fake backend whose body depends on the
 * caller's cookie, to prove that no caller ever gets another one's response.
 *
 * Covers what depends on the rule and on the backend's cache headers. How the
 * extensions behave together is covered by {@see PrivateCacheInteractionTest}.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 *
 * @SuppressWarnings(PHPMD.StaticAccess) The rule loader and Tent's logger are static.
 */
class BackendRuleLeakTest extends TestCase
{
    private const PATH = '/orgs.json';

    /**
     * The headers the backend sends for each cache class.
     */
    private const USER_SCOPED = [
        'Content-Type: application/json',
        'X-Cache-Allow: true',
        'Cache-Control: private, no-store',
    ];

    private const PUBLIC_CLASS = [
        'Content-Type: application/json',
        'X-Cache-Allow: true',
        'Cache-Control: public, max-age=10',
    ];

    private const NEVER = [
        'Content-Type: application/json',
        'X-Skip-Cache: true',
        'Cache-Control: no-store',
    ];

    private CacheFixtureBuilder $cache;

    private FakeHttpClient $upstream;

    private RecordingLoggerInstance $logger;

    private RequestHandler $handler;

    private int $upstreamStatus = 200;

    private array $upstreamHeaders = self::USER_SCOPED;

    protected function setUp(): void
    {
        $this->cache = new CacheFixtureBuilder();
        $this->logger = new RecordingLoggerInstance();
        Logger::setInstance($this->logger);
        $this->upstream = new FakeHttpClient();
        $this->upstream->respondUsing(fn(array $request): array => [
            'body' => self::bodyFor($request['headers']),
            'httpCode' => $this->upstreamStatus,
            'headers' => $this->upstreamHeaders,
        ]);
        $this->handler = BackendRuleLoader::load(
            BackendRuleLoader::DEV,
            $this->cache->location(),
            $this->upstream
        )->handler();
        $this->neverDrawTheGarbageCollection();
        set_error_handler(static function (int $severity, string $message): bool {
            if (!(error_reporting() & $severity)) {
                return false;
            }

            throw new ErrorException($message, 0, $severity);
        });
    }

    protected function tearDown(): void
    {
        restore_error_handler();
        Logger::setInstance(new LoggerInstance());
        Configuration::reset();
        $this->cache->cleanup();

        foreach ($this->logger->messages() as $message) {
            $this->assertStringNotContainsString('private_', $message);
            $this->assertStringNotContainsString('access_token', $message);
        }
    }

    /**
     * The draw is random, and a run would be left to PHPUnit's own shutdown.
     */
    private function neverDrawTheGarbageCollection(): void
    {
        $middlewares = BackendRuleLoader::read($this->handler, RequestHandler::class, 'middlewares');

        foreach ($middlewares as $middleware) {
            if ($middleware instanceof PrivateCacheGcMiddleware) {
                BackendRuleLoader::write(
                    $middleware,
                    PrivateCacheGcMiddleware::class,
                    'random',
                    static fn(): float => 0.999
                );
            }
        }
    }

    /**
     * @return string The body the fake backend gives to whoever sends these headers.
     */
    private static function bodyFor(array $headers): string
    {
        $cookies = array_filter(
            $headers,
            static fn(string $name): bool => strcasecmp($name, 'Cookie') === 0,
            ARRAY_FILTER_USE_KEY
        );

        return 'body for ' . (implode(' + ', $cookies) ?: 'nobody');
    }

    private function handle(array $headers = [], string $method = 'GET', string $path = self::PATH): Response
    {
        return $this->handler->handleRequest(new ProcessingRequest([
            'requestMethod' => $method,
            'requestPath' => $path,
            'query' => '',
            'headers' => $headers,
            'body' => '',
            'uploadedFiles' => [],
            'postFields' => [],
        ]));
    }

    private static function token(int $subject, int $expiresIn = 900): string
    {
        return JwtTestFactory::expiringAt(time() + $expiresIn, ['sub' => $subject]);
    }

    private static function cookie(string $token): array
    {
        return ['Cookie' => "access_token=$token"];
    }

    private static function privateKey(string $token): string
    {
        return 'private_' . hash('sha256', $token . '|');
    }

    private static function sharedKey(): string
    {
        return hash('sha256', '');
    }

    /**
     * @return string[] The files an entry of the read path is made of, sorted.
     */
    private static function entryFiles(string ...$keys): array
    {
        $files = [];

        foreach ($keys as $key) {
            $files[] = "orgs.json/GET/$key.body.dat";
            $files[] = "orgs.json/GET/$key.meta.json";
        }

        sort($files);

        return $files;
    }

    private function assertCachedFiles(array $expected): void
    {
        $this->assertSame($expected, array_keys($this->cache->files()));
    }

    private function assertUpstreamRequests(int $expected): void
    {
        $this->assertCount($expected, $this->upstream->requests());
    }

    public function testEachCallerGetsItsOwnBodyBothProxiedAndCached(): void
    {
        $alice = self::token(1);
        $bob = self::token(2);

        foreach (['proxied', 'cached'] as $round) {
            foreach ([$alice, $bob] as $token) {
                $response = $this->handle(self::cookie($token));

                $this->assertSame(200, $response->httpCode(), $round);
                $this->assertSame("body for access_token=$token", $response->body(), $round);
            }
        }

        $this->assertUpstreamRequests(2);
        $this->assertCachedFiles(self::entryFiles(self::privateKey($alice), self::privateKey($bob)));
    }

    public function testARequestWithoutACookieNeitherWritesNorFeedsAPerCallerEntry(): void
    {
        $alice = self::token(1);

        $this->handle();
        $this->handle(['Cookie' => 'theme=dark']);

        $this->assertCachedFiles(self::entryFiles(self::sharedKey()));

        $response = $this->handle(self::cookie($alice));

        $this->assertSame("body for access_token=$alice", $response->body());
        $this->assertUpstreamRequests(2);
    }

    public static function errorProvider(): array
    {
        return ['401' => [401], '403' => [403], '404' => [404], '500' => [500]];
    }

    /**
     * The backend sets its cache headers before the handler runs, so errors carry
     * them too.
     *
     * @dataProvider errorProvider
     */
    public function testAUserScopedErrorIsNeverStored(int $status): void
    {
        $this->upstreamStatus = $status;
        $cookie = self::cookie(self::token(1));

        foreach ([$cookie, $cookie, [], []] as $headers) {
            $this->assertSame($status, $this->handle($headers)->httpCode());
        }

        $this->assertUpstreamRequests(4);
        $this->assertCachedFiles([]);
    }

    public static function unusableCookieProvider(): array
    {
        $expired = self::token(1, -1);
        $alice = self::token(1);
        $bob = self::token(2);

        return [
            'expired token' => [self::cookie($expired), [$expired]],
            'two access tokens' => [
                ['Cookie' => "access_token=$alice; access_token=$bob"],
                [$alice, $bob],
            ],
            'two Cookie headers' => [
                ['Cookie' => "access_token=$alice", 'cookie' => "access_token=$bob"],
                [$alice, $bob],
            ],
            'two Cookie headers merged by Apache' => [
                ['Cookie' => "access_token=$alice, access_token=$bob"],
                [$alice, $bob],
            ],
        ];
    }

    /**
     * Every entry such a request could be mistaken for exists beforehand: the
     * shared one and one for each token it carries.
     *
     * @dataProvider unusableCookieProvider
     */
    public function testAnUnusableCookieNeitherReadsNorWritesTheCache(array $headers, array $tokens): void
    {
        $this->handle();
        $files = $this->cache->files();

        foreach (['body.dat', 'meta.json'] as $suffix) {
            $contents = $suffix === 'body.dat'
                ? 'cached'
                : $files['orgs.json/GET/' . self::sharedKey() . ".$suffix"];

            foreach ($tokens as $token) {
                $this->cache->addFile('orgs.json/GET/' . self::privateKey($token) . ".$suffix", $contents);
            }
        }

        $before = $this->cache->files();
        $response = $this->handle($headers);
        $again = $this->handle($headers);

        $this->assertSame(self::bodyFor($headers), $response->body());
        $this->assertSame(self::bodyFor($headers), $again->body());
        $this->assertUpstreamRequests(3);
        $this->assertSame($before, $this->cache->files());
    }

    /**
     * Guards the test above: an entry seeded that way is one the rule can read.
     */
    public function testASeededPerCallerEntryIsReadableByItsOwner(): void
    {
        $token = self::token(1);
        $this->handle();
        $meta = $this->cache->files()['orgs.json/GET/' . self::sharedKey() . '.meta.json'];
        $this->cache->addFile('orgs.json/GET/' . self::privateKey($token) . '.body.dat', 'cached');
        $this->cache->addFile('orgs.json/GET/' . self::privateKey($token) . '.meta.json', $meta);

        $this->assertSame('cached', $this->handle(self::cookie($token))->body());
        $this->assertUpstreamRequests(1);
    }

    public static function optInProvider(): array
    {
        return [
            'no X-Cache-Allow' => [['Content-Type: application/json'], false],
            'never' => [self::NEVER, false],
            'X-Cache-Allow + X-Skip-Cache' => [
                ['Content-Type: application/json', 'X-Cache-Allow: true', 'X-Skip-Cache: true'],
                false,
            ],
            'public' => [self::PUBLIC_CLASS, true],
            'user-scoped' => [self::USER_SCOPED, true],
        ];
    }

    /**
     * @dataProvider optInProvider
     */
    public function testOnlyAnOptedInResponseIsStoredAndPerCaller(array $headers, bool $stored): void
    {
        $this->upstreamHeaders = $headers;
        $alice = self::token(1);
        $bob = self::token(2);

        $this->handle(self::cookie($alice));
        $this->handle(self::cookie($alice));

        $this->assertUpstreamRequests($stored ? 1 : 2);
        $this->assertCachedFiles($stored ? self::entryFiles(self::privateKey($alice)) : []);
        $this->assertSame("body for access_token=$bob", $this->handle(self::cookie($bob))->body());
    }

    /**
     * The rule's `skip_cache_header` applies to requests too. The entry is
     * backdated, so that even a rewrite with the same contents would show.
     */
    public function testAClientSentSkipCacheHeaderBypassesTheCacheWithoutTouchingTheEntry(): void
    {
        $token = self::token(1);
        $cookie = self::cookie($token);
        $entry = self::entryFiles(self::privateKey($token));
        $past = time() - 5;
        $this->handle($cookie);

        foreach ($entry as $file) {
            touch($this->cache->location() . "/$file", $past);
        }

        $before = $this->cache->files();
        $this->upstream->answerWith('fresh', 200, self::USER_SCOPED);

        $bypassing = $this->handle($cookie + ['X-Skip-Cache' => 'true']);

        $this->assertSame('fresh', $bypassing->body());
        $this->assertUpstreamRequests(2);
        $this->assertCachedFiles($entry);
        $this->assertSame($before, $this->cache->files());
        clearstatcache();

        foreach ($entry as $file) {
            $this->assertSame($past, filemtime($this->cache->location() . "/$file"), $file);
        }

        $this->assertSame("body for access_token=$token", $this->handle($cookie)->body());
        $this->assertUpstreamRequests(2);
    }

    /**
     * The write targets an unrelated path, so that only `X-Cache-Invalidate` can
     * clear the entries: Tent's own cleanup does not reach them.
     */
    public function testASuccessfulWriteInvalidatesEveryCallersEntries(): void
    {
        $alice = self::token(1);
        $bob = self::token(2);
        $this->handle(self::cookie($alice));
        $this->handle(self::cookie($bob));
        $entries = self::entryFiles(self::privateKey($alice), self::privateKey($bob));
        $inFlight = [];
        $this->upstream->onRequest(function () use (&$inFlight): void {
            $inFlight = array_keys($this->cache->files());
        });
        $this->upstreamHeaders = [...self::NEVER, 'X-Cache-Invalidate: /orgs.json'];

        $response = $this->handle(self::cookie($alice), 'PATCH', '/unrelated/1.json');

        $this->assertSame($entries, $inFlight, 'the entries outlive the request phase');
        $this->assertSame(self::NEVER, $response->headers());
        $this->assertCachedFiles([]);

        $this->upstreamHeaders = self::USER_SCOPED;
        $this->handle(self::cookie($alice));
        $this->handle(self::cookie($bob));

        $this->assertUpstreamRequests(5);
    }

    public function testAPerCallerEntryNeverReplaysSetCookie(): void
    {
        $setCookie = 'Set-Cookie: access_token=rotated; HttpOnly';
        $this->upstreamHeaders = [...self::USER_SCOPED, $setCookie];
        $token = self::token(1);

        $proxied = $this->handle(self::cookie($token));
        $cached = $this->handle(self::cookie($token));

        $this->assertUpstreamRequests(1);
        $this->assertContains($setCookie, $proxied->headers());
        $this->assertStringNotContainsStringIgnoringCase('Set-Cookie', implode("\n", $cached->headers()));
        $this->assertStringNotContainsStringIgnoringCase('Set-Cookie', implode("\n", $this->cache->files()));
    }
}
