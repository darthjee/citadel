<?php

namespace Tent\Middlewares;

use FilesystemIterator;
use InvalidArgumentException;
use Iterator;
use RecursiveCallbackFilterIterator;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use SplFileInfo;
use Tent\Cache\AccessTokenRequestHasher;
use Tent\Log\Logger;
use Tent\Models\Response;
use Tent\Utils\RemovalResult;
use Tent\Utils\SafeRemover;
use Throwable;
use UnexpectedValueException;

/**
 * Probabilistic garbage collection of the per-caller cache entries written
 * with {@see AccessTokenRequestHasher}.
 *
 * On a fraction (`probability`) of the responses, a run is registered as a
 * shutdown function. It deletes the `private_*` body and metadata files whose
 * modification time is older than `maxAgeSeconds`, the metadata first. Shared
 * entries, young files and folders are never touched. Symbolic links are never
 * followed, and dot entries (Tent's `.tent-trash` among them) are never visited.
 *
 * Each run holds a non-blocking lock, so only one runs at a time, and stops
 * after `maxFiles` files or `maxMilliseconds`. No progress is saved: a run
 * starts from a random top-level folder of the cache and wraps around.
 *
 * Deletion goes through Tent's {@see SafeRemover} (Tent 1.4.0 or later). A run
 * never prints anything, as output from a shutdown function would be appended to
 * the response, and logs counts and durations only (`SafeRemover` itself warns,
 * with the path, when a removal really fails).
 *
 * ## When the run happens
 *
 * On mod_php (the shipped `darthjee/tent` image) there is no
 * `fastcgi_finish_request()`: the client of a request that wins the draw waits
 * for the run, up to `maxMilliseconds`. Under PHP-FPM it runs after the response
 * is flushed.
 *
 * ## Configuration
 *
 * - `location` (required): must match the cache folder of the handler.
 * - `probability` (default `0.01`): 0 to 1; 0 disables the collection.
 * - `maxAgeSeconds` (default `1200`): keep it greater than or equal to the
 *   backend's access-token TTL, `CITADEL_PLACEHOLDER_ACCESS_TOKEN_TTL_MS`
 *   (`DEFAULT_ACCESS_TOKEN_TTL_MS`, 15 minutes). A smaller value is safe but
 *   causes extra cache misses. The proxy cannot check it.
 * - `maxFiles` (default `5000`): positive integer.
 * - `maxMilliseconds` (default `200`): positive integer.
 *
 * ```php
 * 'middlewares' => [
 *     [
 *         'class' => 'Tent\\Middlewares\\PrivateCacheGcMiddleware',
 *         'location' => $cacheFolder
 *     ]
 * ]
 * ```
 */
class PrivateCacheGcMiddleware extends Middleware
{
    private const LOCK_FILE = '.private_cache_gc.lock';

    private const FILE_PATTERN = '/\A(' . AccessTokenRequestHasher::KEY_PREFIX
        . '[0-9a-f]{64})\.(?:body\.dat|meta\.json)\z/';

    private const DEFAULTS = [
        'location' => null,
        'probability' => 0.01,
        'maxAgeSeconds' => 1200,
        'maxFiles' => 5000,
        'maxMilliseconds' => 200,
    ];

    private string $location;

    private float $probability;

    private int $maxAgeSeconds;

    private int $maxFiles;

    private int $maxMilliseconds;

    /**
     * @var callable Returns a random float in [0, 1).
     */
    private $random;

    /**
     * @var callable Returns the current Unix time in seconds, with a fraction.
     */
    private $clock;

    /**
     * @var callable Receives the run, to be executed later.
     */
    private $scheduler;

    private SafeRemover $remover;

