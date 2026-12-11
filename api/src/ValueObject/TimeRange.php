<?php

namespace App\ValueObject;

/**
 * A span of the 24-hour day in minutes since midnight. A range whose end is
 * before its start wraps past midnight, e.g. 22:00-02:00 is (1320, 120).
 * Ranges are compared on a single 24-hour cycle; mapping onto calendar dates
 * is the caller's job.
 */
final readonly class TimeRange
{
    public const DAY = 1440;

    public int $end;

    public function __construct(public int $start, int $end)
    {
        if ($start < 0 || $start >= self::DAY) {
            throw new \InvalidArgumentException(\sprintf('Start must be between 0 and %d, got %d.', self::DAY - 1, $start));
        }
        if ($end < 0 || $end > self::DAY) {
            throw new \InvalidArgumentException(\sprintf('End must be between 0 and %d, got %d.', self::DAY, $end));
        }
        // 0 as an end means "until midnight".
        $end = 0 === $end ? self::DAY : $end;
        if ($end === $start) {
            throw new \InvalidArgumentException('A range must not be empty.');
        }
        $this->end = $end;
    }

    public function wrapsMidnight(): bool
    {
        return $this->end < $this->start;
    }

    public function minutes(): int
    {
        return $this->wrapsMidnight() ? self::DAY - $this->start + $this->end : $this->end - $this->start;
    }

    /**
     * @return list<self> the range as non-wrapping pieces, before-midnight piece first
     */
    public function splitAtMidnight(): array
    {
        return $this->wrapsMidnight()
            ? [new self($this->start, self::DAY), new self(0, $this->end)]
            : [$this];
    }

    public function contains(int $minute): bool
    {
        return $this->wrapsMidnight()
            ? $minute >= $this->start || $minute < $this->end
            : $minute >= $this->start && $minute < $this->end;
    }

    public function overlapMinutes(self $other): int
    {
        $total = 0;
        foreach ($this->splitAtMidnight() as $a) {
            foreach ($other->splitAtMidnight() as $b) {
                $total += max(0, min($a->end, $b->end) - max($a->start, $b->start));
            }
        }

        return $total;
    }

    public function overlaps(self $other): bool
    {
        return $this->overlapMinutes($other) > 0;
    }
}
