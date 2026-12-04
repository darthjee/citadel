<?php

namespace Tent\Cache;

/**
 * Time and file budgets of one garbage collection run over the cache.
 *
 * Built at the start of a run, it reads the clock once and derives from that
 * instant the deadline of the walk and the expiry cutoff of the entries. It also
 * counts the visited files.
 *
 * The clock is read once per construction, once per {@see self::isExhausted()}
 * call made while files are still allowed, and once per
 * {@see self::elapsedMilliseconds()} call.
 */
final class GcRunBudget
{
    /**
     * @var callable Returns the current Unix time in seconds, with a fraction.
     */
    private $clock;

    private int $maxFiles;

    private float $startedAt;

    private float $deadline;

    private float $cutoff;

    private int $visited = 0;

    /**
     * Reads the clock once: the start of the run.
     *
     * @param callable $clock           Clock, returning the Unix time in seconds.
     * @param integer  $maxFiles        Files visited by the run at most.
     * @param integer  $maxMilliseconds Duration of the run at most.
     * @param integer  $maxAgeSeconds   Age after which an entry is expired.
     */
    public function __construct(callable $clock, int $maxFiles, int $maxMilliseconds, int $maxAgeSeconds)
    {
        $this->clock = $clock;
        $this->maxFiles = $maxFiles;
        $this->startedAt = ($this->clock)();
        $this->deadline = $this->startedAt + $maxMilliseconds / 1000;
        $this->cutoff = $this->startedAt - $maxAgeSeconds;
    }

    /**
     * @return float Modification times strictly below this are expired.
     */
    public function cutoff(): float
    {
        return $this->cutoff;
    }

    /**
     * @return boolean Whether the files or, otherwise, the time of the run are used up.
     */
    public function isExhausted(): bool
    {
        return $this->visited >= $this->maxFiles || ($this->clock)() >= $this->deadline;
    }

    /**
     * Counts one visited file.
     */
    public function countVisit(): void
    {
        $this->visited++;
    }

    /**
     * @return integer The number of files visited.
     */
    public function visited(): int
    {
        return $this->visited;
    }

    /**
     * Reads the clock once.
     *
     * @return float The milliseconds elapsed since the start of the run.
     */
    public function elapsedMilliseconds(): float
    {
        return (($this->clock)() - $this->startedAt) * 1000;
    }
}
