# QA: testing CompUGrade the way it will be used

QA happens on a test site set up like production (M18, changed by the owner on 2026-11-30;
`SPEC.md` §2). Testers work through a real term, day by day, one task at a time, and each task
builds on the data the earlier ones made. No tester ever waits on another: each one has their own
account for every role they test.

| File | What it is |
| --- | --- |
| [`SETUP.md`](SETUP.md) | How the owner sets up the test site, adds testers and checks it works |
| [`TASKS.md`](TASKS.md) | The task list, `QA-1`, `QA-2`, … in the order of a real term (T-JM-46, T-JM-58) |
| [`WRITING_TASKS.md`](WRITING_TASKS.md) | How to write a task: the template and the rules (T-JM-58) |
| [`COVERAGE.md`](COVERAGE.md) | Every feature, workflow and control, and the tasks that use it (reviewer only) |
| [`files/`](files/) | The three Excel files QA-77 to QA-82 use, with made-up students. Testers download them from GitHub; the tasks give the address |
| `render.qa.yaml` (repository root) | The test site's API on Render |
| `qa-site/` (repository root) | The test site's front end on Vercel |

## Testers and their accounts

- Each tester is known by their last name, in lowercase with hyphens (`dela-cruz`). The owner
  lists them in `QA_TESTERS` and runs `QaSeeder` (`SETUP.md` §5).
- A tester has one account per role they test: `<lastname>.<role>@qa.test`, with made-up names
  and details. The tester registers each one through the normal form; `QaSeeder` makes no
  accounts.
- An account made with a tester's email for a role they test belongs to that tester
  (`users.qa_tester_id`). Their progress follows the tester, whichever of their accounts is signed
  in.
- Every role has its workspace (T-JM-62 to T-JM-77), so `QA_ROLES` is
  `student,professor,parent` (`SETUP.md` §4). A role added to `QA_ROLES` reaches every
  tester when `QaSeeder` runs again, and the tasks that use it then become available.

## Resetting a tester

A tester's data is never reset, except by the owner:

```sh
php artisan qa:reset <lastname> --from=QA-n --env=qa
```

It restores the checkpoint task `QA-n` starts from, for that tester only: their data is replaced
by what the tasks before `QA-n` would have made, with the data those tasks' goals give. It asks
first; `--force` skips the question. It refuses to run when `APP_ENV=production`.

Each checkpoint is named after the last change it holds, and holds every change before it. A
change made by a task with other roles (marked "role" below) is part of the term only for testers
who test all of that task's roles, and their professor's classes and rules are rebuilt with it: the others never got the task, so their checkpoints leave it
out. A task names the last checkpoint before it, a role one included, so restoring it gives every
tester the term as far as they got. Account settings that no later task
depends on (the photo, the password, Easier reading) aren't part of any checkpoint
and stay as they are. Neither is Simple view: each task that needs it says to turn it on first.

The class-record tasks that need a full class (marked "needs qa:roster" in `COVERAGE.md`) use 40
made-up students the owner adds to the tester's first professor class with
`php artisan qa:roster <lastname> --env=qa` (`SETUP.md` §8). They aren't part of any checkpoint:
`qa:reset` deletes them, so run `qa:roster` again after a reset when a task needs them.

The checkpoints, in order (`backend/app/Support/Qa/Checkpoints.php`):

