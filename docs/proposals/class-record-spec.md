# The class record: approved spec text

Approved by the owner on 2026-12-02 (`AGENTS.md` §2, steps 1–2). T-JM-86, T-JM-87 and T-JM-88
(`docs/BOARD.md`) build it, and each applies its own edits below in its pull request (steps 3–5).
The **Before** blocks are the spec as it was on 2026-12-02 (`main` at `0237afb`); if the spec
has changed since, apply the **After** text to the spec as it is now and say what differed.

## The sheets it follows

The owner's two Excel class records (kept outside the repository):

- **Undergraduate template:** sheets Prelim, Midterm, Finals and Summary. Column A holds the
  students' names. Row 2 groups the tasks (CO1, CO2, CO3, Exam), row 3 is "Number of Items >>",
  and row 5 holds the task names (TLA.1 … TLA.9, AT.1 … AT.6, Score). The raw scores come
  first; then the computed columns: each task as `score / items × 60 + 40`, TLA % (30%), AT %
  (70%), CO Rate, Average CO Rate (70%), Exam Rate (30%) and the term grade. To the right, 14
  "Date" columns (1 for absent, 0.5 for late), "No. Absences" (their sum) and "Remarks" (Active,
  Consult over 3, Drop over 6). Footer rows: "# of students passed" (over 75), "# of students
  failed" and "Rate of Attainment" for each CO. Summary: Prelim, Midterm, Finals and Final Grade
  (their mean).
- **Master's sheet:** one sheet for the whole course. Row 2 groups the tasks (TLA, Assessment
  Tasks, Midterm Exam, Finals Exam), rows 3–4 hold the task names (TLA 1 … TLA 10; CO 1 … CO 4,
  each with AT1 and AT2), and row 5 is "Number of Items >>", **below** the names. Computed: TLA
  rate (30%), each CO's average and the AT rate (40%), the exams' average (30%), the rounded
  grade, the transmuted grade (99+ → 1.0 … ) and "Passed" or "No Credit". Attendance and its
  remarks as in the undergraduate sheet.

**How it's applied.** The work is split into three board tasks. Each task applies its
own spec edits in its own pull request, after the code is built, so the spec never describes
something the app doesn't do yet (`AGENTS.md` §3: "in the same pull request or before it").
Each edit below is tagged with its task. At apply time, each edit still gets the protocol's
second confirmation (step 3–4) and its `SPEC.md` §11 line (step 5).

**Choices in the approved text:**

1. The tab keeps its address (`?tab=scores`) and is renamed **Class record**; the separate
   Attendance tab goes, and `?tab=attendance` opens the class record.
2. A term's sheet shows **that term's** absences and status, as the Excel sheets do. The Summary
   sheet and the student's own card keep the **whole course's** count (today's behaviour).
3. Existing sessions are put on the class's **first term** by the migration (they have no term
   today).
4. One **Save** for the whole record, all or nothing, through one new route. The existing routes
   for scores, sessions and marks stay (tests and QA tasks use them).
