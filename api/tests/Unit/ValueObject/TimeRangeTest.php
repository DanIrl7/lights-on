<?php

namespace App\Tests\Unit\ValueObject;

use App\ValueObject\TimeRange;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class TimeRangeTest extends TestCase
{
    /**
     * @return iterable<string, array{int, int}>
     */
    public static function invalidRanges(): iterable
    {
        yield 'negative start' => [-1, 60];
        yield 'start at 24:00' => [1440, 60];
        yield 'negative end' => [60, -1];
        yield 'end past 24:00' => [60, 1441];
        yield 'empty' => [60, 60];
    }

    #[DataProvider('invalidRanges')]
    public function testRejectsInvalidRanges(int $start, int $end): void
    {
        $this->expectException(\InvalidArgumentException::class);
        new TimeRange($start, $end);
    }

    public function testEndOfZeroMeansMidnight(): void
    {
        $range = new TimeRange(1320, 0);

        self::assertSame(1440, $range->end);
        self::assertFalse($range->wrapsMidnight());
        self::assertSame(120, $range->minutes());
    }

    /**
     * @return iterable<string, array{int, int, int, bool}>
     */
    public static function lengths(): iterable
    {
        yield 'morning' => [360, 600, 240, false];
        yield 'whole day' => [0, 1440, 1440, false];
        yield '00:00-00:00 is the whole day' => [0, 0, 1440, false];
        yield 'last minute' => [1439, 1440, 1, false];
        yield '22:00-02:00' => [1320, 120, 240, true];
        yield '23:59-00:01' => [1439, 1, 2, true];
    }

    #[DataProvider('lengths')]
    public function testLengthAndWrapping(int $start, int $end, int $minutes, bool $wraps): void
    {
        $range = new TimeRange($start, $end);

        self::assertSame($minutes, $range->minutes());
        self::assertSame($wraps, $range->wrapsMidnight());
    }

    public function testSplitsAtMidnight(): void
    {
        [$before, $after] = (new TimeRange(1320, 120))->splitAtMidnight();

        self::assertEquals(new TimeRange(1320, 1440), $before);
        self::assertEquals(new TimeRange(0, 120), $after);
    }

    public function testNonWrappingRangeSplitsIntoItself(): void
    {
        $range = new TimeRange(360, 600);

        self::assertSame([$range], $range->splitAtMidnight());
    }

    /**
     * @return iterable<string, array{int, int, int, bool}>
     */
    public static function containment(): iterable
    {
        yield 'start is inside' => [360, 600, 360, true];
        yield 'end is outside' => [360, 600, 600, false];
        yield 'before' => [360, 600, 359, false];
        yield 'wrap, late evening' => [1320, 120, 1400, true];
        yield 'wrap, midnight' => [1320, 120, 0, true];
        yield 'wrap, early morning' => [1320, 120, 119, true];
        yield 'wrap, end is outside' => [1320, 120, 120, false];
        yield 'wrap, midday' => [1320, 120, 720, false];
    }

    #[DataProvider('containment')]
    public function testContains(int $start, int $end, int $minute, bool $expected): void
    {
        self::assertSame($expected, (new TimeRange($start, $end))->contains($minute));
    }

    /**
     * @return iterable<string, array{array{int, int}, array{int, int}, int}>
     */
    public static function overlaps(): iterable
    {
        yield 'disjoint' => [[360, 600], [720, 900], 0];
        yield 'touching ends do not overlap' => [[360, 600], [600, 900], 0];
        yield 'partial' => [[360, 600], [540, 720], 60];
        yield 'nested' => [[0, 1440], [360, 600], 240];
        yield 'both wrap' => [[1320, 120], [1380, 60], 120];
        yield 'wrap vs early morning' => [[1320, 120], [0, 360], 120];
        yield 'wrap vs late evening' => [[1320, 120], [1200, 1380], 60];
        yield 'wrap overlaps on both sides' => [[1320, 120], [60, 1380], 120];
    }

    /**
     * @param array{int, int} $a
     * @param array{int, int} $b
     */
    #[DataProvider('overlaps')]
    public function testOverlapIsSymmetric(array $a, array $b, int $minutes): void
    {
        $first = new TimeRange(...$a);
        $second = new TimeRange(...$b);

        self::assertSame($minutes, $first->overlapMinutes($second));
        self::assertSame($minutes, $second->overlapMinutes($first));
        self::assertSame($minutes > 0, $first->overlaps($second));
    }
}
