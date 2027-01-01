# Spec text: finalizing grades every term (T-JM-209 to T-JM-211)

Written 2026-12-31 for the owner's approval, as one bundle in three parts (`AGENTS.md` §2). The reasons
are in [`term-finalizing.md`](term-finalizing.md), which is approved, and the build in
[`term-finalizing-plan.md`](term-finalizing-plan.md). **Approved and confirmed by the owner,
2026-12-31. Parts 1 (T-JM-209) and 2 (T-JM-210) are written in the spec; part 3 goes in with its task.**

Each part goes into the spec with its own task, once LOCK-spec is free. "Before" is the text on the
branch this is built on, which has T-JM-188 to T-JM-193, 195, 200 to 202, 207 and 208 but not all of
their spec text. Where another approved text changes the same lines first, the change says so.

## Calls I made that the design doesn't spell out

1. **A finalized term named in a sentence.** With one, "Prelim is finalized. Reopen it to make changes."
   With more, "Prelim and Midterm are finalized. Reopen them to make changes." Once every term is
   finalized, or the class has one period, today's sentence stays.
2. **"Finalized" is the badge's word for the student too.** The student's tabs, the parent's badges and
   the professor's cards all say "Under review" and "Finalized".
3. **The Dashboard's next step** says the subject's code, as its other steps do, and Simple view's says
   the subject's name.
4. **A closed question** says "Closed when grades were finalized", as today, though now it is one term's
   grades. The sentence is still true.
5. **New words in three places**, all with today's words kept for a class with one period:
   - releasing: "Your students will see their official Midterm grade instead of their expected one, and
     their sandbox for Midterm closes. You can still change scores, but you can't go back to entering
     scores."
   - finalizing: "This locks the Midterm grades of &lt;code&gt; &lt;section&gt;. Students see them as
     final."
   - Simple view: "Your Midterm grade is ready to check"
6. **A class that goes from one period to three while under review** (3.3): only its first term stays
   under review. The other two start as entering scores, because nobody has released them.
7. **The CSV, Excel and registrar parts** of the spec aren't touched.

---

## Part 1. T-JM-209: the database and the API

### 1.1 `SPEC.md` §6, the table's row about the grade status

**Before**

```text
| A professor's class's grade status `[BUILT]` (T-JM-120) | its students: read, with the reason for a reopening | its professor: read; release, finalize, reopen | linked parents: read the status only |
```

**After**

```text
| A professor's class's grade status, for each term `[BUILT]` (T-JM-120, T-JM-209) | its students: read, with the reason for a reopening | its professor: read; release, finalize, reopen | linked parents: read the status only |
```

### 1.2 `SPEC.md` §6, "**A finalized class can't be changed**"

**Before**

```text
- **A finalized class can't be changed** `[BUILT]` (T-JM-120): its professor reopens it first, with
  a reason (`spec/roles/professor.md` §15). Its students can't change anything in it either (F27).
```

**After**

```text
- **A finalized term can't be changed** `[BUILT]` (T-JM-120, T-JM-209): its professor reopens it
  first, with a reason (`spec/roles/professor.md` §15). Its students can't change anything in it
  either (F27). Once every term is finalized, the whole class can't be changed.
```

### 1.3 `spec/data-model.md` §5, `school_classes`

**Before**

```text
| `grade_status` | enum: `entering`, `under_review`, `finalized`, default `entering` | `[BUILT]` (T-JM-120, as are the next three): `spec/roles/professor.md` §15. A student-made class stays `entering` |
| `released_at` | timestamp, null | When the grades were released for review; kept by a reopening |
| `review_until` | date, null | The date students see. Nothing happens by itself when it passes |
| `finalized_at` | timestamp, null | Cleared by a reopening |
```

**After**

```text
| `grade_status` | enum: `entering`, `under_review`, `finalized`, default `entering` | `[BUILT]` (T-JM-120, as are the next three). The class as a whole, worked out from the terms it shows (`class_term_grades`) and saved with each move: `entering` while a term is, `finalized` once every term is, otherwise `under_review`. A student-made class stays `entering` |
| `released_at` | timestamp, null | The latest release of its terms, once all are released |
| `review_until` | date, null | The latest review date of its terms, once all are released |
| `finalized_at` | timestamp, null | When the last term was finalized; null unless every term is |
```

