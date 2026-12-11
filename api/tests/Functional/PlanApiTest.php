<?php

namespace App\Tests\Functional;

final class PlanApiTest extends ApiTestCase
{
    // 2026-12-14 is a Monday.
    private const MONDAY = '2026-12-14';

    private int $areaId;

    protected function setUp(): void
    {
        parent::setUp();
        $area = $this->requestJson('POST', '/api/areas', ['name' => 'Roma', 'inverterLimitWatts' => 2500]);
        self::assertIsInt($area['id']);
        $this->areaId = $area['id'];
        // Power on 06:00-10:00 and 16:00-20:00 on Mondays.
        $this->requestJson('PUT', "/api/areas/{$this->areaId}/windows", ['windows' => [
            ['weekday' => 'mon', 'start' => 360, 'end' => 600],
            ['weekday' => 'mon', 'start' => 960, 'end' => 1200],
        ]]);
    }

    /**
     * @param array<string, mixed> $appliance
     */
    private function addTask(array $appliance, int $start, int $minutes, string $date = self::MONDAY): void
    {
        $this->requestJson('POST', "/api/areas/{$this->areaId}/tasks", ['applianceId' => $appliance['id'], 'date' => $date, 'start' => $start, 'minutes' => $minutes]);
        self::assertResponseStatusCodeSame(201);
    }

    public function testBuildsTheDaysPlan(): void
    {
        $pump = $this->requestJson('POST', '/api/appliances', ['name' => 'Borehole pump', 'watts' => 750, 'defaultMinutes' => 60]);
        $kettle = $this->requestJson('POST', '/api/appliances', ['name' => 'Kettle', 'watts' => 2000, 'defaultMinutes' => 15]);
        $this->addTask($pump, 720, 60);    // 12:00, in the outage
        $this->addTask($pump, 420, 60);    // 07:00, ok
        $this->addTask($kettle, 450, 60);  // 07:30, ok but over the limit alongside the pump
        $this->addTask($kettle, 570, 60);  // 09:30, half in the outage
        $this->addTask($kettle, 420, 60, '2026-12-15'); // another day

        $plan = $this->requestJson('GET', "/api/areas/{$this->areaId}/plan?date=".self::MONDAY);

        self::assertResponseIsSuccessful();
        self::assertSame(self::MONDAY, $plan['date']);
        self::assertIsArray($plan['area']);
        self::assertSame(['Roma', 2500], [$plan['area']['name'], $plan['area']['inverterLimitWatts']]);
        self::assertSame([['start' => 360, 'end' => 600], ['start' => 960, 'end' => 1200]], $plan['powerOn']);
        self::assertSame([['start' => 0, 'end' => 360], ['start' => 600, 'end' => 960], ['start' => 1200, 'end' => 1440]], $plan['outages']);

        self::assertIsArray($plan['tasks']);
        self::assertSame(
            [[420, 'Borehole pump', 'ok', 0], [450, 'Kettle', 'ok', 0], [570, 'Kettle', 'partial', 30], [720, 'Borehole pump', 'outage', 60]],
            array_map(fn (array $t) => [$t['start'], $t['appliance']['name'], $t['status'], $t['outageMinutes']], $plan['tasks']),
        );

        self::assertSame([
            ['start' => 0, 'end' => 420, 'watts' => 0],
            ['start' => 420, 'end' => 450, 'watts' => 750],
            ['start' => 450, 'end' => 480, 'watts' => 2750],
            ['start' => 480, 'end' => 510, 'watts' => 2000],
            ['start' => 510, 'end' => 570, 'watts' => 0],
            ['start' => 570, 'end' => 630, 'watts' => 2000],
            ['start' => 630, 'end' => 720, 'watts' => 0],
            ['start' => 720, 'end' => 780, 'watts' => 750],
            ['start' => 780, 'end' => 1440, 'watts' => 0],
        ], $plan['load']);
        self::assertSame([['start' => 450, 'end' => 480]], $plan['overLimit']);
    }

    public function testADayWithoutWindowsOrTasks(): void
    {
        $plan = $this->requestJson('GET', "/api/areas/{$this->areaId}/plan?date=2026-12-15");

        self::assertResponseIsSuccessful();
        self::assertSame([], $plan['powerOn']);
        self::assertSame([['start' => 0, 'end' => 1440]], $plan['outages']);
        self::assertSame([], $plan['tasks']);
        self::assertSame([['start' => 0, 'end' => 1440, 'watts' => 0]], $plan['load']);
        self::assertSame([], $plan['overLimit']);
    }

    public function testRejectsABadDate(): void
    {
        $body = $this->requestJson('GET', "/api/areas/{$this->areaId}/plan?date=2026-02-30");

        self::assertResponseStatusCodeSame(422);
        self::assertIsArray($body['fields']);
        self::assertArrayHasKey('date', $body['fields']);
    }

    public function testRequiresADate(): void
    {
        $this->requestJson('GET', "/api/areas/{$this->areaId}/plan");

        self::assertResponseStatusCodeSame(422);
    }

    public function testUnknownAreaIsA404(): void
    {
        $this->requestJson('GET', '/api/areas/999/plan?date='.self::MONDAY);

        self::assertResponseStatusCodeSame(404);
    }
}
