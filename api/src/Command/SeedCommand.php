<?php

namespace App\Command;

use App\Entity\Appliance;
use App\Entity\Area;
use App\Enum\Weekday;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * Demo data: two Lusaka areas on rotating load-shedding schedules and a household's appliances.
 * Safe to run on every boot: each part is only added while its table is empty.
 */
#[AsCommand(name: 'app:seed', description: 'Adds the demo areas and appliances to an empty database')]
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

    public function __construct(private readonly EntityManagerInterface $em)
    {
    }

    public function __invoke(SymfonyStyle $io): int
    {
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
            }
            $io->writeln(\sprintf('Added %d areas.', \count(self::AREAS)));
        }

        if (0 === $this->em->getRepository(Appliance::class)->count()) {
            foreach (self::APPLIANCES as [$name, $watts, $minutes, $essential]) {
                $this->em->persist(new Appliance($name, $watts, $minutes, $essential));
            }
            $io->writeln(\sprintf('Added %d appliances.', \count(self::APPLIANCES)));
        }

        $this->em->flush();

        return Command::SUCCESS;
    }
}