### 1.4 `spec/data-model.md` §5, a new table before `grade_status_changes`

**After**

```text
**`class_term_grades`** `[BUILT]` (T-JM-209; the grade status of one term of a class)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key to `school_classes`, cascade on delete | |
| `term` | enum: `prelim`, `midterm`, `finals` | Unique with `school_class_id` |
| `status` | enum: `entering`, `under_review`, `finalized` | `spec/roles/professor.md` §15. No row means `entering` |
| `released_at` | timestamp, null | When the term was released for review; kept by a reopening |
| `review_until` | date, null | The date students see. Nothing happens by itself when it passes |
| `finalized_at` | timestamp, null | Cleared by a reopening |
| timestamps | | |

A term the class doesn't show keeps its row and doesn't count in the class's status. If the terms
don't add up to the class's own `grade_status`, every term has the class's status and dates, and the
next move writes them to the terms. The grade itself isn't stored: it is worked out from the rule and
the scores, which are locked.
```

### 1.5 `spec/data-model.md` §5, `grade_status_changes`

**Before**

```text
**`grade_status_changes`** `[BUILT]` (T-JM-120; every move of a class's grade status)
```

**After**

```text
**`grade_status_changes`** `[BUILT]` (T-JM-120; every move of a term's grade status)
```

**Added after the `school_class_id` row**

```text
| `term` | enum: `prelim`, `midterm`, `finals`, null | The term that moved (T-JM-209). Null is the whole class: the moves made before terms had their own status |
```

### 1.6 `spec/data-model.md` §5, `score_questions`

**Before**

```text
The status isn't stored: it is `answered` with a reply, else `closed` in a finalized class, else
```

**After**

```text
The status isn't stored: it is `answered` with a reply, else `closed` once its task's term is
finalized, else
```

`score_question_files` doesn't change: a file is still deleted one year after its **class's**
`finalized_at`.

### 1.7 `spec/api.md` §5.10, "**Final grades**"

**Before**

```text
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
```

**After**

```text
**Final grades** (`spec/roles/professor.md` §15). Each of these answers the class's grades: `{status,
releasedAt, reviewUntil, finalizedAt, missingScores: [{taskId, title, term, count}], history: [{term,
from, to, reason, changedBy, changedAt}], unacknowledgedQuestions, unansweredQuestions, terms: [{term,
status, releasedAt, reviewUntil, finalizedAt, missingScores, hasScores, unacknowledgedQuestions,
unansweredQuestions}]}`. `status` is `entering`, `under_review` or `finalized`. `terms` has the terms
the class shows, in order; the fields outside it are about the class as a whole. `hasScores` is false
when nobody has an official score that counts in the term. A `term` in `history` is null for a move of
the whole class.

| Method and path | Who | Accepts | Errors |
| --- | --- | --- | --- |
| `GET /api/classes/{id}/grades` | its professor | — | 404 |
| `POST /api/classes/{id}/grades/{term}/release` | its professor | `reviewUntil` (`YYYY-MM-DD`, optional) | 409: "This class's grades have already moved on."; 422: "Choose today or a later date."; 422 (`term`): "Choose one of the class's terms."; 422 (`questions`): "Acknowledge 2 questions from your students first.", about that term's questions |
| `POST /api/classes/{id}/grades/{term}/finalize` | its professor | — | 409 and 422 (`term`, `questions`) as above |
| `POST /api/classes/{id}/grades/{term}/reopen` | its professor | `reason` (1 to 200 characters) | 409 and 422 (`term`) as above; 422 |

- **A finalized term refuses every write by its professor** in §5.6 to its tasks, official scores,
  sessions, marks and questions, with 403 "Prelim is finalized. Reopen it to make changes." and
  `terms`, the finalized ones among those the write touches (`["prelim"]`). Nothing is changed, also
  when the write touches other terms. A save already on its way when the term is finalized is refused
  too.
- **Once every term is finalized**, every write by its professor in §5.6 is refused with 403 "The
  grades of this class are finalized. Reopen them to make changes."
- **While any term is finalized**, `PATCH /api/classes/{id}` answers 422 when it changes the rule or
  the grading periods, and when it changes the attendance settings while a finalized term has a
  session. `DELETE /api/classes/{id}` answers 422 too. The words are in `spec/roles/professor.md` §15.
  The same value sent again isn't a change.
```

