<?php

namespace App\Tests\Functional;

final class PowerWindowApiTest extends ApiTestCase
{
    private int $areaId;

    protected function setUp(): void
    {
        parent::setUp();
        $area = $this->requestJson('POST', '/api/areas', ['name' => 'Roma']);
        self::assertIsInt($area['id']);
        $this->areaId = $area['id'];
    }

    public function testReplacesTheWeeklyScheduleAndReturnsItSorted(): void
    {
        $area = $this->requestJson('PUT', "/api/areas/{$this->areaId}/windows", ['windows' => [
            ['weekday' => 'tue', 'start' => 960, 'end' => 1200],
            ['weekday' => 'mon', 'start' => 960, 'end' => 1200],
            ['weekday' => 'mon', 'start' => 360, 'end' => 600],
        ]]);

        self::assertResponseIsSuccessful();
        self::assertSame([
            ['weekday' => 'mon', 'start' => 360, 'end' => 600],
            ['weekday' => 'mon', 'start' => 960, 'end' => 1200],
            ['weekday' => 'tue', 'start' => 960, 'end' => 1200],
        ], $area['windows']);
        self::assertSame($area, $this->requestJson('GET', "/api/areas/{$this->areaId}"));
    }

    public function testReplacingDropsTheOldWindows(): void
    {
        $this->requestJson('PUT', "/api/areas/{$this->areaId}/windows", ['windows' => [
            ['weekday' => 'mon', 'start' => 360, 'end' => 600],
        ]]);
        $area = $this->requestJson('PUT', "/api/areas/{$this->areaId}/windows", ['windows' => [
            ['weekday' => 'wed', 'start' => 0, 'end' => 1440],
        ]]);

        self::assertSame([['weekday' => 'wed', 'start' => 0, 'end' => 1440]], $area['windows']);
    }

    public function testAnEmptyListClearsTheSchedule(): void
    {
        $this->requestJson('PUT', "/api/areas/{$this->areaId}/windows", ['windows' => [
            ['weekday' => 'mon', 'start' => 360, 'end' => 600],
        ]]);
        $area = $this->requestJson('PUT', "/api/areas/{$this->areaId}/windows", ['windows' => []]);

        self::assertResponseIsSuccessful();
        self::assertSame([], $area['windows']);
    }

    public function testTheAreaListLeavesWindowsOut(): void
    {
        $this->requestJson('PUT', "/api/areas/{$this->areaId}/windows", ['windows' => [
            ['weekday' => 'mon', 'start' => 360, 'end' => 600],
        ]]);

        $areas = $this->requestJson('GET', '/api/areas');

        self::assertIsArray($areas[0]);
        self::assertArrayNotHasKey('windows', $areas[0]);
    }

    public function testTouchingWindowsAndOtherDaysAreAllowed(): void
    {
        $this->requestJson('PUT', "/api/areas/{$this->areaId}/windows", ['windows' => [
            ['weekday' => 'mon', 'start' => 360, 'end' => 600],
            ['weekday' => 'mon', 'start' => 600, 'end' => 720],
            ['weekday' => 'tue', 'start' => 360, 'end' => 600],
        ]]);

        self::assertResponseIsSuccessful();
    }

    public function testRejectsOverlapsOnTheSameDay(): void
    {
        $body = $this->requestJson('PUT', "/api/areas/{$this->areaId}/windows", ['windows' => [
            ['weekday' => 'mon', 'start' => 360, 'end' => 600],
            ['weekday' => 'mon', 'start' => 540, 'end' => 720],
        ]]);

        self::assertResponseStatusCodeSame(422);
        self::assertIsArray($body['fields']);
        self::assertArrayHasKey('windows[1]', $body['fields']);
    }

    /**
     * @return iterable<string, array{array<string, mixed>, string}>
     */
    public static function invalidWindows(): iterable
    {
        yield 'end before start' => [['weekday' => 'mon', 'start' => 600, 'end' => 360], 'windows[0].end'];
        yield 'empty window' => [['weekday' => 'mon', 'start' => 600, 'end' => 600], 'windows[0].end'];
        yield 'start out of range' => [['weekday' => 'mon', 'start' => 1440, 'end' => 1440], 'windows[0].start'];
        yield 'end past midnight' => [['weekday' => 'mon', 'start' => 60, 'end' => 1500], 'windows[0].end'];
        yield 'unknown weekday' => [['weekday' => 'funday', 'start' => 60, 'end' => 120], 'windows[0].weekday'];
        yield 'missing end' => [['weekday' => 'mon', 'start' => 60], 'windows[0].end'];
    }

    /**
     * @param array<string, mixed> $window
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('invalidWindows')]
    public function testRejectsInvalidWindows(array $window, string $field): void
    {
        $body = $this->requestJson('PUT', "/api/areas/{$this->areaId}/windows", ['windows' => [$window]]);

        self::assertResponseStatusCodeSame(422);
        self::assertIsArray($body['fields']);
        self::assertArrayHasKey($field, $body['fields'], (string) json_encode($body['fields']));
    }

    public function testUnknownAreaIsA404(): void
    {
        $this->requestJson('PUT', '/api/areas/999/windows', ['windows' => []]);

        self::assertResponseStatusCodeSame(404);
    }
}
