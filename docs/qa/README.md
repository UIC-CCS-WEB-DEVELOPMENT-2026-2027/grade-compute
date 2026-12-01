# QA: testing CompUGrade the way it will be used

QA happens on a test site set up like production (M18, changed by the owner on 2026-11-30;
`SPEC.md` §2). Testers work through a real term, one task at a time, and each task builds on the
data the earlier ones made. No tester ever waits on another: each one has their own account for
every role they test.

| File | What it is |
| --- | --- |
| [`SETUP.md`](SETUP.md) | How the owner sets up the test site, adds testers and checks it works |
| [`TASKS.md`](TASKS.md) | The task list, `QA-1`, `QA-2`, … in the order of a real term (T-JM-46) |
| `render.qa.yaml` (repository root) | The test site's API on Render |
| `qa-site/` (repository root) | The test site's front end on Vercel |

## Testers and their accounts

- Each tester is known by their last name, in lowercase with hyphens (`dela-cruz`). The owner
  lists them in `QA_TESTERS` and runs `QaSeeder` (`SETUP.md` §5).
- A tester has one account per role they test: `<lastname>.<role>@qa.test`, with made-up names
  and details. Students, professors and parents register through the normal form; `QaSeeder`
  makes only the administrator accounts, as a real administrator would.
- An account made with a tester's email for a role they test belongs to that tester
  (`users.qa_tester_id`). Their progress follows the tester, whichever of their accounts is signed
  in.
- Today only the student role has a workspace, so `QA_ROLES` is `student`. When the professor,
  administrator and parent workspaces are built (T-JM-9 to T-JM-11), add their roles to
  `QA_ROLES` and run `QaSeeder` again: the tasks that use them then become available.

## Resetting a tester

A tester's data is never reset, except by the owner:

```sh
php artisan qa:reset <lastname> --from=QA-n --env=qa
```

It restores the checkpoint task `QA-n` starts from, for that tester only: their data is replaced
by what the tasks before `QA-n` would have made, with the data those tasks' goals give. It asks
first; `--force` skips the question. It refuses to run when `APP_ENV=production`.

The checkpoints, in order (`backend/app/Support/Qa/Checkpoints.php`):

| Checkpoint | What the tester has |
| --- | --- |
| `start` | No accounts of their own, except the administrator account `QaSeeder` made |
| `signed-up` | A new student account, with nothing in it |
| `profile` | The student details filled in (`2026-99999`, BS Information Technology, 2nd Year, BSIT-2A) |
| `rule` | Their own rule, "My Lecture Rule": Quizzes 30%, Activities 30%, Exam 40% |
| `subjects` | QA201 Data Structures (Prof. Ana Lim, their rule) and QA202 Technical Writing (Prof. Ben Cruz, the template "Standard IT Rule (70/30)"), both BSIT-2A |
| `prelims` | Both subjects' Prelim tasks and scores |
| `midterm-plan` | A Midterm target of 88 for QA201, expecting 90% on its quizzes and activities |
| `midterms` | Both subjects' Midterm tasks and scores |
| `finals` | Both subjects' Finals tasks and scores |
| `professor-class` | A professor's class: needs the professor's workspace (T-JM-9), so it can't be restored yet |

## The task list's format

`TASKS.md` is read by `qa:reset` and loaded into the database for the QA task panel (T-JM-51), so
it follows this format exactly. Each task is one section:

```md
## QA-5 · Record your Prelim scores

- Roles: student
- Starts from: subjects

### Goal

What to reach, with which data. It names no screen, button or menu.

### Steps

1. What to do first, never where to click.
2. What to do next.

### Expected result (reviewer only)

What the reviewer should find. Testers never see it.
```

- Tasks are numbered `QA-1`, `QA-2`, … in the file's order, which is the order testers get them.
- **Roles** lists the roles the task uses, all of them the tester's own accounts. A task is given
  only to testers who test every role it lists.
- **Starts from** names one checkpoint from the table above.
- The goal, steps and expected result are plain text: no links, no formatting. Lines inside a
  paragraph are joined.
