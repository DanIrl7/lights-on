<?php

namespace App\Tests\Unit\Service;

use App\Service\LoadCalculator;
use App\Service\SlotSuggester;
use App\ValueObject\TimeRange;
use PHPUnit\Framework\TestCase;

final class SlotSuggesterTest extends TestCase
{
    private SlotSuggester $suggester;

    /** @var list<TimeRange> power on 06:00-08:00 and 16:00-20:00 */
    private array $powerOn;

    protected function setUp(): void
    {
        $this->suggester = new SlotSuggester();
        $this->powerOn = [new TimeRange(360, 480), new TimeRange(960, 1200)];
    }

    /**
     * @param list<array{TimeRange, int}> $loads
     *
     * @return list<array{start: int, end: int, watts: int}>
     */
    private static function timeline(array $loads = []): array
    {
        return (new LoadCalculator())->timeline($loads);
    }

    public function testPicksTheStartOfTheFirstWindowThatFits(): void
    {
        self::assertSame(360, $this->suggester->suggest(60, 500, $this->powerOn, self::timeline(), null));
    }

    public function testSkipsWindowsThatAreTooShort(): void
    {
        self::assertSame(960, $this->suggester->suggest(180, 500, $this->powerOn, self::timeline(), null));
    }

    public function testWaitsUntilTheLoadLeavesRoom(): void
    {
        // A 2 kW kettle runs 06:00-07:00; the inverter takes 2.5 kW.
        $timeline = self::timeline([[new TimeRange(360, 420), 2000]]);

        self::assertSame(420, $this->suggester->suggest(60, 750, $this->powerOn, $timeline, 2500));
    }

    public function testFitsAlongsideLoadsThatStayWithinTheLimit(): void
    {
        $timeline = self::timeline([[new TimeRange(360, 420), 1000]]);

        self::assertSame(360, $this->suggester->suggest(60, 750, $this->powerOn, $timeline, 2500));
    }

    public function testStartsOnAQuarterHourAndNotBeforeTheGivenTime(): void
    {
        self::assertSame(375, $this->suggester->suggest(30, 500, [new TimeRange(370, 480)], self::timeline(), null));
        self::assertSame(990, $this->suggester->suggest(60, 500, $this->powerOn, self::timeline(), null, notBefore: 980));
    }

    public function testReturnsNullWhenNothingFits(): void
    {
        self::assertNull($this->suggester->suggest(300, 500, $this->powerOn, self::timeline(), null));
        self::assertNull($this->suggester->suggest(60, 3000, $this->powerOn, self::timeline(), 2500));
        self::assertNull($this->suggester->suggest(60, 500, [], self::timeline(), null));
    }
}
