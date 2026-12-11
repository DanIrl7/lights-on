<?php

namespace App\Command;

use App\Entity\Appliance;
use App\Entity\Area;
use App\Entity\PowerWindow;
use App\Entity\Task;
use App\Enum\Weekday;
use Doctrine\DBAL\Platforms\PostgreSQLPlatform;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Attribute\Option;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * Demo data: two Lusaka areas on rotating load-shedding schedules and a household's appliances.
 * Safe to run on every boot: each part is only added while its table is empty.
 *
 * With --daily, which the server runs on every start, it also puts the shared live demo back once a day: everything
 * visitors changed is replaced by the demo data and a sample plan around today, so the clock is never empty.
 */
#[AsCommand(name: 'app:seed', description: 'Adds the demo data to an empty database; with --daily, resets it once a day')]
final class SeedCommand
{
    /** name => [inverter limit, [weekdays => power-on windows in minutes]] */
    private const AREAS = [
        'Roma, Lusaka' => [3000, [
            'mon wed fri' => [[300, 540], [1020, 1260]],   // 05:00-09:00, 17:00-21:00
            'tue thu' => [[540, 780], [1260, 1440]],       // 09:00-13:00, 21:00-24:00
            'sat sun' => [[0, 240], [720, 1080]],          // 00:00-04:00, 12:00-18:00
        ]],
        'Kabulonga, Lusaka' => [5000, [
            'mon wed fri' => [[0, 240], [720, 1020]],      // 00:00-04:00, 12:00-17:00
            'tue thu' => [[240, 540], [960, 1200]],        // 04:00-09:00, 16:00-20:00
            'sat sun' => [[360, 720], [1080, 1320]],       // 06:00-12:00, 18:00-22:00
        ]],
    ];

    /** [name, watts, default minutes, essential] */
    private const APPLIANCES = [
        ['Fridge', 150, 240, true],
        ['Borehole pump', 750, 60, true],
        ['Laptop and router', 80, 180, true],
        ['Kettle', 2000, 15, false],
        ['Washing machine', 500, 90, false],
        ['Iron', 1200, 45, false],
        ['Electric stove', 2500, 60, false],
        ['Geyser', 3000, 120, false],
    ];

    /**
     * A day's sample tasks, placed by that day's two power times so they fit every schedule. Most have power, the
     * iron runs 15 minutes past the end of the first power time, and in the evening the washing machine, stove and
     * kettle together are too much for a 3 kW inverter.
     *
     * [appliance, power time (0 or 1), minutes from its start (negative: before its end), minutes, note]
     */
    private const SAMPLE_DAY = [
        ['Borehole pump', 0, 0, 60, 'Fill the tank'],
        ['Iron', 0, -30, 45, ''],
        ['Washing machine', 1, 0, 90, ''],
        ['Electric stove', 1, 30, 60, 'Supper'],
        ['Kettle', 1, 45, 15, ''],
    ];

    public function __construct(private readonly EntityManagerInterface $em)
    {
    }

    public function __invoke(
        SymfonyStyle $io,
        #[Option('Once a day, replace everything with the demo data and a sample plan around today')] bool $daily = false,
    ): int {
        $reset = $daily && $this->resetDue();
        if ($reset) {
            $this->clear();
            $io->writeln('Cleared the demo for a new day.');
        }

        $areas = [];
        if (0 === $this->em->getRepository(Area::class)->count()) {
            foreach (self::AREAS as $name => [$limit, $schedule]) {
                $area = new Area($name, $limit);
                $windows = [];
                foreach ($schedule as $days => $ranges) {
                    foreach (explode(' ', $days) as $day) {
                        foreach ($ranges as [$start, $end]) {
                            $windows[] = [Weekday::from($day), $start, $end];
                        }
                    }
                }
                $area->replaceWindows($windows);
                $this->em->persist($area);
                $areas[] = $area;
            }
            $io->writeln(\sprintf('Added %d areas.', \count(self::AREAS)));
        }

        $appliances = [];
        if (0 === $this->em->getRepository(Appliance::class)->count()) {
            foreach (self::APPLIANCES as [$name, $watts, $minutes, $essential]) {
                $this->em->persist($appliances[$name] = new Appliance($name, $watts, $minutes, $essential));
            }
            $io->writeln(\sprintf('Added %d appliances.', \count(self::APPLIANCES)));
        }

        if ($reset) {
            $io->writeln(\sprintf('Added %d sample tasks.', $this->addSamplePlan($areas, $appliances)));
        }

        $this->em->flush();

        return Command::SUCCESS;
    }

    /**
     * Due when there are no tasks at all, since an empty clock is what it's for, or when it last ran before today.
     * Areas are added by the reset, so the oldest one shows when it last ran. If visitors removed every area and
     * added their own today, the next reset waits until tomorrow.
     */
    private function resetDue(): bool
    {
        if (0 === $this->em->getRepository(Task::class)->count()) {
            return true;
        }
        $oldest = $this->em->createQuery('SELECT MIN(a.createdAt) FROM App\Entity\Area a')->getSingleScalarResult();

        return null === $oldest || new \DateTimeImmutable((string) $oldest) < new \DateTimeImmutable('today');
    }

    private function clear(): void
    {
        $connection = $this->em->getConnection();
        if ($connection->getDatabasePlatform() instanceof PostgreSQLPlatform) {
            // Restarting the ids keeps the sample areas at the same addresses (/areas/1) from day to day.
            $connection->executeStatement('TRUNCATE task, power_window, area, appliance RESTART IDENTITY');
        } else {
            foreach (['task', 'power_window', 'area', 'appliance'] as $table) {
                $connection->executeStatement("DELETE FROM {$table}");
            }
        }
        $this->em->clear();
    }

    /**
     * From yesterday, since the server's day can start before a visitor's, to six days ahead.
     *
     * @param list<Area>               $areas
     * @param array<string, Appliance> $appliances
     */
    private function addSamplePlan(array $areas, array $appliances): int
    {
        $count = 0;
        for ($offset = -1; $offset <= 6; ++$offset) {
            $date = new \DateTimeImmutable(\sprintf('today %+d days', $offset));
            foreach ($areas as $area) {
                $times = array_values(array_filter(
                    $area->getWindows(),
                    fn (PowerWindow $window) => $window->getWeekday() === Weekday::of($date),
                ));
                foreach (self::SAMPLE_DAY as [$name, $n, $from, $minutes, $note]) {
                    $start = $from < 0 ? $times[$n]->getEnd() + $from : $times[$n]->getStart() + $from;
                    $this->em->persist(new Task($area, $appliances[$name], $date, $start, $minutes, $note));
                    ++$count;
                }
            }
        }

        return $count;
    }
}
