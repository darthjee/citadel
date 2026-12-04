<?php

namespace Tent\Tests\Support;

use Iterator;
use Tent\Middlewares\PrivateCacheGcMiddleware;

/**
 * PrivateCacheGcMiddleware whose entries vanish while being walked: the `c.json`
 * folder before it is opened, `1.json` and `2.json` folders and every file right
 * after being listed.
 */
class VanishingGcMiddleware extends PrivateCacheGcMiddleware
{
    /**
     * @var integer Number of entries removed.
     */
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
}
