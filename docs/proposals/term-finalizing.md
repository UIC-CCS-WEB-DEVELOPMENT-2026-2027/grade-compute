# Finalizing grades every term

**Status:** approved by the owner, 2026-12-31. The build plan is
[`term-finalizing-plan.md`](term-finalizing-plan.md). No code or spec text exists yet.
Building starts once the branches in §11 are merged.

**Decided by the owner, 2026-12-31**

- A professor finalizes each term (Prelim, Midterm, Finals). A finalized term has its official
  grade, and the final grade for the semester is the average of the terms, final once every term is.
- Every term keeps the review step: release, students check, finalize.
- The status is stored in a new table (§6, option A).
- The work waits for the finished branches in §11. T-JM-128 and T-JM-196 hold it up only until the
  others are merged.
- The design below, with the choices in §12.

## 1. Why

Most universities finalize grades every term. Today a class has one status for all its terms, so a
Midterm that is over stays open until the whole class is finalized: its scores can still change, and
the student never sees a settled Midterm grade.

**It would be a failure if** a finalized term's grade changed without the term being reopened, a
student was refused a change with nothing on screen saying why, or the live site broke during a
deploy.

**Not part of this:** T-1 and T-2 (Recent Updates and the bell), emails about a finalized term,
moving a term by date, taking back a release, sending grades to a registrar, and saving the grade
itself as a number (§6).

## 2. How a term moves

```
Entering scores ──[Release for review]──▶ Under review ──[Finalize]──▶ Finalized
                                              ▲                          │
                                              └──[Reopen, with a reason]─┘
```

These are today's three statuses and moves (`spec/roles/professor.md` §15), for each term the class
shows. Terms move on their own, in any order.

**The class as a whole** follows its shown terms. Nobody sets it:

| The terms | The class | The course grade |
| --- | --- | --- |
| At least one is still entering scores | Entering scores | Not final: "Expected grade" for the student, "Grade so far" for the parent |
| All are released, and at least one isn't finalized | Under review | "Final grade, under review" |
| All are finalized | Finalized | "Final grade", with the lock |

Reopening one term of a finalized class puts the class back under review.

**A class with one period** has one term, so it works and reads as it does today.

## 3. The professor

### Final grades tab

One card for each term, then the questions, then the history.

```
Final grades
The final grade is the average of these terms. It's final once every term is.

  Prelim     Finalized          Finalized on Oct 3           [Reopen Prelim]
  Midterm    Under review       Review until Dec 18          [Finalize Midterm]
             2 students have no score for Quiz 4
  Finals     Entering scores                                 [Release Finals for review]

Questions from your students (1)      Midterm · Quiz 4 …
History                               Midterm: Entering scores → Under review …
```

- **Release** warns about that term's missing scores, as today. New: a term where nobody has an
  official score says "Midterm has no official scores, so it won't count in the final grade. Release
  anyway?" Today a term with no tasks shows nothing missing.
- **Release and Finalize** wait only for that term's questions to be acknowledged. A question on a
  hidden term's task holds up nothing.
- **Finalize** on the last open term adds "Every term is then final, so the final grade is too."
- **Reopen** adds "The whole class sees the reason, so don't name a student." Reopening for one late
  student puts the term back under review for everyone.
- **Unsaved changes** in the class record are counted for that term only.
- The hidden-tasks warning (T-JM-164) stays on the tab, and in the dialog that releases the last term.

### What locks

| Locked | When |
| --- | --- |
| A term's tasks, official scores, sessions and marks | That term is finalized |
| The class's rule: choosing another, and editing or deleting the rule itself | Any term is finalized |
| The grading periods | Any term is finalized |
| The attendance settings (counts, limits, turning it off) | A finalized term has a session |
| Deleting the class | Any term is finalized |
| Details, course outcomes, school level, roster, invitations, join code, joining | Every term is finalized, as today |

**Why the rule locks so early.** Grades are worked out from the rule each time they are shown. A
changed weight would silently change a finalized Prelim. The cost: correcting a weight during Midterm
means reopening Prelim first, and a rule shared with other sections locks for them too. Today's
message already offers the way out: "Duplicate it to make changes."

### Class record

- A finalized term's sheet is read-only: moving, selecting and copying still work. Its sheet tab has a
  lock, and screen readers hear "Prelim, finalized". The other sheets work as usual.