| Checkpoint | Made by | What it adds |
| --- | --- | --- |
| `start` | | No accounts of their own |
| `signed-up` | QA-1 | A new student account, with nothing in it |
| `profile` | QA-2 | The student details filled in (`2026-99999`, BS Information Technology, 2nd Year, BSIT-2A) |
| `rule` | QA-3 | Their own rule, "My Lecture Rule": Quizzes 30%, Activities 30%, Exam 40% |
| `subjects` | QA-4 | QA201 Data Structures (Prof. Ana Lim, their rule) and QA202 Technical Writing (Prof. Ben Cruz, the template "Standard IT Rule (70/30)"), both BSIT-2A |
| `quiz-1` | QA-5 | QA201's Quiz 1, 18/20 |
| `lab-day` | QA-7 | QA202's Workshop 1, 9/10, and QA201's Quiz 2, 16/20 |
| `rule-weights` | QA-8 | My Lecture Rule at Quizzes 25%, Activities 35%, Exam 40% |
| `art-rule` | QA-9 | "Art Rule", their copy of the template: Classwork 60% (AT, TLA), Art Project 40% split into Sketchbook and Final Piece |
| `art-subject` | QA-11 | QA204 Art Appreciation (Prof. Carla Diaz, Art Rule) |
| `week-1-work` | QA-12 | QA202's Essay 1, QA201's Activity 1, QA204's Reading Quiz 1 |
| `prelims` | QA-14 | Both Prelim Exams |
| `prelims-fixed` | QA-15 | QA201's Quiz 2 corrected to 18 |
| `professor-class` | QA-16 (role) | Their professor account with its rule "Web Lab Rule" (Labs 60%, Exam 40%) and its class QA203 Web Development BSIT-2A (3 units, a join code), Lab 1 (50) and Prelim Exam (100), and the student in it with the official 42 and 81 |
| `second-section` | QA-17 (role) | QA203 BSIT-2B, their second class: 3 units, Web Lab Rule, joining off |
| `midterm-plan` | QA-18 | A Midterm target of 88 for QA201, expecting 90% on its quizzes and activities |
| `midterm-work` | QA-19 | The Midterm quizzes, activities, essays and workshops |
| `score-corrected` | QA-20 (role) | QA203's Lab 1 corrected from 42 to 45, with the change recorded and its reason |
| `section-fixed` | QA-21 (role) | QA203 BSIT-2B at 2 units, with a new join code |
| `professor-midterm` | QA-23 (role) | QA203 BSIT-2A's Midterm tasks Lab 2 (50) and Midterm Exam (100), with the student's official 47 and 88 |
| `class-outcomes` | QA-29 (role) | QA203 BSIT-2A at college level with outcomes CO1 (labs, 75, 70%) and CO2 (exam, 85, 60%); BSIT-2B graded Term 1 to Term 3 |
| `attendance` | QA-30 (role) | QA203 BSIT-2A taking attendance (1, 0.5, 3, 6) with two Midterm sessions, yesterday and today in Manila, the student present then late |
| `lab-rule-copy` | QA-31 (role) | The professor's "Web Lab Rule (50/50)", copied from Web Lab Rule |
| `art-rule-gone` | QA-34 | Art Rule deleted; QA204 on the template |
| `dropped` | QA-35 | QA204 removed |
| `midterms` | QA-36 | Both Midterm Exams |
| `guardian` | QA-38 | Their parent's details: Rosa Villanueva, Mother, their QA parent email |
| `parent-link` | QA-39 (role) | Their parent account linked as Mother with the guardian details, allowed by the student |
| `finals-work` | QA-43 | The Finals quizzes, activities, essays and workshops |
| `drafts` | QA-44 | A draft score of 20 for QA201's Quiz 5 in the Finals plan |
| `finals` | QA-45 | Both Final Exams |
| `professor-finals` | QA-53 (role) | QA203 BSIT-2A's Finals tasks Lab 3 (50) and Final Exam (100), with the student's official 40 and 84, and their own 43 for Lab 3 |
| `score-question` | QA-54 (role) | The student's question about Lab 3, with their 43 and a photo (a blank one), acknowledged by the professor |
| `under-review` | QA-55 (role) | QA203 BSIT-2A's Prelim and Midterm finalized, and its Finals under review since yesterday, to be checked within a week |
| `finalized` | QA-56 (role) | Lab 3 corrected from 40 to 43 with its reason, the question answered, the Finals finalized, so every term is |
| `short-course` | QA-59 | QA205 Basic First Aid (Ms. Dina Flores, the template), BSIT-2A |
| `short-course-work` | QA-60 | QA205's Worksheet 1, 15/20, and Practice 1, 9/10, in the Prelim |
| `short-course-goal` | QA-61 | A Prelim target of 80 for QA205 |
| `news-class` | QA-73 (role) | QA206 Mobile Development BSIT-2A, their professor's third class (3 units, Web Lab Rule, a join code), with the student in it and Lab 1 (50) in the Prelim, official 45 |
| `course-goal` | QA-74 (role) | A goal of 85 for QA206, and the Midterm's sandbox target that follows it, moved from 85 to 86.5 when the Prelim became final: Prelim Exam (100) with the official 70, and the Prelim finalized |
| `goal-answered` | QA-75 (role) | QA206's Midterm: Lab 2 (50) and Midterm Exam (100) with the official 45 and 85, and the Midterm finalized; the Finals target the student typed, changed from 80 to 85 |
| `file-rule` | QA-77 (role) | The professor's "Skills Rule", made from `files/qa-class-record.xlsx`: Quizzes 20%, Lab Exercises 40%, Term Exam 40%, empty tasks as zero |
| `imported-scores` | QA-79 (role) | QA207 Information Management BSIT-2A, their professor's fourth class (3 units, Skills Rule, a join code), with the student in it and the file's eight tasks and scores in the Prelim and Midterm |
| `imported-attendance` | QA-81 (role) | QA207 taking attendance (1, 0.5, 3, 6), with the file's four dates in January 2027: the student absent, present, late and present |

## The task list's format

`TASKS.md` is read by `qa:reset` and loaded into the database for the QA task panel (T-JM-51), so
it follows this format exactly. Each task is one section:

```md
## QA-5 · Your first quiz

- Roles: student
- Starts from: subjects
- Opens: the next day

### Goal

What to reach, with which data. It names no screen, button or menu.

### Steps

1. What to do first, never where to click.
2. What to do next.

### Expected result (reviewer only)

What the reviewer should find. Testers never see it.
```

A task that uses several of the tester's accounts also has its parts, after the goal, each saying
which account to continue with:

```md
### Parts

1. As your professor: correct your student's Lab 1 score.
2. As your student: find the record of the change.
```

- Tasks are numbered `QA-1`, `QA-2`, … in the file's order, which is the order testers get them. A
  removed task leaves a gap: its number isn't used again, because a tester's progress is kept by it.
- **Roles** lists the roles the task uses, all of them the tester's own accounts. A task is given
  only to testers who test every role it lists. A task with more than one role has **Parts**, and
  every role it lists has at least one part. The panel shows the part the tester is on and the
  account it needs, and moves to the next part when the tester says so.
- **Starts from** names one checkpoint from the table above, never one before the previous
  task's.
- **Opens: the next day** (optional) makes the task wait until the day after the tester finished
  the one before it, in Manila time; the panel says when it opens.
- The goal, parts, steps and expected result are plain text: no links, no formatting. Lines inside
  a paragraph are joined.
- `backend/tests/Feature/Qa/TaskListTest.php` fails when `TASKS.md` breaks the rules a test can
  check (`WRITING_TASKS.md`).
