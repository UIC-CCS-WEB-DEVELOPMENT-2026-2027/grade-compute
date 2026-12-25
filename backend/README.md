# CompUGrade API

The Laravel 13 API behind CompUGrade: it stores every account and record and decides who may read
and write each one. The React app in `../frontend/` is its only client. Run every `php`,
`composer` and `artisan` command in this folder.

- **Set it up:** [`docs/DEVELOPER_GUIDE.md`](../docs/DEVELOPER_GUIDE.md) §2, "The back end"
  (Laragon, the `webdev2` database, `.env`).
- **What it does:** every endpoint is in [`spec/api.md`](../spec/api.md), every table in
  [`spec/data-model.md`](../spec/data-model.md) §5, and who may do what in
  [`SPEC.md`](../SPEC.md) §6.
- **The rules for the code:** [`AGENTS.md`](../AGENTS.md), and the Laravel practices in
  [`spec/api.md`](../spec/api.md) §7.

## Everyday commands

| Command | What it does |
| --- | --- |
| `php artisan serve` | Starts the API on `http://127.0.0.1:8000` |
| `php artisan migrate` | Runs new migrations |
| `php artisan migrate:fresh --seed` | Rebuilds the local database with the demo data (erases local data) |
| `vendor/bin/pest` | Runs the tests, on the in-memory SQLite database `phpunit.xml` sets |
| `vendor/bin/pint` / `vendor/bin/pint --test` | Formats the code, or checks that it is formatted |

Before every commit that changes this folder, `vendor/bin/pint --test` and `vendor/bin/pest` must
pass. In PowerShell, write `.\vendor\bin\pint` and `.\vendor\bin\pest`.

## Where things are

| Folder | What it holds |
| --- | --- |
| `app/Http/Controllers/` | One controller per resource; each endpoint's work |
| `app/Http/Requests/` | Form Requests: the checks and messages for every write |
| `app/Http/Resources/` | API Resources: the JSON each endpoint returns (camelCase) |
| `app/Http/Middleware/` | The account status, role and QA checks, and the check that a request came through Vercel |
| `app/Policies/` | Who may use each record |
| `app/Models/` | Eloquent models, one per table |
| `app/Support/` | Shared logic that isn't a model or controller (semesters, linking a class, QA) |
| `database/migrations/` | Every table, made only by migrations (`php artisan make:migration`) |
| `database/seeders/` | The demo data, and `QaSeeder` for the QA test site |
| `routes/api.php` | Every endpoint, under `/api` |
| `routes/console.php` | Artisan commands: `app:seed-if-empty`, the daily clean-up, and the `qa:` commands |
| `tests/` | Pest tests: `Feature/` (requests, models, policies, QA) and `Unit/` |

## Hosting

Hosted on Render in Docker (`Dockerfile`, `docker/start.sh`, and `render.yaml` at the repository
root) with a TiDB Cloud database. Each start runs `php artisan optimize`, `migrate --force`, the
seed data once, and the clean-up of old records. Secrets live only in Render's settings, never in
the repository. The QA test site runs the same image (`render.qa.yaml`, `docs/qa/SETUP.md`). With
`ORIGIN_SECRET` set, the API answers only requests that came through Vercel; hosted, it doesn't
start without it (`docs/qa/SETUP.md` §9). `PROFESSOR_CODE` verifies professors (§11 there).
