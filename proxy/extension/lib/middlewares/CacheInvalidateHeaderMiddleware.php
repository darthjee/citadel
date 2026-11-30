<?php

namespace Tent\Middlewares;

use FilesystemIterator;
use InvalidArgumentException;
use Iterator;
use RecursiveCallbackFilterIterator;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use SplFileInfo;
use Tent\Content\CacheDirCleaner;
use Tent\Content\CacheTrash;
use Tent\Log\Logger;
use Tent\Models\FolderLocation;
use Tent\Models\ProcessingRequest;
use Tent\Models\Response;
use Tent\Utils\FileUtils;
use UnexpectedValueException;

/**
 * Lets the backend invalidate cache entries through the `X-Cache-Invalidate`
 * response header: a comma-separated list of absolute request paths, possibly
 * spread over several header lines.
 *
 * Entries are cleared only for a 2xx response to a method other than GET and
 * HEAD, synchronously, before the response reaches the client, and for every
 * caller (private and shared entries) and query string:
 *
 * - a path with an extension (`/orgs/1.json`) clears that path's cache folder;
 * - a path without one (`/orgs/1`) clears `<path>.json`, `<path>` and every
 *   cached path under `<path>/`.
 *
 * Only `GET` cache folders are cleared. All deletion goes through
 * {@see CacheDirCleaner::cleanPath()} (Tent 1.4.0 or later): atomic, tolerant of
 * concurrent deletion and confined to the cache location. The walk looking for
 * nested folders never follows symbolic links nor enters dot-folders, such as
 * Tent's `.tent-trash`.
 *
 * A path is accepted only when it matches `^/[A-Za-z0-9._~/-]+$` and has no `.`
 * or `..` segment, no `//` and no trailing `/`; `/` alone is rejected too, as it
 * would wipe the whole cache. A rejected path is logged as a warning.
 *
 * The header is always removed from the response, whatever its status or
 * method, and a client-sent copy is removed from the request.
 *
 * Clearing has no time budget, its cost grows with the number of entries under
 * the listed paths. A GET in flight during a write may store the old data again
 * after the invalidation ran: this race is accepted.
 *
 * It must be wired in `prependMiddlewares`, so that the header is stripped
 * before `FileCacheMiddleware` stores response headers. Its order relative to
 * the cache guard does not matter.
 *
 * `location` must match the cache folder of the handler.
 *
 * ## Usage in configuration
 *
 * ```php
 * 'prependMiddlewares' => [
 *     [
 *         'class' => 'Tent\\Middlewares\\CacheInvalidateHeaderMiddleware',
 *         'location' => $cacheFolder
 *     ]
 * ]
 * ```
 */
class CacheInvalidateHeaderMiddleware extends Middleware
{
    private const DEFAULT_HEADER = 'X-Cache-Invalidate';

    private const PATH_PATTERN = '#\A/[A-Za-z0-9._~/-]+\z#';

    private const READ_METHODS = ['GET', 'HEAD'];

    private const CACHE_FOLDER = 'GET';

    private string $location;

    private string $header;

    private CacheDirCleaner $cleaner;

    /**
     * @param string               $location Base cache folder.
     * @param string               $header   Name of the invalidation header.
     * @param CacheDirCleaner|null $cleaner  Deletes the cache folders; defaults to one on `$location`.
     */
    public function __construct(string $location, string $header, ?CacheDirCleaner $cleaner = null)
    {
        $this->location = rtrim($location, '/');
        $this->header = $header;
        $this->cleaner = $cleaner ?? new CacheDirCleaner(new FolderLocation($location));
    }

    /**
     * Builds the middleware from its configuration.
     *
     * @param array $attributes Requires 'location'; supports 'header' (defaults to `X-Cache-Invalidate`).
     * @return self The constructed middleware.
     * @throws InvalidArgumentException If 'location' is missing, or either value is not a non-empty string.
     */
    public static function build(array $attributes): self
    {
        $values = $attributes + ['location' => null, 'header' => self::DEFAULT_HEADER];

        foreach (['location', 'header'] as $name) {
            if (!is_string($values[$name]) || trim($values[$name]) === '') {
                throw new InvalidArgumentException($name . ' must be a non-empty string');
            }
        }

        return new self($values['location'], $values['header']);
    }

    /**
     * Removes every client-sent copy of the invalidation header.
     *
     * @param ProcessingRequest $request The incoming request.
     * @return ProcessingRequest The request without the header.
     */
    public function processRequest(ProcessingRequest $request): ProcessingRequest
    {
        foreach (array_keys($request->headers()) as $name) {
            if ($this->isInvalidationHeader((string) $name)) {
                $request->removeHeader((string) $name);
            }
        }

        return $request;
    }

