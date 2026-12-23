# Spec text: the end of the semester (T-JM-119)

Written 2026-12-23 for the owner's approval, as one bundle (`AGENTS.md` §2). The reasons are in
[`semester-end-review.md`](semester-end-review.md), and the build in
[`semester-end-review-plan.md`](semester-end-review-plan.md). **Nothing here is in the spec until it
is approved and confirmed.**

Each change gives the text before, copied from the spec file, and after. Text the change doesn't
mention stays as it is. New behaviour is in new sections marked `[PLANNED]`, and the sections it
affects only point there, so the spec never says something is built before it is.

## Calls I made that you haven't seen yet

1. **P5, no way back from a release.** You approved three moves, and none goes from under review back
   to entering scores. A professor who releases too early can still change every score, but their
   students lose the expected grade and the sandbox for the rest of the term. The release dialog says
   so. The alternative is a fourth move, "Back to entering scores".
2. **P2, deleting a task deletes its questions.** The design says questions stay as long as the
   class, but a question about a task that no longer exists has nothing to point to. The professor is
   warned before deleting.
3. **P5, a closed question.** Once finalized, a question can't be answered. Reopening the class makes
   it answerable again.
4. **FE8, joining late.** A student can still join a class after its semester, until it's finalized,
   because professors sometimes finish their grades months later. They can only read it.
5. **R1, the parent's badge** is "Under review" or "Final", beside the final grade the portal already
   shows. The design only said the portal shows the status.
6. **B1, the tags.** Each build task changes its own `[PLANNED]` tags, approved with this bundle.

## `SPEC.md`

### S1 · Where things are

**Why:** Two features are added, F27 and F28.

**Before**

```text
| §3 Features (F1–F26) |
```

**After**

```text
| §3 Features (F1–F28) |
```

### S2 · Where things are

**Why:** The same, in the sentence above the table.

**Before**

```text
(§1–§11, F1–F26)
```

**After**

```text
(§1–§11, F1–F28)
```

### S3 · §2, the professor workspace

**Why:** The scope names what is coming.

**Before**

```text
  change history, class settings, course outcomes and attendance. Excel import and export stays
  `[PLANNED]`, on the back burner.
```

**After**

```text
  change history, class settings, course outcomes and attendance. Releasing and finalizing a
  class's final grades (§15) and answering questions about a score (§16) are `[PLANNED]`
  (T-JM-120, T-JM-123). Excel import and export stays `[PLANNED]`, on the back burner.
```

### S4 · §6, the access table

**Why:** Who may read and write the new records.

**Before**

```text
| Changes to official scores | their own: read | their classes': read | no |
```

**After**

```text
| Changes to official scores | their own: read | their classes': read | no |
| A professor's class's grade status `[PLANNED]` (T-JM-120) | its students: read, with the reason for a reopening | its professor: read; release, finalize, reopen | linked parents: read the status only |
| Questions about a score, and their files `[PLANNED]` (T-JM-123) | their own: read; send until the grades are finalized | their classes': read, acknowledge, reply | no |
```

### S5 · §6, what professors never see

**Why:** A question can carry the student's own score, only if the student includes it.

**Before**

```text
- Professors and parents never see self-reported scores, custom tasks, targets or sandbox plans.
```

**After**

```text
- Professors and parents never see self-reported scores, custom tasks, targets or sandbox plans.
  The one exception: a student who asks about a score may include their own score for that task,
  and the class's professor then sees that copy (F28, `[PLANNED]`).
- **A finalized class can't be changed** `[PLANNED]` (T-JM-120): its professor reopens it first, with
  a reason (`spec/roles/professor.md` §15). Its students can't change anything in it either (F27).
```

### S6 · §7, wording

**Why:** The review must not feel like an accusation.

**Before**

```text
- **Empty states:** every list and screen says what's happening and offers the next step — `[BUILT]` (F23).
```

**After**

```text
- **Empty states:** every list and screen says what's happening and offers the next step — `[BUILT]` (F23).
- **Checking a grade together:** the grade review and questions about a score explain and suggest ("Check these before your grade is final"). They never call a difference an error or a mistake — `[PLANNED]` (F27, F28).
```

### S7 · §10, D3

