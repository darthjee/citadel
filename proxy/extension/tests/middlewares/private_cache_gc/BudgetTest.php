<?php

namespace Tent\Middlewares\Tests\PrivateCacheGc;

use Tent\Tests\Support\PrivateCacheGcTestCase;

/**
 * The file and time budgets of a PrivateCacheGcMiddleware run.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class BudgetTest extends PrivateCacheGcTestCase
{
    private function countExisting(array $files): int
    {
        clearstatcache();

        return count(array_filter($files, 'file_exists'));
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

    /**
     * @dataProvider Tent\Tests\Support\GcMiddlewareCases::startingFolderProvider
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
}
