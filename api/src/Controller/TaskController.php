<?php

namespace App\Controller;

use App\Dto\TaskInput;
use App\Dto\TaskMoveInput;
use App\Entity\Appliance;
use App\Entity\Area;
use App\Entity\Task;
use App\Service\PlanBuilder;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Validator\ConstraintViolation;
use Symfony\Component\Validator\ConstraintViolationList;
use Symfony\Component\Validator\Exception\ValidationFailedException;

final class TaskController extends AbstractController
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly PlanBuilder $plans,
    ) {
    }

    #[Route('/api/areas/{id}/tasks', name: 'task_create', requirements: ['id' => '\d+'], methods: ['POST'])]
    public function create(Area $area, #[MapRequestPayload] TaskInput $input): JsonResponse
    {
        $appliance = $this->em->find(Appliance::class, $input->applianceId);
        if (null === $appliance) {
            // Same shape as the other validation errors, so the form can show it on the field.
            $violation = new ConstraintViolation('Unknown appliance.', null, [], $input, 'applianceId', $input->applianceId);
            throw new UnprocessableEntityHttpException(previous: new ValidationFailedException($input, new ConstraintViolationList([$violation])));
        }

        $task = new Task($area, $appliance, new \DateTimeImmutable($input->date), $input->start, $input->minutes, $input->note);
        $this->em->persist($task);
        $this->em->flush();

        return $this->json($this->plans->task($task), Response::HTTP_CREATED);
    }

    #[Route('/api/tasks/{id}', name: 'task_move', requirements: ['id' => '\d+'], methods: ['PATCH'])]
    public function move(Task $task, #[MapRequestPayload] TaskMoveInput $input): JsonResponse
    {
        $task->move($input->start, $input->minutes);
        if (null !== $input->note) {
            $task->setNote($input->note);
        }
        $this->em->flush();

        return $this->json($this->plans->task($task));
    }

    #[Route('/api/tasks/{id}/suggest', name: 'task_suggest', requirements: ['id' => '\d+'], methods: ['POST'])]
    public function suggest(Task $task): JsonResponse
    {
        return $this->json(['start' => $this->plans->suggest($task)]);
    }

    #[Route('/api/tasks/{id}', name: 'task_delete', requirements: ['id' => '\d+'], methods: ['DELETE'])]
    public function delete(Task $task): Response
    {
        $this->em->remove($task);
        $this->em->flush();

        return new Response(status: Response::HTTP_NO_CONTENT);
    }
}