5. "Items row above or below the task names" is a display choice kept **in this browser**
   (like the sidebar's minimised state), so it needs no stored data.
6. The unsaved-changes warning covers **closing or reloading the tab** only. Warning on the
   app's own links needs `useBlocker`, which works only with a data router
   (`createBrowserRouter`); the app uses the declarative `<BrowserRouter>`. That router change is
   a separate task, not drafted here.

---

## Spec text

## A1. `spec/roles/professor.md` §5 — replaced whole (T-JM-86; the bullets marked T-JM-87 and T-JM-88 are added by those tasks)

**Before** (lines 129–178):

```markdown
## 5. Tasks and official scores (`/professor/classes/:classId`, Scores tab) — `[BUILT]` (T-JM-67)

The tab has the term buttons (`?term=`) and a card per leaf criterion. Each card lists its tasks
for the term ("&lt;title&gt; (&lt;maximum&gt;)", with **Edit** and **Delete**), **Add task**
(Task name, Description (optional), Maximum score; **Add task** or Cancel), and the grid. With no
task: "No &lt;criterion&gt; tasks for &lt;term&gt; yet. Add one to enter its scores."; with no
student: "Students show here once they join the class." The task form's checks use the API's
words: "Please enter a task name.", "Use 100 characters or fewer.", "Use 255 characters or
fewer." and "Please enter a whole-number maximum score greater than zero." Delete asks "Delete
&lt;title&gt;?" ("Its &lt;n&gt; official scores in &lt;code&gt; &lt;section&gt; will be deleted
too.", **Keep it** or **Delete task**).

**Tasks.** A class's tasks belong to the class, so every enrolled student has them.

- The tab has term tabs (Prelim, Midterm, Finals), as Subject Detail does (F7), and one section
  per leaf criterion of the class's rule.
- **Add task:** title, an optional description, and a maximum score (a whole number above 0). The
  sequence number is the next one in that criterion.
- **Edit** changes the title, description or maximum. A maximum lower than a score already entered
  is refused: "Some scores are higher than this maximum."
- **Delete** after a confirmation: "Delete {title}? Its {n} official scores in {subject code}
  {section} will be deleted too." (owner decision, CP3, 2026-11-29).

**Official scores.** A grid for one term and one criterion: a row per student, a column per task.

- Each cell takes a whole-number score from 0 to the task's maximum, checked as in
  `spec/grading-rules.md` §4 (score-entry validation). An empty cell is no score.
- "Save &lt;criterion&gt; scores" sends the changed cells together, and they're saved all together
  or not at all ("Scores saved."; "Nothing to save." when nothing changed). If a cell is refused,
  nothing is saved: each refused cell shows its message ("Enter a score between 0 and
  &lt;max&gt;.", checked in the browser first), the rest keep what was typed, and the grid says
  "Fix the marked cells, then save again. Nothing was saved." A changed maximum is saved first;
  if the API refuses it ("Some scores are higher than this maximum.", which also counts the
  students' own scores the professor can't see), nothing else is saved.
- **Students see a saved score at once**, locked (F6, F8): it replaces their self-reported score
  in both grades, and their entry becomes the history's ghost point (F11).
- **Times:** a score's `officialScoredAt` is set when it's first entered, kept when it changes, and
  cleared when the score is cleared. The history orders tasks by it (`spec/grading-rules.md` §4).
- **History** (owner decision, CP3, 2026-11-29): every change to a saved official score is recorded with the old
  and new score, who made it, when, and the reason if the professor gives one (optional, up to 200
  characters, in "Reason for changing saved scores (optional)" under the grid, which applies to
  every changed cell of that save: "Your students see it with each change to a score they already
  had."). A cell with changes shows a small "Changed" mark; pressing it lists the changes ("Changes
  to &lt;task&gt; for &lt;student&gt;", newest first: "&lt;old&gt; → &lt;new or no score&gt;, by
  &lt;who&gt; on &lt;when&gt;: &lt;reason&gt;"). The student sees the same list for their own
  scores on Subject Detail. Entering a first score isn't a change.
- **Someone else changed it:** if one of the scores was saved elsewhere after this grid loaded
  (another tab), nothing is saved, and that cell shows "This was changed since you opened it" with
  the newer value, while the other cells keep what was typed; the grid says "Some scores were
  changed elsewhere. Nothing was saved; check them and save again." (`spec/api.md`, 409).
```

**After:**

```markdown
## 5. The class record (`/professor/classes/:classId`, Class record tab) — `[BUILT]` (T-JM-67, T-JM-86)

The **Class record** tab (`?tab=scores`; `?tab=attendance` opens it too) is laid out like the
professor's own class record sheet (owner decision, 2026-12-02; the college and Master's sheets).
It has a **sheet tab** per grading period of the class (§8; `?term=`) and a **Summary** sheet
(`?term=summary`). With no student: "Students show here once they join the class."

**A term's sheet** is one grid: a row per student, by name, and three header rows:

- the **group row**: each criterion that has criteria under it (CO1, CO2, Exam, …) over its
  leaves' columns, as the rule nests them;
- the **task row**: each task's title, under its leaf criterion, in the rule's order and then by
  sequence number. A leaf criterion with no task shows only its empty column (§11);
- the **Number of items** row: each task's maximum score, directly above the task row (default)
  or below it, as the professor chooses ("Number of items: Above the task names / Below the task
  names", kept in this browser).

The **raw scores** come first, then the **computed columns**, read only and worked out by the
same functions as the students' official grades (`spec/grading-rules.md` §4), in the rule's order:

- each task's percentage, with the rule's linear base (the sheets' "base 40" columns);
- each leaf criterion's grade and each parent criterion's grade (the sheets' "%" and "CO Rate");
- the "&lt;term&gt; grade", and, when the rule has them, its grade-scale value and descriptor
  (the Master's "Transmuted Grade" and "Passed" / "No Credit").

Typed cells count in the computed columns at once, before they're saved. A student with no grade
yet shows "—".

**Footer rows**, under the students, as the sheets' last rows: under the term grade, "Passed",
"Failed" and "Pass rate" (passed is at or above the rule's passing grade; the rate, 1 decimal, of
the students who have a grade; "no grades yet" before any); under each course outcome's column,
its attainment (§9). "Official grades only." is said once above them.

**The Summary sheet**, read only: each student's term grades and final grade (1 decimal, with the
grade-scale value and descriptor beside them when the rule has them), with the footer rows for each
term and the final grade, and each outcome's attainment for the course (§9).
[T-JM-87] With attendance on, it also shows each student's absences and status for the whole
course (§10).

**Tasks.** A class's tasks belong to the class, so every enrolled student has them.

- **Adding:** typing a title into the empty column at the end of a leaf criterion's group, with
  its maximum in the Number of items cell, adds a task there, numbered next in its criterion. It's
  created when the record is saved. [T-JM-88] **+ add next** does the same in one press (§11).
- **Changing:** typing over a title or a number of items changes it. A maximum lower than a score
  already entered is refused: "Some scores are higher than this maximum."
- **A task's menu** (on its title): **Edit details** (the task form: Task name, Description
  (optional), Maximum score), [T-JM-88] **Fill empty cells with 0** (§11), and **Delete task**,
  which asks "Delete &lt;title&gt;?" ("Its &lt;n&gt; official scores in &lt;code&gt;
  &lt;section&gt; will be deleted too.", **Keep it** or **Delete task**) and deletes it at once.
- The checks use the API's words: "Please enter a task name.", "Use 100 characters or fewer.",
  "Use 255 characters or fewer." and "Please enter a whole-number maximum score greater than
  zero." (also under a new title with no number of items).

**Official scores.** Each cell takes a whole-number score from 0 to the task's maximum, checked as
in `spec/grading-rules.md` §4 (score-entry validation). An empty cell is no score.

- **Save** ("Save &lt;n&gt; changes"; disabled with none) saves every unsaved change on every
  sheet of the record together: new and changed tasks and scores, [T-JM-87] and with attendance
  on, new sessions and marks (§10). All are saved, or none ("Saved."). Switching sheets keeps the
  unsaved cells. **Discard changes** asks "Discard &lt;n&gt; unsaved changes?" and puts every cell
  back.
- If a cell is refused, nothing is saved: each refused cell shows its message ("Enter a score
  between 0 and &lt;max&gt;.", checked in the browser first), the rest keep what was typed, each
  sheet tab with refused cells shows how many, and the record says "Fix the marked cells, then
  save again. Nothing was saved." A changed maximum the API refuses ("Some scores are higher than
  this maximum.", which also counts the students' own scores the professor can't see) is refused
  the same way.
- **Students see a saved score at once**, locked (F6, F8): it replaces their self-reported score
  in both grades, and their entry becomes the history's ghost point (F11).
- **Times:** a score's `officialScoredAt` is set when it's first entered, kept when it changes, and
  cleared when the score is cleared. The history orders tasks by it (`spec/grading-rules.md` §4).
- **History** (owner decision, CP3, 2026-11-29): every change to a saved official score is
  recorded with the old and new score, who made it, when, and the reason if the professor gives
  one (optional, up to 200 characters, in "Reason for changing saved scores (optional)" beside
  Save, which applies to every changed cell of that save: "Your students see it with each change
  to a score they already had."). A cell with changes shows a small "Changed" mark; pressing it
  lists the changes ("Changes to &lt;task&gt; for &lt;student&gt;", newest first: "&lt;old&gt; →
  &lt;new or no score&gt;, by &lt;who&gt; on &lt;when&gt;: &lt;reason&gt;"). The student sees the
  same list for their own scores on Subject Detail. Entering a first score isn't a change.
- **Someone else changed it:** if a task or score was saved elsewhere after the record loaded
  (another tab), nothing is saved, and that cell shows "This was changed since you opened it" with
  the newer value, while the other cells keep what was typed; the record says "Some scores were
  changed elsewhere. Nothing was saved; check them and save again." (`spec/api.md`, 409).
```

## A2. `spec/roles/professor.md` §9 — where the attainment report is (T-JM-86)

**Before** (lines 243–245, first sentence of the paragraph):

```markdown
The **attainment report** is on the Scores tab, under the class summary: for the term shown and
for the course, each outcome's "&lt;n&gt; at or above, &lt;n&gt; below · &lt;rate&gt;% ·
Attained" (or "Not attained"; "no grades yet" before any). A student's grade on an outcome is the
```

**After:**

```markdown
The **attainment report** is in the class record's footer rows (§5): on a term's sheet under each
outcome's column, for that term, and on the Summary sheet for the course: "&lt;n&gt; at or
above", "&lt;n&gt; below", "&lt;rate&gt;%" and "Attained" (or "Not attained"; "no grades yet"
before any). A student's grade on an outcome is the
```

(The rest of the paragraph, from "official grade of its criterion's leaves", is unchanged.)

## A3. `spec/roles/professor.md` §10 — attendance on the term sheets (T-JM-87; the bullets marked T-JM-88 are added by that task)

**Before** (lines 258–275, the heading to the Status bullet):

```markdown
## 10. Attendance — `[BUILT]` (T-JM-69; can be turned off per class)

- **Class settings, Attendance:** **Take attendance** ("Sessions and each student's present, late
  or absent, with an Attendance tab. It never changes a grade."), and while it's on, "An absence
  counts" (1), "A late counts" (0.5), "Consult after (absences)" (3) and "Drop after (absences)"
  (6), then **Save attendance**. The checks use the API's words: "Enter how much an absence
  counts, from 0 to 10.", "Enter how much a late counts, from 0 to 10.", "Enter the absences after
  which a student is asked to consult, from 0 to 100.", "Enter the absences after which a student
  is dropped, from 0 to 100." and "Drop must come after Consult."
- **The Attendance tab** (only while attendance is on): **Session date** (today in Manila by
  default) and **Add session** ("This class already has a session on that date."); a **Session**
  picker (the latest first chosen), each student with **Present**, **Late** and **Absent**, **Save
  marks** ("Marks saved."; pressing the chosen mark again clears it), and **Delete session** ("Delete
  the session on &lt;date&gt;? Its marks are deleted too."). Under it, **Absences**: each student's
  "&lt;n&gt; absences (&lt;n&gt; absent, &lt;n&gt; late)" and status. With no session: "No sessions
  yet" ("Add the date of each class meeting to take its attendance.").
- **Status:** Consult when the absences are more than the first threshold, Drop when more than the
  second, otherwise Active.
```

**After:**

```markdown
## 10. Attendance — `[BUILT]` (T-JM-69, T-JM-87; can be turned off per class)

- **Class settings, Attendance:** **Take attendance** ("Sessions and each student's present, late
  or absent, on each term's sheet of the class record. It never changes a grade."), and while it's
  on, "An absence counts" (1), "A late counts" (0.5), "Consult after (absences)" (3) and "Drop
  after (absences)" (6), then **Save attendance**. The checks use the API's words: "Enter how much
  an absence counts, from 0 to 10.", "Enter how much a late counts, from 0 to 10.", "Enter the
  absences after which a student is asked to consult, from 0 to 100.", "Enter the absences after
  which a student is dropped, from 0 to 100." and "Drop must come after Consult."
- **On the class record** (only while attendance is on), each term's sheet has an **Attendance**
  block to the right of the computed columns, as the sheets do: a column per session of that term
  (its date, "Dec 2"), then **Absences** and **Status** for the term. Each session belongs to one
  term: the sheet it was added on.
- **Adding a session:** typing a date into the empty date column at the end ("This class already
  has a session on that date."); it's created when the record is saved (§5). [T-JM-88] **+ Today**
  and **+ Next meeting** do it in one press, and a new date column starts with every student
  present (§11).
- **Marks:** a cell takes P (present), L (late) or A (absent), or the counts the sheets use: 0
  for present, the class's late count (0.5) and its absence count (1). Numbers are taken only while
  the late and absence counts differ. A cell shows the count (present in muted text), and an empty
  cell is not marked; clearing a cell clears its mark. Anything else is marked: "Type P, L or A
  (or 0, &lt;late count&gt; or &lt;absence count&gt;)." Marks are saved with the record (§5).
- **Deleting a session:** the date's menu, **Delete session** ("Delete the session on
  &lt;date&gt;? Its marks are deleted too."), deletes it at once.
- **Status:** Consult when the absences are more than the first threshold, Drop when more than the
  second, otherwise Active. A term's sheet counts that term's sessions; the Summary sheet and the
  student's card count the whole course's.
```

(The student's card paragraph and the closing bullets of §10 are unchanged, except the bullet
"The professor adds class sessions (a date) and marks each student present, late or absent.",
which becomes "The professor adds class sessions (a date) on each term's sheet and marks each
student present, late or absent.")

## A4. `spec/roles/professor.md` §11 — replaced whole (T-JM-86 for the first two bullets; T-JM-88 for the rest)

**Before** (lines 291–305):

```markdown
## 11. The grid and the class summary — `[BUILT]` (T-JM-67)

- The official-scores grid (§5) works like a spreadsheet: the maximum score ("number of items")
  is a row at the top, edited in place; arrow keys, Tab and Enter move between cells; and a block
  of scores copied from Excel or Google Sheets can be pasted, filling the cells from the selected
  one. A pasted value that isn't a valid score is marked, and nothing is saved until it's fixed.
- Under the grid, a **summary row** for the term and for the final grade: the number of students
  passed, failed, and the pass rate. Built as a "Class summary" card under the criteria ("Official
  grades only. Passing is &lt;passing grade&gt; or more."): "&lt;term&gt; grade" and "Final grade
  so far", each "&lt;n&gt; passed, &lt;n&gt; failed, pass rate &lt;rate&gt;%" (the rate, 1 decimal,
  of the students who have a grade; left out when none has). Passed means at or above the rule's
  passing grade (`spec/grading-rules.md` §4).
- The arrow keys move between cells (left and right at the start or end of a cell's text), Enter
  moves down and Shift+Enter up, and the maximum row is above the first student. The grid scrolls
  sideways inside its own area on a narrow screen; the page doesn't.
```

**After:**

```markdown
## 11. Working in the class record — `[BUILT]` (T-JM-67, T-JM-86, T-JM-88)

The record works like a spreadsheet (owner decision, 2026-12-02: faster, but still familiar to a
professor who used the Excel sheets).

- **Moving:** the arrow keys move between cells (left and right at the start or end of a cell's
  text), Tab and Shift+Tab along a row, Enter down and Shift+Enter up, across the title and
  Number of items rows, the scores and the attendance marks; computed columns are skipped.
- **Narrow screens:** the sheet scrolls sideways inside its own area, with the name column and the
  header rows kept in view; the page doesn't scroll sideways.
- **Selecting and copying:** Shift with the arrow keys, or dragging, selects a block. Ctrl+C (⌘C
  on a Mac) copies it as rows and tabs for Excel or Google Sheets; Delete or Backspace clears it.
- **Pasting:** a block copied from Excel or Google Sheets fills the cells from the selected one. A
  pasted value that isn't valid is marked, and nothing is saved until it's fixed.
- **Pasting by name:** a block whose first column holds students' names, pasted into the name
  column, goes to the student each name matches, whatever the order. Names match ignoring capitals,
  extra spaces, commas and word order ("Dela Cruz, Juan" matches "Juan Dela Cruz"). Rows that match
  no student, or more than one, aren't pasted: "Not pasted, no single student matches:
  &lt;names&gt;."
- **Filling:** Ctrl+D fills the selected block down from its top cell; Ctrl+R fills it right
  from its left cell.
- **Undo and redo:** Ctrl+Z, and Ctrl+Y or Ctrl+Shift+Z, step through the unsaved changes
  (typing, pastes and fills alike). Saving or discarding clears them.
- **Fill empty cells with 0** (a task's menu) puts 0 in that task's empty cells, as unsaved
  changes. When the rule already counts empty tasks as zero, the menu says so: "This rule already
  counts empty tasks as 0."
- **+ add next**, at the end of each leaf criterion's group, labelled with the task it adds
  ("+ TLA.4"): the title continues the number at the end of the group's last task (TLA.3 → TLA.4,
  Quiz 2 → Quiz 3), a title with no number gets " 2", and the first task of an empty group is
  "&lt;criterion&gt; 1". Its Number of items cell is chosen, holding the group's last maximum
  (empty for the first task); Enter then moves to the first student's score.
- **+ Today (&lt;date&gt;)**, at the end of a term's attendance dates, while the class has no
  session today (in Manila); otherwise **+ Next meeting (&lt;date&gt;)**: the first date after the
  latest session that falls on a weekday the past sessions used (from two sessions or more), or a
  week after the latest session. A date the class already has is skipped. The new date shows in
  its header and can be changed before saving.
- **A new date column** starts with every student present, so only lates and absences are typed.
- **Collapsing:** each group-row heading and the computed columns' heading collapse their columns
  to one narrow column and back; kept in this browser.
- **Sorting:** the name, term grade and Absences headings sort the rows (by name by default). It
  changes only the order shown.
- **Highlighting:** a term grade below the rule's passing grade shows in the warning colour with
  "Below passing" in its name for screen readers; a status of Consult or Drop shows in the warning
  or destructive colour, beside its word.
- **Unsaved changes:** closing or reloading the tab with unsaved changes asks first (the browser's
  own question).
```

## A5. `spec/roles/professor.md` §13 — the class page's tabs (T-JM-86)

**Before** (line 329):

```markdown
| `/professor/classes/:classId` | One class: Students, Scores and Class settings tabs (`?tab=students`, `scores`, `settings`) |
```

**After:**

```markdown
| `/professor/classes/:classId` | One class: Students, Class record and Class settings tabs (`?tab=students`, `scores`, `settings`; `?tab=attendance` opens the class record) |
```

## A6. `spec/api.md` §5.6 — one save for the record (T-JM-86; the parts marked T-JM-87 are added by that task)

**Before:** no such row. Added after the `PUT /api/classes/{id}/official-scores` row (line 186):

**After:**

```markdown
| `PUT /api/classes/{id}/record` | its professor | `tasks`: new and changed tasks, each `{id, key, term, criterionKey, title, maxScore, updatedAt}` (`id` and `updatedAt` null and a browser-made `key` for a new one); `scores`: up to 500 of `{taskId, enrolmentId, officialScore, updatedAt}` as in `official-scores`, where `taskId` may be a new task's `key`; [T-JM-87] `sessions`: new sessions, each `{key, term, heldOn}`; `marks`: up to 500 of `{sessionId, enrolmentId, status}`, where `sessionId` may be a new session's `key`; `reason` (optional, up to 200 characters) | 200: the saved tasks (each new one with its `key`), scores, [T-JM-87] sessions and marks. Everything is saved in one transaction, or nothing, and each change to a saved score writes a `score_changes` row in the same transaction (`spec/roles/professor.md` §5) | 409 with `current`, each changed task or score as it is now; 422 with errors by path (`tasks.2.maxScore`, `scores.3.officialScore`, [T-JM-87] `sessions.0.heldOn`, `marks.4.status`) in the words of `spec/roles/professor.md` §5 and §10 |
```

## A7. `spec/api.md` §5.6 — sessions have a term (T-JM-87)

**Before** (lines 188–189):

```markdown
| `GET /api/classes/{id}/attendance` | its professor | — | the sessions, oldest first, each `{id, heldOn, marks: {enrolmentId: status}}` | 404 |
| `POST /api/classes/{id}/sessions` | its professor | `heldOn` (`YYYY-MM-DD`) | 201, the session | 422: "Choose the date of the session.", "This class already has a session on that date." or "Turn attendance on in Class settings first." |
```

**After:**

```markdown
| `GET /api/classes/{id}/attendance` | its professor | — | the sessions, oldest first, each `{id, term, heldOn, marks: {enrolmentId: status}}` | 404 |
| `POST /api/classes/{id}/sessions` | its professor | `heldOn` (`YYYY-MM-DD`), `term` (one of the class's terms) | 201, the session | 422: "Choose the date of the session.", "This class already has a session on that date.", "Choose one of the class's terms." or "Turn attendance on in Class settings first." |
```

## A8. `spec/data-model.md` §5 — `class_sessions.term` (T-JM-87, LOCK-data)

**Before** (lines 207–214):

```markdown
**`class_sessions`** (a class's sessions for attendance; `spec/roles/professor.md` §10)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key to `school_classes`, cascade on delete | |
| `held_on` | date | Unique per class |
| timestamps | | |
```

**After:**

```markdown
**`class_sessions`** (a class's sessions for attendance; `spec/roles/professor.md` §10)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key to `school_classes`, cascade on delete | |
| `term` | enum: `prelim`, `midterm`, `finals` | The term's sheet the session is on (T-JM-87). Sessions made before it are on the class's first term |
| `held_on` | date | Unique per class |
| timestamps | | |
```

## A9. `SPEC.md` §11 — Changelog lines (one per task, dated when applied)

```markdown
- **&lt;date&gt;:** `spec/roles/professor.md` §5, §9, §11, §13 and `spec/api.md` §5.6: the class record, one sheet per term laid out like the grading sheets, with a Summary sheet and one save (T-JM-86, owner approved, 2026-12-02).
- **&lt;date&gt;:** `spec/roles/professor.md` §5, §10, `spec/api.md` §5.6 and §5 (`spec/data-model.md`): attendance on each term's sheet, sessions with a term (T-JM-87, owner approved, 2026-12-02).
- **&lt;date&gt;:** `spec/roles/professor.md` §5, §10, §11: working faster in the class record (T-JM-88, owner approved, 2026-12-02).
```

---

The board tasks are T-JM-86, T-JM-87 and T-JM-88 in `docs/BOARD.md` (`roles`).
