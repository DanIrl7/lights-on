<?php

namespace App\Service;

use App\ValueObject\TimeRange;

/**
 * Adds up what's running when, and finds where that goes over the inverter's limit.
 */
final class LoadCalculator
{
    /**
     * @param list<array{TimeRange, int}> $loads each a span of the day and the watts drawn during it
     *
     * @return list<array{start: int, end: int, watts: int}> covering the whole day; neighbours with equal watts are merged
     */
    public function timeline(array $loads): array
    {
        $edges = [0, TimeRange::DAY];
        foreach ($loads as [$range]) {
            foreach ($range->splitAtMidnight() as $piece) {
                $edges[] = $piece->start;
                $edges[] = $piece->end;
            }
        }
        $edges = array_values(array_unique($edges));
        sort($edges);

        $segments = [];
        for ($i = 0, $n = \count($edges) - 1; $i < $n; ++$i) {
            $watts = 0;
            foreach ($loads as [$range, $loadWatts]) {
                if ($range->contains($edges[$i])) {
                    $watts += $loadWatts;
                }
            }

            $last = array_key_last($segments);
            if (null !== $last && $segments[$last]['watts'] === $watts) {
                $segments[$last]['end'] = $edges[$i + 1];
            } else {
                $segments[] = ['start' => $edges[$i], 'end' => $edges[$i + 1], 'watts' => $watts];
            }
        }

        return $segments;
    }

    /**
     * @param list<array{start: int, end: int, watts: int}> $timeline as timeline() returns it
     *
     * @return list<TimeRange> the stretches drawing more than the limit; none when there is no limit
     */
    public function overLimit(array $timeline, ?int $limitWatts): array
    {
        if (null === $limitWatts) {
            return [];
        }

        $over = [];
        foreach ($timeline as $segment) {
            if ($segment['watts'] <= $limitWatts) {
                continue;
            }
            $last = array_key_last($over);
            if (null !== $last && $over[$last][1] === $segment['start']) {
                $over[$last][1] = $segment['end'];
            } else {
                $over[] = [$segment['start'], $segment['end']];
            }
        }

        return array_map(fn (array $range) => new TimeRange($range[0], $range[1]), $over);
    }
}
