<?php

namespace App\Tests\Functional;

use PHPUnit\Framework\Attributes\DataProvider;

final class ApplianceApiTest extends ApiTestCase
{
    private const PUMP = ['name' => 'Borehole pump', 'watts' => 750, 'defaultMinutes' => 60, 'essential' => true];

    public function testCreatesAnAppliance(): void
    {
        $appliance = $this->requestJson('POST', '/api/appliances', self::PUMP);

        self::assertResponseStatusCodeSame(201);
        self::assertIsInt($appliance['id']);
        self::assertEquals(['id' => $appliance['id']] + self::PUMP, $appliance);
    }

    public function testEssentialDefaultsToFalse(): void
    {
        $appliance = $this->requestJson('POST', '/api/appliances', ['name' => 'Kettle', 'watts' => 2000, 'defaultMinutes' => 15]);

        self::assertResponseStatusCodeSame(201);
        self::assertFalse($appliance['essential']);
    }

    public function testListsAppliancesByName(): void
    {
        $this->requestJson('POST', '/api/appliances', self::PUMP);
        $this->requestJson('POST', '/api/appliances', ['name' => 'Kettle', 'watts' => 2000, 'defaultMinutes' => 15]);

        self::assertSame(['Borehole pump', 'Kettle'], array_column($this->requestJson('GET', '/api/appliances'), 'name'));
    }

    public function testUpdatesAnAppliance(): void
    {
        $created = $this->requestJson('POST', '/api/appliances', self::PUMP);

        $appliance = $this->requestJson('PUT', '/api/appliances/'.$created['id'], ['name' => ' Pump ', 'watts' => 900, 'defaultMinutes' => 45, 'essential' => false]);

        self::assertResponseIsSuccessful();
        self::assertEquals(['id' => $created['id'], 'name' => 'Pump', 'watts' => 900, 'defaultMinutes' => 45, 'essential' => false], $appliance);
    }

    public function testDeletesAnAppliance(): void
    {
        $created = $this->requestJson('POST', '/api/appliances', self::PUMP);

        $this->requestJson('DELETE', '/api/appliances/'.$created['id']);

        self::assertResponseStatusCodeSame(204);
        self::assertSame([], $this->requestJson('GET', '/api/appliances'));
    }

    public function testUnknownApplianceIsA404(): void
    {
        $this->requestJson('PUT', '/api/appliances/999', self::PUMP);

        self::assertResponseStatusCodeSame(404);
    }

    /**
     * @return iterable<string, array{array<string, mixed>, string}>
     */
    public static function invalidAppliances(): iterable
    {
        yield 'blank name' => [['name' => ' '] + self::PUMP, 'name'];
        yield 'zero watts' => [['watts' => 0] + self::PUMP, 'watts'];
        yield 'too short' => [['defaultMinutes' => 0] + self::PUMP, 'defaultMinutes'];
        yield 'not a 15-minute step' => [['defaultMinutes' => 50] + self::PUMP, 'defaultMinutes'];
        yield 'longer than a day' => [['defaultMinutes' => 1455] + self::PUMP, 'defaultMinutes'];
        yield 'watts as text' => [['watts' => 'lots'] + self::PUMP, 'watts'];
        yield 'missing watts' => [['name' => 'Kettle', 'defaultMinutes' => 15], 'watts'];
    }

    /**
     * @param array<string, mixed> $input
     */
    #[DataProvider('invalidAppliances')]
    public function testRejectsInvalidInput(array $input, string $field): void
    {
        $body = $this->requestJson('POST', '/api/appliances', $input);

        self::assertResponseStatusCodeSame(422);
        self::assertIsArray($body['fields']);
        self::assertArrayHasKey($field, $body['fields'], (string) json_encode($body['fields']));
    }
}