    /**
     * @param string           $location        Base cache folder.
     * @param float            $probability     Fraction of responses triggering a run.
     * @param integer          $maxAgeSeconds   Age after which a private file is deleted.
     * @param integer          $maxFiles        Files visited by a run at most.
     * @param integer          $maxMilliseconds Duration of a run at most.
     * @param callable|null    $random          Random source, returning a float in [0, 1).
     * @param callable|null    $clock           Clock, returning the Unix time in seconds.
     * @param callable|null    $scheduler       Defaults to `register_shutdown_function()`.
     * @param SafeRemover|null $remover         Deletes the files.
     */
    public function __construct(
        string $location,
        float $probability = self::DEFAULTS['probability'],
        int $maxAgeSeconds = self::DEFAULTS['maxAgeSeconds'],
        int $maxFiles = self::DEFAULTS['maxFiles'],
        int $maxMilliseconds = self::DEFAULTS['maxMilliseconds'],
        ?callable $random = null,
        ?callable $clock = null,
        ?callable $scheduler = null,
        ?SafeRemover $remover = null
    ) {
        $this->location = $location;
        $this->probability = $probability;
        $this->maxAgeSeconds = $maxAgeSeconds;
        $this->maxFiles = $maxFiles;
        $this->maxMilliseconds = $maxMilliseconds;
        $this->random = $random ?? static fn(): float => mt_rand(0, mt_getrandmax() - 1) / mt_getrandmax();
        $this->clock = $clock ?? static fn(): float => microtime(true);
        $this->scheduler = $scheduler ?? static function (callable $run): void {
            register_shutdown_function($run);
        };
        $this->remover = $remover ?? new SafeRemover();
    }

    /**
     * Builds the middleware from its configuration.
     *
     * @param array $attributes Requires 'location'; see the class description for the other options.
     * @return self The constructed middleware.
     * @throws InvalidArgumentException If any value is invalid.
     */
    public static function build(array $attributes): self
    {
        $values = array_replace(self::DEFAULTS, array_intersect_key($attributes, self::DEFAULTS));

        if (!is_string($values['location']) || trim($values['location']) === '') {
            throw new InvalidArgumentException('location must be a non-empty string');
        }

        $probability = $values['probability'];

        if (!(is_int($probability) || is_float($probability)) || !($probability >= 0 && $probability <= 1)) {
            throw new InvalidArgumentException('probability must be a number between 0 and 1');
        }

        foreach (['maxAgeSeconds', 'maxFiles', 'maxMilliseconds'] as $name) {
            if (!is_int($values[$name]) || $values[$name] <= 0) {
                throw new InvalidArgumentException($name . ' must be a positive integer');
            }
        }

        return new self(
            $values['location'],
            $probability,
            $values['maxAgeSeconds'],
            $values['maxFiles'],
            $values['maxMilliseconds']
        );
    }

    /**
     * Schedules a collection run when the random draw says so.
     *
     * @param Response $response The response being sent.
     * @return Response The same response, unchanged.
     */
    public function processResponse(Response $response): Response
    {
        if ($this->probability > 0 && ($this->random)() < $this->probability) {
            // Resolved now: the working directory may differ inside a shutdown function.
            $root = realpath($this->location);

            if ($root !== false) {
                ($this->scheduler)(fn() => $this->run($root));
            }
        }

        return $response;
    }

    /**
     * Builds the walk over the entries below a folder. Symbolic links and dot
     * entries are neither listed nor entered, and a folder which cannot be
     * opened any more is skipped.
     *
     * Protected as a test seam, to simulate concurrent deletions.
     *
     * @param string $folder Folder to walk.
     * @return Iterator The files and folders, parents before their children.
     * @throws UnexpectedValueException When the folder cannot be opened.
     */
    protected function createIterator(string $folder): Iterator
    {
        $entries = new RecursiveCallbackFilterIterator(
            new RecursiveDirectoryIterator($folder, FilesystemIterator::SKIP_DOTS),
            static fn(SplFileInfo $entry): bool => !str_starts_with($entry->getFilename(), '.')
                && !$entry->isLink()
        );

        return new RecursiveIteratorIterator(
            $entries,
            RecursiveIteratorIterator::SELF_FIRST,
            RecursiveIteratorIterator::CATCH_GET_CHILD
        );
    }

    /**
     * The scheduled job: collects under the lock, silently.
     *
     * @param string $root Resolved cache folder.
     */
    private function run(string $root): void
    {
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        }

