<?php

namespace Tent\Cache\Tests;

use PHPUnit\Framework\TestCase;
use Tent\Cache\GcRunBudget;

/**
 * Unit tests for GcRunBudget.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class GcRunBudgetTest extends TestCase
{
    private const START = 10000.0;

    private float $now = self::START;

    private int $readings = 0;

    public function testCutoffIsTheStartMinusTheMaximumAge(): void
    {
        $budget = $this->makeBudget();
        $this->now += 50;

        $this->assertSame(self::START - 1200, $budget->cutoff());
        $this->assertSame(1, $this->readings);
    }

    public function testTimeIsNotExhaustedBeforeTheDeadline(): void
    {
        $budget = $this->makeBudget();
        $this->now = self::START + 0.19;

        $this->assertFalse($budget->isExhausted());
    }

    public function testTimeIsExhaustedAtTheDeadline(): void
    {
        $budget = $this->makeBudget();
        $this->now = self::START + 200 / 1000;

        $this->assertTrue($budget->isExhausted());
    }

    public function testFilesAreNotExhaustedBelowTheMaximum(): void
    {
        $budget = $this->makeBudget();
        $budget->countVisit();

        $this->assertFalse($budget->isExhausted());
        $this->assertSame(2, $this->readings);
    }

    public function testExhaustedFilesDoNotReadTheClock(): void
    {
        $budget = $this->makeBudget();
        $budget->countVisit();
        $budget->countVisit();

        $this->assertTrue($budget->isExhausted());
        $this->assertSame(1, $this->readings);
    }

    public function testVisitedCountsTheVisits(): void
    {
        $budget = $this->makeBudget();

        $this->assertSame(0, $budget->visited());

        $budget->countVisit();
        $budget->countVisit();
        $budget->countVisit();

        $this->assertSame(3, $budget->visited());
    }

    public function testElapsedMillisecondsCountFromTheStart(): void
    {
        $budget = $this->makeBudget();
        $this->now = self::START + 1.5;

        $this->assertSame(1500.0, $budget->elapsedMilliseconds());
        $this->assertSame(2, $this->readings);
    }

    /**
     * @return GcRunBudget A budget of 2 files, 200 ms and 1200 s of age, on the fake clock.
     */
    private function makeBudget(): GcRunBudget
    {
        $clock = function (): float {
            $this->readings++;

            return $this->now;
        };

        return new GcRunBudget($clock, 2, 200, 1200);
    }
}
