<?php

namespace App\Controller;

use App\Dto\AreaInput;
use App\Entity\Area;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/areas')]
final class AreaController extends AbstractController
{
    public function __construct(private readonly EntityManagerInterface $em)
    {
    }

    #[Route('', name: 'area_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        $areas = $this->em->getRepository(Area::class)->findBy([], ['name' => 'ASC']);

        return $this->json($areas, context: ['groups' => 'area']);
    }

    #[Route('', name: 'area_create', methods: ['POST'])]
    public function create(#[MapRequestPayload] AreaInput $input): JsonResponse
    {
        $area = new Area(trim($input->name), $input->inverterLimitWatts);
        $this->em->persist($area);
        $this->em->flush();

        return $this->json($area, Response::HTTP_CREATED, [
            'Location' => $this->generateUrl('area_show', ['id' => $area->getId()]),
        ], ['groups' => 'area']);
    }

    #[Route('/{id}', name: 'area_show', requirements: ['id' => '\d+'], methods: ['GET'])]
    public function show(Area $area): JsonResponse
    {
        return $this->json($area, context: ['groups' => 'area']);
    }
}
