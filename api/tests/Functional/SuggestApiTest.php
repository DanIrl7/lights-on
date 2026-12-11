<?php

namespace App\Tests\Functional;

final class SuggestApiTest extends ApiTestCase
{
    private int $areaId;

    protected function setUp(): void
    {
        parent::setUp();
        $area = $this->requestJson('POST', '/api/areas', ['name' => 'Roma', 'inverterLimitWatts' => 2500]);
        self::assertIsInt($area['id']);
        $this->areaId = $area['id'];
        // 2026-12-14 is a Monday: power on 06:00-10:00 and 16:00-20:00.
        $this->requestJson('PUT', "/api/areas/{$this->areaId}/windows", ['windows' => [
            ['weekday' => 'mon', 'start' => 360, 'end' => 600],
            ['weekday' => 'mon', 'start' => 960, 'end' => 1200],
        ]]);
    }

    private function appliance(string $name, int $watts, bool $essential = false): int
    {
        $appliance = $this->requestJson('POST', '/api/appliances', ['name' => $name, 'watts' => $watts, 'defaultMinutes' => 60, 'essential' => $essential]);
        self::assertIsInt($appliance['id']);

        return $appliance['id'];
    }

    private function task(int $applianceId, int $start, int $minutes = 60): int
    {
        $task = $this->requestJson('POST', "/api/areas/{$this->areaId}/tasks", ['applianceId' => $applianceId, 'date' => '2026-12-14', 'start' => $start, 'minutes' => $minutes]);
        self::assertIsInt($task['id']);

        return $task['id'];
    }

    private function suggest(int $taskId): mixed
    {
        $body = $this->requestJson('POST', "/api/tasks/{$taskId}/suggest");
        self::assertResponseIsSuccessful();

        return $body['start'];
    }

    public function testSuggestsTheFirstWindowWithoutSavingIt(): void
    {
        $task = $this->task($this->appliance('Pump', 750), 720);

        self::assertSame(360, $this->suggest($task));

        $plan = $this->requestJson('GET', "/api/areas/{$this->areaId}/plan?date=2026-12-14");
        self::assertIsArray($plan['tasks']);
        self::assertSame(720, $plan['tasks'][0]['start']);
    }

    public function testWaitsForRoomUnderTheInverterLimit(): void
    {
        $this->task($this->appliance('Kettle', 2000), 360);
        $pump = $this->task($this->appliance('Pump', 750), 720);

        self::assertSame(420, $this->suggest($pump));
    }

    public function testEssentialAppliancesGetFirstPick(): void
    {
        $this->task($this->appliance('Kettle', 2000), 360);
        $pump = $this->task($this->appliance('Pump', 750, essential: true), 720);

        self::assertSame(360, $this->suggest($pump));
    }

    public function testATaskDoesNotGetInItsOwnWay(): void
    {
        $kettle = $this->task($this->appliance('Kettle', 2000), 360);

        self::assertSame(360, $this->suggest($kettle));
    }

    public function testReturnsNullWhenNothingFits(): void
    {
        $task = $this->task($this->appliance('Pump', 750), 0, 300);

        self::assertNull($this->suggest($task));
    }

    public function testUnknownTaskIsA404(): void
    {
        $this->requestJson('POST', '/api/tasks/999/suggest');

        self::assertResponseStatusCodeSame(404);
    }
}
