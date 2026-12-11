# Lights On

Plan your day around load-shedding. Set your area's power schedule, list your appliances, and place tasks on a 24-hour clock that warns you when a task falls in a power cut or your inverter would be overloaded.

[![CI](https://github.com/DanIrl7/lights-on/actions/workflows/ci.yml/badge.svg)](https://github.com/DanIrl7/lights-on/actions/workflows/ci.yml)

**Live demo:** [lights.lemba.studio](https://lights.lemba.studio) (shared with other visitors, and back to a sample plan each day)

<p align="center">
  <img src="docs/clock.gif" width="480" alt="The 24-hour clock: the iron runs past the end of a power time and is drawn unlit; pressing S moves it to a time with power, where it lights up, and the arrow keys then move and lengthen it while the power-use bar follows.">
</p>

## Why

In Zambia, load-shedding can leave an area with only a few hours of power a day, on a schedule that changes by area and weekday. Lights On shows when your area has power and helps you fit the jobs that need it, like pumping water, ironing and cooking, into those hours without overloading a home inverter.

| On a laptop | On a phone |
| --- | --- |
| <img src="docs/plan.png" width="560" alt="A day plan for Roma, Lusaka: the clock beside the list of tasks, with a warning that too much runs at once at 17:45 and the iron running 15 minutes without power."> | <img src="docs/phone.png" width="220" alt="The same day on a phone: the glowing clock, the warning and the key."> |

## What it does

List and add areas, edit each area's weekly power schedule (or paste a published one and preview it first), manage appliances, plan a day on the ring clock, and add that day to your phone's calendar.

### The ring clock

Each area's day plan (`/areas/:id/plan?date=…`) draws the day as a 24-hour ring with midnight at the top:
- **Power times** run around the outside.
- **Tasks** sit inside, on lanes.
- **Colours:** a task turns red when any of it falls when there's no power. Amber marks when too much would run at once for the inverter.
- **Load bar:** under the ring, it shows what's using power at the hovered or focused time.
- **Task list:** beside the ring, it holds the same information as text.

Tap or click a task, or press **Change** in the list, to get large buttons for it:
- 15 min earlier / later
- 15 min shorter / longer
- Find a time with power
- Remove

You can also drag a task around the ring, or drag the dot at its end to change its length. With the keyboard, Tab to a task, then:

| Keys | Action |
|---|---|
| Enter | open its buttons (Escape closes them) |
| ← → ↑ ↓ | move 15 minutes |
| Shift + arrows | shorten or lengthen by 15 minutes |
| Page Up / Page Down | move an hour |
| Home / End | move to the start or end of the day |
| S | move to the first time with power and room under the limit |
| Delete | remove the task |

Each task is a slider, so screen readers read its new position as it moves, for example "06:30 to 07:15, with power". Moves show at once and are saved when you pause. If the API rejects a move, the task snaps back and the reason is announced.

**Add this day to my calendar** downloads an `.ics` file with each task, a reminder 10 minutes before it, and the power times as free time. Exporting the same day again updates the events instead of duplicating them.

### Made for everyday use

- **Plain words:**
  - "with power" and "too much running at once", not power windows and inverter limits;
  - errors that say what to do next;
  - a three-step guide on the home page that ticks off what's done.
- **Feedback for every action:**
  - a loading bar and a "Saving…" label;
  - a note when the free server is waking up;
  - a short message after each change, with **Undo** for removals;
  - friendly error pages with **Try again**.
- **A warm, calm look:**
  - deep charcoal, with amber light used sparingly: the main button on each page, and having power, which glows gold like a lit bulb;
  - Plus Jakarta Sans, self-hosted, with digits that line up;
  - text contrast of at least 4.5:1 throughout.
- **Phones:** the plan and the weekly schedule fit a 375 px screen. Tasks show as a list of cards whose **Change** button opens the big buttons, so the clock is never required.
- **Accessibility:**
  - page titles;
  - focus moves to the heading after navigating;
  - live regions for every change;
  - tables that stay tables for screen readers on phones;
  - respect for reduced motion.

## Live demo

[lights.lemba.studio](https://lights.lemba.studio), with the API at [api.lights.lemba.studio/api/health](https://api.lights.lemba.studio/api/health).

- **It's shared.** There are no accounts, so every visitor sees and changes the same areas, appliances and plans.
- **It goes back to a sample plan each day.** On start, the API runs `app:seed --daily`. Once a day this replaces everything with two Lusaka areas, eight appliances and a sample plan from yesterday to six days ahead. The sample tasks are placed by each day's power times. Every day has tasks with power, an iron running past the end of a power time, and an evening that's too much for Roma's 3 kW inverter.
- **The first visit can be slow.** The API runs on Render's free plan, which sleeps after about 15 minutes without traffic. The first request after that takes 30–60 seconds while it wakes up, and the app says so in plain words.

## Stack

- **Web:** React 19, TypeScript, Vite, React Router 7 (data router), Emotion, Axios, Zod. Tests use Vitest and Testing Library, plus a Playwright test of the ring's keyboard flow.
- **API:** Symfony 7.4 LTS, PHP 8.4, Doctrine ORM, Validator, Serializer. Tests use PHPUnit; quality checks use PHPStan (level 6) and PHP-CS-Fixer.
- **Database:** SQLite for local development, PostgreSQL in containers and production. The container runs the Doctrine migrations in `api/migrations` on start.
- **CI:** GitHub Actions runs lint, type checks, tests and builds for both apps, and the Playwright test against the production build with the API faked in the browser. It then builds the Docker images and smoke-tests the full stack.

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser: React 19"]
    Routes["Routes: React Router loaders and actions"] --> Client["API client: Axios, responses checked with Zod"]
    Ring["Ring clock: SVG, geometry in lib/ring.ts"] --> Routes
  end
  Client -- "JSON over HTTPS" --> Controllers["Symfony controllers, DTOs checked by the Validator"]
  Controllers --> Services["Services: ScheduleCalculator, ConflictDetector, LoadCalculator, SlotSuggester"]
  Services --> Doctrine["Doctrine ORM"] --> DB[("PostgreSQL / SQLite")]
```

Pages load their data in React Router loaders and save through actions, so loading and saving states come from the router rather than from component state. Each change reloads the page's data from the API.

## Decisions

- **Times are minutes since midnight** (`360` is 06:00), and dates are plain `YYYY-MM-DD`. Comparing, adding and drawing times is then simple arithmetic, with no time zones involved. A task must finish by midnight. In a pasted schedule, a time that runs past midnight carries on into the next day. Dragging on the clock adds up the short way round between readings, so a drag can cross midnight without jumping.
- **The API decides what's a conflict.** Power-on and power-off times, each task's status, the load through the day and the stretches over the inverter limit all come from the API's services. The clock only draws them. The rules live in one place, with PHPUnit tests, and the web app can't disagree with them.
- **Moves show at once and undo themselves.** A drag or key press moves the task straight away. Quick steps are saved together after a 400 ms pause. If the API rejects a move, the task goes back and the reason is announced.
- **The clock's geometry is pure functions.** Angles, arcs, lanes and pointer maths are in `web/src/lib/ring.ts`, tested without a browser. The component only wires them to events.
- **No login.** It's a portfolio demo, so it's a shared space that resets daily. Real use would need accounts and households (see Next steps).
- **Accessible from the start.**
  - Each task on the clock is a slider whose value is read out ("06:30 to 07:15, with power").
  - Changes are announced in a live region.
  - Every task can be changed with large buttons, so dragging is never needed.
  - The same information is in a list beside the clock.
  - Status is shown in words and shape (a task without power is drawn unlit, with a dashed edge), never colour alone.
  - Reduced motion is respected.
- **Plain words for non-technical people.** "With power", "too much running at once" and "Remove" rather than power windows, inverter limits and delete. Errors say what to do next.
- **Free hosting with honest trade-offs.** The web app is on Vercel, the API is a Docker service on Render and the database is on Neon. The sleeping API is explained on the page rather than hidden.

## Run locally (no Docker)

Requirements: PHP 8.4 with `pdo_sqlite`, `intl` and `zip` enabled, Composer 2, Node 24.

```sh
# API on http://127.0.0.1:8000
cd api
composer install
php bin/console doctrine:schema:update --force   # SQLite; the migrations are for PostgreSQL
php bin/console app:seed --daily                 # demo areas, appliances and a sample plan around today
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

This gives you the web app on http://localhost:8080, the API on http://localhost:8000, and PostgreSQL. The API container runs the migrations and `app:seed --daily` on start. That fills empty tables, and once a day it replaces everything with the demo data and a sample plan around today.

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

## Next steps

- Import published load-shedding schedules automatically, instead of typing or pasting them.
- Households with accounts, so each family has its own areas, appliances and plans.
- Estimate a solar battery's charge through the day, and warn before it runs out.
- Remind people shortly before the power goes off, not only before their tasks.
