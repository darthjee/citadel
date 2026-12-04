<?php

namespace Tent\Integration\Tests\BackendRuleLeak;

use Tent\Tests\Support\BackendRuleLeakTestCase;
use Tent\Tests\Support\CachePolicyHeaders;

/**
 * What the shipped backend rule stores, bypasses and invalidates, as decided by
 * the backend's cache headers.
 *
 * How the extensions behave together is covered by
 * {@see \Tent\Integration\Tests\PrivateCacheInteraction\DeferralAndInvalidationTest}.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class CacheOptInTest extends BackendRuleLeakTestCase
{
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

    public static function optInProvider(): array
    {
        return [
            'no X-Cache-Allow' => [['Content-Type: application/json'], false],
            'never' => [CachePolicyHeaders::NEVER, false],
            'X-Cache-Allow + X-Skip-Cache' => [
                ['Content-Type: application/json', 'X-Cache-Allow: true', 'X-Skip-Cache: true'],
                false,
            ],
            'public' => [CachePolicyHeaders::PUBLIC_CLASS, true],
            'user-scoped' => [CachePolicyHeaders::USER_SCOPED, true],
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
        $this->upstream->answerWith('fresh', 200, CachePolicyHeaders::USER_SCOPED);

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
        $this->upstreamHeaders = [...CachePolicyHeaders::NEVER, 'X-Cache-Invalidate: /orgs.json'];

        $response = $this->handle(self::cookie($alice), 'PATCH', '/unrelated/1.json');

        $this->assertSame($entries, $inFlight, 'the entries outlive the request phase');
        $this->assertSame(CachePolicyHeaders::NEVER, $response->headers());
        $this->assertCachedFiles([]);

        $this->upstreamHeaders = CachePolicyHeaders::USER_SCOPED;
        $this->handle(self::cookie($alice));
        $this->handle(self::cookie($bob));

        $this->assertUpstreamRequests(5);
    }

    public function testAPerCallerEntryNeverReplaysSetCookie(): void
    {
        $setCookie = 'Set-Cookie: access_token=rotated; HttpOnly';
        $this->upstreamHeaders = [...CachePolicyHeaders::USER_SCOPED, $setCookie];
        $token = self::token(1);

        $proxied = $this->handle(self::cookie($token));
        $cached = $this->handle(self::cookie($token));

        $this->assertUpstreamRequests(1);
        $this->assertContains($setCookie, $proxied->headers());
        $this->assertStringNotContainsStringIgnoringCase('Set-Cookie', implode("\n", $cached->headers()));
        $this->assertStringNotContainsStringIgnoringCase('Set-Cookie', implode("\n", $this->cache->files()));
    }
}