Until T-JM-211, the three addresses without `{term}` still work, for the version of the app before it:
they move every shown term at once, and answer 409 if the terms differ. They aren't written in the spec,
because T-JM-211 removes them.

### 1.8 `spec/api.md` §5.10, the rule and what others read

**Before**

```text
- `PUT` and `DELETE /api/rules/{id}` answer 422 "A finalized class uses this rule. Duplicate it to make
  changes." A rule has `isLocked`, and a professor's class has `gradeStatus`.
```

**After**

```text
- `PUT` and `DELETE /api/rules/{id}` answer 422 "A finalized class uses this rule. Duplicate it to make
  changes." from the first finalized term of a class that uses it. A rule has `isLocked`, and a
  professor's class has `gradeStatus` and `termGrades` (below).
```

**Before**

```text
- An enrolment (§5.3) has `canEdit`, and its `class` has `gradeStatus`, `releasedAt`, `reviewUntil`,
  `finalizedAt` and `reopened` (`{at, reason}` of the last reopening, or null). A parent's enrolment
  (§5.7) has the class's `gradeStatus` only.
```

**After**

```text
- An enrolment (§5.3) has `canEdit`, and its `class` has `gradeStatus`, `releasedAt`, `reviewUntil`,
  `finalizedAt` and `reopened` (`{at, reason}` of the last reopening, or null) for the class as a
  whole, and `termGrades`, the same five for each term the class shows: `{prelim: {gradeStatus,
  releasedAt, reviewUntil, finalizedAt, reopened}, …}`. A parent's enrolment (§5.7) has `gradeStatus`,
  and `termGrades` with each term's `gradeStatus` only.
- `canEdit` is about the subject: false once every term is finalized or the semester has passed.
```

**Before**

```text
- With `canEdit` false, the student's writes in §5.4, and `DELETE /api/enrolments/{id}`, answer 403:
  "This semester has ended, so this subject can't be changed." or "The grades of this subject are
  finalized, so it can't be changed."
```

**After**

```text
- With `canEdit` false, the student's writes in §5.4, and `DELETE /api/enrolments/{id}`, answer 403:
  "This semester has ended, so this subject can't be changed." or "The grades of this subject are
  finalized, so it can't be changed." With `canEdit` true, a write to a score, a custom task or a
  term's plan in a finalized term answers 403 "Prelim is finalized, so it can't be changed."
```

**In the questions table**, "403 once finalized", three times, becomes "403 once the task's term is
finalized".

### 1.9 `SPEC.md` §11

```text
- **<date>:** §6, `spec/data-model.md` §5 and `spec/api.md` §5.10: each term of a class has its own grade status, and a finalized term can't be changed (T-JM-209, owner approved).
```

### 1.10 `SPEC.md` §6, the table's row about questions

Added 2026-12-31, approved and confirmed the same day.

**Before**

```text
their own: read; send until the grades are finalized
```

**After**

```text
their own: read; send until the grades of the score's term are finalized
```

---

## Part 2. T-JM-210: the student and the parent

### 2.1 `spec/features.md`, five features' line

F2, F3, F7, F8 and F9 have the same line.

**Before**

```text
- Once a professor releases the final grades, or the semester has passed, F27 says what changes here.
```

**After**

```text
- Once a professor releases a term's grades, or the semester has passed, F27 says what changes here.
```

### 2.2 `spec/features.md` F2, "**Your next step**"

T-JM-190's text (approved) adds this table first.

**Before**

