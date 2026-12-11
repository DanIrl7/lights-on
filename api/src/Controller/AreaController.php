<?php

namespace App\Controller;

use App\Dto\AreaInput;
use App\Dto\WindowInput;
use App\Dto\WindowsInput;
use App\Entity\Area;
use App\Entity\Task;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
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
        return $this->json($area, context: ['groups' => ['area', 'area:detail']]);
    }

    #[Route('/{id}', name: 'area_update', requirements: ['id' => '\d+'], methods: ['PUT'])]
    public function update(Area $area, #[MapRequestPayload] AreaInput $input): JsonResponse
    {
        $area->update(trim($input->name), $input->inverterLimitWatts);
        $this->em->flush();

        return $this->show($area);
    }

    #[Route('/{id}', name: 'area_delete', requirements: ['id' => '\d+'], methods: ['DELETE'])]
    public function delete(Area $area): Response
    {
        if ($this->em->getRepository(Task::class)->count(['area' => $area]) > 0) {
            throw new ConflictHttpException('The area still has tasks.');
        }
        $this->em->remove($area);
        $this->em->flush();

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    #[Route('/{id}/windows', name: 'area_windows', requirements: ['id' => '\d+'], methods: ['PUT'])]
    public function replaceWindows(Area $area, #[MapRequestPayload] WindowsInput $input): JsonResponse
    {
        $area->replaceWindows(array_map(
            fn (WindowInput $window) => [$window->weekday, $window->start, $window->end],
            $input->windows,
        ));
        $this->em->flush();

        return $this->show($area);
    }
}
