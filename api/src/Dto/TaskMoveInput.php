<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;
use Symfony\Component\Validator\Context\ExecutionContextInterface;

/**
 * A move or resize from the ring. The client always knows both values, so both are required.
 */
final readonly class TaskMoveInput
{
    public function __construct(
        #[Assert\Range(min: 0, max: 1425)]
        #[Assert\DivisibleBy(15)]
        public int $start,
        #[Assert\Range(min: 15, max: 1440)]
        #[Assert\DivisibleBy(15)]
        public int $minutes,
        /** Left unchanged when null. */
        #[Assert\Length(max: 200)]
        public ?string $note = null,
    ) {
    }

    #[Assert\Callback]
    public function validateEnd(ExecutionContextInterface $context): void
    {
        if ($this->start + $this->minutes > 1440) {
            $context->buildViolation('The task must end by midnight.')->atPath('minutes')->addViolation();
        }
    }
}
