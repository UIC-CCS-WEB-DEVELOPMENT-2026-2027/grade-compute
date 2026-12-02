# Spec changes drafted by the role workflow

Every spec edit of the role workflow (`docs/roles/WORKFLOW.md` §6), grouped by task. Each has its
id, the file and section, the exact **Before** and **After** text, and the reason. Nothing here is
in the spec yet: T-JM-80 shows the list to the owner, applies the approved edits through the
protocol (`AGENTS.md` §2), and deletes this file in the same commit as the last edit.

## T-JM-58 · QA tasks day by day, with a writing guide

### T-JM-58/1 · `spec/features.md`, F25: parts and the next day

**Before**

```md
- **The open task** shows its number and title, the goal, and the roles it uses ("Use your
  accounts: student, parent"). It gives no help with the interface: no links to screens, no
  highlights, no guided tour.
```

**After**

```md
- **The open task** shows its number and title, the goal, and the roles it uses ("Use your
  accounts: student, parent"). It gives no help with the interface: no links to screens, no
  highlights, no guided tour.
- **A task in parts** (T-JM-58), one that uses several of the tester's accounts, lists its parts,
  each with the account it needs ("As your professor: …"), under "Part 1 of 2", with the current
  one marked and the finished ones marked "(done)". When the signed-in account isn't the one the
  current part needs, it says "This part needs your professor account. You're signed in as your
  student." **Next part** moves on; the task stays open whichever account is signed in.
- **A task that opens the next day** (T-JM-58) waits until the day after the tester finished the
  task before it, in Manila time. Until then the panel says "Your next task opens on Thursday, 3
  December, the day after your last one, as in a real term." instead of offering Next task.
```

**Reason:** T-JM-58's Done when: parts by role with the panel showing the account the current part
needs, and tasks that open on a later day with the panel saying when.

### T-JM-58/2 · `spec/api.md` §5.9: the state and the new route

**Before**

```md
any account that doesn't belong to a QA tester (`users.qa_tester_id`), so production has no QA
routes to find. Each answers the tester's state: `task` (the open task, or null) and `remaining`
(the tasks still to do that the tester's roles allow). A task has `key` (`QA-1`), `title`, `goal`,
`roles`, `stepsShown`, and `steps` once shown. The expected result is never sent.
```

**After**

```md
any account that doesn't belong to a QA tester (`users.qa_tester_id`), so production has no QA
routes to find. Each answers the tester's state: `task` (the open task, or null), `remaining`
(the tasks still to do that the tester's roles allow) and `opensAt` (with no task open, when the
next task opens if it waits for the next day; otherwise null). A task has `key` (`QA-1`),
`title`, `goal`, `roles`, `stepsShown`, and `steps` once shown; a task in parts also has `parts`
(each `{role, text}`) and `part`, the one the tester is on (from 1). The expected result is never
sent.
```

**Before**

```md
| `POST /api/qa/task/next` | — | the state, with the next task in order open; `task` stays null when none is left | 409: "Finish or skip your current task first." |
```

**After**

```md
| `POST /api/qa/task/next` | — | the state, with the next task in order open; `task` stays null when none is left | 409: "Finish or skip your current task first."; "Your next task opens on Thursday, 3 December." while it waits for the next day (Manila time) |
| `POST /api/qa/task/part` | — | the state, with the open task on its next part | 409: "This is the task's last part."; "Ask for a task first." |
```

**Reason:** the panel's parts and next-day opening (T-JM-58/1) need them.

### T-JM-58/3 · `spec/data-model.md` §5: `qa_tasks` and `qa_assignments`

**Before**

```md
| `steps` | json | The steps for a stuck tester, in order |
| `roles` | json | The roles the task uses, for example `["student"]` |
| `checkpoint` | string(30) | The checkpoint it starts from, which `qa:reset` restores |
```

**After**

```md
| `steps` | json | The steps for a stuck tester, in order |
| `parts` | json, null | A task that uses several of the tester's accounts: its parts in order, each `{role, text}`. Null for a task with one account |
| `roles` | json | The roles the task uses, for example `["student"]` |
| `checkpoint` | string(30) | The checkpoint it starts from, which `qa:reset` restores |
| `opens_next_day` | boolean, default false | The task waits until the day after the tester finished the one before it, in Manila time |
```

**Before**

```md
| `status` | enum: `open`, `done`, `skipped` | A tester has at most one `open` task |
| `steps_shown_at` | timestamp, null | When the tester first asked for the steps |
```

**After**

```md
| `status` | enum: `open`, `done`, `skipped` | A tester has at most one `open` task |
| `part` | unsignedTinyInteger, default 1 | The part of a task in parts the tester is on |
| `steps_shown_at` | timestamp, null | When the tester first asked for the steps |
```

**Reason:** T-JM-58's two migrations add these columns.

### T-JM-58/4 · `SPEC.md` §2: the test site's term

**Before**

```md
with made-up details: the roles that register do so through the normal form, and `QaSeeder`
makes only the administrator accounts (`spec/data-model.md` §5). A tester's data builds up from
task to task (`docs/qa/TASKS.md`) and is reset only by the owner, with
```

**After**

```md
with made-up details: the roles that register do so through the normal form, and `QaSeeder`
makes only the administrator accounts (`spec/data-model.md` §5). The tasks follow a real term of
about four weeks, day by day, some done in parts by different accounts and some opening only the
next day (`docs/qa/TASKS.md`, written as `docs/qa/WRITING_TASKS.md` says). A tester's data builds
up from task to task and is reset only by the owner, with
```

**Reason:** T-JM-58 makes the task list day by day, with a writing guide.
