<?php

namespace App\Tests\Functional;

use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

final class HealthTest extends WebTestCase
{
    public function testHealthReportsOk(): void
    {
        $client = static::createClient();
        $client->request('GET', '/api/health');

        self::assertResponseIsSuccessful();
        self::assertResponseHeaderSame('content-type', 'application/json');
        self::assertJsonStringEqualsJsonString('{"status":"ok"}', (string) $client->getResponse()->getContent());
    }

    public function testCorsAllowsTheViteDevServer(): void
    {
        $client = static::createClient();
        $client->request('GET', '/api/health', server: ['HTTP_ORIGIN' => 'http://localhost:5173']);

        self::assertResponseHeaderSame('access-control-allow-origin', 'http://localhost:5173');
    }
}