**Why:** The celebration on the expected grade ends when the expected grade is hidden.

**Before**

```text
- **D3 Celebration:** also fires on the expected grade (F12, AUDIT B17).
```

**After**

```text
- **D3 Celebration:** also fires on the expected grade (F12, AUDIT B17), until the grades are released (F27).
```

## `spec/features.md`

### FE1 · F2, the Student Hub

**Why:** A pointer to F27.

**Before**

```text
Each row shows code, name, professor ("Awaiting assignment" if there is none), official grade, expected grade and status
```

**After**

```text
Each row shows code, name, professor ("Awaiting assignment" if there is none), official grade, expected grade and status
- Once a professor releases the final grades, or the semester has passed, F27 (`[PLANNED]`) says what changes here.
```

### FE2 · F3, My Subjects

**Why:** A pointer to F27.

**Before**

```text
  semesters. Only the current semester can be selected.
```

**After**

```text
  semesters. Only the current semester can be selected.
- Once a professor releases the final grades, or the semester has passed, F27 (`[PLANNED]`) says what changes here.
```

### FE3 · F5, Remove subject

**Why:** A subject whose record is closed can't be removed.

**Before**

```text
A failed remove keeps the dialog open with the API's message.
```

**After**

```text
A failed remove keeps the dialog open with the API's message. A subject in a professor's class can't be removed once its semester has passed or its grades are finalized (F27, `[PLANNED]`).
```

### FE4 · F7, Subject Detail

**Why:** A pointer to F27.

**Before**

```text
- `?task=` scrolls to that task and highlights it
```

**After**

```text
- `?task=` scrolls to that task and highlights it
- Once a professor releases the final grades, or the semester has passed, F27 (`[PLANNED]`) says what changes here.
```

### FE5 · F8, Current Term Records

**Why:** Pointers to F27 and F28.

**Before**

```text
  - an official breakdown is shown
```

**After**

```text
  - an official breakdown is shown
- Once a professor releases the final grades, or the semester has passed, F27 (`[PLANNED]`) says what changes here.
- A student can ask the professor about a score from the task's **More** menu (F28, `[PLANNED]`).
```

### FE6 · F9, the sandbox

**Why:** A pointer to F27.

**Before**

```text
The sidebar's "Target Grade Sandbox" button opens a subject picker that leads here.
```

**After**

```text
The sidebar's "Target Grade Sandbox" button opens a subject picker that leads here.
- Once a professor releases the final grades, or the semester has passed, F27 (`[PLANNED]`) says what changes here.
```

### FE7 · F12, the celebration

**Why:** A pointer to F27.

**Before**

```text
Behaviour is in §4. It differs from the project details (§10, D3).
```

**After**

```text
Behaviour is in §4. It differs from the project details (§10, D3). From release onward it fires on the official grade only (F27, `[PLANNED]`).
```

### FE8 · New F27, at the end of the file

**Why:** What the student sees once grades are released, the review, and past semesters.

**Before:** nothing; the text is new.

**After**

