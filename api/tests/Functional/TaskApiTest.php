<?php

namespace App\Tests\Functional;

use PHPUnit\Framework\Attributes\DataProvider;

final class TaskApiTest extends ApiTestCase
{
    private int $areaId;
    /** @var array<string, mixed> */
    private array $pump;

    protected function setUp(): void
    {
        parent::setUp();
        $area = $this->requestJson('POST', '/api/areas', ['name' => 'Roma']);
        self::assertIsInt($area['id']);
        $this->areaId = $area['id'];
        $this->pump = $this->requestJson('POST', '/api/appliances', ['name' => 'Borehole pump', 'watts' => 750, 'defaultMinutes' => 60, 'essential' => true]);
    }

    /**
     * @param array<string, mixed> $overrides
     *
     * @return array<string, mixed>
     */
    private function createTask(array $overrides = []): array
    {
        return $this->requestJson('POST', "/api/areas/{$this->areaId}/tasks", $overrides + [
            'applianceId' => $this->pump['id'],
            'date' => '2026-12-14',
            'start' => 360,
            'minutes' => 60,
        ]);
    }

    public function testCreatesATask(): void
    {
        $task = $this->createTask(['note' => 'Fill the tank']);

        self::assertResponseStatusCodeSame(201);
        self::assertIsInt($task['id']);
        self::assertEquals([
            'id' => $task['id'],
            'appliance' => $this->pump,
            'date' => '2026-12-14',
            'start' => 360,
            'minutes' => 60,
            'note' => 'Fill the tank',
            // Roma has no power windows yet.
            'status' => 'outage',
            'outageMinutes' => 60,
        ], $task);
    }

    public function testResponsesCarryTheConflictStatusForTheTasksDate(): void
    {
        // 2026-12-14 is a Monday.
        $this->requestJson('PUT', "/api/areas/{$this->areaId}/windows", ['windows' => [
            ['weekday' => 'mon', 'start' => 360, 'end' => 600],
        ]]);
        $task = $this->createTask(['start' => 540, 'minutes' => 120]);
        self::assertSame(['partial', 60], [$task['status'], $task['outageMinutes']]);

        $task = $this->requestJson('PATCH', "/api/tasks/{$task['id']}", ['start' => 360, 'minutes' => 120]);
        self::assertSame(['ok', 0], [$task['status'], $task['outageMinutes']]);
    }

    public function testMovesAndResizesATask(): void
    {
        $created = $this->createTask(['note' => 'Fill the tank']);

        $task = $this->requestJson('PATCH', "/api/tasks/{$created['id']}", ['start' => 960, 'minutes' => 90]);

        self::assertResponseIsSuccessful();
        self::assertSame([960, 90, 'Fill the tank'], [$task['start'], $task['minutes'], $task['note']]);

        $task = $this->requestJson('PATCH', "/api/tasks/{$created['id']}", ['start' => 960, 'minutes' => 90, 'note' => '']);
        self::assertSame('', $task['note']);
    }

    public function testAMoveMustStillEndByMidnight(): void
    {
        $created = $this->createTask();

        $body = $this->requestJson('PATCH', "/api/tasks/{$created['id']}", ['start' => 1380, 'minutes' => 90]);

        self::assertResponseStatusCodeSame(422);
        self::assertIsArray($body['fields']);
        self::assertArrayHasKey('minutes', $body['fields']);
    }

    public function testDeletesATask(): void
    {
        $created = $this->createTask();

        $this->requestJson('DELETE', "/api/tasks/{$created['id']}");
        self::assertResponseStatusCodeSame(204);

        $this->requestJson('DELETE', "/api/tasks/{$created['id']}");
        self::assertResponseStatusCodeSame(404);
    }

    /**
     * @return iterable<string, array{array<string, mixed>, string}>
     */
    public static function invalidTasks(): iterable
    {
        yield 'unknown appliance' => [['applianceId' => 999], 'applianceId'];
        yield 'not a date' => [['date' => '14/12/2026'], 'date'];
        yield 'impossible date' => [['date' => '2026-02-30'], 'date'];
        yield 'start off the quarter hour' => [['start' => 370], 'start'];
        yield 'too short' => [['minutes' => 0], 'minutes'];
        yield 'past midnight' => [['start' => 1380, 'minutes' => 120], 'minutes'];
        yield 'note too long' => [['note' => str_repeat('x', 201)], 'note'];
    }

    /**
     * @param array<string, mixed> $overrides
     */
    #[DataProvider('invalidTasks')]
    public function testRejectsInvalidTasks(array $overrides, string $field): void
    {
        $body = $this->createTask($overrides);

        self::assertResponseStatusCodeSame(422);
        self::assertIsArray($body['fields']);
        self::assertArrayHasKey($field, $body['fields'], (string) json_encode($body['fields']));
    }

    public function testUnknownAreaIsA404(): void
    {
        $this->requestJson('POST', '/api/areas/999/tasks', ['applianceId' => $this->pump['id'], 'date' => '2026-12-14', 'start' => 360, 'minutes' => 60]);

        self::assertResponseStatusCodeSame(404);
    }

    public function testAreasAndAppliancesWithTasksCantBeDeleted(): void
    {
        $task = $this->createTask();

        self::assertSame(['error' => 'conflict'], $this->requestJson('DELETE', "/api/areas/{$this->areaId}"));
        self::assertResponseStatusCodeSame(409);
        self::assertSame(['error' => 'conflict'], $this->requestJson('DELETE', "/api/appliances/{$this->pump['id']}"));
        self::assertResponseStatusCodeSame(409);

        $this->requestJson('DELETE', "/api/tasks/{$task['id']}");
        $this->requestJson('DELETE', "/api/areas/{$this->areaId}");
        self::assertResponseStatusCodeSame(204);
        $this->requestJson('DELETE', "/api/appliances/{$this->pump['id']}");
        self::assertResponseStatusCodeSame(204);
    }
}
