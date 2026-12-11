<?php

namespace App\Tests\Unit\Service;

use App\Entity\Area;
use App\Enum\Weekday;
use App\Service\ScheduleCalculator;
use App\ValueObject\TimeRange;
use PHPUnit\Framework\TestCase;

final class ScheduleCalculatorTest extends TestCase
{
    // 2026-12-14 is a Monday.
    private const MONDAY = '2026-12-14';
    private const TUESDAY = '2026-12-15';

    private ScheduleCalculator $calculator;

    protected function setUp(): void
    {
        $this->calculator = new ScheduleCalculator();
    }

    /**
     * @param list<array{Weekday, int, int}> $windows
     */
    private function area(array $windows): Area
    {
        $area = new Area('Roma');
        $area->replaceWindows($windows);

        return $area;
    }

    /**
     * @param list<TimeRange> $ranges
     *
     * @return list<array{int, int}>
     */
    private static function pairs(array $ranges): array
    {
        return array_map(fn (TimeRange $r) => [$r->start, $r->end], $ranges);
    }

    public function testPicksTheWindowsForTheDatesWeekdayInOrder(): void
    {
        $area = $this->area([
            [Weekday::Mon, 960, 1200],
            [Weekday::Tue, 0, 360],
            [Weekday::Mon, 360, 600],
        ]);

        self::assertSame([[360, 600], [960, 1200]], self::pairs($this->calculator->powerOn($area, new \DateTimeImmutable(self::MONDAY))));
        self::assertSame([[0, 360]], self::pairs($this->calculator->powerOn($area, new \DateTimeImmutable(self::TUESDAY))));
    }

    public function testMergesTouchingWindows(): void
    {
        $area = $this->area([
            [Weekday::Mon, 600, 720],
            [Weekday::Mon, 720, 840],
            [Weekday::Mon, 900, 960],
        ]);

        self::assertSame([[600, 840], [900, 960]], self::pairs($this->calculator->powerOn($area, new \DateTimeImmutable(self::MONDAY))));
    }

    public function testOutagesAreTheGapsBetweenWindows(): void
    {
        $area = $this->area([
            [Weekday::Mon, 360, 600],
            [Weekday::Mon, 960, 1200],
        ]);

        self::assertSame(
            [[0, 360], [600, 960], [1200, 1440]],
            self::pairs($this->calculator->outages($area, new \DateTimeImmutable(self::MONDAY))),
        );
    }

    public function testWindowsAtTheEdgesOfTheDayLeaveNoEdgeOutages(): void
    {
        $area = $this->area([
            [Weekday::Mon, 0, 240],
            [Weekday::Mon, 1200, 1440],
        ]);

        self::assertSame([[240, 1200]], self::pairs($this->calculator->outages($area, new \DateTimeImmutable(self::MONDAY))));
    }

    public function testAFullDayOfPowerHasNoOutages(): void
    {
        $area = $this->area([[Weekday::Mon, 0, 1440]]);

        self::assertSame([], $this->calculator->outages($area, new \DateTimeImmutable(self::MONDAY)));
    }

    public function testADayWithoutWindowsIsOneLongOutage(): void
    {
        $area = $this->area([[Weekday::Tue, 0, 1440]]);

        self::assertSame([], $this->calculator->powerOn($area, new \DateTimeImmutable(self::MONDAY)));
        self::assertSame([[0, 1440]], self::pairs($this->calculator->outages($area, new \DateTimeImmutable(self::MONDAY))));
    }
}