```text
| A final grade is under review (F27) | "Check your final grade in &lt;code&gt;." | Open &lt;code&gt; |
```

**After**

```text
| A term's grade is under review (F27) | "Check your Midterm grade in &lt;code&gt;." With one period: "Check your final grade in &lt;code&gt;." | Open &lt;code&gt;, on that term |
```

### 2.3 `spec/features.md` F5, leaving a class

**Before**

```text
It can't be left once its semester has passed or its grades are finalized (F27).
```

**After**

```text
It can't be left once its semester has passed or every term is finalized (F27).
```

### 2.4 `spec/features.md` F9

T-JM-188's and T-JM-193's texts (approved) add these lines first.

**Before**

```text
Without `?term=` it opens on the same term as Subject Detail (F7).
```

**After**

```text
Without `?term=` it opens on the last open term that has a score, or the first open term. A term is open until its grades are released (F27).
```

**Added to "Whole course"**

```text
  A term whose grades are released counts as done with its official grade (F27). Its draft scores and upcoming tasks don't count. One with no official grade says "No official grade" and is left out of the average.
```

### 2.5 `spec/features.md` F12

**Before**

```text
From release onward it fires on the official grade only (F27).
```

**After**

```text
Once a term is released, it fires on that term's official grade only (F27).
```

### 2.6 `spec/features.md` F27, from the title to "**Reopened**"

**Before**

```text
### F27. Final grades, the grade review and past semesters — [BUILT] (T-JM-121, T-JM-122)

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
```

**After**

```text
### F27. Final grades, the grade review and past semesters — [BUILT] (T-JM-121, T-JM-122, T-JM-210)

Each term of a professor's class moves from entering scores to **under review** to **finalized** on its
own (`spec/roles/professor.md` §15). A finalized term has its official grade. The final grade is the
average of the terms, and is final once every term is. A student's own subject never does this: it
always works as F7 to F9 say.

**What shows in a term, by its status**

| | Entering scores | Under review | Finalized |
| --- | --- | --- | --- |
| The term's grade | as F2 and F7 say | **Midterm grade, under review**, with "Check before &lt;date&gt;" if the professor set one | **Prelim grade**, with a lock |
| Expected grade, target and plan line | shown | hidden | hidden |
| Sandbox | open | closed | closed |
| The student's own scores and custom tasks | count toward the expected grade | shown, not counted | shown, not counted, read-only |
| Grade review | — | open | kept, folded under "Your grade review" |

- **One rule everywhere:** a term that is under review or finalized counts official scores only, and
  the other terms work as before. The Dashboard, My Subjects, Subject Detail, the history charts, the
  sandbox and the celebration (F12) follow it, so the expected grade of a subject has the official
  grades of its released terms and the expected grades of the others.
- **Subject Detail's term tabs** say "Under review" or "Finalized" beside the term's name.
- **The course**, on Subject Detail once a term is released: **Final grade so far** ("From your
  professor's official scores."), each term's grade and status, and "It's final once every term is."
  It becomes **Final grade, under review** once every term is released, and **Final grade**, with a
  lock, once every term is finalized. The status ("Passing", "Below passing") in the subjects table
  follows the expected grade until every term is released, then the official final grade.
- **The sandbox page** of a released term says "The sandbox is closed for Prelim", with that term's
  official grade and a link to a term that is open. Once every term is released it says "The sandbox is
  closed for this subject", with a link back to it.
- **With one period**, the class's one term is the course: its grade is **Final grade, under review**
  and then **Final grade**, there is no separate course card, and no term is named.
```

"**Which tasks count**" and "**Reopened**" stay, with one change each: "From release onward, Current Term
Records has" becomes "Once the term is released, Current Term Records has", and "when the professor
reopened the grades" becomes "when the professor reopened the term".

### 2.7 `spec/features.md` F27, "**The grade review**"

**Before**

```text
- **The difference:** the official final grade beside the grade "with your own scores", and where
```

**After**

```text
- **It is about one term**, the one chosen.
- **The difference:** the term's official grade beside its grade "with your own scores", and where
```

