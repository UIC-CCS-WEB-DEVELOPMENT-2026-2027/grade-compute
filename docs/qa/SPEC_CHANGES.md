# Spec changes for the QA workflow (draft)

The exact text of every spec edit for T-JM-45 and T-JM-51, written before the code that depends
on it (owner decision, 2026-12-01). The code is built against this draft. As the batch's last
step, each edit is applied with the normal file-edit tool, with its dated `SPEC.md` §11 line, on
the branch of the task it belongs to; this file is deleted in the same commit as the last of
them. T-JM-46 changes no spec file.

Approval: the owner's bundled approval and confirmation of 2026-12-01 (`AGENTS.md` §2).

---

## T-JM-45 · QA test site and accounts

E1 to E4 are applied (T-JM-45's spec commit).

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

- `- **2026-12-01:** F25 (`spec/features.md`): the QA task panel, on the test site only; §2 names it (T-JM-51, owner approved, bundled, 2026-12-01).`
- `- **2026-12-01:** `spec/api.md` §5.9: the QA routes, refused in production; §5 (`spec/data-model.md`): the `qa_tasks` and `qa_assignments` tables (T-JM-51, owner approved, bundled, 2026-12-01).`
