<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final readonly class PlanQuery
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Date]
        public string $date = '',
    ) {
    }
}
