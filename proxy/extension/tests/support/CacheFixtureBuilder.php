<?php

namespace Tent\Tests\Support;

use FilesystemIterator;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

/**
 * Builds a throwaway cache location on disk, following Tent's layout:
 * `<location>/<path>/<METHOD>/<hash>.body.dat` and `<hash>.meta.json`.
 */
class CacheFixtureBuilder
{
    private string $root;

    public function __construct()
    {
        $this->root = sys_get_temp_dir() . '/cache_fixture_' . bin2hex(random_bytes(8));

        mkdir($this->root . '/cache', 0755, true);
    }

    /**
     * @return string The cache location.
     */
    public function location(): string
    {
        return $this->root . '/cache';
    }

    /**
     * @return string A folder next to the cache location, for symlink targets.
     */
    public function outside(): string
    {
        $folder = $this->root . '/outside';

        if (!is_dir($folder)) {
            mkdir($folder, 0755, true);
        }

        return $folder;
    }

    /**
     * @param string $seed Anything identifying the caller.
     * @return string A per-caller cache key.
     */
    public static function privateHash(string $seed = 'caller'): string
    {
        return 'private_' . hash('sha256', $seed);
    }

    /**
     * @param string $seed Anything identifying the query.
     * @return string A shared cache key.
     */
    public static function sharedHash(string $seed = ''): string
    {
        return hash('sha256', $seed);
    }

    /**
     * The per-caller key, computed independently of the production hasher, so
     * that a change of the scheme fails the tests.
     *
     * @param string $token The caller's access token.
     * @param string $query The query string.
     * @return string The key.
     */
    public static function callerKey(string $token, string $query = ''): string
    {
        return 'private_' . hash('sha256', $token . '|' . $query);
    }

    /**
     * Writes the body and metadata files of a cache entry.
     *
     * @param string       $path   Request path of the entry.
     * @param string       $hash   Cache key of the entry.
     * @param integer|null $mtime  Modification time of both files; defaults to now.
     * @param string       $method Request method of the entry.
     * @return string[] The body and metadata file paths.
     */
    public function addEntry(string $path, string $hash, ?int $mtime = null, string $method = 'GET'): array
    {
        $folder = $path . '/' . $method;

        return [
            $this->addFile($folder . '/' . $hash . '.body.dat', '{}', $mtime),
            $this->addFile($folder . '/' . $hash . '.meta.json', '{"httpCode":200}', $mtime),
        ];
    }

    /**
     * Writes an entry whose files were last modified a while ago.
     *
     * @param string       $path Request path of the entry.
     * @param string       $hash Cache key of the entry.
     * @param integer      $age  Age of both files, in seconds.
     * @param integer|null $now  Time the age counts back from; defaults to now.
     * @return string[] The body and metadata file paths.
     */
    public function addExpiredEntry(string $path, string $hash, int $age, ?int $now = null): array
    {
        return $this->addEntry($path, $hash, ($now ?? time()) - $age);
    }

    /**
     * Writes per-caller bodies without metadata, each a single file.
     *
     * @param string       $folder Request path holding the bodies.
     * @param integer      $count  Number of bodies.
     * @param integer|null $mtime  Modification time; defaults to now.
     * @return string[] The files.
     */
    public function addOrphanBodies(string $folder, int $count, ?int $mtime = null): array
    {
        $files = [];

        for ($index = 0; $index < $count; $index++) {
            $hash = self::privateHash($folder . $index);
            $files[] = $this->addFile("$folder/GET/$hash.body.dat", '{}', $mtime);
        }

        return $files;
    }

    /**
     * Writes any file below the cache location.
     *
     * @param string       $path     File path, relative to the cache location.
     * @param string       $contents File contents.
     * @param integer|null $mtime    Modification time; defaults to now.
     * @return string The full file path.
     */
    public function addFile(string $path, string $contents = '', ?int $mtime = null): string
    {
        $file = $this->location() . '/' . ltrim($path, '/');

        if (!is_dir(dirname($file))) {
            mkdir(dirname($file), 0755, true);
        }

        file_put_contents($file, $contents);
        touch($file, $mtime ?? time());

        return $file;
    }

    /**
     * @return array<string, string> Every cache file, relative to the location, with its contents.
     */
    public function files(): array
    {
        $files = [];
        $entries = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($this->location(), FilesystemIterator::SKIP_DOTS)
        );

        foreach ($entries as $entry) {
            $name = substr($entry->getPathname(), strlen($this->location()) + 1);
            $files[$name] = file_get_contents($entry->getPathname());
        }

        ksort($files);

        return $files;
    }

    /**
     * Removes a folder and its contents, never following symbolic links.
     *
     * @param string $folder The folder to remove; ignored when missing.
     * @return void
     */
    public static function removeTree(string $folder): void
    {
        if (!is_dir($folder) || is_link($folder)) {
            return;
        }

        $entries = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($folder, FilesystemIterator::SKIP_DOTS),
            RecursiveIteratorIterator::CHILD_FIRST
        );

        foreach ($entries as $entry) {
            if ($entry->isDir() && !$entry->isLink()) {
                rmdir($entry->getPathname());
            } else {
                unlink($entry->getPathname());
            }
        }

        rmdir($folder);
    }

    /**
     * Deletes everything the builder created.
     *
     * @return void
     */
    public function cleanup(): void
    {
        self::removeTree($this->root);
    }
}
