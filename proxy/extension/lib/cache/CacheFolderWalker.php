<?php

namespace Tent\Cache;

use Closure;
use FilesystemIterator;
use Iterator;
use RecursiveCallbackFilterIterator;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use SplFileInfo;
use UnexpectedValueException;

/**
 * Standalone static helper walking a cache folder defensively.
 *
 * Every walk follows the same rules: symbolic links and dot entries (Tent's
 * `.tent-trash` among them) are neither listed nor entered. The recursive walks
 * yield a folder before its children, and skip a folder which cannot be opened
 * any more.
 */
final class CacheFolderWalker
{
    /**
     * Walks the files and folders below a folder.
     *
     * @param string $folder Folder to walk.
     * @return Iterator The files and folders, parents before their children.
     * @throws UnexpectedValueException When the folder cannot be opened.
     */
    public static function entries(string $folder): Iterator
    {
        return self::walk(
            $folder,
            static fn(SplFileInfo $entry): bool => !str_starts_with($entry->getFilename(), '.')
                && !$entry->isLink()
        );
    }

    /**
     * Walks the folders below a root folder.
     *
     * @param string $root Folder to walk.
     * @return Iterator The folders, parents before their children.
     * @throws UnexpectedValueException When the root cannot be opened.
     */
    public static function folders(string $root): Iterator
    {
        return self::walk(
            $root,
            static fn(SplFileInfo $entry): bool => !$entry->isLink()
                && $entry->isDir()
                && !str_starts_with($entry->getFilename(), '.')
        );
    }

    /**
     * Lists the folders directly below a root folder.
     *
     * @param string $root Folder to list.
     * @return string[] Direct, real, non-dot sub-folders of $root, in scandir order;
     *                  empty when the root cannot be listed.
     */
    public static function topFolders(string $root): array
    {
        $folders = [];

        foreach (@scandir($root) ?: [] as $name) {
            $folder = $root . '/' . $name;

            if (!str_starts_with($name, '.') && !is_link($folder) && is_dir($folder)) {
                $folders[] = $folder;
            }
        }

        return $folders;
    }

    /**
     * @param string  $folder Folder to walk.
     * @param Closure $filter Tells whether an entry is listed (and entered).
     * @return Iterator The accepted entries, parents before their children.
     * @throws UnexpectedValueException When the folder cannot be opened.
     */
    private static function walk(string $folder, Closure $filter): Iterator
    {
        $entries = new RecursiveCallbackFilterIterator(
            new RecursiveDirectoryIterator($folder, FilesystemIterator::SKIP_DOTS),
            $filter
        );

        return new RecursiveIteratorIterator(
            $entries,
            RecursiveIteratorIterator::SELF_FIRST,
            RecursiveIteratorIterator::CATCH_GET_CHILD
        );
    }
}
