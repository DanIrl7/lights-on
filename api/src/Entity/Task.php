<?php

namespace App\Entity;

use App\ValueObject\TimeRange;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Context;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Serializer\Normalizer\DateTimeNormalizer;

/**
 * One run of an appliance on a date. Tasks end by midnight, like power windows.
 */
#[ORM\Entity]
class Task
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    #[Groups(['task'])]
    private ?int $id = null;

    public function __construct(
        // No cascade: an area or appliance with tasks can't be deleted.
        #[ORM\ManyToOne]
        #[ORM\JoinColumn(nullable: false)]
        private Area $area,
        #[ORM\ManyToOne]
        #[ORM\JoinColumn(nullable: false)]
        #[Groups(['task'])]
        private Appliance $appliance,
        #[ORM\Column(type: Types::DATE_IMMUTABLE)]
        #[Groups(['task'])]
        #[Context([DateTimeNormalizer::FORMAT_KEY => 'Y-m-d'])]
        private \DateTimeImmutable $date,
        #[ORM\Column]
        #[Groups(['task'])]
        private int $start,
        #[ORM\Column]
        #[Groups(['task'])]
        private int $minutes,
        #[ORM\Column(length: 200)]
        #[Groups(['task'])]
        private string $note = '',
    ) {
    }

    public function move(int $start, int $minutes): void
    {
        $this->start = $start;
        $this->minutes = $minutes;
    }

    public function setNote(string $note): void
    {
        $this->note = $note;
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getArea(): Area
    {
        return $this->area;
    }

    public function getAppliance(): Appliance
    {
        return $this->appliance;
    }

    public function getDate(): \DateTimeImmutable
    {
        return $this->date;
    }

    public function getStart(): int
    {
        return $this->start;
    }

    public function getMinutes(): int
    {
        return $this->minutes;
    }

    public function getNote(): string
    {
        return $this->note;
    }

    public function range(): TimeRange
    {
        return new TimeRange($this->start, $this->start + $this->minutes);
    }
}
