<?php

namespace App\Tests\Functional;

use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Component\Console\Tester\CommandTester;

final class SeedCommandTest extends ApiTestCase
{
    private function seed(): CommandTester
    {
        $kernel = self::$kernel;
        self::assertNotNull($kernel);
        $tester = new CommandTester((new Application($kernel))->find('app:seed'));
        $tester->execute([]);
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
