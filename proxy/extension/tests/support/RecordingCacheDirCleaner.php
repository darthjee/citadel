<?php

namespace Tent\Tests\Support;

use Tent\Content\CacheDirCleaner;

/**
 * CacheDirCleaner double recording every `cleanPath()` call before delegating
 * to the real cleaner.
 */
class RecordingCacheDirCleaner extends CacheDirCleaner
{
    /**
     * @var string[] Paths received by cleanPath(), in order.
     */
    private array $paths = [];

    /**
     * @param string $path Concrete request path to clear.
     * @return void
     */
    public function cleanPath(string $path): void
    {
        $this->paths[] = $path;

        parent::cleanPath($path);
    }

    /**
     * @return string[] The recorded paths.
     */
    public function paths(): array
    {
        return $this->paths;
    }
}
