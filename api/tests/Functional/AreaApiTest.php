<?php

namespace App\Tests\Functional;

final class AreaApiTest extends ApiTestCase
{
    public function testCreatesAnArea(): void
    {
        $area = $this->requestJson('POST', '/api/areas', ['name' => 'Kabulonga, Group B', 'inverterLimitWatts' => 3000]);

        self::assertResponseStatusCodeSame(201);
        self::assertIsInt($area['id']);
        self::assertSame('Kabulonga, Group B', $area['name']);
        self::assertSame(3000, $area['inverterLimitWatts']);
        self::assertIsString($area['createdAt']);
        self::assertResponseHeaderSame('location', '/api/areas/'.$area['id']);
    }

    public function testInverterLimitIsOptional(): void
    {
        $area = $this->requestJson('POST', '/api/areas', ['name' => '  Roma, Group A ']);

        self::assertResponseStatusCodeSame(201);
        self::assertSame('Roma, Group A', $area['name']);
        self::assertNull($area['inverterLimitWatts']);
    }

    public function testListsAreasByName(): void
    {
        $this->requestJson('POST', '/api/areas', ['name' => 'Roma']);
        $this->requestJson('POST', '/api/areas', ['name' => 'Kabulonga']);

        $areas = $this->requestJson('GET', '/api/areas');

        self::assertResponseIsSuccessful();
        self::assertSame(['Kabulonga', 'Roma'], array_column($areas, 'name'));
    }

    public function testShowsOneArea(): void
    {
        $created = $this->requestJson('POST', '/api/areas', ['name' => 'Roma']);

        $area = $this->requestJson('GET', '/api/areas/'.$created['id']);

        self::assertResponseIsSuccessful();
        self::assertEquals($created + ['windows' => []], $area);
    }

    public function testUpdatesAnArea(): void
    {
        $created = $this->requestJson('POST', '/api/areas', ['name' => 'Roma', 'inverterLimitWatts' => 3000]);

        $area = $this->requestJson('PUT', '/api/areas/'.$created['id'], ['name' => ' Roma, Group A ', 'inverterLimitWatts' => null]);

        self::assertResponseIsSuccessful();
        self::assertSame('Roma, Group A', $area['name']);
        self::assertNull($area['inverterLimitWatts']);
        self::assertSame($created['createdAt'], $area['createdAt']);
    }

    public function testUpdateIsValidated(): void
    {
        $created = $this->requestJson('POST', '/api/areas', ['name' => 'Roma']);

        $body = $this->requestJson('PUT', '/api/areas/'.$created['id'], ['name' => '']);

        self::assertResponseStatusCodeSame(422);
        self::assertIsArray($body['fields']);
        self::assertArrayHasKey('name', $body['fields']);
    }

    public function testDeletesAnAreaWithItsWindows(): void
    {
        $created = $this->requestJson('POST', '/api/areas', ['name' => 'Roma']);
        $this->requestJson('PUT', "/api/areas/{$created['id']}/windows", ['windows' => [
            ['weekday' => 'mon', 'start' => 360, 'end' => 600],
        ]]);

        $this->requestJson('DELETE', '/api/areas/'.$created['id']);

        self::assertResponseStatusCodeSame(204);
        $this->requestJson('GET', '/api/areas/'.$created['id']);
        self::assertResponseStatusCodeSame(404);
        self::assertSame([], $this->requestJson('GET', '/api/areas'));
    }

    public function testUnknownAreaIsAJson404(): void
    {
        $body = $this->requestJson('GET', '/api/areas/999');

        self::assertResponseStatusCodeSame(404);
        self::assertSame(['error' => 'not_found'], $body);
    }

    public function testInvalidInputListsErrorsPerField(): void
    {
        $body = $this->requestJson('POST', '/api/areas', ['name' => ' ', 'inverterLimitWatts' => -5]);

        self::assertResponseStatusCodeSame(422);
        self::assertSame('validation_failed', $body['error']);
        self::assertIsArray($body['fields']);
        self::assertArrayHasKey('name', $body['fields']);
        self::assertArrayHasKey('inverterLimitWatts', $body['fields']);
    }

    public function testMissingNameIsAValidationError(): void
    {
        $body = $this->requestJson('POST', '/api/areas', ['inverterLimitWatts' => 3000]);

        self::assertResponseStatusCodeSame(422);
        self::assertIsArray($body['fields']);
        self::assertArrayHasKey('name', $body['fields']);
    }

    public function testWrongTypeIsAValidationError(): void
    {
        $body = $this->requestJson('POST', '/api/areas', ['name' => 'Roma', 'inverterLimitWatts' => 'lots']);

        self::assertResponseStatusCodeSame(422);
        self::assertIsArray($body['fields']);
        self::assertArrayHasKey('inverterLimitWatts', $body['fields']);
    }
}
