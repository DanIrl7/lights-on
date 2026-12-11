<?php

namespace App\Entity;

use App\Enum\Weekday;
use App\ValueObject\TimeRange;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

/**
 * A stretch of a weekday when an area has power. Outages are whatever the
 * windows don't cover. Windows don't wrap past midnight: 22:00-02:00 is
 * entered as two windows on consecutive days.
 */
#[ORM\Entity]
class PowerWindow
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    public function __construct(
        #[ORM\ManyToOne(inversedBy: 'windows')]
        #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
        private Area $area,
        #[ORM\Column(length: 3, enumType: Weekday::class)]
        #[Groups(['area:detail'])]
        private Weekday $weekday,
        /** Minutes since midnight, 0-1439. */
        #[ORM\Column]
        #[Groups(['area:detail'])]
        private int $start,
        /** Minutes since midnight, 1-1440 and after start. */
        #[ORM\Column(name: 'end_minute')]
        #[Groups(['area:detail'])]
        private int $end,
    ) {
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getArea(): Area
    {
        return $this->area;
    }

    public function getWeekday(): Weekday
    {
        return $this->weekday;
    }

    public function getStart(): int
    {
        return $this->start;
    }

    public function getEnd(): int
    {
        return $this->end;
    }

    public function range(): TimeRange
    {
        return new TimeRange($this->start, $this->end);
    }
}
