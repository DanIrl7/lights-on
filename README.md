# Lights On

Plan your day around load-shedding. Set your area's power schedule, list your appliances, and place tasks on a 24-hour clock that warns you when a task falls in an outage or your inverter would be overloaded.

> Milestones 1–4 are done: project skeleton, API and scheduling logic, front-end core, and the 24-hour ring clock. Polish (a suggest-slot button, calendar export, a list-only view on phones) is next.

What works today: list and add areas, edit each area's weekly power schedule (or paste a published one and preview it first), manage appliances, and plan a day on the ring clock.

### The ring clock

Each area's day plan (`/areas/:id/plan?date=…`) draws the day as a 24-hour ring with midnight at the top. Power windows run around the outside, and tasks sit inside on lanes. A task is red when any of it falls in an outage, and amber marks where tasks together go over the inverter limit. A load bar under the ring shows what is drawing power at the hovered or focused time. The task table beside the ring holds the same information as text.

Drag a task to move it, or drag the handle at its end to change its length. With the keyboard, Tab to a task, then:

| Keys | Action |
|---|---|
| ← → ↑ ↓ | move 15 minutes |
| Shift + arrows | shorten or lengthen by 15 minutes |
| Page Up / Page Down | move an hour |
| Home / End | move to the start or end of the day |
| S | move to the first slot with power and room under the limit |
| Delete | remove the task |

Each task is a slider, so screen readers read its new position as it moves (for example "06:30 to 07:15, in a power window"). Moves show at once and are saved when you pause. If the API rejects a move, the task snaps back and the reason is announced.

**Live:** [lights.lemba.studio](https://lights.lemba.studio) · API health: [api.lights.lemba.studio/api/health](https://api.lights.lemba.studio/api/health)

The API runs on Render's free plan, which sleeps after about 15 minutes without traffic. The first request after that takes 30–60 seconds while it wakes up.

## Stack

- **Web:** React 19, TypeScript, Vite, React Router 7 (data router), Emotion, Axios, Zod. Tests use Vitest and Testing Library, plus a Playwright test of the ring's keyboard flow.
- **API:** Symfony 7.4 LTS, PHP 8.4, Doctrine ORM, Validator, Serializer. Tests use PHPUnit; quality checks use PHPStan (level 6) and PHP-CS-Fixer.
- **Database:** SQLite for local development, PostgreSQL in containers and production. The container runs the Doctrine migrations in `api/migrations` on start.
- **CI:** GitHub Actions runs lint, type checks, tests and builds for both apps, and the Playwright test against the production build with the API faked in the browser. It then builds the Docker images and smoke-tests the full stack.

## Run locally (no Docker)

Requirements: PHP 8.4 with `pdo_sqlite`, `intl` and `zip` enabled, Composer 2, Node 24.

```sh
# API on http://127.0.0.1:8000
cd api
composer install
php bin/console doctrine:schema:update --force   # SQLite; the migrations are for PostgreSQL
php bin/console app:seed                         # demo areas and appliances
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

This gives you the web app on http://localhost:8080, the API on http://localhost:8000, and PostgreSQL. The API container runs the migrations and `app:seed` on start; the seed only fills empty tables.

## API

Times are minutes since midnight (`360` is 06:00) and dates are `YYYY-MM-DD`. Errors are JSON: `422 {"error":"validation_failed","fields":{...}}`, `404 {"error":"not_found"}`, `409 {"error":"conflict"}`.

| Method | Path | What |
| --- | --- | --- |
| GET, POST | `/api/areas` | List areas, add one (`name`, optional `inverterLimitWatts`) |
| GET, PUT, DELETE | `/api/areas/{id}` | Area with its weekly windows; edit; delete (409 while it has tasks) |
| PUT | `/api/areas/{id}/windows` | Replace the weekly power schedule (no overlaps within a day) |
| GET | `/api/areas/{id}/plan?date=` | The ring's data: power-on ranges, outages, tasks with conflict status, load timeline, over-limit stretches |
| GET, POST | `/api/appliances` | List appliances, add one (`name`, `watts`, `defaultMinutes`, `essential`) |
| PUT, DELETE | `/api/appliances/{id}` | Edit; delete (409 while it has tasks) |
| POST | `/api/areas/{id}/tasks` | Add a task (`applianceId`, `date`, `start`, `minutes`, `note`) |
| PATCH, DELETE | `/api/tasks/{id}` | Move or resize (`start`, `minutes`); delete |
| POST | `/api/tasks/{id}/suggest` | Earliest powered slot within the inverter limit, `{"start": 420}` or `null`; not saved |

The scheduling logic lives in `api/src/Service`: `ScheduleCalculator` (power-on ranges and outages for a date), `ConflictDetector` (ok / partial / outage per task), `LoadCalculator` (watts over the day, stretches over the limit) and `SlotSuggester` (first fit, essential appliances first), all built on the `TimeRange` value object.

## Deployment

- **Web:** Vercel at `lights.lemba.studio`, root directory `web`, with `VITE_API_URL` set to `https://api.lights.lemba.studio/api` (a Config variable, since Vite builds it into the page). `web/vercel.json` sends every path to `index.html`.
- **API:** Render Docker web service from `render.yaml` (Frankfurt) at `api.lights.lemba.studio`. `DATABASE_URL` and `CORS_ALLOW_ORIGIN` are set in the Render dashboard.
- **Database:** Neon PostgreSQL (Frankfurt).
- **DNS:** CNAME records at name.com: `lights` to Vercel, `api.lights` to `lights-on-api.onrender.com`.

## Checks

```sh
cd api && vendor/bin/phpstan analyse && vendor/bin/php-cs-fixer fix --dry-run && php bin/phpunit
cd web && npm run lint && npx tsc -b && npm test && npm run build
cd web && npx playwright install chromium && npm run test:e2e   # the browser download is needed once
```
