<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

#[ORM\Entity]
class Appliance
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    #[Groups(['appliance'])]
    private ?int $id = null;

    public function __construct(
        #[ORM\Column(length: 100)]
        #[Groups(['appliance'])]
        private string $name,
        #[ORM\Column]
        #[Groups(['appliance'])]
        private int $watts,
        /** How long a typical run takes, in minutes (a multiple of 15). */
        #[ORM\Column]
        #[Groups(['appliance'])]
        private int $defaultMinutes,
        /** Essential appliances (fridge, borehole pump) get first pick of power. */
        #[ORM\Column]
        #[Groups(['appliance'])]
        private bool $essential = false,
    ) {
    }

    public function update(string $name, int $watts, int $defaultMinutes, bool $essential): void
    {
        $this->name = $name;
        $this->watts = $watts;
        $this->defaultMinutes = $defaultMinutes;
        $this->essential = $essential;
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function getWatts(): int
    {
        return $this->watts;
    }

    public function getDefaultMinutes(): int
    {
        return $this->defaultMinutes;
    }

    public function isEssential(): bool
    {
        return $this->essential;
    }
}
