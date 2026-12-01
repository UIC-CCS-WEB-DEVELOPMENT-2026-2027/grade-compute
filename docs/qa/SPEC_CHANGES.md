# Spec changes for the QA workflow (draft)

The exact text of every spec edit for T-JM-45 and T-JM-51, written before the code that depends
on it (owner decision, 2026-12-01). The code is built against this draft. As the batch's last
step, each edit is applied with the normal file-edit tool, with its dated `SPEC.md` §11 line, on
the branch of the task it belongs to; this file is deleted in the same commit as the last of
them. T-JM-46 changes no spec file.

Approval: the owner's bundled approval and confirmation of 2026-12-01 (`AGENTS.md` §2).

---

## T-JM-45 · QA test site and accounts

### E1. `SPEC.md` §2: the test site

Before (the paragraph after "**The back end**", unchanged, then):

```
**After Phase 1, specified ahead and built one at a time** (`[PLANNED]`, each in `spec/roles/`):
```

After (a new paragraph inserted before that line):

```
**The test site (QA, M18).** A second copy of the app runs as a test site: the same Docker image,
hosts and deploy steps as production (T-JM-8), with its own TiDB database, `APP_ENV=staging`, and
its own front end (`docs/qa/SETUP.md`). Testers use it as real users would, cold starts and
redeploys included. Each tester has one account per role they test, `<lastname>.<role>@qa.test`,
with made-up details: the roles that register do so through the normal form, and `QaSeeder`
makes only the administrator accounts (`spec/data-model.md` §5). A tester's data builds up from
task to task (`docs/qa/TASKS.md`) and is reset only by the owner, with
`php artisan qa:reset <tester> --from=<QA-n>`, which restores the checkpoint that task starts
from. QA exists only on the test site and locally: with `APP_ENV=production` the seeder and every
`qa:` command refuse to run, and no account belongs to a tester.

```

### E2. `spec/data-model.md` §5, `users`: the tester column

Before:

```
**`users`** (Laravel's, with six columns added)
```

After:

```
**`users`** (Laravel's, with seven columns added)
```

Before:

```
| `privacy_notice_version` | string(20), null | The version of the Privacy Notice they accepted |
```

After:

```
| `privacy_notice_version` | string(20), null | The version of the Privacy Notice they accepted |
| `qa_tester_id` | foreign key to `qa_testers`, null, set null on delete | Test site only (`SPEC.md` §2): the QA tester the account belongs to. Set when the account is made, if its email is `<lastname>.<role>@qa.test` for a tester who tests that role. Always null with `APP_ENV=production` |
```

### E3. `spec/data-model.md` §5: the `qa_testers` table

Before:

```
**Laravel's own tables**, kept as generated:
```

After (a new table inserted before that line):

```
**`qa_testers`** (test site only, `SPEC.md` §2; empty in production)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `lastname` | string(50), unique | Lowercase letters, digits and hyphens: the `<lastname>` in the tester's emails |
| `roles` | json | The roles the tester tests, for example `["student"]`: one account each |
| timestamps | | |

Made by `QaSeeder` from `QA_TESTERS` and `QA_ROLES` in `.env`. Deleting a tester keeps their
accounts and sets their `qa_tester_id` to null.

**Laravel's own tables**, kept as generated:
```

### E4. `spec/data-model.md` §5, Seed data: `QaSeeder`

Before:

```
- a parent account (`parent@compugrade.edu`, `password123`) with an `approved` link to Ysa, and
  Ysa's guardian details matching it, to try the portal
```

After:

```
- a parent account (`parent@compugrade.edu`, `password123`) with an `approved` link to Ysa, and
  Ysa's guardian details matching it, to try the portal

On the test site only, `php artisan db:seed --class=QaSeeder` adds the QA testers
(`qa_testers`) and, for each tester who tests the `admin` role, their administrator account
`<lastname>.admin@qa.test`, with the password `QA_PASSWORD` from `.env`. It only adds what is
missing, so running it again changes nothing, and it refuses to run with `APP_ENV=production`.
`DatabaseSeeder` never calls it.
```

---

## T-JM-51 · QA task panel and feedback

### E5. `SPEC.md` §2: the panel

