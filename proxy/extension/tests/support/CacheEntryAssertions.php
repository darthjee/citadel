<?php

namespace Tent\Tests\Support;

/**
 * Checks which cache files survived an action.
 */
trait CacheEntryAssertions
{
    /**
     * @param string[] $files File paths.
     */
    protected function assertKept(array $files): void
    {
        foreach ($files as $file) {
            $this->assertFileExists($file);
        }
    }

    /**
     * @param string[] $files File paths.
     */
    protected function assertDeleted(array $files): void
    {
        foreach ($files as $file) {
            $this->assertFileDoesNotExist($file);
        }
    }
}
