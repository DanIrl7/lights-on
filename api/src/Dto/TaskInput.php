<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;
use Symfony\Component\Validator\Context\ExecutionContextInterface;

final readonly class TaskInput
{
    public function __construct(
        #[Assert\Positive]
        public int $applianceId,
        #[Assert\NotBlank]
        #[Assert\Date]
        public string $date,
        #[Assert\Range(min: 0, max: 1425)]
        #[Assert\DivisibleBy(15)]
        public int $start,
        #[Assert\Range(min: 15, max: 1440)]
        #[Assert\DivisibleBy(15)]
        public int $minutes,
        #[Assert\Length(max: 200)]
        public string $note = '',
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