    /**
     * Strips the invalidation header and, after a successful write, clears the
     * paths it lists.
     *
     * @param Response $response The response to process.
     * @return Response The response without the header.
     */
    public function processResponse(Response $response): Response
    {
        $paths = [];
        $kept = [];

        foreach ($response->headers() as $line) {
            [$name, $value] = explode(':', $line, 2) + [1 => ''];

            if (!$this->isInvalidationHeader(trim($name))) {
                $kept[] = $line;
                continue;
            }

            array_push($paths, ...array_map('trim', explode(',', $value)));
        }

        $response->setHeaders($kept);

        if ($response->isSuccessful() && $this->isWrite($response)) {
            $this->invalidate(array_unique(array_filter($paths, static fn(string $path): bool => $path !== '')));
        }

        return $response;
    }

    /**
     * Builds the walk over the folders below a root folder. Symbolic links and
     * dot-folders are neither listed nor entered, and a folder which cannot be
     * opened any more is skipped.
     *
     * Protected as a test seam, to simulate concurrent deletions.
     *
     * @param string $root Folder to walk.
     * @return Iterator The folders, parents before their children.
     * @throws UnexpectedValueException When the root cannot be opened.
     */
    protected function createIterator(string $root): Iterator
    {
        $folders = new RecursiveCallbackFilterIterator(
            new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS),
            static fn(SplFileInfo $entry): bool => !$entry->isLink()
                && $entry->isDir()
                && !str_starts_with($entry->getFilename(), '.')
        );

        return new RecursiveIteratorIterator(
            $folders,
            RecursiveIteratorIterator::SELF_FIRST,
            RecursiveIteratorIterator::CATCH_GET_CHILD
        );
    }

    private function isInvalidationHeader(string $name): bool
    {
        return strcasecmp($name, $this->header) === 0;
    }

    private function isWrite(Response $response): bool
    {
        $method = strtoupper((string) $response->request()->requestMethod());

        return !in_array($method, self::READ_METHODS, true);
    }

    /**
     * Clears every acceptable path, logging the refused ones.
     *
     * @param string[] $paths The listed paths.
     */
    private function invalidate(array $paths): void
    {
        $startedAt = hrtime(true);
        $cleared = 0;

        foreach ($paths as $path) {
            if (!$this->isValidPath($path)) {
                Logger::warn(
                    'cache invalidation refused — path: ' . json_encode($path, JSON_INVALID_UTF8_SUBSTITUTE)
                );
                continue;
            }

            $this->clear($path);
            $cleared++;
        }

        if ($cleared > 0) {
            Logger::debug(sprintf(
                'cache invalidation done — paths: %d, duration: %.1f ms',
                $cleared,
                (hrtime(true) - $startedAt) / 1_000_000
            ));
        }
    }

    private function isValidPath(string $path): bool
    {
        return preg_match(self::PATH_PATTERN, $path) === 1
            && !str_contains($path, '//')
            && !str_ends_with($path, '/')
            && FileUtils::hasSafeSegments($path);
    }

    /**
     * Clears the cache folders covered by a valid path. The trash folder is left
     * to Tent.
     */
    private function clear(string $path): void
    {
        if (strcasecmp(explode('/', $path)[1], CacheTrash::NAME) === 0) {
            return;
        }

        $targets = [$path];

        if (pathinfo($path, PATHINFO_EXTENSION) === '') {
            // Collected before clearing, so no folder is moved away while being walked.
            $targets = array_unique([$path . '.json', $path, ...$this->nestedCachedPaths($path)]);
        }

        foreach ($targets as $target) {
            $this->cleaner->cleanPath($target);
        }
    }

    /**
     * @param string $path A valid request path.
     * @return string[] The request paths having a `GET` cache folder under the path's folder.
     */
    private function nestedCachedPaths(string $path): array
    {
        if (!$this->isWalkable($path)) {
            return [];
        }

        $paths = [];

        try {
            foreach ($this->createIterator($this->location . $path) as $folder) {
                if ($folder->getFilename() === self::CACHE_FOLDER) {
                    $paths[] = substr($folder->getPath(), strlen($this->location));
                }
            }
        } catch (UnexpectedValueException) {
            // The folder vanished before it could be opened: nothing left to find.
        }

        return $paths;
    }

    /**
     * Whether each segment of the path is, below the cache location, a real
     * folder which is neither a symbolic link nor a dot-folder.
     */
    private function isWalkable(string $path): bool
    {
        $folder = $this->location;

        foreach (explode('/', ltrim($path, '/')) as $segment) {
            $folder .= '/' . $segment;

            if (str_starts_with($segment, '.') || is_link($folder) || !is_dir($folder)) {
                return false;
            }
        }

        return true;
    }
}