**Before**

```text
- **"Check these before your grade is final":** each task whose official score is missing or
  differs from the student's, the largest effect on the final grade first, each with **See**, which
  goes to its row.
- **Changed since release:** the official score changes made after the release (F7).
```

**After**

```text
- **"Check these before your grade is final":** each task of the term whose official score is missing
  or differs from the student's, the largest effect on the term's grade first, each with **See**, which
  goes to its row.
- **Changed since release:** the term's official score changes made after its release (F7).
```

### 2.8 `spec/features.md` F27, "**Past semesters**"

**Before**

```text
- **A finalized subject** is read-only in the same way, in any semester: "The grades of this subject
  are finalized, so it can't be changed."
```

**After**

```text
- **A finalized term** is read-only in the same way, in any semester: "Prelim is finalized, so it can't
  be changed." Once every term is, or with one period: "The grades of this subject are finalized, so it
  can't be changed."
```

**Before**

```text
- Until the grades are finalized, a student can still join the class (F4) and ask about a score
  (F28), also after the semester. Deleting the account (F14) is always possible.
```

**After**

```text
- Until every term is finalized, a student can still join the class (F4). Until a term is finalized,
  they can ask about a score in it (F28). Both also after the semester. Deleting the account (F14) is
  always possible.
```

### 2.9 `spec/features.md` F28

**Before**

```text
A student can ask their professor about one score, with evidence, at any time until the class's
grades are finalized, also after the semester has passed (owner decision, 2026-12-23).
```

**After**

```text
A student can ask their professor about one score, with evidence, at any time until the grades of the
score's term are finalized, also after the semester has passed (owner decisions, 2026-12-23 and
2026-12-31).
```

**Before**

```text
  **Closed when grades were finalized** for one that got no reply. If the class is reopened, a closed
  question can be answered again.
```

**After**

```text
  **Closed when grades were finalized** for one that got no reply. If the term is reopened, a closed
  question can be answered again.
```

**Before**

```text
- **Kept:** the question and its reply as long as the task. The files are deleted one year after the
  grades are finalized, or two years after they were sent if they never are (owner decision,
```

**After**

```text
- **Kept:** the question and its reply as long as the task. The files are deleted one year after every
  term is finalized, or two years after they were sent if they never are (owner decision,
```

### 2.10 `spec/features.md` F29, Simple view

**Before**

```text
**The grade shown and its status.** A card shows the teacher's grade. With none, it shows the grade
with the student's own scores, but not once the final grades are released (F27).
```

**After**

```text
**The grade shown and its status.** A card shows the teacher's grade. With none, it shows the grade
with the student's own scores, but not once every term's grades are released (F27).
```

**Before**

```text
2. A final grade is under review: "Check your grade in &lt;subject&gt;."
```

**After**

```text
2. A term's grade is under review: "Check your Midterm grade in &lt;subject&gt;.", opening that term.
   With one period: "Check your grade in &lt;subject&gt;."
```

**Before**

```text
- **Under review:** "Your final grade is ready to check", the date if there is one, and each task to
  check: "Your teacher has 15. You wrote 18." or "Your teacher has no score. You wrote 18." Where
  the points come from is under More. **Finalized:** "Final grade" with a lock. A closed subject says
  why, as F27 does.
```

**After**

```text
- **A term under review:** "Your Midterm grade is ready to check" ("Your final grade is ready to
  check" with one period), the date if there is one, and each task to check: "Your teacher has 15. You
  wrote 18." or "Your teacher has no score. You wrote 18." Where the points come from is under More.
  **A finalized term:** "Prelim grade" ("Final grade" with one period) with a lock. A closed term or
  subject says why, as F27 does.
```

**Before**

```text
1. `/student/goal`, "Which subject?", lists the subjects whose sandbox is open. In Standard this
   address opens My Subjects.
```

**After**

```text
1. `/student/goal`, "Which subject?", lists the subjects with a term whose sandbox is open, and opens
   the term the sandbox would (F9). In Standard this address opens My Subjects.
```

### 2.11 `spec/grading-rules.md` §4