```text
### F27. Final grades, the grade review and past semesters — [PLANNED] (T-JM-121, T-JM-122)

A professor's class moves from entering scores to **under review** to **finalized**
(`spec/roles/professor.md` §15). A student's own subject never does: it always works as F7 to F9 say.

**What shows, by status**

| | Entering scores | Under review | Finalized |
| --- | --- | --- | --- |
| Main grade | as F2 and F7 say | **Final grade, under review**, with "Check before &lt;date&gt;" if the professor set one | **Final grade**, with a lock |
| Expected grade, target and plan line | shown | hidden | hidden |
| Sandbox | open | closed | closed |
| The student's own scores and custom tasks | count toward the expected grade | shown, not counted | shown, not counted, read-only |
| Grade review | — | open | kept, folded under "Your grade review" |

- **Everywhere:** the Dashboard, My Subjects, Subject Detail, the history charts and the sandbox's
  subject picker follow the same rule. From release onward the status ("Passing", "Below passing")
  comes from the official final grade, the charts draw official scores only, and the celebration
  (F12) fires on the official grade only.
- **The sandbox page** of a released subject says "The sandbox is closed for this subject", with a
  link back to it.
- **Which tasks count.** While entering scores, each task's row says **Official**, **Your score** or
  **Your own task**. From release onward, Current Term Records has two groups:
  - **Official grade:** every task of the professor's, with its official score or "No score"
  - **Not in the official grade:** the student's own scores on the professor's tasks, and their
    custom tasks
- **Reopened:** when the professor reopened the grades, Subject Detail says when and shows the
  professor's reason.

**The grade review** (T-JM-122), on Subject Detail. Only the student sees it.

- **The difference:** the official final grade beside the grade "with your own scores", and where
  the points come from, in up to three parts that always add up (`spec/grading-rules.md` §4):
  **Official score differs from yours**, **No official score** and **Your own tasks**. A part of
  0.0 is left out.
- **"Check these before your grade is final":** each task whose official score is missing or
  differs from the student's, the largest effect on the final grade first, each with **See**, which
  goes to its row.
- **Changed since release:** the official score changes made after the release (F7).
- With nothing to check: "Your official grade matches your own scores. Nothing to check." With no
  official grade: "No official grade yet."

**Past semesters**

- **My Subjects** lists the current semester and every other one the student has subjects in, newest
  first. A past semester has no Add subject.
- **A subject in a professor's class** is read-only for the student once its semester has passed: no
  scores, custom tasks, targets, sandbox changes or Remove. One line says why: "This semester has
  ended, so this subject can't be changed." The professor isn't locked out by the date.
- **A finalized subject** is read-only in the same way, in any semester: "The grades of this subject
  are finalized, so it can't be changed."
- **The student's own subjects** stay editable after their semester.
- Until the grades are finalized, a student can still join the class with its code (F4) and ask about
  a score (F28), also after the semester. Deleting the account (F14) is always possible.

### F28. Questions about a score — [PLANNED] (T-JM-123)

A student can ask their professor about one score, with evidence, at any time until the class's
grades are finalized, also after the semester has passed (owner decision, 2026-12-23).

- **Where:** each of the professor's tasks has a **More** menu (⋯) at the end of its row, with **Ask
  about this score**. Custom tasks and the student's own subjects have none.
- **The form:**
  - **Details** (required, up to 1000 characters)
  - **Include my score (18/20)**, on to start with, shown only when the student has one for the task.
    The professor sees a copy of the score as it was when the question was sent. Turned off, the
    professor isn't told the student has one
  - **Evidence** (optional): up to 3 files, JPG, PNG or PDF, up to 1 MB each. Photos are made smaller
    in the browser first (at most 1600 px on the longest side and about 500 KB). Above it: "Check that
    the photo shows only your own work. Cover other students' names or scores."
- A photo the browser can't open: "This photo can't be opened. Save it as a JPG or PNG and try
  again." If sending fails, the details and the files stay.
- **One open question per task.** After the professor replies, the student can ask again. While there
  is a question, the menu has **See your question**, which shows the question, its files and the reply.
- **Its status** shows on the task's row: **Sent**, **Seen by your professor**, **Answered**, or
  **Closed when grades were finalized** for one that got no reply. If the class is reopened, a closed
  question can be answered again.
- **Who sees it:** the student and the class's professor, nobody else.
- **Kept:** the question and its reply as long as the task. The files are deleted one year after the
  grades are finalized, or two years after they were sent if they never are (owner decision,
  2026-12-23). "Download account data" (F14) has the questions and the files' names.
```

## `spec/grading-rules.md`

### G1 · §4, Semesters

**Why:** When a semester has passed.

**Before**

```text
- New subjects get the current semester.
```

**After**

```text
- New subjects get the current semester.
- **A past semester** `[PLANNED]` (T-JM-121): one that ended before today, in Manila time. The API works
  it out from the same months. A later semester that hasn't started isn't past.
```

### G2 · §4, the celebration

**Why:** It follows the grade that shows.

**Before**

```text
- Fires when the **official or the expected** term grade goes from below the target to at or above it.
```

**After**

```text
- Fires when the **official or the expected** term grade goes from below the target to at or above it.
  From release onward, only the official one (F27, `[PLANNED]`).
```

### G3 · New part of §4, at the end of the file

**Why:** The maths of the review.

