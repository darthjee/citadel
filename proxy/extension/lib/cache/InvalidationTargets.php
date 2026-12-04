<?php

namespace Tent\Cache;

use Closure;
use Tent\Content\CacheTrash;
use UnexpectedValueException;

/**
 * Expands a request path listed for invalidation into the request paths whose
 * cache folders must be cleared:
 *
 * - a path with an extension (`/orgs/1.json`) stands for itself;
 * - a path without one (`/orgs/1`) stands for `<path>.json`, `<path>` and every
 *   cached path under `<path>/`.
 *
 * Nothing is deleted here. The walk looking for nested folders goes through the
 * injected factory, and only starts when {@see InvalidationPath::isWalkable()}
 * allows it.
 */
final class InvalidationTargets
{
    private string $location;

    private string $cacheFolder;

    private Closure $walk;

    /**
     * @param string  $location    Cache location, without trailing slash.
     * @param string  $cacheFolder Name of the method folder to look for (`GET`).
     * @param Closure $walk        `fn(string $root): Iterator`, yielding the folders below a root.
     */
    public function __construct(string $location, string $cacheFolder, Closure $walk)
    {
        $this->location = $location;
        $this->cacheFolder = $cacheFolder;
        $this->walk = $walk;
    }

    /**
     * The trash folder is left to Tent.
     *
     * @param string $path A valid request path.
     * @return string[] The request paths to clear; empty for the trash folder.
     */
    public function forPath(string $path): array
    {
        if (strcasecmp(explode('/', $path)[1], CacheTrash::NAME) === 0) {
            return [];
        }

        $targets = [$path];

        if (pathinfo($path, PATHINFO_EXTENSION) === '') {
            // Collected before clearing, so no folder is moved away while being walked.
            $targets = array_unique([$path . '.json', $path, ...$this->nestedCachedPaths($path)]);
        }

        return $targets;
    }

    /**
     * @param string $path A valid request path.
     * @return string[] The request paths having a method cache folder under the path's folder.
     */
    private function nestedCachedPaths(string $path): array
    {
        if (!InvalidationPath::isWalkable($this->location, $path)) {
            return [];
        }

        $paths = [];

        try {
            foreach (($this->walk)($this->location . $path) as $folder) {
                if ($folder->getFilename() === $this->cacheFolder) {
                    $paths[] = substr($folder->getPath(), strlen($this->location));
                }
            }
        } catch (UnexpectedValueException) {
            // The folder vanished before it could be opened: nothing left to find.
        }

        return $paths;
    }
}