**Before** (the celebration)

```text
- Fires when the **official or the expected** term grade goes from below the target to at or above it.
  From release onward, only the official one (F27).
```

**After**

```text
- Fires when the **official or the expected** term grade goes from below the target to at or above it.
  Once the term is released, only the official one (F27).
```

**Before**

```text
**Once the final grades are released — `[BUILT]`** (F27; T-JM-121, T-JM-122)

- **The final grade** is the official final grade above, with nothing changed in how it is worked
  out. The expected grade isn't shown or used.
- **The review's difference** goes from the grade with the student's own scores to the official one
  in three steps, so the parts always add up:
```

**After**

```text
**Once a term's grades are released — `[BUILT]`** (F27; T-JM-121, T-JM-122, T-JM-210)

- **The term's grade** is its official grade above, with nothing changed in how it is worked out. In a
  released term the **expected** grade is the official one: the student's own scores and custom tasks
  don't count, and "Empty tasks counted as zero" applies.
- **The expected final grade** is the mean of the terms' expected grades, so it has the official grade
  of each released term. For example, Prelim finalized at 86.4, Midterm under review at 91.6, and
  Finals at 85.2 with the student's own scores: (86.4 + 91.6 + 85.2) / 3 = 87.73. Once every term is
  released it equals the official final grade.
- **The course goal** (`getCoursePlan`) counts a released term as done with its official grade. One
  with no official grade isn't in `N`.
- **The review's difference** goes from the term's grade with the student's own scores to its official
  one in three steps, so the parts always add up:
```

**In the review's table and the lines after it**, "the official final grade" becomes "the term's official
grade": in step 3, in "**A task's effect** is how far the official final grade would move", and in "With no
official final grade there is no difference to show."

### 2.12 `spec/roles/parent.md` §3 and §4

**Before** (§3)

```text
The grade says "Grade so far" until the professor releases the class's
  grades, then "Final grade".
```

**After**

```text
The grade says "Grade so far" until the professor has released every
  term's grades, then "Final grade".
```

**Before** (§4)

```text
The overall grade is "Grade so far" ("From the scores posted so far. It can still
  change.") until the professor releases the class's grades, then "Final grade".
```

**After**

```text
The overall grade is "Grade so far" ("From the scores posted so far. It can still
  change.") until the professor has released every term's grades, then "Final grade".
```

**Before**

```text
- **Under review or final** `[BUILT]` (T-JM-121): once the professor releases the class's grades
  (`spec/roles/professor.md` §15), the official final grade has a badge, "Under review" or "Final", here,
  in the list and on the student's card (§3). The student can still ask about a score while it says
  "Under review", so the grade may change.
```

**After**

```text
- **Under review or finalized** `[BUILT]` (T-JM-121, T-JM-210): once the professor releases a term's
  grades (`spec/roles/professor.md` §15), that term's grade has a badge, "Under review" or
  "Finalized". The official final grade has one once every term is released: here, in the list and on
  the student's card (§3). The student can still ask about a score while its term says "Under review",
  so the grade may change.
```

### 2.13 `SPEC.md` §11

```text
- **<date>:** F2, F3, F5, F7 to F9, F12, F27 to F29, `spec/grading-rules.md` §4 and `spec/roles/parent.md` §3 and §4: a released term counts official scores only, the grade review is about one term, and a parent sees each term's status (T-JM-210, owner approved).
```

### 2.14 `SPEC.md`, D3 Celebration

Added 2026-12-31, approved and confirmed the same day.

**Before**

```text
also fires on the expected grade (F12, AUDIT B17), until the grades are released (F27).
```

**After**

```text
also fires on the expected grade (F12, AUDIT B17), until the term's grades are released (F27).
```

### 2.15 `spec/features.md` F29, Simple view's Subject Detail, after "**Under review:**"

Added 2026-12-31, approved and confirmed the same day.

**Added**

```text
- **The course,** with more than one period and once a term is released: **Final grade so far**, the
  teacher's final grade with its status, "From your teacher's scores." and "It's final once every term
  is." Once every term is finalized it is **Final grade**, with a lock.
```

