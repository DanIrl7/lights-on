<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;
use Symfony\Component\Validator\Context\ExecutionContextInterface;

/**
 * A whole weekly schedule, replacing the area's current one.
 */
final readonly class WindowsInput
{
    /**
     * @param list<WindowInput> $windows
     */
    public function __construct(
        #[Assert\Valid]
        public array $windows,
    ) {
    }

    #[Assert\Callback]
    public function validateNoOverlaps(ExecutionContextInterface $context): void
    {
        $seen = [];
        foreach ($this->windows as $i => $window) {
            foreach ($seen[$window->weekday->value] ?? [] as $other) {
                // Touching windows (10:00-12:00 and 12:00-14:00) are fine.
                if ($window->start < $other->end && $other->start < $window->end) {
                    $context->buildViolation('Overlaps another window on the same day.')->atPath("windows[$i]")->addViolation();
                }
            }
            $seen[$window->weekday->value][] = $window;
        }
    }
}
