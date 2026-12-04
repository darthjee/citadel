<?php

namespace Tent\Middlewares\Tests\PrivateCacheGc;

use Tent\Tests\Support\CacheFixtureBuilder;
use Tent\Tests\Support\PrivateCacheGcTestCase;
use Tent\Tests\Support\VanishingGcMiddleware;

/**
 * What a PrivateCacheGcMiddleware run never follows, enters or trips over.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class SafetyTest extends PrivateCacheGcTestCase
{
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
        $middleware = new VanishingGcMiddleware(...$this->middlewareArguments());

        $this->collect($middleware);

        $this->assertSame(6, $middleware->vanished);
        $this->assertSame([], $this->logger->messages('warn'));
        $this->assertSummary(0, 0);
    }
}