---

## Part 3. T-JM-211: the professor

### 3.1 `SPEC.md` §2, "**Professor workspace**"

**Before**

```text
Releasing and finalizing a
  class's final grades (§15)
```

**After**

```text
Releasing and finalizing each
  term's grades (§15)
```

### 3.2 `spec/roles/professor.md` §7

**Before**

```text
- Change anything in a class whose grades are finalized, without reopening it (§15).
```

**After**

```text
- Change anything in a term whose grades are finalized, without reopening it (§15).
```

### 3.3 `spec/roles/professor.md` §8, after "**Hidden terms**"

**Added**

```text
**While a term is finalized** (T-JM-211), the class's rule and its grading periods can't be changed, and
the card says so beside them: "Prelim is finalized, so this class's rule can't be changed. Reopen it
first." and "Prelim is finalized, so the grading periods can't be changed. Reopen it first." Grades are
worked out from the rule each time they are shown, so another rule would change a finalized grade. The
class's details, school level, course outcomes, roster and join code still change until every term is
finalized.

**When the grading periods change,** a term shown again has the status it had, and a term shown for the
first time is entering scores. So a class with one period under review that becomes Prelim, Midterm and
Finals has Prelim under review and the other two still to release.
```

### 3.4 `spec/roles/professor.md` §10, after "**Class settings, Attendance**"

**Added**

```text
- **While a finalized term has a session** (T-JM-211), none of these settings can be changed, because
  they change the absences and status on a finalized sheet: "Prelim is finalized, so the attendance
  settings can't be changed. Reopen it first."
```

### 3.5 `spec/roles/professor.md` §11, "**The status bar**" and a new bullet

T-JM-201's text (approved) changes the end of "The status bar" first; this changes its start.

**Before**

```text
- **The status bar**, below the sheet, has the sheet tabs (each with its count of cells to fix),
```

**After**

```text
- **The status bar**, below the sheet, has the sheet tabs (each with its count of cells to fix, and a
  lock for a finalized term, "Prelim, finalized" to a screen reader),
```

**Added after it**

```text
- **A finalized term's sheet** (§15, T-JM-211) is read-only: moving, selecting, copying, sorting and
  collapsing still work. Typing, pasting, cutting, filling and the **+** columns do nothing there and
  say "Prelim is finalized. Reopen it to make changes." The other sheets work as always.
- **A save that holds a change to a term finalized meanwhile** (in another tab, say) saves nothing and
  keeps what was typed: "Prelim is finalized, so nothing was saved. Discard its changes or reopen it,
  then save again." That sheet's tab is marked, and **Discard Prelim changes** removes only that term's
  changes, also from Undo and Redo.
```

### 3.6 `spec/roles/professor.md` §15, the whole section

**Before:** the section as it is, from "## 15. Final grades" to "Submitting grades to the registrar
happens outside CompUGrade (T-JM-35)."

**After**

````text
## 15. Final grades — `[BUILT]` (T-JM-120, T-JM-211)

Each term's grades have one of three statuses, and only the class's professor moves them, on the **Final
grades** tab (`?tab=grades`). Dates never move them. Terms move on their own, in any order (owner
decision, 2026-12-31).

```
Entering scores ──[Release for review]──▶ Under review ──[Finalize]──▶ Finalized
                                              ▲                          │
                                              └──────[Reopen]────────────┘
```

**The class as a whole** follows its terms. Nobody sets it, and the final grade needs no step of its own:

| Its terms | The class | The final grade |
| --- | --- | --- |
| At least one is entering scores | Entering scores | not final |
| All are released, and at least one isn't finalized | Under review | under review |
| All are finalized | Finalized | final |

A class with one period has one term, so its term is the class, and no term is named.

- **The tab** says "The final grade is the average of these terms. It's final once every term is." Then
  it has a card for each term: its status and dates, its scores still missing (each task with how many
  students have no official score), and its one next action. Below are the students' questions (§16)
  and the history of every move: the term, from, to, who, when, and the reason.
