<?php

namespace App\Tests\Unit\Service;

use App\Service\LoadCalculator;
use App\ValueObject\TimeRange;
use PHPUnit\Framework\TestCase;

final class LoadCalculatorTest extends TestCase
{
    private LoadCalculator $calculator;

    protected function setUp(): void
    {
        $this->calculator = new LoadCalculator();
    }

    public function testAnEmptyDayDrawsNothing(): void
    {
        self::assertSame([['start' => 0, 'end' => 1440, 'watts' => 0]], $this->calculator->timeline([]));
    }

    public function testAddsUpOverlappingLoads(): void
    {
        $timeline = $this->calculator->timeline([
            [new TimeRange(360, 480), 2000],  // kettle-ish, 06:00-08:00
            [new TimeRange(420, 540), 750],   // pump, 07:00-09:00
        ]);

        self::assertSame([
            ['start' => 0, 'end' => 360, 'watts' => 0],
            ['start' => 360, 'end' => 420, 'watts' => 2000],
            ['start' => 420, 'end' => 480, 'watts' => 2750],
            ['start' => 480, 'end' => 540, 'watts' => 750],
            ['start' => 540, 'end' => 1440, 'watts' => 0],
        ], $timeline);
    }

    public function testMergesNeighboursWithTheSameDraw(): void
    {
        $timeline = $this->calculator->timeline([
            [new TimeRange(360, 420), 500],
            [new TimeRange(420, 480), 500],
        ]);

        self::assertSame([
            ['start' => 0, 'end' => 360, 'watts' => 0],
            ['start' => 360, 'end' => 480, 'watts' => 500],
            ['start' => 480, 'end' => 1440, 'watts' => 0],
        ], $timeline);
    }

    public function testHandlesLoadsThatWrapPastMidnight(): void
    {
        $timeline = $this->calculator->timeline([[new TimeRange(1380, 60), 100]]);

        self::assertSame([
            ['start' => 0, 'end' => 60, 'watts' => 100],
            ['start' => 60, 'end' => 1380, 'watts' => 0],
            ['start' => 1380, 'end' => 1440, 'watts' => 100],
        ], $timeline);
    }

    public function testFindsStretchesOverTheLimitAndJoinsThem(): void
    {
        $timeline = [
            ['start' => 0, 'end' => 360, 'watts' => 0],
            ['start' => 360, 'end' => 420, 'watts' => 3500],
            ['start' => 420, 'end' => 480, 'watts' => 4000],
            ['start' => 480, 'end' => 540, 'watts' => 3000],
            ['start' => 540, 'end' => 600, 'watts' => 3200],
            ['start' => 600, 'end' => 1440, 'watts' => 0],
        ];

        $over = $this->calculator->overLimit($timeline, 3000);

        self::assertEquals([new TimeRange(360, 480), new TimeRange(540, 600)], $over);
    }

    public function testNoLimitMeansNothingIsOver(): void
    {
        $timeline = $this->calculator->timeline([[new TimeRange(0, 1440), 99_000]]);

        self::assertSame([], $this->calculator->overLimit($timeline, null));
    }
}