**Before:** nothing; the text is new.

**After**

```text
**Once the final grades are released — `[PLANNED]`** (F27; T-JM-121, T-JM-122)

- **The final grade** is the official final grade above, with nothing changed in how it is worked
  out. The expected grade isn't shown or used.
- **The review's difference** goes from the grade with the student's own scores to the official one
  in three steps, so the parts always add up:

| Step | Counts | The part is the change from the step before |
| --- | --- | --- |
| Start | the student's own score where there is one, otherwise the official score; custom tasks | "With your own scores" |
| 1 | the official score where there is one, otherwise the student's own; custom tasks | Official score differs from yours |
| 2 | official scores only, and custom tasks | No official score |
| 3 | official scores only: the official final grade | Your own tasks |

- "Empty tasks counted as zero" applies from step 2, as it applies only to the official grade. The
  rule's conversion and rounding apply at every step.
- **A task's effect** is how far the official final grade would move if the task's official score were
  the student's own. Tasks are listed by the size of the effect, the largest first; between equals, a
  missing official score comes before a different one.
- With no official final grade there is no difference to show.
```

## `spec/roles/professor.md`

### P1 · The introduction

**Why:** The file gets two sections that aren't built.

**Before**

```text
Built in the role workflow (T-JM-62 to T-JM-79), except
§12 (Excel), which stays `[PLANNED]`.
```

**After**

```text
Built in the role workflow (T-JM-62 to T-JM-79), except
§12 (Excel), §15 (Final grades) and §16 (Questions), which are `[PLANNED]`.
```

### P2 · §5, Delete task

**Why:** Deleting a task also deletes its questions, so the professor is told.

**Before**

```text
  **Delete task**, which asks "Delete &lt;title&gt;?" ("Its &lt;n&gt; official scores in
  &lt;code&gt; &lt;section&gt; will be deleted too when you save.", **Keep it** or **Delete
  task**).
```

**After**

```text
  **Delete task**, which asks "Delete &lt;title&gt;?" ("Its &lt;n&gt; official scores in
  &lt;code&gt; &lt;section&gt; will be deleted too when you save.", **Keep it** or **Delete
  task**). When students asked about it, it adds "So will &lt;n&gt; questions from your students."
  (§16, `[PLANNED]`).
```

### P3 · §7, what a professor can't do

**Why:** The exception of S5.

**Before**

```text
- See students' self-reported scores, custom tasks, targets or sandbox plans (`SPEC.md` §6).
```

**After**

```text
- See students' self-reported scores, custom tasks, targets or sandbox plans (`SPEC.md` §6), except a
  score a student includes in a question (§16, `[PLANNED]`).
- Change anything in a class whose grades are finalized, without reopening it (§15, `[PLANNED]`).
```

### P4 · §13, Screens

**Why:** The new tab.

**Before**

```text
| `/professor/classes/:classId` | One class: Students, Class record and Class settings tabs (`?tab=students`, `scores`, `settings`; `?tab=attendance` opens the class record) |
```

**After**

```text
| `/professor/classes/:classId` | One class: Students, Class record and Class settings tabs (`?tab=students`, `scores`, `settings`; `?tab=attendance` opens the class record), and a Final grades tab (`?tab=grades`, §15, `[PLANNED]`) |
```

### P5 · New §15 and §16, at the end of the file

**Why:** The three statuses and the professor's side of questions. They go last so no section number changes.

**Before:** nothing; the text is new.

**After**

````text
## 15. Final grades — `[PLANNED]` (T-JM-120)

A class's grades have one of three statuses, and only its professor moves them, on the **Final
grades** tab (`?tab=grades`). Dates never move them.

```
Entering scores ──[Release for review]──▶ Under review ──[Finalize]──▶ Finalized
                                              ▲                          │
                                              └──────[Reopen]────────────┘
```

- **The tab** shows the status and its dates, the scores still missing (each task with how many
  students have no official score), the one next action, the students' questions (§16), and the
  history of every move: from, to, who, when, and the reason.
