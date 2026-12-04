<?php

namespace Tent\Integration\Tests\BackendRuleLeak;

use Tent\Tests\Support\BackendRuleLeakTestCase;

/**
 * Runs the shipped backend rule against a fake backend whose body depends on the
 * caller's cookie, to prove that no caller ever gets another one's response.
 *
 * How the extensions behave together is covered by
 * {@see \Tent\Integration\Tests\PrivateCacheInteraction\CompositionTest}.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class CallerIsolationTest extends BackendRuleLeakTestCase
{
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
}
