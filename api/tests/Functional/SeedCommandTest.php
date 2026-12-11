<?php

namespace App\Tests\Functional;

use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Component\Console\Tester\CommandTester;

final class SeedCommandTest extends ApiTestCase
{
    /** @param array<string, bool> $input */
    private function seed(array $input = []): CommandTester
    {
        $kernel = self::$kernel;
        self::assertNotNull($kernel);
        $tester = new CommandTester((new Application($kernel))->find('app:seed'));
        $tester->execute($input);
        $tester->assertCommandIsSuccessful();

        return $tester;
    }

    public function testSeedsAreasAndAppliancesOnce(): void
    {
        self::assertStringContainsString('Added 2 areas', $this->seed()->getDisplay());
        self::assertSame('', $this->seed()->getDisplay());

        self::assertSame(['Kabulonga, Lusaka', 'Roma, Lusaka'], array_column($this->requestJson('GET', '/api/areas'), 'name'));
        self::assertCount(8, $this->requestJson('GET', '/api/appliances'));
    }

    public function testTheDailyResetFillsTodayWithASamplePlan(): void
    {
        self::assertStringContainsString('Added 80 sample tasks', $this->seed(['--daily' => true])->getDisplay());

        foreach ($this->requestJson('GET', '/api/areas') as $area) {
            self::assertIsArray($area);
            $plan = $this->requestJson('GET', "/api/areas/{$area['id']}/plan?date=".date('Y-m-d'));
            self::assertIsArray($plan['tasks']);
            self::assertCount(5, $plan['tasks']);
            // The API accepts every sample task as it would a visitor's, and the iron shows a task running into a power cut.
            self::assertSame(['ok', 'partial', 'ok', 'ok', 'ok'], array_column($plan['tasks'], 'status'));
            // Only Roma's 3 kW inverter is too small for the evening.
            self::assertSame('Roma, Lusaka' === $area['name'], [] !== $plan['overLimit']);
        }
    }

    public function testADatabaseWithoutTasksIsResetStraightAway(): void
    {
        // Seeded earlier today, before the daily reset existed: areas and appliances, but an empty clock.
        $this->seed();

        self::assertStringContainsString('Added 80 sample tasks', $this->seed(['--daily' => true])->getDisplay());
    }

    public function testTheDailyResetRunsOnceADay(): void
    {
        $this->seed(['--daily' => true]);
        $this->requestJson('POST', '/api/appliances', ['name' => 'Heater', 'watts' => 2000, 'defaultMinutes' => 60]);

        self::assertSame('', $this->seed(['--daily' => true])->getDisplay());
        self::assertCount(9, $this->requestJson('GET', '/api/appliances'));

        // The next day: the reset replaces what visitors changed.
        $em = static::getContainer()->get(EntityManagerInterface::class);
        $em->getConnection()->executeStatement("UPDATE area SET created_at = '2000-01-01 00:00:00'");
        self::assertStringContainsString('Cleared the demo', $this->seed(['--daily' => true])->getDisplay());
        self::assertCount(8, $this->requestJson('GET', '/api/appliances'));
    }

    public function testTheSeededSchedulesPassTheApisOwnValidation(): void
    {
        $this->seed();

        foreach ($this->requestJson('GET', '/api/areas') as $summary) {
            self::assertIsArray($summary);
            $area = $this->requestJson('GET', "/api/areas/{$summary['id']}");
            self::assertIsArray($area['windows']);
            self::assertCount(14, $area['windows']);

            $this->requestJson('PUT', "/api/areas/{$summary['id']}/windows", ['windows' => $area['windows']]);
            self::assertResponseIsSuccessful();
        }
    }
}
