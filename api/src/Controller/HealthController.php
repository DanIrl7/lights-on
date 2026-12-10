<?php

namespace App\Controller;

use Doctrine\DBAL\Connection;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;

#[AsController]
final class HealthController
{
    public function __construct(private readonly Connection $db)
    {
    }

    #[Route('/api/health', name: 'health', methods: ['GET'])]
    public function __invoke(): JsonResponse
    {
        // A real query, so the check fails if the database is unreachable.
        $this->db->executeQuery('SELECT 1');

        return new JsonResponse(['status' => 'ok']);
    }
}
