<?php

namespace App\Entity;

use App\Enum\Weekday;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

#[ORM\Entity]
class Area
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    #[Groups(['area'])]
    private ?int $id = null;

    #[ORM\Column]
    #[Groups(['area'])]
    private \DateTimeImmutable $createdAt;

    /** @var Collection<int, PowerWindow> */
    #[ORM\OneToMany(targetEntity: PowerWindow::class, mappedBy: 'area', cascade: ['persist'], orphanRemoval: true)]
    private Collection $windows;

    public function __construct(
        #[ORM\Column(length: 100)]
        #[Groups(['area'])]
        private string $name,
        #[ORM\Column(nullable: true)]
        #[Groups(['area'])]
        private ?int $inverterLimitWatts = null,
    ) {
        $this->createdAt = new \DateTimeImmutable();
        $this->windows = new ArrayCollection();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function getInverterLimitWatts(): ?int
    {
        return $this->inverterLimitWatts;
    }

    public function update(string $name, ?int $inverterLimitWatts): void
    {
        $this->name = $name;
        $this->inverterLimitWatts = $inverterLimitWatts;
    }

    public function getCreatedAt(): \DateTimeImmutable
    {
        return $this->createdAt;
    }

    /**
     * @return list<PowerWindow> Monday first, then by start time
     */
    #[Groups(['area:detail'])]
    public function getWindows(): array
    {
        $windows = $this->windows->getValues();
        usort($windows, fn (PowerWindow $a, PowerWindow $b) => [$a->getWeekday()->index(), $a->getStart()] <=> [$b->getWeekday()->index(), $b->getStart()]);

        return $windows;
    }

    /**
     * @param list<array{Weekday, int, int}> $windows weekday, start and end minute
     */
    public function replaceWindows(array $windows): void
    {
        $this->windows->clear();
        foreach ($windows as [$weekday, $start, $end]) {
            $this->windows->add(new PowerWindow($this, $weekday, $start, $end));
        }
    }
}
