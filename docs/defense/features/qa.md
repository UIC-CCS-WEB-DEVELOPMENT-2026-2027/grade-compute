# QA test site (`features/qa/`)

- Last checked against: `850689d8`
- Covers: `frontend/src/features/qa/`, `frontend/src/services/qa.js`, `frontend/src/components/layout/Header.jsx`, `backend/app/Http/Controllers/QaTaskController.php`, `backend/app/Http/Middleware/EnsureQaTester.php`, `backend/app/Support/Qa/`, `backend/app/Models/QaTester.php`, `backend/database/seeders/QaSeeder.php`, `backend/routes/console.php`, `render.qa.yaml`, `qa-site/`
- Owner: see [README](../README.md#who-owns-what)

**Role guide:** [3.5 Testing, final](../role-guide.md#35-lead-test-developer) ·
[2.5 Testing, midterm](../role-guide.md#25-lead-test-developer) ·
[2.2 PM, midterm](../role-guide.md#22-project-manager)

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Files](#2-where-the-code-is) · [3 Trace](#3-trace-how-qa-stays-out-of-production) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [6 Security and QA](#6-security-and-qa-notes) ·
[7 AI](#7-ai-provenance) · [8 Self-check](#8-self-check)

## 1. What it does

- A **second copy of the app** for testers: its own front end (`grade-compute-qa-site.vercel.app`),
  its own API (`compugrade-qa-api`, `APP_ENV=staging`) and its own database (`compugrade_qa`).
- Each tester registers one account per role they test, through the normal form, and gets a
  **task panel** in the header: the current task from [docs/qa/TASKS.md](../../qa/TASKS.md), its
  steps when asked, and Done or Skip with feedback.
- The tasks follow one school term in order, for students, professors and parents.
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
| [Header.jsx:12-22](../../../frontend/src/components/layout/Header.jsx#L12-L22) | Loads the panel only in a build with `VITE_QA_PANEL=true` |
| [QaTaskController.php](../../../backend/app/Http/Controllers/QaTaskController.php), [EnsureQaTester.php](../../../backend/app/Http/Middleware/EnsureQaTester.php) | The panel's routes; 404 in production or for a non-tester |
| [QaSite.php](../../../backend/app/Support/Qa/QaSite.php) | Whether QA is on here, and a tester's email |
| [QaProgress.php](../../../backend/app/Support/Qa/QaProgress.php) | Which task is open, next, done or skipped: one open task at a time |
| [Checkpoints.php](../../../backend/app/Support/Qa/Checkpoints.php) | The term as a list of changes, which `qa:reset` replays |
| [TaskList.php](../../../backend/app/Support/Qa/TaskList.php), [TaskLoader.php](../../../backend/app/Support/Qa/TaskLoader.php) | Read `TASKS.md` and put its tasks in the database |
| [QaRoster.php](../../../backend/app/Support/Qa/QaRoster.php) | 40 made-up students for a tester's class |
| [QaTester.php](../../../backend/app/Models/QaTester.php), [QaSeeder.php](../../../backend/database/seeders/QaSeeder.php) | A tester, and the seeder that makes them from `QA_TESTERS` |
| [console.php:247-355](../../../backend/routes/console.php#L247-L355) | `qa:reset`, `qa:roster`, `qa:tasks-load`, `qa:report` |
| [render.qa.yaml](../../../render.qa.yaml), [qa-site/](../../../qa-site/) | The test site's API and front end |

Tests: [QaTaskPanel.test.jsx](../../../frontend/src/features/qa/components/QaTaskPanel.test.jsx), [qa.test.js](../../../frontend/src/services/qa.test.js), and
[Qa/](../../../backend/tests/Feature/Qa/): [QaTaskApiTest.php](../../../backend/tests/Feature/Qa/QaTaskApiTest.php),
[QaResetTest.php](../../../backend/tests/Feature/Qa/QaResetTest.php), [QaAccountsTest.php](../../../backend/tests/Feature/Qa/QaAccountsTest.php),
[QaCommandsTest.php](../../../backend/tests/Feature/Qa/QaCommandsTest.php), [QaRosterTest.php](../../../backend/tests/Feature/Qa/QaRosterTest.php),
[QaSeederTest.php](../../../backend/tests/Feature/Qa/QaSeederTest.php), [TaskListTest.php](../../../backend/tests/Feature/Qa/TaskListTest.php).

## 3. Trace: how QA stays out of production

1. **The front end**: [Header.jsx:12-22](../../../frontend/src/components/layout/Header.jsx#L12-L22) reads
   `import.meta.env.VITE_QA_PANEL` at **build** time. Only the test site's build sets it
   ([vercel.json](../../../qa-site/vercel.json)), so production's bundle leaves the panel's code out.
2. **The API**: the QA routes sit behind `EnsureQaTester` ([api.php:167-175](../../../backend/routes/api.php#L167-L175)), which
   answers 404 when `APP_ENV=production` or the account isn't a tester's
   ([EnsureQaTester.php:16-23](../../../backend/app/Http/Middleware/EnsureQaTester.php#L16-L23), [QaSite.php:18-21](../../../backend/app/Support/Qa/QaSite.php#L18-L21)).
3. **The accounts**: in production no account ever belongs to a tester, whatever its email
   ([QaTester.php:70-79](../../../backend/app/Models/QaTester.php#L70-L79)).
4. **The commands and seeders** stop in production too ([QaSite.php:23-33](../../../backend/app/Support/Qa/QaSite.php#L23-L33)).

**From a task to a report:** `qa:tasks-load` puts `TASKS.md` in the database; the panel asks for the
next task ([QaProgress.php:48-69](../../../backend/app/Support/Qa/QaProgress.php#L48-L69)); the tester reads the goal, tries it, asks for
the steps if needed (the first time is recorded, [QaProgress.php:81-87](../../../backend/app/Support/Qa/QaProgress.php#L81-L87)), then marks
it done or skips it with their words ([QaProgress.php:89-94](../../../backend/app/Support/Qa/QaProgress.php#L89-L94)). `qa:report` prints
the answers for the team ([console.php:317-355](../../../backend/routes/console.php#L317-L355)).

## 4. Decisions and why

- **A separate site, API and database** ([render.qa.yaml](../../../render.qa.yaml)).
  - Why: tests create, change and delete data, and must not touch real accounts.
- **404 for the QA routes in production and for everyone who isn't a tester**
  ([EnsureQaTester.php:10-13](../../../backend/app/Http/Middleware/EnsureQaTester.php#L10-L13)).
- **Testers register their own accounts** ([QaSeeder.php:11-16](../../../backend/database/seeders/QaSeeder.php#L11-L16)).
  - The seeder makes only the list of testers. Registering is part of what they test.
- **A tester's progress follows the tester, not the account** ([QaProgress.php:13-20](../../../backend/app/Support/Qa/QaProgress.php#L13-L20)).
  - Why: one task can use two or three of their accounts, such as the professor's and the student's.
- **Checkpoints are replayed changes, not saved copies** ([Checkpoints.php:23-34](../../../backend/app/Support/Qa/Checkpoints.php#L23-L34)).
  - Each is named after the last change it holds and holds every change before it, so a reset gives
    a tester the data the earlier tasks would have made.
  - A change made by a task for other roles is left out for testers who don't test those roles
    ([Checkpoints.php:85-106](../../../backend/app/Support/Qa/Checkpoints.php#L85-L106)).
- **The task list is a Markdown file the team edits** ([TaskList.php:8-16](../../../backend/app/Support/Qa/TaskList.php#L8-L16)).
  - Words from the interface, such as "button" and "tab", are refused in goals, parts and steps
    ([TaskList.php:22-29](../../../backend/app/Support/Qa/TaskList.php#L22-L29)).
  - Why: testing whether people find their way is the point
    ([WRITING_TASKS.md](../../qa/WRITING_TASKS.md)).
- **The expected result is never sent to the panel** ([QaProgress.php:29-46](../../../backend/app/Support/Qa/QaProgress.php#L29-L46)).
  - It is there for the person who reviews the answers.

## 5. Likely questions

<details>
<summary><b>"How do you make sure the QA panel isn't in production?"</b></summary>

- Build time: the panel is imported only when `VITE_QA_PANEL=true`; production's build leaves it out
- Run time: the API's QA routes answer 404 when `APP_ENV=production`
- A test asks for every QA route in production, as a tester, and expects 404
</details>

<details>
<summary><b>"What is a checkpoint?"</b></summary>

- A tester's data as a task starts; `qa:reset <tester> --from=QA-n` rebuilds it
- It replays every change before that task, in order, in one transaction
  ([Checkpoints.php:337-372](../../../backend/app/Support/Qa/Checkpoints.php#L337-L372))
</details>

<details>
<summary><b>"Why a staging environment and not just testing on production?"</b></summary>

- Tests create, change and delete data; on production they would sit beside real students' grades
- The test site runs the same code from the same Dockerfile, with its own database and keys ([render.qa.yaml](../../../render.qa.yaml))
</details>

<details>
<summary><b>"How is this different from your automated tests?"</b></summary>

- Automated tests check that the code does what we wrote; testers check that a person can use it
- The panel records whether the tester needed the steps, and what they say in their own words
</details>

## 6. Security and QA notes

- **Tester accounts use the `qa.test` domain** ([QaSite.php:15-16](../../../backend/app/Support/Qa/QaSite.php#L15-L16)).
- **A request can't claim a tester**: the API works it out from the email and the role
  ([QaTester.php:70-79](../../../backend/app/Models/QaTester.php#L70-L79)); a test sends one and expects it to be ignored.
- **Made-up roster students can't sign in** ([QaRoster.php:11-17](../../../backend/app/Support/Qa/QaRoster.php#L11-L17)).
- **One open task at a time** is kept by a lock on the tester's row, so two open tabs can't start two
  ([QaProgress.php:48-69](../../../backend/app/Support/Qa/QaProgress.php#L48-L69)).
- **Tests:** a test file per QA command and for the task API, including that every route is a 404 in
  production and that the expected result is never sent.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `backend/app/Support/Qa/Checkpoints.php` | 26 | all | Jun Mari Manla, 2026-12-01 |
| `backend/app/Support/Qa/TaskList.php` | 3 | all | Jun Mari Manla, 2026-12-01 |
| `QaProgress.php`, `TaskLoader.php`, `QaTaskController.php`, `QaSeeder.php` | 2 each | all | Jun Mari Manla, 2026-12-01 |
| `QaSite.php`, `EnsureQaTester.php`, `QaRoster.php` | 1 each | all | Jun Mari Manla, 2026-12-01 and 2026-12-02 |
| `features/qa/components/QaTaskPanel.jsx`, `services/qa.js` | 4, 2 | all | Jun Mari Manla, 2026-12-01 |
| `docs/qa/TASKS.md` | 36 | all | Jun Mari Manla, 2026-12-01 |

Written with Claude Code (T-JM-45, T-JM-46, T-JM-51, T-JM-58, then a few tasks with each feature).

## 8. Self-check

- [ ] Explain the two ways QA is kept out of production (build time and run time).
- [ ] Say what `qa:reset <tester> --from=QA-4` does, and why it replays changes.
- [ ] Say why the test site has its own database.
- [ ] Say what the panel never shows a tester.
- [ ] Say what stops a normal account from becoming a tester's.

[↑ Back to the top](#qa-test-site-featuresqa) · [Role guide: 3.5](../role-guide.md#35-lead-test-developer)
