<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final readonly class ApplianceInput
{
    public function __construct(
        #[Assert\NotBlank(normalizer: 'trim')]
        #[Assert\Length(max: 100)]
        public string $name,
        #[Assert\Range(min: 1, max: 50_000)]
        public int $watts,
        #[Assert\Range(min: 15, max: 1440)]
        #[Assert\DivisibleBy(15)]
        public int $defaultMinutes,
        public bool $essential = false,
    ) {
    }
}
