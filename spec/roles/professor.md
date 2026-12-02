# CompUGrade — Professor role `[BUILT]`

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11. Built in the role workflow (T-JM-62 to T-JM-79), except
§12 (Excel), which stays `[PLANNED]`. §8–§12 add the settings and tools that match the grading
sheets teachers use today (owner decision, 2026-12-01).

The professor creates classes with their own computation rules, lets students in, creates the
class's tasks and enters the official scores that students see as locked (F6, D1, D2). The
professor works only on their own classes.

## 1. Account

- **Register** as Professor on the sign-in page (F1). The account starts as `pending`.
- **While pending**, signing in shows only: "Your professor account is waiting for an
  administrator's approval." An administrator approves or rejects it (`spec/roles/admin.md`).
- **Once approved** (`active`), the professor sees the professor workspace, starting at
  `/professor/classes` (`SPEC.md` §6).
- **Settings** (`/settings`) works as it does for students (F14): profile, password, sessions,
  notifications. A professor's profile has no student number or year level.

## 2. Classes (`/professor/classes`) — `[BUILT]` (T-JM-65)

A class is one section of one subject in one semester, taught by the professor.

- **The page:** "Classes" with a **Semester** picker (this academic year's three semesters and
  the next year's, the current one first and chosen by default, `?semester=` in the address) and
  **New class**. Each class is a row opening it: code and section, name, rule and "n students".
  While it loads, its shape; with none, "No classes in &lt;semester&gt;" ("Create a class to let
  its students join and to enter their official scores.", **New class**); if it can't be read,
  "Your classes couldn't be loaded" with Try again.
- **New class** opens a form in a dialog ("Students join it with its class code. It needs no
  check by the school."): Subject code (saved in capitals), Subject name, Section, Semester,
  Academic year and Units (3), and **Grading rule**, a list of the professor's own rules; with
  none, "You have no rules of your own yet. Make one on Grade Rules, or duplicate a template
  there." **Create class** opens the new class. The browser checks the fields first, with the
  API's words: "Please enter the subject code." (and the subject name and the section), "Use
  &lt;n&gt; characters or fewer.", "Choose a semester.", "Enter the academic year as two years in
  a row, for example 2026-2027.", "Units must be a whole number from 1 to 10." and "Please choose
  a grading rule."; the API adds "Choose one of your own rules. Duplicate a template first to use
  it."
- **One class** (`/professor/classes/:classId`): its code and section, name, semester, units and
  rule, with tabs (`?tab=`). A class that isn't the professor's shows "This class isn't
  available" ("It may have been deleted, or it belongs to another professor.", **Back to
  Classes**).
- **Class settings** tab: **Class details**, the New class form with **Save changes**, which
  sends only what changed ("Changes saved."). Changing the rule of a class with students first
  asks "Change this class's rule?" ("The grades of its &lt;n&gt; students will be worked out with
  &lt;rule&gt;. Tasks under criteria the new rule doesn't have stay saved but don't count.",
  **Keep the rule** or **Change rule**). If the class changed elsewhere since it was opened, the
  form shows the newer class: "This class was changed since you opened it. Here is the newer
  version." **Delete this class** ("Only a class with no students can be deleted.") asks "Delete
  &lt;code&gt; &lt;section&gt;?" ("The class, its tasks and its join code are deleted. This can't
  be undone.", **Keep it** or **Delete class**), and shows the API's "Remove the students first,
  then delete the class." when it has students.
- **The sidebar** lists the current semester's classes under Classes ("&lt;code&gt;
  &lt;section&gt;"), each opening its class.

- **The list** shows the professor's classes for the chosen semester: subject code and name,
  section, number of students, and the rule.
- **New class** asks for:
  - subject code and subject name. A subject whose code and name both match an existing one is
    reused, as Add subject does (F4)
  - section (for example `BSIT-2A`)
  - semester (First, Second or Summer) and academic year (for example `2026-2027`)
  - units, a whole number from 1 to 10 (default 3)
  - the rule: one of the professor's own rules. A template rule can be duplicated first (F10)
- **What it creates:** a class with status `verified`, owned by the professor, with a new join code.
  A professor's class needs no administrator's check: the account was already approved.
- **Edit** changes any of those fields. Changing the rule shows the impact warning (§4).
- **Delete** is allowed only while no student is enrolled: "Remove the students first, then delete
  the class."

## 3. Students (`/professor/classes/:classId`, Students tab) — `[BUILT]` (T-JM-65, T-JM-66)

Below the class code: **Add a student by email** ("The email of a student who already has a
CompUGrade account.", **Add student**, then "&lt;name&gt; was added to the class."), each
student as a card, and **Missing tasks** for the whole class. The browser checks the email first
("Enter the student's email.", "Enter a valid email address."); the API's messages below show
under it. With no students: "No students yet" ("Students show here once they join with the class
code, or once you add them by email."); if the roster can't be read, "The students couldn't be
loaded" with Try again.

- **A student's card:** name, email and section; the official Prelim, Midterm, Finals and Final
  grades (1 decimal); "&lt;n&gt; missing", which lists that student's tasks with no official score
  ("&lt;term&gt; · &lt;criterion&gt; · &lt;task&gt;"; disabled at 0); and **Remove**, which asks
  "Remove &lt;name&gt; from &lt;code&gt; &lt;section&gt;?" ("Their official scores in this class,
  and their own tasks, scores, targets and plans for it, are deleted. This can't be undone.",
  **Keep them** or **Remove student**).
- **Missing tasks:** each task some student has no official score for, in term, criterion and
  task order, with "&lt;n&gt; students: &lt;names&gt;"; with none, "Every student has an official
  score for every task."

- **The roster** lists each enrolled student: name, email, program section, the official
  prelim, midterm, finals and final grades (§4 of `spec/grading-rules.md`, official only), and
  the number of missing tasks.
- **Missing tasks:** a student's missing tasks are the class's tasks with no official score for
  them yet. Pressing the number lists them; a "Missing tasks" view
  lists them for the whole class, by task, with the students who have no score.
- **Join code** `[BUILT]` (T-JM-65): on the Students tab, a "Class code" card ("Students join
  this class with this code, from Add subject."): 8 letters and digits, without look-alike
  characters such as 0 and O, with **Copy** ("Code copied."). **New code** makes another and stops
  the old one working. **Turn off** stops anyone joining until a new code is made ("Joining is
  off. Make a new code to let students join again.").
- **Add by email:** the email of a registered student. If no student has it: "No student account
  uses this email." If that student already added this subject themselves in the same semester, they aren't added:
  "This student added this subject themselves. Ask them to join with the class code, so they can
  link it." (a link needs the student's confirmation, §6).
- **Remove a student** after a confirmation. It removes that student's enrolment in this class:
  their official scores, and their own tasks, scores, targets and sandbox plans for it.
- A student joins with the code in Add subject. If they already have a student-made subject with
  the same subject code in the same semester, they're offered the link in §6 instead.

## 4. Rules — `[BUILT]` (T-JM-70)

- The professor uses the same rules list and rule editor as students (F10), at
  `/professor/rules`, `/professor/rules/new` and `/professor/rules/:ruleId`. The rules there are
  the professor's own, plus the template rules to duplicate.
- The impact warning lists the professor's classes that use the rule and the number of students
  in each: "Update this rule for every class?" ("This rule is used by &lt;n&gt; of your classes.
  Updating it recalculates their students' grades using the new rule:"), each class with "&lt;n&gt;
  students", then **Save as new rule** or **Update anyway**. The same pages serve students and
  professors; a professor's links, new rules and copies stay under `/professor/rules`, and the
  pages read no student data for a professor.
- Tasks under a criterion the changed rule no longer has stay saved but don't count, as for
  students (`spec/grading-rules.md` §4).
- Students in the class can read the rule and duplicate it, but not change it (`SPEC.md` §6).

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

## 6. Linking a student-made subject to a professor's class

Before the professor's class existed, a student may have added the same subject themselves (F4).
When that student joins the professor's class with its code, or an administrator links their
request to it (`spec/roles/admin.md`):

1. **The student sees what will change** and confirms: the class's rule becomes the professor's,
   and the professor's tasks and official scores appear. Their own tasks stay, as custom tasks.
2. **The class's rule and task list become the professor's.** The student's student-made class
   is replaced by an enrolment in the professor's class.
3. **The student's tasks** from their own subject become custom tasks in the professor's class,
   under the same criterion id if the professor's rule has it. Their self-reported scores move
   with them, so the expected grade still counts them. Tasks under a criterion the professor's
   rule doesn't have stay saved but don't count (§4).
4. **Targets** (`desiredFinalGrade`, per term and overall) carry over. **Sandbox plans** carry
   over for the criteria the professor's rule also has; draft scores are dropped, because they
   belonged to the old tasks.
5. The student's verification request, if there is one, is marked `linked` and kept, now pointing at the professor's class (the student's own class is removed).

Nothing is linked without the student's confirmation, and nothing the student typed is deleted.

## 7. What a professor can't do

- See or change another professor's classes, tasks or scores.
- See students' self-reported scores, custom tasks, targets or sandbox plans (`SPEC.md` §6).
- Write a score in a student-made class.
- Approve accounts or verify subjects (that's the administrator's).

## 8. Class settings — `[BUILT]` (T-JM-68)

On the Class settings tab, under Class details, a **Grading** card: **Grading periods** ("Prelim,
Midterm and Finals", "One period for the whole course" or "Term 1 to Term 3"; "The terms your
students see on their subject and plan.") and **School level** ("Not set", College, Senior high,
Junior high, Elementary), whose line suggests templates ("Suggested: the College template rules on
Grade Rules." for college, "Suggested: the DepEd template rules on Grade Rules." for the others),
and **Save grading** ("Changes saved."). The periods keep the three terms' keys, so saved tasks
and plans stay where they are: one period shows only the first term, named "Whole course"; Term 1
to Term 3 renames the three. Subject Detail, the sandbox, the professor's roster and Scores tab
show the class's terms, and an address with a term the class doesn't use opens its first term.
The final grade is still the mean of the terms that have a grade. Once the class has official
scores, saving its grading or its outcomes first asks "Change how this class is graded?" ("It
already has &lt;n&gt; official scores. Your students see the change at once; their scores stay
saved under the same terms and criteria.", **Keep it as it is** or **Change it**).

- **Grading periods:** Prelim, Midterm and Finals (default); one period for the whole course
  (a graduate class); or Term 1 to Term 3 (DepEd's three-term school year). Students see the
  class's periods on Subject Detail and the sandbox.
- **School level:** college, senior high, junior high or elementary. It only suggests templates
  (`spec/grading-rules.md` §4); it changes nothing by itself.
- Every setting can be changed while the class has no official scores; after that, a change
  shows the impact warning first.

## 9. Course outcomes — `[BUILT]` (T-JM-68)

Outcomes belong to the class (two classes sharing a rule can have different ones), in a **Course
outcomes** card on Class settings: each row a **Name** (CO1, … up to 10 characters, each its
own), a **Criterion** (any criterion of the rule, at any level, each once), a **Passing mark**
(75 by default) and a **Target (% of students)** (70 by default); **Add an outcome**, a remove
button per row, and **Save outcomes**. The browser's checks use the API's words: "Give each
outcome a short name, such as CO1.", "Use 10 characters or fewer.", "Give each outcome its own
name.", "Choose one of the rule's criteria, each once.", "Enter a passing mark from 0 to 100." and
"Enter a target from 0 to 100%." With none: "No course outcomes yet."

The **attainment report** is on the Scores tab, under the class summary: for the term shown and
for the course, each outcome's "&lt;n&gt; at or above, &lt;n&gt; below · &lt;rate&gt;% ·
Attained" (or "Not attained"; "no grades yet" before any). A student's grade on an outcome is the
official grade of its criterion's leaves, weighed as the rule weighs them, with the rule's linear
base but without its conversion table or rounding; for the course, the mean of the terms that
have one. Only graded students count toward the rate. With no outcome: "No course outcomes yet.
Mark criteria as course outcomes in Class settings."

- Any criterion of the class's rule can be marked a **course outcome** (CO1, CO2, …), with a
  passing mark (default 75; the Master's sheet uses 85) and an attainment target (default 70% of
  students).
- The **attainment report**, per term and for the course: for each outcome, the number of students
  at or above its passing mark, the number below, the rate, and "Attained" when the rate reaches
  the target. Students don't see it.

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
- **The student's card** on Subject Detail, under Official score changes, only while the class
  takes attendance: "Attendance" ("Your professor's record. It doesn't change your grade."), the
  absences and status, a line for the status ("You're within the class's allowed absences.",
  "You're past the class's limit before a consultation. Talk to your professor." or "You're past
  the class's limit for dropping. Talk to your professor.") with the class's counts, and each
  session's date and mark ("Not marked" when none). With no session: "No sessions yet. Your
  professor's attendance shows here."

- The professor adds class sessions (a date) and marks each student present, late or absent.
- A student's **absences** count 1 for each absence and 0.5 for each late (both changeable per
  class). Their **status** is Active, Consult (more than 3) or Drop (more than 6), with the
  thresholds set per class.
- The student sees their own attendance and status on Subject Detail. Attendance doesn't change
  the grade.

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

## 12. Excel — `[PLANNED]`, on the back burner (owner decision, 2026-12-01)

Not scheduled; it waits for the owner, together with the choice of library (PhpSpreadsheet is the
recommended one, read on the server).

- **Export:** download the class record as an Excel file: one sheet per grading period plus a
  summary, laid out like the professor's own sheet (raw scores, then the computed columns).
- **Import a template:** upload an Excel class record; CompUGrade reads its sheets, headers,
  merged cells, "number of items" row and formulas, recognises known layouts (the college sheets,
  DepEd's class record) and otherwise infers the criteria, weights and conversion from the
  formulas, then shows the rule, tasks and column order it found. Nothing is saved until the
  professor confirms or corrects it. Colours and Excel formatting aren't copied.
- **Import scores:** the same upload fills the grid's official scores for students already on the
  roster, through the grid's checks.
- Limits on the free host (512 MB, 0.1 CPU): files up to a few megabytes, one at a time; only
  the sheets needed are read.

## 13. Screens

| Route | Screen |
| --- | --- |
| `/professor/classes` | Classes list, with a semester picker and "New class" |
| `/professor/classes/:classId` | One class: Students, Scores and Class settings tabs (`?tab=students`, `scores`, `settings`) |
| `/professor/rules`, `/professor/rules/new`, `/professor/rules/:ruleId` | The rule pages (F10) |
| `/settings` | Settings (F14) |

The professor's sidebar has Classes, Grade Rules and Settings, and lists the professor's classes
for the current semester under Classes, as the student's sidebar lists subjects (F13). Every screen
follows `AGENTS.md` §7.

After signing in, an active professor lands on `/professor/classes`. Every list and screen
follows F23's empty-state and "couldn't load" pattern, with the wording in §2 to §11.

## 14. Not in this version

- importing a whole school's records at once (`SPEC.md` §8)
- notifying students or parents when scores are posted (`SPEC.md` §8)
- several professors on one class