- **A save is still all or nothing.** If it holds a change to a term finalized meanwhile (in another
  tab, say), nothing is saved and what was typed stays. That sheet's tab is marked, and the record
  says "Prelim is finalized, so nothing was saved. Discard its changes or reopen it, then save again."
  **Discard Prelim changes** removes only that term's changes, also from Undo and Redo.
- **Undo and Redo** cover unsaved changes only; a save empties them, as today. So they never change a
  saved score in a finalized term.

### Late students

A student can join until every term is finalized. To give them scores in a finalized term, the
professor reopens it. When they link their own subject, their own scores and tasks may land in a
finalized term: they show there and don't count.

## 4. The student

**One rule for every screen:** a term that is released or finalized counts official scores only. A
term still being entered works as today.

Example, with Prelim finalized at 86.4, Midterm under review at 91.6, and Finals still being entered
(81.6 official, 85.2 with the student's own scores):

- Expected grade: (86.4 + 91.6 + 85.2) / 3 = **87.73**
- Official so far: (86.4 + 91.6 + 81.6) / 3 = **86.53**

If the student's own Prelim scores would give 88, that number is no longer used anywhere except in
Prelim's review.

### Subject Detail

```
[ Prelim · Finalized ]  [ Midterm · Under review ]  [ Finals ]

Midterm grade, under review
91.6   Passing          Check before Dec 18
Your grade review: …

Final grade so far   89.0                From your professor's official scores.
Prelim 86.4 Finalized  ·  Midterm 91.6 Under review  ·  Finals —
It's final once every term is.
```

- The chosen term's status decides the top: the target and two gauges while scores are entered, or the
  term's official grade and its review after release.
- The course card shows once any term is released. It becomes "Final grade, under review" and then
  "Final grade" (§2).
- **The review compares term grades:** the official Midterm grade beside the Midterm grade with the
  student's own scores, in the same three parts. Today it compares the course's final grade, which
  would mix a finished term with a half-entered one.
- "Changed since release" and the reopening note are about the chosen term.
- A finalized term says "Prelim is finalized, so it can't be changed." Its own scores and tasks show
  without boxes. The other terms stay open.
- Leaving the class stays possible until every term is finalized.

### Sandbox and goals

- The sandbox closes for a released term and stays open for the others. A closed term says "The
  sandbox is closed for Prelim", with its official grade and a link to an open term. The whole page
  closes when no term is open.
- **Without a term in the address, it opens on the last open term that has a score, or the first open
  term.** With T-JM-188 alone it would open on Prelim, now closed, until Midterm has a score. My Goal
  follows the same rule. Subject Detail keeps T-JM-188's rule.
- **The course plan** (`getCoursePlan`, T-JM-193) counts a released or finalized term as done with its
  official grade, and ignores its draft scores, upcoming tasks and expected percentages. One with no
  official grade is left out of the average; the function as written would count it as 0. With
  Prelim at 86.4 and Midterm at 91.6, a goal of 88 needs 86.0 in Finals.

### Elsewhere

- **Dashboard and My Subjects:** the same columns, with the rule above. The status follows the
  expected grade until every term is released.
- **Next step** (F2, F29): any term under review gives "Check your Midterm grade in &lt;subject&gt;.",
  opening that term.
- **History charts and the celebration:** official scores only for a released term.
- **Simple view:** the same rules in its own words ("Teacher's grade").
- **Questions** (F28): a student can ask until the task's term is finalized. One with no reply then
  shows as closed. Reopening the term opens it again.
- **Evidence files** stay on the class's clock: deleted one year after every term is finalized, or two
  years after they were sent. The privacy notice (T-JM-128) promises "one year after the class's
  grades are final", so it stays true.
- **A semester that has passed** works as today: closed to the student, open to the professor, and
  questions allowed until the term is finalized.
- **Hidden terms** are left out of everything here. A term under review can be hidden and comes back as
  it was. A finalized one can't be hidden, because the periods are locked.

## 5. The parent

- Each term's grade has a badge: "Under review" or "Finalized".
- The course grade says "Grade so far" until every term is released, then "Final grade".
- The badge "Final" becomes "Finalized", because "Finals grade · Final" is confusing.
- They still see no review, no question and no reopening reason.
- **The weekly email (T-JM-196) isn't affected.** It looks only at when an official score was first
  entered.

## 6. Where the status is stored

| Option | For | Against |
| --- | --- | --- |
| **A. A table, one row per class and term (chosen)** | The database checks the values and searches by status and date. A term is one row to lock, change and list | One more relation to load |
| B. Four more columns per term on `school_classes` | No new table | 12 columns, and each search written three times |
| C. One JSON column on `school_classes` | One column | The database can't check its values, and searching by status is awkward |

**`class_term_grades`**

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key, cascade on delete | |
| `term` | enum: `prelim`, `midterm`, `finals` | Unique with `school_class_id` |
| `status` | enum: `entering`, `under_review`, `finalized` | No row means `entering` |
| `released_at`, `finalized_at` | timestamp, null | As on the class today |
| `review_until` | date, null | |
| timestamps | | |

- **`school_classes` keeps its four columns** as the class's summary (§2). `GradeStatus` writes it in
  the same transaction as the term, and again when the grading periods change. Joining, invitations
  and the evidence clean-up keep reading it.
- **`grade_status_changes` gets `term`**, null for the moves made before this. T-1 can then say
  "Midterm is final". Old rows aren't rewritten; null means the whole class.
- **The grade itself isn't stored.** Everything it is worked out from is locked, so it can't change
  unless the term is reopened or the app's grade maths changes.
- **Locks:** every move and every guarded write locks the class's row with `FOR UPDATE` first, as
  today, and reads the terms inside that lock. The new table is never locked on its own, so there is
  no new order of locks and no shared lock.

## 7. API

| Method and path | Change |
| --- | --- |
| `GET /api/classes/{id}/grades` | Adds `terms`: each shown term's `term`, `status`, dates, `missingScores`, `hasScores` and its two question counts. Each `history` row adds `term` |
| `POST /api/classes/{id}/grades/{term}/release`, `/finalize`, `/reopen` | New, with today's inputs, checks and messages for that term. 422 for a term the class doesn't show |
| The same three without `{term}` | Move every shown term at once, from the class's own status; 409 if the terms differ. Removed by the third task |
| `GET /api/enrolments`, `/api/enrolments/{id}`, `/api/classes`, `/api/classes/{id}` | `class.termGrades`: `{prelim: {gradeStatus, releasedAt, reviewUntil, finalizedAt, reopened}, …}`, shown terms only. `gradeStatus` and `canEdit` stay, for the whole class |
| `GET /api/parent/students/{id}/enrolments` | `class.termGrades`, with `gradeStatus` only |

- **`canEdit`** stays the subject's: false once every term is finalized or the semester has passed. The
  browser works out a term's own: `canEdit`, and that term not finalized. An answer without
  `termGrades` counts every term as the class's status.
- **Professor writes** name the terms they touch. A finalized one is a 403 with `terms: ["prelim"]` and
  "Prelim is finalized. Reopen it to make changes." With every term finalized, or one period, today's
  message stays. A record save collects the terms of its tasks, deleted tasks, scores, sessions,
  deleted sessions and marks.
- **Student writes** to a score, an own task or a term's plan check that term: 403 "Prelim is
  finalized, so it can't be changed." The course goal and leaving check the subject.
- **Settings** locked by a finalized term answer 422 on their field, and only when the value changes,
  so a form that sends the same rule back still saves.
- Messages use the class's own term names ("Term 1").

## 8. Where it goes in the code

| Part | Files |
| --- | --- |
| Moves and guards | `GradeStatus.php`, `StudentEdits.php`, `EnsureGradesAreOpen.php`; a `ClassTermGrade` model |
| Callers that pass a term | The class record, official score, class task, attendance, question, score, own task and term plan controllers, with their Form Requests |
| Class-wide locks | `ClassController.php`, `RuleController.php`, `RuleResource.php` |
| What a student sees | `frontend/src/lib/gradeStatus.js`: each function takes a term, and without one answers for the class |
| The one counting rule | `frontend/src/lib/grades.js`: the expected grade uses official scores in a released term. Every screen gets it from there |
| The rest of `lib/` | `review.js`, `sandbox.js`, `history.js`, `subjects.js`, `simpleView.js`, `questions.js` |
| Screens | Subject Detail, Current Term Records, the sandbox, Simple view, the parent portal, Final grades, the class record, Class settings |
| Words | `features/help/questions.js`, and the changelog |

## 9. Moving the live data

Merging to `main` deploys. The API's migrations run while the old version still answers, and the front
end and the API go live minutes apart. So each task must work with the one before it.

1. **The migration only adds:** the table and the `term` column. The old version ignores both.
2. **It copies** the status and dates of each professor's class that isn't entering scores to each of
   its shown terms.
3. **A move made by the old version just after the copy** would be missed. So the class's own columns
   decide whenever its terms don't add up to them, and each move writes both. The second task's
   migration then copies again where the rows and the class differ.
4. **The second copy runs before terms can move on their own.** Later it could undo a real move, so it
   must not be in the third task.
5. **Going back** to the version before the third task is safe only while no class has terms with
   different statuses: the older version would treat such a class as open.

Local tests use SQLite, so the migration uses only column types that earlier live migrations already
use on TiDB.

## 10. Tests, QA and seed data

- **Pest:** each move per term; each write to a finalized and an open term; a save that mixes both; the
  class-wide locks; the summary after every move and after a change of periods; the copy, also run
  twice; one-period classes; questions; joining and linking; the parent's answer.
- **Vitest:** the counting rule, the review per term, the course plan with a done and an empty term, the
  term the sandbox opens on, and an answer without `termGrades`.
- **End to end:** `semesterEnd.spec.js` becomes the story of Prelim, with Midterm still open beside it.
  A second, shorter story finalizes every term and reads the final grade.
- **QA:** QA-55 makes Prelim and Midterm final and puts Finals up for checking, QA-56 finalizes Finals,
  and QA-57 reopens Finals. The course grades the testers read (86.53, 87.73, 88) stay the same. The
  review's numbers become Finals' own: 81.6 official, 85.2 with the student's scores. The checkpoints
  `under-review` and `finalized` follow. The owner loads the new texts on the test site.
- **Seeders and the demo roster** set no status, so they don't change.

## 11. Tasks and order

Three tasks, merged in this order. The professor's part is last because it turns the feature on:
before it, all terms of a class always have the same status.

| Task | What it does | What people notice | Spec text |
| --- | --- | --- | --- |
| 1. Database and API | §6, §7, the first copy | Nothing | `data-model.md` §5, `api.md` §5.3, §5.6, §5.7, §5.10 |
| 2. Student and parent screens | §4, §5, the second copy | The grade review of a class under review compares each term; the parent's "Finalized" | `features.md` F2, F7, F9, F12, F27 to F29, `grading-rules.md` §4, `parent.md` |
| 3. Professor screens | §3, QA, end-to-end tests, Help, changelog | Terms can be finalized | `professor.md` §5, §8, §10, §15, §16, `features.md` F30 |

Tasks 1 and 2 need LOCK-data, and all three need LOCK-spec. Each part of the spec text goes through
both approvals (`AGENTS.md` §2). On the board they are T-JM-209, T-JM-210 and T-JM-211.

**Before task 1 starts**, these are merged, because they change the same screens or hold the locks.
T-JM-128 and T-JM-196 are the exception: if the school's answer comes later than the other merges,
task 1 goes before them (owner, 2026-12-31).

- Parent: T-JM-195, 192, 128, 196
- Student: T-JM-188, 189, 193, 190, 191
- Class record: T-JM-207, 208, 200, 201, 202

T-1 with T-2 comes after task 3.

## 12. Choices approved with the design

The owner approved these on 2026-12-31:

1. The six changes to the first proposal: the review compares term grades (§4); one counting rule on
   every screen (§4); the warning for an empty term (§3); the sandbox opens on an open term (§4); the
   attendance settings and deleting the class lock early (§3); the reopen warning (§3).
2. The final grade becomes final by itself with the last term. The professor has no extra button for it.
3. Terms can be finalized in any order.
4. The course grade keeps the name "Final grade", as on every screen today, not "Semester grade". A
   class with Term 1 to Term 3 covers a school year, not a semester.
5. All attendance settings lock, not only the counts, because the limits change the status shown on a
   finalized sheet.
6. The three tasks and their order (§11).
