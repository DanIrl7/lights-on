<?php

namespace App\Tests\Unit\Service;

use App\Enum\ConflictStatus;
use App\Service\ConflictDetector;
use App\ValueObject\TimeRange;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class ConflictDetectorTest extends TestCase
{
    /**
     * @return iterable<string, array{array{int, int}, ConflictStatus, int}>
     */
    public static function tasks(): iterable
    {
        // Power is on 06:00-10:00 and 16:00-20:00.
        yield 'inside a window' => [[420, 540], ConflictStatus::Ok, 0];
        yield 'exactly a window' => [[360, 600], ConflictStatus::Ok, 0];
        yield 'runs past the end of a window' => [[540, 660], ConflictStatus::Partial, 60];
        yield 'starts before a window' => [[900, 1020], ConflictStatus::Partial, 60];
        yield 'spans the gap between windows' => [[540, 1020], ConflictStatus::Partial, 360];
        yield 'in the gap' => [[660, 900], ConflictStatus::Outage, 240];
        yield 'touching a window from outside' => [[600, 660], ConflictStatus::Outage, 60];
    }

    /**
     * @param array{int, int} $task
     */
    #[DataProvider('tasks')]
    public function testClassifiesTasks(array $task, ConflictStatus $status, int $outageMinutes): void
    {
        $powerOn = [new TimeRange(360, 600), new TimeRange(960, 1200)];

        $result = (new ConflictDetector())->check(new TimeRange(...$task), $powerOn);

        self::assertSame(['status' => $status, 'outageMinutes' => $outageMinutes], $result);
    }

    public function testEverythingIsAnOutageWithoutPower(): void
    {
        $result = (new ConflictDetector())->check(new TimeRange(420, 540), []);

        self::assertSame(['status' => ConflictStatus::Outage, 'outageMinutes' => 120], $result);
    }
}
