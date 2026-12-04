<?php

namespace Tent\Tests\Support;

use Iterator;
use Tent\Middlewares\CacheInvalidateHeaderMiddleware;

/**
 * CacheInvalidateHeaderMiddleware for which one folder vanishes mid-walk.
 */
class VanishingInvalidationMiddleware extends CacheInvalidateHeaderMiddleware
{
    /**
     * @var string The folder to remove.
     */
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
}
