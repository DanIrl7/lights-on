<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final readonly class AreaInput
{
    public function __construct(
        #[Assert\NotBlank(normalizer: 'trim')]
        #[Assert\Length(max: 100)]
        public string $name = '',
        #[Assert\Positive]
        public ?int $inverterLimitWatts = null,
    ) {
    }
}
