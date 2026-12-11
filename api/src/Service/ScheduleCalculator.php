<?php

namespace App\Service;

use App\Entity\Area;
use App\Enum\Weekday;
use App\ValueObject\TimeRange;

/**
 * Works out when an area has power on a given date from its weekly windows.
 */
final class ScheduleCalculator
{
    /**
     * @return list<TimeRange> sorted, with touching windows merged (10:00-12:00 + 12:00-14:00 = 10:00-14:00)
     */
    public function powerOn(Area $area, \DateTimeInterface $date): array
    {
        $weekday = Weekday::of($date);
        $merged = [];
        // getWindows() is sorted by weekday, then start.
        foreach ($area->getWindows() as $window) {
            if ($window->getWeekday() !== $weekday) {
                continue;
            }
            $last = array_key_last($merged);
            if (null !== $last && $window->getStart() <= $merged[$last][1]) {
                $merged[$last][1] = max($merged[$last][1], $window->getEnd());
            } else {
                $merged[] = [$window->getStart(), $window->getEnd()];
            }
        }

        return array_map(fn (array $range) => new TimeRange($range[0], $range[1]), $merged);
    }

    /**
     * @return list<TimeRange> the parts of the day not covered by a power window
     */
    public function outages(Area $area, \DateTimeInterface $date): array
    {
        $outages = [];
        $cursor = 0;
        foreach ($this->powerOn($area, $date) as $on) {
            if ($on->start > $cursor) {
                $outages[] = new TimeRange($cursor, $on->start);
            }
            $cursor = $on->end;
        }
        if ($cursor < TimeRange::DAY) {
            $outages[] = new TimeRange($cursor, TimeRange::DAY);
        }

        return $outages;
    }
}
