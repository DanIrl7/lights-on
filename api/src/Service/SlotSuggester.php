<?php

namespace App\Service;

use App\ValueObject\TimeRange;

/**
 * Finds the earliest time a task can run with power on and without
 * overloading the inverter.
 *
 * Which other loads count is the caller's choice: for an essential
 * appliance, pass a timeline of essential loads only, so essentials get
 * first pick of the power.
 */
final class SlotSuggester
{
    public const STEP = 15;

    /**
     * @param list<TimeRange>                               $powerOn  sorted and merged, as ScheduleCalculator::powerOn() returns them
     * @param list<array{start: int, end: int, watts: int}> $timeline the other loads, as LoadCalculator::timeline() returns them
     *
     * @return int|null the start in minutes since midnight, on a 15-minute step, or null if nothing fits that day
     */
    public function suggest(int $minutes, int $watts, array $powerOn, array $timeline, ?int $limitWatts, int $notBefore = 0): ?int
    {
        foreach ($powerOn as $on) {
            $start = (int) ceil(max($on->start, $notBefore) / self::STEP) * self::STEP;
            for (; $start + $minutes <= $on->end; $start += self::STEP) {
                if (null === $limitWatts || $this->peak($timeline, $start, $start + $minutes) + $watts <= $limitWatts) {
                    return $start;
                }
            }
        }

        return null;
    }

    /**
     * @param list<array{start: int, end: int, watts: int}> $timeline
     */
    private function peak(array $timeline, int $start, int $end): int
    {
        $peak = 0;
        foreach ($timeline as $segment) {
            if ($segment['start'] < $end && $start < $segment['end']) {
                $peak = max($peak, $segment['watts']);
            }
        }

        return $peak;
    }
}