- **Release for review** lets the students check their final grades before they are final (F27). It
  is for the whole class at once.
  - Missing scores are a warning, not a block: "4 students have no score for Finals Exam. Release
    anyway?"
  - **Review until** (optional) is a date, today or later ("Choose today or a later date."). Students
    see it; nothing happens by itself when it passes.
  - The dialog says what changes: "Your students will see their final grade instead of their expected
    grade, and their sandbox for this subject closes. You can still change scores, but you can't go
    back to entering scores."
- **Under review**, the professor can still change everything: tasks, official scores, attendance,
  the roster and the settings. Students see each change to a score they already had (§5).
- **Finalize** can be done before the review date. It asks "This locks the final grades of &lt;code&gt;
  &lt;section&gt;. Students see them as final."
- **Finalized:** nothing in the class can be changed through the app: its details, settings, rule,
  roster, join code, tasks, official scores and attendance. The class record opens read-only; moving,
  selecting and copying still work. A student can't join it: "The grades of this class are finalized,
  so it can't be joined." A refused change says "The grades of this class are finalized. Reopen them
  to make changes.", and a record save refused this way keeps what was typed.
- **Its rule** can't be edited or deleted while a finalized class uses it, because other classes may
  share it: "A finalized class uses this rule. Duplicate it to make changes."
- **Reopen** puts a finalized class back under review. It needs a **reason** (up to 200 characters),
  which its students see with the date.
- **Questions first** (owner decision, 2026-12-23): releasing and finalizing are refused while a
  question isn't acknowledged (§16): "Acknowledge 2 questions from your students first."
- If the status moved elsewhere (another tab), the action is refused: "This class's grades have
  already moved on.", and the tab shows it as it is now.

Submitting grades to the registrar happens outside CompUGrade (T-JM-35).

## 16. Questions about a score — `[PLANNED]` (T-JM-123)

What a student sends is in F28. The professor answers on the Final grades tab, which shows how many
questions aren't acknowledged.

- **The list**, questions not yet acknowledged first: the student, the task, the details, the
  student's own score if they included it, the evidence, and the date. A photo opens in a viewer, and
  a PDF opens in its own tab or downloads.
- **Acknowledge** says the professor has read the question and its evidence. The student sees "Seen by
  your professor". It doesn't answer the question.
- **Reply** (up to 1000 characters) answers it, and acknowledges it if needed. A changed score is
  entered in the class record as always; the student sees it in their score changes (§5).
- **In the class record**, the cell of a score with a question not yet acknowledged is marked, with
  words in its tooltip.
- **Finalizing** with acknowledged questions that have no reply says so first: "2 questions have no
  reply yet. They will be closed." Once finalized, a question can't be answered unless the class is
  reopened.
````

## `spec/roles/parent.md`

### R1 · §4, a subject's grades

**Why:** The parent sees whether a grade is final.

**Before**

```text
  &lt;max&gt;", or "No score yet". A criterion with no task in the term: "No tasks yet."
```

**After**

```text
  &lt;max&gt;", or "No score yet". A criterion with no task in the term: "No tasks yet."
- **Under review or final** `[PLANNED]` (T-JM-121): once the professor releases the class's grades
  (`spec/roles/professor.md` §15), the official final grade has a badge, "Under review" or "Final", here,
  in the list and on the student's card (§3). The student can still ask about a score while it says
  "Under review", so the grade may change.
```

### R2 · §5, what a parent can't do

**Why:** Questions and reviews are private to the student and the professor.

**Before**

```text
- See a student who hasn't agreed to the link.
```

**After**

```text
- See a student who hasn't agreed to the link.
- See the student's grade review, their questions about a score, or the reason a professor reopened
  the grades (F27, F28, `[PLANNED]`).
```

## `spec/api.md`

### A1 · §3, Rate limits

**Why:** A question can carry about 4 MB of files.

**Before**

```text
| 60 a minute per user | everything else
```

**After**

```text
| 10 a minute per user | `POST /api/enrolments/{id}/tasks/{taskId}/questions` `[PLANNED]` (T-JM-123) |
| 60 a minute per user | everything else
```

### A2 · New §5.10

**Why:** Every new endpoint, field and refusal in one place.

**Before**

```text
## 6. How the React app calls the API
```

**After**

