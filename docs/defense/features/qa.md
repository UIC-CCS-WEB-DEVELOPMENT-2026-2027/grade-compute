# QA test site (`features/qa/`)

- Last checked against: `e4aa8de`
- Covers: `frontend/src/features/qa/`, `frontend/src/services/qa.js`, `frontend/src/components/layout/Header.jsx`, `backend/app/Http/Controllers/QaTaskController.php`, `backend/app/Http/Middleware/EnsureQaTester.php`, `backend/app/Support/Qa/`, `backend/routes/console.php`, `render.qa.yaml`, `qa-site/`
- Owner: see [README](../README.md#who-owns-what)

## 1. What it does

- A **second copy of the app** for testers: its own front end (`grade-compute-qa-site.vercel.app`),
  its own API (`compugrade-qa-api`, `APP_ENV=staging`) and its own database (`compugrade_qa`).
- Each tester gets accounts per role and a **task panel** in the header: the current task from
  [docs/qa/TASKS.md](../../qa/TASKS.md), its steps when asked, and Done or Skip with feedback.
- The team can put a tester's data back to the start of any task with
  `php artisan qa:reset <tester> --from=QA-n`.
- **None of it exists in production**: the panel isn't in production's bundle, and the API's QA
  routes answer 404 there.

```mermaid
flowchart LR
    subgraph Production
        V1["grade-compute.vercel.app"] --> R1["compugrade-api (APP_ENV=production)"] --> D1[("compugrade")]
    end
    subgraph QA["QA test site"]
        V2["grade-compute-qa-site.vercel.app (VITE_QA_PANEL=true)"] --> R2["compugrade-qa-api (APP_ENV=staging)"] --> D2[("compugrade_qa")]
    end
```

## 2. Where the code is

| File | Role |
| --- | --- |
| [QaTaskPanel.jsx](../../../frontend/src/features/qa/components/QaTaskPanel.jsx), [qa.js](../../../frontend/src/services/qa.js) | The panel and its calls |
| [Header.jsx:10-20](../../../frontend/src/components/layout/Header.jsx#L10-L20) | Loads the panel only in a build with `VITE_QA_PANEL=true` |
| [QaTaskController.php](../../../backend/app/Http/Controllers/QaTaskController.php), [EnsureQaTester.php](../../../backend/app/Http/Middleware/EnsureQaTester.php) | The panel's routes; 404 in production or for a non-tester |
| [Qa/](../../../backend/app/Support/Qa/) | `QaSite` (on or off), `QaProgress` (one open task at a time), `Checkpoints` (`qa:reset`), `TaskList` and `TaskLoader` (read `TASKS.md`), `QaRoster` (40 made-up students) |
| [console.php](../../../backend/routes/console.php) | `qa:reset`, `qa:roster`, `qa:tasks-load`, `qa:report` |
| [render.qa.yaml](../../../render.qa.yaml), [qa-site/](../../../qa-site/) | The test site's API and front end |

Tests: [QaTaskPanel.test.jsx](../../../frontend/src/features/qa/components/QaTaskPanel.test.jsx),
[qa.test.js](../../../frontend/src/services/qa.test.js),
[QaTaskApiTest.php](../../../backend/tests/Feature/Qa/QaTaskApiTest.php),
[QaResetTest.php](../../../backend/tests/Feature/Qa/QaResetTest.php),
[TaskListTest.php](../../../backend/tests/Feature/Qa/TaskListTest.php).

## 3. Trace: how QA stays out of production

1. **The front end**: [Header.jsx:10-20](../../../frontend/src/components/layout/Header.jsx#L10-L20)
   reads `import.meta.env.VITE_QA_PANEL` at **build** time. Production's build has it unset, so the
   panel's import is never written into production's bundle.
2. **The API**: the QA routes sit behind `EnsureQaTester`
   ([api.php:113-121](../../../backend/routes/api.php#L113-L121)), which answers 404 when
   `APP_ENV=production` or the account isn't a tester's
   ([EnsureQaTester.php:16-23](../../../backend/app/Http/Middleware/EnsureQaTester.php#L16-L23),
   [QaSite.php:18-21](../../../backend/app/Support/Qa/QaSite.php#L18-L21)).
3. **The commands and seeders** stop in production too ([QaSite.php:23-25](../../../backend/app/Support/Qa/QaSite.php#L23-L25)).

## 4. Decisions and why

- **A separate site, API and database** ([render.qa.yaml](../../../render.qa.yaml)).
  - Why: testers can't damage real accounts, and `qa:reset` can delete freely.
- **404, not 403, for the QA routes in production** ([EnsureQaTester.php:10-13](../../../backend/app/Http/Middleware/EnsureQaTester.php#L10-L13)).
  - Why: production shouldn't even show that the routes exist.
- **Checkpoints rebuild a tester's data for any task** ([Checkpoints.php:20-27](../../../backend/app/Support/Qa/Checkpoints.php#L20-L27)).
  - Why: a tester can start again from any task without redoing every task before it.
- **The task list is a Markdown file the team edits** ([TaskList.php:8-13](../../../backend/app/Support/Qa/TaskList.php#L8-L13)).
  - Why: writing a task is writing a document, not code; `qa:tasks-load` puts it in the database.
- **One open task at a time, kept in the database** ([QaProgress.php:13-20](../../../backend/app/Support/Qa/QaProgress.php#L13-L20)).
  - Why: every account of the tester sees the same task, on any device.

## 5. Likely questions

<details>
<summary><b>"How do you make sure the QA panel isn't in production?"</b></summary>

- Build time: the panel is imported only when `VITE_QA_PANEL=true`; production's build leaves it out
- Run time: the API's QA routes answer 404 when `APP_ENV=production`
</details>

<details>
<summary><b>"What is a checkpoint?"</b></summary>

- A tester's data as a task starts; `qa:reset <tester> --from=QA-n` rebuilds it
- Each holds every change before it, in order
</details>

<details>
<summary><b>"Why a staging environment and not just testing on production?"</b></summary>

- Tests create, change and delete data; on production they would touch real students' grades
</details>

## 6. Security and QA notes

- **Tester accounts use the `qa.test` domain** ([QaSite.php:15-16](../../../backend/app/Support/Qa/QaSite.php#L15-L16)).
- **Made-up roster students can't sign in** ([QaRoster.php:11-17](../../../backend/app/Support/Qa/QaRoster.php#L11-L17)).
- **Tests:** a test file per QA command and the task API, including that every route is a 404 in production.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `backend/app/Support/Qa/Checkpoints.php` | 13 | 13 | Jun Mari Manla, 2026-12-01 |
| `backend/app/Support/Qa/QaProgress.php`, `QaTaskController.php` | 2 each | all | Jun Mari Manla, 2026-12-01 |
| `backend/app/Http/Middleware/EnsureQaTester.php` | 1 | 1 | Jun Mari Manla, 2026-12-01 |

Written with Claude Code (T-JM-45, T-JM-46, T-JM-51, T-JM-58).

## 8. Self-check

- [ ] Explain the two ways QA is kept out of production (build time and run time).
- [ ] Say what `qa:reset --from=QA-4` does.
- [ ] Say why the test site has its own database.
