<?php

namespace App\Service;

use App\Enum\ConflictStatus;
use App\ValueObject\TimeRange;

/**
 * Says how much of a task falls in an outage.
 */
final class ConflictDetector
{
    /**
     * @param list<TimeRange> $powerOn non-overlapping, as ScheduleCalculator::powerOn() returns them
     *
     * @return array{status: ConflictStatus, outageMinutes: int}
     */
    public function check(TimeRange $task, array $powerOn): array
    {
        $covered = array_sum(array_map(fn (TimeRange $on) => $task->overlapMinutes($on), $powerOn));
        $outageMinutes = $task->minutes() - $covered;

        $status = match (true) {
            0 === $outageMinutes => ConflictStatus::Ok,
            0 === $covered => ConflictStatus::Outage,
            default => ConflictStatus::Partial,
        };

        return ['status' => $status, 'outageMinutes' => $outageMinutes];
    }
}