```text
### 5.10 Final grades, past semesters and questions — `[PLANNED]` (T-JM-120, T-JM-121, T-JM-123)

**Final grades** (`spec/roles/professor.md` §15). Each of these answers the class's grades: `{status,
releasedAt, reviewUntil, finalizedAt, missingScores: [{taskId, title, term, count}], history: [{from,
to, reason, changedBy, changedAt}], unacknowledgedQuestions, unansweredQuestions}`, `status` being
`entering`, `under_review` or `finalized`.

| Method and path | Who | Accepts | Errors |
| --- | --- | --- | --- |
| `GET /api/classes/{id}/grades` | its professor | — | 404 |
| `POST /api/classes/{id}/grades/release` | its professor | `reviewUntil` (`YYYY-MM-DD`, optional) | 409: "This class's grades have already moved on."; 422: "Choose today or a later date."; 422 (`questions`): "Acknowledge 2 questions from your students first." |
| `POST /api/classes/{id}/grades/finalize` | its professor | — | 409 and 422 (`questions`) as above |
| `POST /api/classes/{id}/grades/reopen` | its professor | `reason` (1 to 200 characters) | 409 as above; 422 |

- **A finalized class refuses every other write by its professor** in §5.6 with 403 "The grades of
  this class are finalized. Reopen them to make changes.", and changes nothing. A save already on its
  way when the class is finalized is refused too.
- `POST /api/enrolments/join` answers 403 "The grades of this class are finalized, so it can't be
  joined."
- `PUT` and `DELETE /api/rules/{id}` answer 422 "A finalized class uses this rule. Duplicate it to make
  changes." A rule has `isLocked`, and a professor's class has `gradeStatus`.

**What the student and the parent read**

- An enrolment (§5.3) has `canEdit`, and its `class` has `gradeStatus`, `releasedAt`, `reviewUntil`,
  `finalizedAt` and `reopened` (`{at, reason}` of the last reopening, or null). A parent's enrolment
  (§5.7) has the class's `gradeStatus` only.
- `GET /api/enrolments/semesters` (student): `[{semester, academicYear, isCurrent}]`, the current one
  first, then the others the student has subjects in, newest first.
- With `canEdit` false, the student's writes in §5.4, and `DELETE /api/enrolments/{id}`, answer 403:
  "This semester has ended, so this subject can't be changed." or "The grades of this subject are
  finalized, so it can't be changed."

**Questions about a score** (F28, `spec/roles/professor.md` §16). A question is `{id, taskId,
enrolmentId, studentName (for the professor only), details, includedScore, status, reply, repliedAt,
createdAt, files: [{id, name, type, size}]}`, `status` being `sent`, `seen`, `answered` or `closed`.

| Method and path | Who | Accepts | Returns | Errors |
| --- | --- | --- | --- | --- |
| `GET /api/enrolments/{id}/questions` | its student | — | their questions, newest first | 404 |
| `POST /api/enrolments/{id}/tasks/{taskId}/questions` | its student | `details` (1 to 1000 characters), `includeScore`, `files`: up to 3 of `{name, dataUrl}` | 201, the question | 403 once finalized; 404 for a custom task, the student's own subject or another class's task; 409: "You already have a question about this score."; 422: "Use a JPG, PNG or PDF of up to 1 MB." (the file's content is checked, not only its name) |
| `GET /api/classes/{id}/questions` | its professor | — | the class's questions, those not acknowledged first | 404 |
| `POST /api/score-questions/{id}/acknowledge` | the class's professor | — | the question; the first time is kept | 403 once finalized; 404 |
| `POST /api/score-questions/{id}/reply` | the class's professor | `reply` (1 to 1000 characters) | the question, acknowledged too | 403 once finalized; 404; 422 |
| `GET /api/score-question-files/{id}` | the student who asked, the class's professor | — | `{name, dataUrl}` | 404 for anyone else |

## 6. How the React app calls the API
```

## `spec/data-model.md`

### D1 · §5, `school_classes`

**Why:** The status and its dates (T-JM-120).

**Before**

```text
| `join_code` | string(8), null, unique | Professor's classes only. Null when turned off |
```

**After**