- **Release Finals for review** lets the students check that term's grade before it is final (F27).
  - Hidden tasks (§8) are a warning, not a block, in the dialog that releases the last term: "3 tasks
    with scores are hidden and won't count. Release anyway?" (T-JM-164)
  - Missing scores are a warning, not a block: "4 students have no score for Finals Exam. Release
    anyway?"
  - A term with no official score at all: "Midterm has no official scores, so it won't count in the
    final grade. Release anyway?"
  - **Review until** (optional) is a date, today or later ("Choose today or a later date."). Students
    see it; nothing happens by itself when it passes.
  - The dialog says what changes: "Your students will see their official Midterm grade instead of their
    expected one, and their sandbox for Midterm closes. You can still change scores, but you can't go
    back to entering scores." With one period: "Your students will see their final grade instead of
    their expected grade, and their sandbox for this subject closes. You can still change scores, but
    you can't go back to entering scores."
- **Under review**, the professor can still change everything in the term. Students see each change to a
  score they already had (§5).
- **Finalize Midterm** can be done before the review date. It asks "This locks the Midterm grades of
  &lt;code&gt; &lt;section&gt;. Students see them as final." On the last term it adds "Every term is then
  final, so the final grade is too." With one period: "This locks the final grades of &lt;code&gt;
  &lt;section&gt;. Students see them as final."
- **What a finalized term locks:**

| Locked | When |
| --- | --- |
| A term's tasks, official scores, sessions and marks | That term is finalized |
| The class's rule: choosing another, and editing or deleting the rule itself | Any term is finalized |
| The grading periods | Any term is finalized |
| The attendance settings | A finalized term has a session |
| Deleting the class | Any term is finalized |
| Details, course outcomes, school level, roster, invitations, join code, joining | Every term is finalized |

- **What a refused change says:** "Prelim is finalized. Reopen it to make changes." or "Prelim and
  Midterm are finalized. Reopen them to make changes."; deleting the class, "Prelim is finalized, so
  this class can't be deleted. Reopen it first."; the settings, §8 and §10. Once every term is
  finalized, or with one period, "The grades of this class are finalized. Reopen them to make changes."
  A student can't join the class then: "The grades of this class are finalized, so it can't be joined."
- **The class record** opens a finalized term's sheet read-only (§11).
- **Its rule** can't be edited or deleted while a class with a finalized term uses it, because other
  classes may share it: "A finalized class uses this rule. Duplicate it to make changes."
- **Reopen Prelim** puts a finalized term back under review, for every student. It needs a **reason**
  (up to 200 characters), which its students see with the date. The dialog says "The whole class sees
  the reason, so don't name a student."
- **Questions first** (owner decision, 2026-12-23): releasing and finalizing a term are refused while a
  question about one of its tasks isn't acknowledged (§16): "Acknowledge 2 questions from your students
  first."
- **Unsaved changes** in the class record are counted for the term the dialog is about.
- If the status moved elsewhere (another tab), the action is refused: "This class's grades have
  already moved on.", and the tab shows it as it is now.
- **A late student** can join until every term is finalized. To give them scores in a finalized term,
  the professor reopens it.

Submitting grades to the registrar happens outside CompUGrade (T-JM-35).
````

### 3.7 `spec/roles/professor.md` §16

**Before**

```text
- **Finalizing** with acknowledged questions that have no reply says so first: "2 questions have no
  reply yet. They will be closed." Once finalized, a question can't be answered unless the class is
  reopened.
```

**After**

```text
- **Finalizing** a term with acknowledged questions about its tasks that have no reply says so first: "2
  questions have no reply yet. They will be closed." Once the term is finalized, they can't be answered
  unless it is reopened.
```

### 3.8 `SPEC.md` §11

```text
- **<date>:** §2 and `spec/roles/professor.md` §7, §8, §10, §11, §15 and §16: a professor releases, finalizes and reopens each term, and the final grade is final once every term is (T-JM-211, owner approved).
```

`spec/features.md` F30 needs no change: it doesn't quote the Help answers that change.
