# Lights On

Plan your day around load-shedding. Set your area's power schedule, list your appliances, and place tasks on a 24-hour clock that warns you when a task falls in an outage or your inverter would be overloaded.

> Work in progress. Milestone 1 (project skeleton) is done.

## Stack

- **Web:** React 19, TypeScript, Vite, React Router 7 (data router), Emotion, Axios, Zod. Tests use Vitest and Testing Library.
- **API:** Symfony 7.4 LTS, PHP 8.4, Doctrine ORM, Validator, Serializer. Tests use PHPUnit; quality checks use PHPStan (level 6) and PHP-CS-Fixer.
- **Database:** SQLite for local development, PostgreSQL in containers and production.
- **CI:** GitHub Actions runs lint, type checks, tests and builds for both apps, then builds the Docker images and smoke-tests the full stack.

## Run locally (no Docker)

Requirements: PHP 8.4 with `pdo_sqlite`, `intl` and `zip` enabled, Composer 2, Node 24.

```sh
# API on http://127.0.0.1:8000
cd api
composer install
php -S 127.0.0.1:8000 -t public

# Web on http://localhost:5173 (second terminal)
cd web
npm install
npm run dev
```

Health check: `GET http://127.0.0.1:8000/api/health` returns `{"status":"ok"}`.

## Run with Docker

```sh
docker compose up --build
```

This gives you the web app on http://localhost:8080, the API on http://localhost:8000, and PostgreSQL.

## Checks

```sh
cd api && vendor/bin/phpstan analyse && vendor/bin/php-cs-fixer fix --dry-run && php bin/phpunit
cd web && npm run lint && npx tsc -b && npm test && npm run build
```
