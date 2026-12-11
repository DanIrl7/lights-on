<?php

namespace App\EventListener;

use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Validator\Exception\ValidationFailedException;

/**
 * Turns HTTP errors under /api into JSON the web client can map to a typed
 * ApiError: {"error": "validation_failed", "fields": {"name": ["..."]}} for
 * invalid input, {"error": "not_found"} and the like otherwise.
 * Unexpected exceptions are left to Symfony so they stay visible in dev.
 */
#[AsEventListener(event: KernelEvents::EXCEPTION)]
final class ApiExceptionListener
{
    public function __invoke(ExceptionEvent $event): void
    {
        $exception = $event->getThrowable();
        if (!$exception instanceof HttpExceptionInterface || !str_starts_with($event->getRequest()->getPathInfo(), '/api/')) {
            return;
        }

        $status = $exception->getStatusCode();
        $previous = $exception->getPrevious();

        if ($previous instanceof ValidationFailedException) {
            $fields = [];
            foreach ($previous->getViolations() as $violation) {
                $fields[$violation->getPropertyPath()][] = (string) $violation->getMessage();
            }
            $body = ['error' => 'validation_failed', 'fields' => $fields];
        } else {
            $text = Response::$statusTexts[$status] ?? 'error';
            $body = ['error' => strtolower((string) preg_replace('/\W+/', '_', $text))];
        }

        $event->setResponse(new JsonResponse($body, $status, $exception->getHeaders()));
    }
}