        // Anything printed here would be appended to the response body.
        ob_start();

        try {
            $this->collectUnderLock($root);
        } catch (Throwable $exception) {
            // The message may name a file, so only the class is logged.
            Logger::warn('private cache GC failed — ' . get_class($exception));
        } finally {
            ob_end_clean();
        }
    }

    /**
     * Collects, unless another run holds the lock.
     */
    private function collectUnderLock(string $root): void
    {
        $path = $root . '/' . self::LOCK_FILE;

        clearstatcache(true, $path);

        // Opening would follow the link, and could create its target.
        if (is_link($path)) {
            Logger::warn('private cache GC skipped — lock file is a symbolic link');
            return;
        }

        $lock = @fopen($path, 'c');

        if ($lock === false) {
            Logger::warn('private cache GC skipped — lock file cannot be opened');
            return;
        }

        try {
            if (flock($lock, LOCK_EX | LOCK_NB)) {
                $this->collect($root);
            }
        } finally {
            // Closing the file releases the lock.
            fclose($lock);
        }
    }

    /**
     * Walks the cache within the budgets, deleting the expired private files.
     */
    private function collect(string $root): void
    {
        $startedAt = ($this->clock)();
        $deadline = $startedAt + $this->maxMilliseconds / 1000;
        $cutoff = $startedAt - $this->maxAgeSeconds;
        $visited = 0;
        $deleted = 0;

        foreach ($this->topFolders($root) as $folder) {
            try {
                foreach ($this->createIterator($folder) as $entry) {
                    if ($visited >= $this->maxFiles || ($this->clock)() >= $deadline) {
                        break 2;
                    }

                    if ($entry->isFile()) {
                        $visited++;
                        $deleted += $this->deleteExpired($entry, $cutoff);
                    }
                }
            } catch (UnexpectedValueException) {
                // The folder vanished before it could be opened.
                continue;
            }
        }

        Logger::debug(sprintf(
            'private cache GC done — visited: %d, deleted: %d, duration: %.1f ms',
            $visited,
            $deleted,
            (($this->clock)() - $startedAt) * 1000
        ));
    }

    /**
     * @return string[] The top-level cache folders, rotated to start at a random one.
     */
    private function topFolders(string $root): array
    {
        $folders = [];

        foreach (@scandir($root) ?: [] as $name) {
            $folder = $root . '/' . $name;

            if (!str_starts_with($name, '.') && !is_link($folder) && is_dir($folder)) {
                $folders[] = $folder;
            }
        }

        $offset = (int) (($this->random)() * count($folders));

        return array_merge(array_slice($folders, $offset), array_slice($folders, 0, $offset));
    }

    /**
     * Deletes the expired files of the private entry a file belongs to, if any.
     * The metadata goes first, and the body only once the metadata is gone, so a
     * live entry is never broken.
     *
     * @return integer The number of files removed.
     */
    private function deleteExpired(SplFileInfo $file, float $cutoff): int
    {
        if (preg_match(self::FILE_PATTERN, $file->getFilename(), $matches) !== 1) {
            return 0;
        }

        $entry = $file->getPath() . '/' . $matches[1];
        $meta = $entry . '.meta.json';
        $body = $entry . '.body.dat';
        $deleted = $this->deleteIfExpired($meta, $cutoff);

        clearstatcache(true, $meta);

        if (!file_exists($meta) && !is_link($meta)) {
            $deleted += $this->deleteIfExpired($body, $cutoff);
        }

        return $deleted;
    }

    /**
     * @return integer 1 when the file was expired and this call removed it, 0 otherwise.
     */
    private function deleteIfExpired(string $path, float $cutoff): int
    {
        clearstatcache(true, $path);

        if (is_link($path) || !is_file($path)) {
            return 0;
        }

        // Silenced: a vanished file must not log a warning naming it.
        $modified = @filemtime($path);

        if ($modified === false || $modified >= $cutoff) {
            return 0;
        }

        return $this->remover->removeFile($path) === RemovalResult::Removed ? 1 : 0;
    }
}
