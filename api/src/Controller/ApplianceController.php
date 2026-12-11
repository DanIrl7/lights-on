<?php

namespace App\Controller;

use App\Dto\ApplianceInput;
use App\Entity\Appliance;
use App\Entity\Task;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/appliances')]
final class ApplianceController extends AbstractController
{
    public function __construct(private readonly EntityManagerInterface $em)
    {
    }

    #[Route('', name: 'appliance_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        $appliances = $this->em->getRepository(Appliance::class)->findBy([], ['name' => 'ASC']);

        return $this->json($appliances, context: ['groups' => 'appliance']);
    }

    #[Route('', name: 'appliance_create', methods: ['POST'])]
    public function create(#[MapRequestPayload] ApplianceInput $input): JsonResponse
    {
        $appliance = new Appliance(trim($input->name), $input->watts, $input->defaultMinutes, $input->essential);
        $this->em->persist($appliance);
        $this->em->flush();

        return $this->json($appliance, Response::HTTP_CREATED, [], ['groups' => 'appliance']);
    }

    #[Route('/{id}', name: 'appliance_update', requirements: ['id' => '\d+'], methods: ['PUT'])]
    public function update(Appliance $appliance, #[MapRequestPayload] ApplianceInput $input): JsonResponse
    {
        $appliance->update(trim($input->name), $input->watts, $input->defaultMinutes, $input->essential);
        $this->em->flush();

        return $this->json($appliance, context: ['groups' => 'appliance']);
    }

    #[Route('/{id}', name: 'appliance_delete', requirements: ['id' => '\d+'], methods: ['DELETE'])]
    public function delete(Appliance $appliance): Response
    {
        if ($this->em->getRepository(Task::class)->count(['appliance' => $appliance]) > 0) {
            throw new ConflictHttpException('The appliance still has tasks.');
        }
        $this->em->remove($appliance);
        $this->em->flush();

        return new Response(status: Response::HTTP_NO_CONTENT);
    }
}