Before (the end of E1's paragraph):

```
`qa:` command refuse to run, and no account belongs to a tester.
```

After:

```
`qa:` command refuse to run, and no account belongs to a tester. Testers ask for their tasks and
give feedback on the QA task panel (F25), which production leaves out.
```

### E6. `spec/features.md`: F25

Before (the end of the file, F24's last line):

```
- **Files:** `frontend/src/pages/NotFound.jsx`, and the `path="*"` route in `frontend/src/app/App.jsx`.
```

(F24 stays as it is.) After: a new section appended at the end of the file:

```
### F25. QA task panel (test site only) — [BUILT]

For QA testers on the test site (`SPEC.md` §2; M18, changed by the owner on 2026-11-30). Files:
`frontend/src/features/qa/components/QaTaskPanel.jsx`, `frontend/src/components/layout/Header.jsx`,
`frontend/src/services/qa.js`, `backend/app/Http/Controllers/QaTaskController.php`,
`backend/app/Support/Qa/QaProgress.php`.

- **Who sees it:** a signed-in account that belongs to a QA tester (`users.qa_tester_id`), on a
  front end built with `VITE_QA_PANEL=true`. Production's build leaves the panel's code out, and
  its API refuses every QA route (`spec/api.md` §5.9). Other accounts never see it.
- **Where:** a "QA task" button in the header opens the panel, a sheet from the right. It is on
  every signed-in screen with the header (Subject Detail has none), and shows only once the API
  has answered that the account is a tester's.
- **One task at a time, in order.** With no task open, the panel says "Ask for your next task when
  you're ready." and offers **Next task**, which opens the next task in `docs/qa/TASKS.md`'s order
  that the tester hasn't done or skipped and whose roles they all test. When none is left: "You've
  finished every task. Thank you!"
- **The open task** shows its number and title, the goal, and the roles it uses ("Use your
  accounts: student, parent"). It gives no help with the interface: no links to screens, no
  highlights, no guided tour.
- **Show steps** reveals the steps for a tester who is stuck, and records that they were used. Once
  shown, they stay shown for that task.
- **Done** asks "What was hard, confusing or missing?" in a text box; the task is finished only
  with an answer (empty: "Tell us what was hard, confusing or missing."). **Skip** asks "Why are you
  skipping this task?" the same way (empty: "Tell us why you're skipping this task."). Either one
  closes the task and the panel offers **Next task** again.
- **Progress belongs to the tester**, not the account: whichever of their role accounts is signed
  in sees the same task. It is kept in the database (`qa_assignments`), never on the host's disk,
  so a redeploy loses nothing.
- **The expected result** of each task is for the reviewer only and never reaches the browser.
- **The owner reads progress** with `php artisan qa:report [tester]`: each tester's tasks, whether
  each was done or skipped, whether the steps were used, and the feedback.
- States: couldn't load ("Your QA task couldn't be loaded", with "Try again"), and each action's
  button shows that it's working and can't be pressed twice (`spec/api.md` §6). If another of
  the tester's accounts changed the task meanwhile (409), the panel reads the task again.
```

### E7. `spec/api.md`: §5.9 QA

Before:

```
## 6. How the React app calls the API
```

After (a new section inserted before that heading):

```
### 5.9 QA (test site only)

For the QA task panel (F25). Every route here answers **404** when `APP_ENV=production`, and for
any account that doesn't belong to a QA tester (`users.qa_tester_id`), so production has no QA
routes to find. Each answers the tester's state: `task` (the open task, or null) and `remaining`
(the tasks still to do that the tester's roles allow). A task has `key` (`QA-1`), `title`, `goal`,
`roles`, `stepsShown`, and `steps` once shown. The expected result is never sent.

| Method and path | Accepts | Returns | Errors |
| --- | --- | --- | --- |
| `GET /api/qa/task` | — | the state | — |
| `POST /api/qa/task/next` | — | the state, with the next task in order open; `task` stays null when none is left | 409: "Finish or skip your current task first." |
| `POST /api/qa/task/steps` | — | the state, with `steps`. Records when the steps were first shown | 409: "Ask for a task first." |
| `POST /api/qa/task/done` | `feedback` (up to 2000 characters) | the state, with `task` null | 422: "Tell us what was hard, confusing or missing."; 409 as above |
| `POST /api/qa/task/skip` | `reason` (up to 2000 characters) | the state, with `task` null | 422: "Tell us why you're skipping this task."; 409 as above |

```

### E8. `spec/data-model.md` §5: `qa_tasks` and `qa_assignments`

Before (the end of E3's table note):

```
Made by `QaSeeder` from `QA_TESTERS` and `QA_ROLES` in `.env`. Deleting a tester keeps their
accounts and sets their `qa_tester_id` to null.
```

After:

```
Made by `QaSeeder` from `QA_TESTERS` and `QA_ROLES` in `.env`. Deleting a tester keeps their
accounts and sets their `qa_tester_id` to null.

**`qa_tasks`** (test site only; the QA task list, F25)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `key` | string(10), unique | `QA-1`, `QA-2`, … |
| `position` | unsignedSmallInteger, unique | The order of a real term |
| `title` | string(100) | |
| `goal` | text | |
| `steps` | json | The steps for a stuck tester, in order |
| `roles` | json | The roles the task uses, for example `["student"]` |
| `checkpoint` | string(30) | The checkpoint it starts from, which `qa:reset` restores |
| `expected` | text | The expected result, for the reviewer only. Never sent to the browser |
| timestamps | | |

Loaded from `docs/qa/TASKS.md` by `php artisan qa:tasks-load`, which adds and updates tasks by
`key`. A task no longer in the file is removed, unless a tester has started it.

**`qa_assignments`** (test site only; a tester's progress, F25)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `qa_tester_id` | foreign key to `qa_testers`, cascade on delete | |
| `qa_task_id` | foreign key to `qa_tasks`, cascade on delete | |
| `status` | enum: `open`, `done`, `skipped` | A tester has at most one `open` task |
| `steps_shown_at` | timestamp, null | When the tester first asked for the steps |
| `feedback` | string(2000), null | What was hard, confusing or missing (Done), or why it was skipped (Skip) |
| `finished_at` | timestamp, null | |
| timestamps | | `created_at` is when the tester asked for the task |

Unique on (`qa_tester_id`, `qa_task_id`). `qa:reset <tester> --from=<QA-n>` deletes the tester's
assignments from that task on, so it is their next task again.
```

---

## Changelog lines (`SPEC.md` §11)

- `- **2026-12-01:** §2: the test site (QA): set up like production with its own database, testers' role accounts, `qa:reset`, and nothing QA in production (T-JM-45, owner approved, bundled, 2026-12-01).`
- `- **2026-12-01:** §5 (`spec/data-model.md`): `users.qa_tester_id`, the `qa_testers` table and `QaSeeder` (T-JM-45, owner approved, bundled, 2026-12-01).`
- `- **2026-12-01:** F25 (`spec/features.md`): the QA task panel, on the test site only; §2 names it (T-JM-51, owner approved, bundled, 2026-12-01).`
- `- **2026-12-01:** `spec/api.md` §5.9: the QA routes, refused in production; §5 (`spec/data-model.md`): the `qa_tasks` and `qa_assignments` tables (T-JM-51, owner approved, bundled, 2026-12-01).`
