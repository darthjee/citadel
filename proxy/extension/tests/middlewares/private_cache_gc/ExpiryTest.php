<?php

namespace Tent\Middlewares\Tests\PrivateCacheGc;

use Tent\Tests\Support\AlreadyGoneSafeRemover;
use Tent\Tests\Support\CacheFixtureBuilder;
use Tent\Tests\Support\FailingSafeRemover;
use Tent\Tests\Support\PrivateCacheGcTestCase;
use Tent\Tests\Support\RecordingSafeRemover;

/**
 * Which files PrivateCacheGcMiddleware deletes, and in which order.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class ExpiryTest extends PrivateCacheGcTestCase
{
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

    public function testRemovesTheMetadataBeforeTheBody(): void
    {
        [$body, $meta] = $this->addExpired('todo.json');
        $remover = new RecordingSafeRemover();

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
        $remover = new FailingSafeRemover();

        $this->collect($this->makeMiddleware(['remover' => $remover]));

        $this->assertKept($files);
        $this->assertSummary(2, 0);
    }

    public function testCountsOnlyTheFilesItRemoved(): void
    {
        $this->addOrphanBodies('todo.json', 2);
        $remover = new AlreadyGoneSafeRemover();

        $this->collect($this->makeMiddleware(['remover' => $remover]));

        $this->assertSummary(2, 0);
    }
}