```text
| `join_code` | string(8), null, unique | Professor's classes only. Null when turned off |
| `grade_status` | enum: `entering`, `under_review`, `finalized`, default `entering` | `[PLANNED]` (T-JM-120, as are the next three): `spec/roles/professor.md` §15. A student-made class stays `entering` |
| `released_at` | timestamp, null | When the grades were released for review; kept by a reopening |
| `review_until` | date, null | The date students see. Nothing happens by itself when it passes |
| `finalized_at` | timestamp, null | Cleared by a reopening |
```

### D2 · §5, new tables

**Why:** The history of moves, the questions and their files.

**Before**

```text
**`class_sessions`** (a class's sessions for attendance; `spec/roles/professor.md` §10)
```

**After**

```text
**`grade_status_changes`** `[PLANNED]` (T-JM-120; every move of a class's grade status)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key to `school_classes`, cascade on delete | |
| `from_status` | string(20) | |
| `to_status` | string(20) | |
| `reason` | string(200), null | Required for a reopening, null for the others |
| `changed_by` | foreign key to `users`, null, set null on delete | |
| timestamps | | `created_at` is when it moved. Rows are never edited |

**`score_questions`** `[PLANNED]` (T-JM-123; a student's question about one score, F28)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `task_id` | foreign key to `tasks`, cascade on delete | |
| `enrolment_id` | foreign key to `enrolments`, cascade on delete | |
| `details` | string(1000) | |
| `included_score` | unsignedInteger, null | A copy of the student's own score when they sent it; null when they didn't include it |
| `acknowledged_at` | timestamp, null | |
| `reply` | string(1000), null | |
| `replied_at` | timestamp, null | |
| timestamps | | `created_at` is when it was sent |

The status isn't stored: it is `answered` with a reply, else `closed` in a finalized class, else
`seen` once acknowledged, else `sent`. A task has at most one question without a reply per student.

**`score_question_files`** `[PLANNED]` (T-JM-123; the evidence, one file per row)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `score_question_id` | foreign key to `score_questions`, cascade on delete | At most 3 per question |
| `name` | string(255) | The file's name |
| `type` | string(50) | `image/jpeg`, `image/png` or `application/pdf`, checked from the content |
| `size` | unsignedInteger | In bytes, at most 1 MB |
| `content` | mediumText | A data URL, as `profiles.photo` is. Read only when the file is opened |
| timestamps | | |

The activity log's daily job deletes a file one year after its class's `finalized_at`, or two years
after `created_at` while the class isn't finalized. The question and the reply stay.

**`class_sessions`** (a class's sessions for attendance; `spec/roles/professor.md` §10)
```

### D3 · §5, Relationships

**Why:** The new tables.

**Before**

```text
- A score belongs to one task and one enrolment, and has many score changes.
```

**After**

```text
- A score belongs to one task and one enrolment, and has many score changes.
- A class has many grade status changes. A score question belongs to one task and one enrolment, and has
  up to three files (`[PLANNED]`).
```

## When each part is built

### B1 · The tags and one sentence

**Why:** The spec has to say what is built once it is. Approved with this bundle, so it needs no new
proposal; each is logged in `SPEC.md` §11.

- **T-JM-120, T-JM-121, T-JM-122 and T-JM-123** each change the `[PLANNED]` tags that name them, in the
  text above, to `[BUILT]`, or remove a tag that stands inside a sentence. F27, `spec/api.md` §5.10 and
  other parts that name several tasks change with the last of them.
- **T-JM-121** also replaces this sentence of F3:

**Before**

```text
- The same subjects table, with a semester picker listing the current academic year's
  semesters. Only the current semester can be selected.
```

**After**

```text
- The same subjects table, with a semester picker listing the current semester and the others the
  student has subjects in (F27).
```

## `SPEC.md` §11, the changelog

One line, dated the day it is applied:

```text
- **2026-12-23:** §2, §6, §7, §10, F2 to F12, F27, F28, §4, §5, `spec/api.md` §3 and §5.10, `spec/roles/professor.md` §5, §7, §13, §15 and §16, `spec/roles/parent.md` §4 and §5: the end of the semester, `[PLANNED]`: a class's grades go under review and are finalized, students check them with a grade review, past semesters open read-only, and a student can ask about a score with evidence (T-JM-119, owner approved).
```
