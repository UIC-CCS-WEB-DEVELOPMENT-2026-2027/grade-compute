# Writing a QA task

How to add or change a task in [`TASKS.md`](TASKS.md) (T-JM-58). A task is something a tester
does on the test site, as a real student, professor or parent would on one day of
a real term. The panel gives it to them one at a time, in order (F25). The format is in
[`README.md`](README.md); this file says how to write each part well.

## The template

Copy this, then fill it in:

```md
## QA-n · A short title, in the tester's words

- Roles: student
- Starts from: <checkpoint>
- Opens: the next day

### Goal

What the tester reaches, with the exact data to use. One short paragraph.

### Steps

1. What to do first.
2. What to do next.

### Expected result (reviewer only)

What the reviewer should find, with every number worked out.
```

Leave out the "Opens" line when the task happens on the same day as the one before. Add a
`### Parts` section after the goal when the task uses more than one of the tester's accounts
(below).

## The rules

A test (`backend/tests/Feature/Qa/TaskListTest.php`) fails when `TASKS.md` breaks the rules marked
**(checked)**. Keep the others by reading the task as a tester would.

1. **No help with the interface. (checked)** The goal, the parts and the steps never name a
   screen, button, menu, tab, page, sidebar, dialog or icon, and never say click or tap. Say what
   to reach and what to do ("Add the subject", "Find where your account details are kept"), never
   where. Testing whether people find their way is the point.
2. **One change to the tester's data per task.** A task changes one thing that later tasks build
   on: one day's scores, one rule, one subject. Reading something, or a setting no later task
   needs, changes nothing. A task with only reading in it is fine: real students check their
   grades more often than they enter them.
3. **5 to 15 minutes.** If it takes longer, split it, usually by day.
4. **Made-up data only.** No real names, student numbers, emails or photos. Use the names the
   earlier tasks use, and the tester's QA emails (`yourlastname.<role>@qa.test`). Only a task about
   an email the app sends uses a real one: the tester's own, with a spare account the task deletes at
   the end. A file a task needs goes in `docs/qa/files/`, with made-up students, and the goal gives
   its address: the folder is public.
5. **Exact data in the goal.** Give every code, name, score and maximum the tester types, so the
   expected result can be worked out ahead of time.
6. **Expected results worked out from the spec. (a missing one is checked)** Compute every grade,
   share and status with the rules in `spec/grading-rules.md` §4: the mean of a criterion's task
   percentages, the weighted mean renormalised over the criteria that have scores, the final
   grade as the mean of the terms that have one, and the display rounding of each place (1
   decimal in the list of subjects, 0 on the gauges, 2 in the history and the sandbox). Check
   them with `frontend/src/lib/` in a scratch script if you're unsure, and say how a number was
   reached ("Quizzes 90%, Activities 92%, Exam 84%"). Include the messages a mistake shows, word
   for word.
7. **In the order of a real term. (checked)** Tasks are numbered `QA-1`, `QA-2`, … in the file's
   order. When you remove a task, leave a gap: its number is never given to another task, because
   a tester's progress is kept by it. When you insert a task before any tester has started,
   renumber the ones after it; later, ask the owner first, because renumbering moves progress. A term runs about four
   weeks: the account and subjects on day one, then the Prelim, Midterm and Finals each about a
   week apart, with the everyday chores between them (correcting a score, changing a target,
   editing a rule a subject uses, adding a forgotten subject, dropping one, checking what needs
   attention).
8. **When a task waits a day. (checked: never the first)** Add `- Opens: the next day` when the
   task happens on a later day than the one before it: new scores, a new week's work, a later
   chore. A task the tester would naturally do straight after the previous one (checking the
   result, a setting, a follow-up) opens at once. The panel then says when the task opens
   ("Your next task opens on Thursday, 3 December, …"), counted from when the tester finished the
   previous task, in Manila time.
9. **Which checkpoint to name. (unknown or going back: checked)** "Starts from" is the state of
   the tester's data when the task starts: the checkpoint named after the last task before it that
   changed data (the "Made by" column in `README.md`), even when that task used other roles: a
   tester who didn't do it gets the same term without it. It is never before the previous
   task's. A
   task that changes data needs a new checkpoint after it, for the tasks that follow: add it to
   `Checkpoints::NAMES` in order, with the change in `Checkpoints::build`, and a row in
   `README.md`'s table. A test in `backend/tests/Feature/Qa/QaResetTest.php` should restore it.
10. **Several accounts mean parts. (checked)** A task whose Roles list more than one role has a
    `### Parts` section: a numbered list, each item starting `As your <role>:` (student,
    professor or parent), in the order the tester switches accounts. Every role in Roles
    has a part, and there are at least two. The panel shows which account the current part needs,
    and the tester moves to the next part themselves; the task stays open whichever account is
    signed in. The steps may repeat the same switches in more detail.
11. **Roles a tester may not test.** A tester gets a task only if they test every role it lists,
    so a task for the student alone must never need data that only a professor's or parent's
    task makes. Such data is a role stage: add its checkpoint to
    `Checkpoints::ROLE_STAGES` with the roles of the task that makes it, so testers without those
    roles keep a term without it.
12. **Goal, not a script.** The goal says what is true at the end ("Your record says 18, and you
    know QA201's corrected Prelim grade"). The steps are only for a tester who is stuck.
13. **Which view a student task is for.** Tasks are written for the Standard view. One for Simple
    view (`spec/features.md` F29) says "in the simpler view" in its goal, and its first step says
    to turn it on if it isn't: the choice is a setting, so no checkpoint restores it.

## When a role's workspace is built

Each role task of the role workflow (`docs/archive/ROLES_WORKFLOW.md`) adds the tasks for what it built:

1. Add the tasks where they fall in the term, as above, with the role in Roles and parts for
   every switch between accounts. Renumber the tasks after them.
2. Add a role stage for each task that changes data: its name in `Checkpoints::NAMES`, its roles
   in `Checkpoints::ROLE_STAGES`, and, until the stage can be built, its name in
   `Checkpoints::NOT_BUILT`. Building it (`Checkpoints::build`) and its `QaResetTest` follow in
   T-JM-78.
3. Rewrite any task that was written before the workspace existed (for example QA-16, joining a
   professor's class) against the built screens' words, still naming no screen.
4. Add the new features, workflows and controls to [`COVERAGE.md`](COVERAGE.md).
5. Run `vendor/bin/pest tests/Feature/Qa` in `backend/`; then, on the test site, the owner adds
   the role to `QA_ROLES`, runs `QaSeeder` and `qa:tasks-load` (`SETUP.md`).
