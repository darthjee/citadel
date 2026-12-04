<?php

namespace Tent\Cache;

use SplFileInfo;
use Tent\Utils\RemovalResult;
use Tent\Utils\SafeRemover;

/**
 * Expiry rule of the per-caller cache entries: deletes the expired body and
 * metadata files of the entry a file belongs to.
 *
 * The metadata goes first, and the body only once the metadata is gone, so a
 * live entry is never broken. Symbolic links are never removed. Nothing is
 * printed, and a file which vanished raises no warning.
 */
final class PrivateEntryRemover
{
    private SafeRemover $remover;

    private string $filePattern;

    private float $cutoff;

    /**
     * @param SafeRemover $remover     Deletes the files.
     * @param string      $filePattern Pattern of the entry file names, capturing the entry key.
     * @param float       $cutoff      Modification times strictly below this are expired.
     */
    public function __construct(SafeRemover $remover, string $filePattern, float $cutoff)
    {
        $this->remover = $remover;
        $this->filePattern = $filePattern;
        $this->cutoff = $cutoff;
    }

    /**
     * Deletes the expired files of the private entry a file belongs to, if any.
     *
     * @param SplFileInfo $file Any file of the cache.
     * @return integer The number of files removed.
     */
    public function removeExpired(SplFileInfo $file): int
    {
        if (preg_match($this->filePattern, $file->getFilename(), $matches) !== 1) {
            return 0;
        }

        $entry = $file->getPath() . '/' . $matches[1];
        $meta = $entry . '.meta.json';
        $body = $entry . '.body.dat';
        $deleted = $this->removeIfExpired($meta);

        clearstatcache(true, $meta);

        if (!file_exists($meta) && !is_link($meta)) {
            $deleted += $this->removeIfExpired($body);
        }

        return $deleted;
    }

    /**
     * @return integer 1 when the file was expired and this call removed it, 0 otherwise.
     */
    private function removeIfExpired(string $path): int
    {
        clearstatcache(true, $path);

        if (is_link($path) || !is_file($path)) {
            return 0;
        }

        // Silenced: a vanished file must not log a warning naming it.
        $modified = @filemtime($path);

        if ($modified === false || $modified >= $this->cutoff) {
            return 0;
        }

        return $this->remover->removeFile($path) === RemovalResult::Removed ? 1 : 0;
    }
}
