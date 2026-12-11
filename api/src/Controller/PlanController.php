<?php

namespace App\Controller;

use App\Dto\PlanQuery;
use App\Entity\Area;
use App\Service\PlanBuilder;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Attribute\MapQueryString;
use Symfony\Component\Routing\Attribute\Route;

final class PlanController extends AbstractController
{
    public function __construct(private readonly PlanBuilder $plans)
    {
    }

    #[Route('/api/areas/{id}/plan', name: 'area_plan', requirements: ['id' => '\d+'], methods: ['GET'])]
    public function plan(Area $area, #[MapQueryString(validationFailedStatusCode: 422)] PlanQuery $query): JsonResponse
    {
        return $this->json($this->plans->plan($area, new \DateTimeImmutable($query->date)));
    }
}
