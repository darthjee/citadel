<?php

namespace Tent\Cache;

use Tent\Utils\FileUtils;

/**
 * Standalone static helper checking the request paths listed for cache
 * invalidation: whether a path is acceptable, and whether its folder in the
 * cache may be walked.
 */
final class InvalidationPath
{
    /**
     * A path is accepted only when it matches the pattern and has no `.` or `..`
     * segment, no `//` and no trailing `/`.
     *
     * @param string $path    The listed path.
     * @param string $pattern Regular expression the path must match.
     * @return boolean Whether the path may be cleared.
     */
    public static function isValid(string $path, string $pattern): bool
    {
        return preg_match($pattern, $path) === 1
            && !str_contains($path, '//')
            && !str_ends_with($path, '/')
            && FileUtils::hasSafeSegments($path);
    }

    /**
     * Whether each segment of the path is, below the cache location, a real
     * folder which is neither a symbolic link nor a dot-folder.
     *
     * @param string $location Cache location, without trailing slash.
     * @param string $path     A valid request path.
     * @return boolean Whether the path's folder may be walked.
     */
    public static function isWalkable(string $location, string $path): bool
    {
        $folder = $location;

        foreach (explode('/', ltrim($path, '/')) as $segment) {
            $folder .= '/' . $segment;

            if (str_starts_with($segment, '.') || is_link($folder) || !is_dir($folder)) {
                return false;
            }
        }

        return true;
    }
}
