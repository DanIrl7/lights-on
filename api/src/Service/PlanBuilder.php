<?php

namespace App\Service;

use App\Entity\Area;
use App\Entity\Task;
use App\ValueObject\TimeRange;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Serializer\Normalizer\NormalizerInterface;

/**
 * Puts the scheduling services together into what the ring clock draws.
 */
final class PlanBuilder
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly NormalizerInterface $normalizer,
        private readonly ScheduleCalculator $schedule,
        private readonly ConflictDetector $conflicts,
        private readonly LoadCalculator $load,
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function plan(Area $area, \DateTimeImmutable $date): array
    {
        $powerOn = $this->schedule->powerOn($area, $date);
        $tasks = $this->em->getRepository(Task::class)->findBy(['area' => $area, 'date' => $date], ['start' => 'ASC', 'id' => 'ASC']);
        $timeline = $this->load->timeline(array_map(fn (Task $task) => [$task->range(), $task->getAppliance()->getWatts()], $tasks));

        return [
            'date' => $date->format('Y-m-d'),
            'area' => $this->normalizer->normalize($area, null, ['groups' => 'area']),
            'powerOn' => self::ranges($powerOn),
            'outages' => self::ranges($this->schedule->outages($area, $date)),
            'tasks' => array_map(fn (Task $task) => $this->withConflict($task, $powerOn), $tasks),
            'load' => $timeline,
            'overLimit' => self::ranges($this->load->overLimit($timeline, $area->getInverterLimitWatts())),
        ];
    }

    /**
     * A task as the API returns it: with its conflict status on its date.
     *
     * @return array<string, mixed>
     */
    public function task(Task $task): array
    {
        return $this->withConflict($task, $this->schedule->powerOn($task->getArea(), $task->getDate()));
    }

    /**
     * @param list<TimeRange> $powerOn
     *
     * @return array<string, mixed>
     */
    private function withConflict(Task $task, array $powerOn): array
    {
        $data = $this->normalizer->normalize($task, null, ['groups' => ['task', 'appliance']]);
        \assert(\is_array($data));
        $conflict = $this->conflicts->check($task->range(), $powerOn);

        return $data + ['status' => $conflict['status']->value, 'outageMinutes' => $conflict['outageMinutes']];
    }

    /**
     * @param list<TimeRange> $ranges
     *
     * @return list<array{start: int, end: int}>
     */
    private static function ranges(array $ranges): array
    {
        return array_map(fn (TimeRange $range) => ['start' => $range->start, 'end' => $range->end], $ranges);
    }
}
