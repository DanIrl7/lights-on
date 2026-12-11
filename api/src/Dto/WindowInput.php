<?php

namespace App\Dto;

use App\Enum\Weekday;
use Symfony\Component\Validator\Constraints as Assert;
use Symfony\Component\Validator\Context\ExecutionContextInterface;

final readonly class WindowInput
{
    public function __construct(
        public Weekday $weekday,
        #[Assert\Range(min: 0, max: 1439)]
        public int $start,
        #[Assert\Range(min: 1, max: 1440)]
        public int $end,
    ) {
    }

    #[Assert\Callback]
    public function validateOrder(ExecutionContextInterface $context): void
    {
        if ($this->end <= $this->start) {
            $context->buildViolation('End must be after start.')->atPath('end')->addViolation();
        }
    }
}
