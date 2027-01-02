# CompUGrade — Professor role `[BUILT]`

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11. Built in the role workflow (T-JM-62 to T-JM-79) and after
it. §8–§12 add the settings and tools that match the grading sheets teachers use today (owner
decision, 2026-12-01).

The professor creates classes with their own computation rules, lets students in, creates the
class's tasks and enters the official scores that students see as locked (F6, D1, D2). The
professor works only on their own classes.

## 1. Account

- **Register** as Professor on the sign-in page (F1). The account is `active` at once and opens the
  professor workspace, starting at `/professor/classes` (`SPEC.md` §6). Trust comes from the
  student: they join a class only with the code their professor gave them, or by accepting the
  professor's invitation (§3).
- **Confirmed email** (T-JM-177): until it is, New class, inviting students, **New code** and the
  professor code wait, and Classes shows "Confirm your email" (`SPEC.md` §6, F1). The classes the
  professor has already work as before.
- **Verification** (T-JM-171): with the school's professor code, when registering or in Settings
  (`SPEC.md` §6, F1, F14).
- **Settings** (`/settings`) works as it does for students (F14): profile, password, sessions.
  A professor's profile has no student number or year level.

## 2. Classes (`/professor/classes`) — `[BUILT]` (T-JM-65)

A class is one section of one subject in one semester, taught by the professor.

- **The page:** "Classes" with a **Semester** picker (this academic year's three semesters and
  the next year's, the current one first and chosen by default, `?semester=` in the address) and
  **New class**. Each class is a row opening it: code and section, name, rule and "n students".
  While it loads, its shape; with none, "No classes in &lt;semester&gt;" ("Create a class to let
  its students join and to enter their official scores.", **New class**); if it can't be read,
  "Your classes couldn't be loaded" with Try again.
- **New class** opens a form in a dialog ("Students join it with its class code."): Subject code
  (saved in capitals), Subject name, Section, Semester,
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
  then delete the class." when it has students. When students left it, the question adds "So are the
  records of &lt;n&gt; students who left." (T-JM-161).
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
- **Edit** changes any of those fields. Changing the rule shows the impact warning (§4). A changed
  code or name moves only this class to that subject; other classes keep theirs.
- **Delete** is allowed only while no student is enrolled: "Remove the students first, then delete
  the class."

## 3. Students (`/professor/classes/:classId`, Students tab) — `[BUILT]` (T-JM-65, T-JM-66)

Below the class code: **Invite students by email** ("Paste one email or a whole list. They join once
they accept. CompUGrade doesn't send an email: they see the invitation when they sign in."), the
invitations still waiting, each student as a card, **Missing tasks** for the whole class, and **No
longer in this class** (T-JM-161). With no students: "No students yet" ("Students show here once they
join with the class code or accept your invitation."); if the roster can't be read, "The students
couldn't be loaded" with Try again.

- **A student's card:** name, email and section; the official Prelim, Midterm, Finals and Final
  grades (1 decimal); "&lt;n&gt; missing", which lists that student's tasks with no official score
  ("&lt;term&gt; · &lt;criterion&gt; · &lt;task&gt;"; disabled at 0); and **Remove**, which asks
  "Remove &lt;name&gt; from &lt;code&gt; &lt;section&gt;?" ("They and their parents stop seeing this
  class. Their official scores, questions and attendance stay here. They can't use the class code
  again unless you allow it.", **Keep them** or **Remove student**).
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
- **Invite by email** (T-JM-161, owner decision, 2026-12-25): every email gets the same answer, so
  the professor doesn't learn who has an account. The student sees the invitation once they sign in
  with that email, also when they register later (F4). The form says: "Check each email with your
  student first. Anyone who registers with it can accept."
  - **One or many:** the box takes up to 100 emails at a time, separated by lines, commas, semicolons
    or spaces, so a column copied from a spreadsheet works, and so does "Ana Cruz
    &lt;ana@school.edu&gt;". It counts them as they are pasted ("38 emails"), a repeated one once,
    and the button says **Send 38 invitations**. An empty box: "Enter at least one email." More than
    100: "Send 100 emails or fewer at a time."
  - **After sending:** "36 invitations sent.", then each email that was skipped with its reason:
    "Already in this class", "Already invited" or "Not a valid email address". The ones that aren't
    valid stay in the box to be corrected; the others are cleared.
  - **Waiting:** how many, then each invitation with the email, "Waiting for the student", the date
    and **Cancel**. **Cancel all** asks "Cancel &lt;n&gt; invitations?" ("These students can no
    longer accept them. You can invite them again.", **Keep them** or **Cancel all**). An invitation
    has no end date, and it stays "Waiting" when the student declines or no student
    has the email. The section says so: "An invitation stays here until the student joins or you
    cancel it."
  - When the student accepts, the invitation goes and they show on the roster.
  - "Already in this class" is said only of an email the roster shows. A professor can send 500
    invitations a day: "You can send &lt;n&gt; more invitations today." sends none of the list.
- **Remove a student** after a confirmation (T-JM-161). The student leaves the class, and what the
  professor recorded is kept. They can't come back with the class code until the professor presses
  **Allow to rejoin** or invites them again.
- **No longer in this class** (T-JM-161), folded, with how many: each student who left or was
  removed, with the date ("Left on &lt;date&gt;", or "Removed on &lt;date&gt;", also after **Allow to
  rejoin**), their official grades, and **See records**: their official scores with every change, and
  their attendance. It is read-only, and these students count nowhere else: not in the class record,
  the missing scores or the student count. An official score above its task's current maximum doesn't
  count in these grades. If they join again, they are back on the roster with everything they had,
  except that such a score is cleared: the task shows as missing, and the old score stays in its
  history (T-JM-175).
- **Deleted accounts** (T-JM-161): when a student of the class deletes their account, or it is
  deleted (`SPEC.md` §6), the Students and Final grades tabs say "&lt;n&gt; students deleted their
  accounts", with the dates and no names.
- A student joins with the code in Add subject (F4). If they already track the subject themselves,
  they link it as §6 says.

## 4. Rules — `[BUILT]` (T-JM-70)

- The professor uses the same rules list and rule editor as students (F10), at
  `/professor/rules`, `/professor/rules/new` and `/professor/rules/:ruleId`. The rules there are
  the professor's own, plus the template rules to duplicate.
- **Make a rule from a file**, beside **New rule** on the professor's Grade Rules page, makes one from an
  Excel or Google Sheets class record (§12).
- The impact warning lists the professor's classes that use the rule and the number of students
  in each: "Update this rule for every class?" ("This rule is used by &lt;n&gt; of your classes.
  Updating it recalculates their students' grades using the new rule:"), each class with "&lt;n&gt;
  students", then **Save as new rule** or **Update anyway**. The same pages serve students and
  professors; a professor's links, new rules and copies stay under `/professor/rules`, and the
  pages read no student data for a professor.
- Tasks under a criterion the changed rule no longer has stay saved but don't count, as for
  students (`spec/grading-rules.md` §4).
- Students in the class can read the rule and duplicate it, but not change it (`SPEC.md` §6).

## 5. The class record (`/professor/classes/:classId`, Class record tab) — `[BUILT]` (T-JM-67, T-JM-86, T-JM-96)

The **Class record** tab (`?tab=scores`; `?tab=attendance` opens it too) is laid out like the
professor's own class record sheet (owner decision, 2026-12-02; the college and Master's sheets).
It has a **sheet tab** per grading period of the class (§8; `?term=`) and a **Summary** sheet (`?term=summary`). With no `?term=`,
or one the class doesn't use, it opens on the latest term that has a task, or the first term when
none has one (owner decision, 2026-12-03). With no student: "Students show here once they join the class."

**A term's sheet** is one grid: a row per student, by name, and three header rows:

- the **group row**: each criterion that has criteria under it (CO1, CO2, Exam, …) over its
  leaves' columns, as the rule nests them;
- the **task row**: each task's title, under its leaf criterion, in the rule's order and then by
  sequence number. Each leaf criterion's group ends with a narrow **+** column that adds its next
  task (§11); a leaf criterion with no task shows only that column;
- the **Number of items** row: each task's maximum score, directly above the task row (default)
  or below it, as the professor chooses in the bar's **⋯** menu (§11) ("Number of items: Above the
  task names / Below the task names", kept in this browser).

The **raw scores** come first, then the **computed columns**, read only and worked out by the
same functions as the students' official grades (`spec/grading-rules.md` §4), in the rule's order:

- each task's percentage, with the rule's linear base (the sheets' "base 40" columns);
- each leaf criterion's grade and each parent criterion's grade (the sheets' "%" and "CO Rate");
- the "&lt;term&gt; grade", and, when the rule has them, its grade-scale value and descriptor
  (the Master's "Transmuted Grade" and "Passed" / "No Credit").

A cell counts in the computed columns as soon as it's entered (§11), before it's saved; a deleted
task doesn't count. A student with no grade yet shows "—".

**Footer rows**, under the students, as the sheets' last rows: under the term grade, "Passed",
"Failed" and "Pass rate" (passed is at or above the rule's passing grade; the rate, 1 decimal, of
the students who have a grade; "no grades yet" before any); under each course outcome's column,
its attainment (§9). "Official grades only." is said once above them. The Attainment row shows
only when the class has course outcomes; without any, the footer says "No course outcomes yet.
Mark criteria as course outcomes in Class settings." in its place.

**The Summary sheet**, read only: each student's term grades and final grade (1 decimal, with the
grade-scale value and descriptor beside them when the rule has them), with the footer rows for each
term and the final grade, and each outcome's attainment for the course (§9).
With attendance on, it also shows each student's absences and status for the whole course (§10).
It sorts and highlights as a term's sheet does (§11): by name, any term grade, the final grade or
absences, with grades below the rule's passing grade and a status of Consult or Drop highlighted
beside their words.

**Tasks.** A class's tasks belong to the class, so every enrolled student has them.

- **Adding:** the **+** column at the end of a leaf criterion's group adds the group's next task
  there, numbered next in its criterion (§11); its title and number of items are typed in its
  header cells. It's created when the record is saved.
- **Changing:** typing over a title or a number of items changes it. A maximum lower than an
  official score of a student in the class is refused: "Some scores are higher than this maximum."
  Students who left or were removed don't count here (§3). Students' own scores aren't checked and
  aren't mentioned; a student whose own score is now too high is told (F8, T-JM-165).
- **Names don't repeat in a term** (owner decision, 2026-12-30): a new or renamed task can't have the
  name of another of the class's tasks in the same term, whatever its criterion. Another term may use
  the name again. Names are compared ignoring capitals, spaces, dots and dashes ("TLA 1", "TLA.1" and
  "tla1" are one name), except between two digits ("Quiz 1.1" isn't "Quiz 11"). The heading is marked
  as soon as the name is typed: "Another task this term is already named &lt;title&gt;.", and nothing
  is saved until it's changed. What counts is the record as the save leaves it, so two tasks can swap
  names, and a deleted task's name can be used again in the same save. Names that already repeated
  before this rule stay until someone changes them.
- **A task's menu** (the ▾ on its title, or right-clicking or long-pressing it; §11): **Edit
  details** (the task form: Task name, Description (optional), Maximum score; **Done** puts them in
  the record as unsaved changes), **Fill empty cells with 0** (§11), **Select column**, and
  **Delete task**, which asks "Delete &lt;title&gt;?" ("Its &lt;n&gt; official scores in
  &lt;code&gt; &lt;section&gt; will be deleted too when you save.", **Keep it** or **Delete
  task**). When students asked about it, it adds "So will &lt;n&gt; questions from your students."
  (§16).
- **A deleted task** stays on its sheet until the record is saved: struck through, "Deleted when
  you save", its cells read only and left out of the computed columns. **Restore task** in its menu,
  Undo or Discard changes brings it back. A task that was never saved is removed at once.
- **Every change waits for Save**: new and changed tasks, their details, and deleted tasks, as the
  cells do; Undo and Redo step through them (§11).
- The checks use the API's words: "Please enter a task name.", "Use 100 characters or fewer.",
  "Use 255 characters or fewer." and "Please enter a whole-number maximum score greater than
  zero." (also under a new title with no number of items).

**Official scores.** Each cell takes a whole-number score from 0 to the task's maximum, checked as
in `spec/grading-rules.md` §4 (score-entry validation). An empty cell is no score.

- **Save** ("Save &lt;n&gt; changes"; disabled with none; also Ctrl+S) saves every unsaved change
  on every sheet of the record together: new, changed and deleted tasks with their details, and
  scores, and with attendance on, new and deleted sessions and marks (§10). A deleted task or
  session counts as one change. All are saved, or none ("Saved."). Switching sheets keeps the
  unsaved changes. **Discard changes** asks "Discard &lt;n&gt; unsaved changes?" and puts every
  cell, task and session back.
- If a cell is refused, nothing is saved: each refused cell is marked in the destructive colour,
  with its message ("Enter a score between 0 and &lt;max&gt;.", checked in the browser first) in a
  tooltip and, while it's chosen, in the status bar; the rest keep what was typed, each sheet tab
  with refused cells shows how many, and the record says "Fix the marked cells, then save again.
  Nothing was saved." A changed maximum the API refuses ("Some scores are higher than this
  maximum.") is refused the same way.
- **Students see a saved score at once**, locked (F6, F8): it replaces their self-reported score
  in both grades, and their entry becomes the history's ghost point (F11).
- **Times:** a score's `officialScoredAt` is set when it's first entered, kept when it changes, and
  cleared when the score is cleared. The history orders tasks by it (`spec/grading-rules.md` §4).
- **History** (owner decision, CP3, 2026-11-29): every change to a saved official score is
  recorded with the old and new score, who made it, when, and the reason if the professor gives
  one (optional, up to 200 characters, in "Reason for changing saved scores (optional)" in the
  status bar, shown only while a saved score is changed, which applies to every changed cell of
  that save: "Your students see it with each change to a score they already had."). A cell with
  changes has a small mark in its corner, and **Changes** in its menu and in the bar lists them
  ("Changes to &lt;task&gt; for &lt;student&gt;", newest first: "&lt;old&gt; → &lt;new or no
  score&gt;, by &lt;who&gt; on &lt;when&gt;: &lt;reason&gt;"). The student sees the same list for
  their own scores on Subject Detail. Entering a first score isn't a change.
- **Someone else changed it:** if a task or score was saved elsewhere after the record loaded
  (another tab), nothing is saved, and that cell is marked, with "This was changed since you opened
  it" in its tooltip and the status bar, and shows the newer value, while the other cells keep what
  was typed; a task deleted here but changed elsewhere is no longer deleted. The record says "Some
  scores were changed elsewhere. Nothing was saved; check them and save again." (`spec/api.md`,
  409). An attendance mark changed, cleared or added elsewhere stops the save in the same way, unless
  it is already what was typed. With a mark among them, the record says "Some scores or attendance
  were changed elsewhere. Nothing was saved; check them and save again."

## 6. Linking a student's own subject to a professor's class (T-JM-113)

Before the professor's class existed, a student may have added the same subject themselves (F4).
They link it when they join the professor's class, with its code or an invitation; there is no
other way (owner decisions, 2026-12-23 and 2026-12-25).

**Which subject.** Among the student's own subjects in the class's semester and academic year, one
with the same subject code, or else the same title, both compared ignoring capitals, spaces and
punctuation ("cs 301" is "CS301"). With the same code the link is needed to join, because a student
can't have two subjects with one code in a semester. With the same title it is only suggested. With
neither, the student can still pick one of their own subjects, or just join.

**Matching tasks.** A student's task matches a professor's task when the term, the criterion, the
maximum score and the title are the same, the title compared as above. Each task matches at most
one other: when two could match the same one, none of them does, and the student decides. A title
with no letters or digits never matches.

**The preview.** Before anything changes, the student sees "Link &lt;code&gt; to &lt;professor&gt;'s
class", with:

- **Merged:** each matched task with the student's score, and the professor's task it goes to.
- **Not matched:** each other task, with a choice:
  - **Keep as my own task** (chosen to start with): it becomes a custom task
  - **Pair with** a task of the professor's in the same term that nothing else is paired with, even
    under another criterion or with another maximum. A score above that task's maximum isn't
    carried over, and the preview says so: "Your score (22) is more than this task's 20, so it
    won't carry over."
  - **Remove:** the task and the student's score are deleted

  A task in a term the class doesn't show (Midterm or Finals, in a class with one grading period)
  asks instead: "This class has one grading period. Where should this task go?" Nothing is chosen to
  start with, and the student can't link until each one is answered: "Choose where each task goes
  first."
  - **Move it to Whole course:** "It stays your own task, and your score moves with it."
  - **It's the same as my professor's** task, any that nothing else is paired with: "Your score goes
    to your professor's task." A score that is too high is dropped, with the warning above.
  - **Remove it:** "This task and your score for it will be deleted."
- **Also changes:** the class's rule becomes the professor's, targets carry over, sandbox draft
  scores are cleared, and which kept tasks won't count because the professor's rule doesn't have
  their criterion.

**What linking does:**

1. **The class's rule and task list become the professor's.** The student's own class is replaced
   by an enrolment in the professor's class.
2. **A merged or paired task** disappears, and its score becomes the student's own
   (self-reported) score on the professor's task, so there is no duplicate. It counts toward the
   expected grade until the official score comes, then stays saved underneath, as for every task
   (`spec/grading-rules.md` §1).
3. **A kept task** becomes a custom task with its score, under the same criterion id if the
   professor's rule has it. Under a criterion the professor's rule doesn't have, it stays saved but
   doesn't count. A moved task does the same, in the class's one period.
4. **Targets** (`desiredFinalGrade`, per term and overall) carry over. **Sandbox plans** carry
   over for the criteria the professor's rule also has; draft scores are dropped, because they
   belonged to the old tasks.
5. **The professor sees none of it:** neither the student's scores nor their custom tasks
   (`SPEC.md` §6).

Nothing is linked without the student's confirmation, and nothing the student typed is deleted
unless they chose Remove, or paired a score that is too high after the preview said so. If the
tasks of either subject changed since the preview, nothing is saved: "The tasks changed since you
opened this. Look at the link again."

**Tasks already in a term the class doesn't show.** While the subject is open, Subject Detail shows
them in both views: "This class has one grading period. These tasks of yours are in terms it doesn't
show, so they don't count. Where should each one go?" The choices are the same, but a task can only be
paired with one that has no score of the student's own. **Save** saves every answer together. Until
then nothing changes.

## 7. What a professor can't do

- See or change another professor's classes, tasks or scores.
- See students' self-reported scores, custom tasks, targets or sandbox plans (`SPEC.md` §6), except a
  score a student includes in a question (§16).
- Change anything in a term whose grades are finalized, without reopening it (§15).
- Write a score in a student-made class.
- Change a subject's code or name for another professor's classes (a server command does,
  `SPEC.md` §6).

## 8. Class settings — `[BUILT]` (T-JM-68)

On the Class settings tab, under Class details, a **Grading** card: **Grading periods** ("Prelim,
Midterm and Finals", "One period for the whole course" or "Term 1 to Term 3"; "The terms your
students see on their subject and plan.") and **School level** ("Not set", College, Senior high,
Junior high, Elementary), whose line suggests templates ("Suggested: the College template rules on
Grade Rules." for college, "Suggested: the DepEd template rules on Grade Rules." for the others),
and **Save grading** ("Changes saved."). The periods keep the three terms' keys, so saved tasks
and plans stay where they are: one period shows only the first term, named "Whole course"; Term 1
to Term 3 renames the three. Subject Detail, the sandbox, the link preview (§6), the professor's
roster and class record show the class's terms, and an address with a term the class doesn't use opens
its first term (the class record: its latest term with a task, §5).
The final grade is the mean of the shown terms that have a grade.

**Hidden terms** (T-JM-164, owner decision, 2026-12-25). A change that hides terms with scored tasks
first says so: "&lt;n&gt; tasks with scores are in &lt;terms&gt;, which this class won't show any
more. They won't count in the final grade. Nothing is deleted: switch back, and they show and count
again." (**Keep it as it is** or **Change it**). While tasks are hidden, the Grading card and the
Final grades tab (§15) say "&lt;n&gt; tasks with scores are hidden and don't count." A new task can
only be added to a term the class shows.

**While a term is finalized** (T-JM-211), the class's rule and its grading periods can't be changed, and
the card says so beside them: "Prelim is finalized, so this class's rule can't be changed. Reopen it
first." and "Prelim is finalized, so the grading periods can't be changed. Reopen it first." Grades are
worked out from the rule each time they are shown, so another rule would change a finalized grade. The
class's details, school level, course outcomes, roster and join code still change until every term is
finalized.

**When the grading periods change,** a term shown again has the status it had, and a term shown for the
first time is entering scores. So a class with one period under review that becomes Prelim, Midterm and
Finals has Prelim under review and the other two still to release.

Once the class has official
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

The **attainment report** is in the class record's footer rows (§5): on a term's sheet under each
outcome's column, for that term, and on the Summary sheet for the course: "&lt;n&gt; at or
above", "&lt;n&gt; below", "&lt;rate&gt;%" and "Attained" (or "Not attained"; "no grades yet"
before any). A student's grade on an outcome is the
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

## 10. Attendance — `[BUILT]` (T-JM-69, T-JM-87; can be turned off per class)

- **Class settings, Attendance:** **Take attendance** ("Sessions and each student's present, late
  or absent, on each term's sheet of the class record. It never changes a grade."), and while it's
  on, "An absence counts" (1), "A late counts" (0.5), "Consult after (absences)" (3) and "Drop
  after (absences)" (6), then **Save attendance**. The checks use the API's words: "Enter how much
  an absence counts, from 0 to 10.", "Enter how much a late counts, from 0 to 10.", "Enter the
  absences after which a student is asked to consult, from 0 to 100.", "Enter the absences after
  which a student is dropped, from 0 to 100." and "Drop must come after Consult."
- **While a finalized term has a session** (T-JM-211), none of these settings can be changed, because
  they change the absences and status on a finalized sheet: "Prelim is finalized, so the attendance
  settings can't be changed. Reopen it first."
- **On the class record** (only while attendance is on), each term's sheet has an **Attendance**
  block to the right of the computed columns, as the sheets do: a column per session of that term
  (its date, "Dec 2"), then **Absences** and **Status** for the term. Each session belongs to one
  term: the sheet it was added on.
- **Adding a session:** the **+** column at the end of a term's dates adds a session on the date
  **+ Today** or **+ Next meeting** offers (§11); its date can be changed in its header before
  saving ("This class already has a session on that date."). It's created when the record is saved
  (§5), and a new date column starts with every student present (§11).
- **Marks:** a cell takes P (present), L (late) or A (absent), or the counts the sheets use: 0
  for present, the class's late count (0.5) and its absence count (1). Numbers are taken only while
  the late and absence counts differ. A cell shows the count (present in muted text), and an empty
  cell is not marked; clearing a cell clears its mark. Anything else is marked: "Type P, L or A
  (or 0, &lt;late count&gt; or &lt;absence count&gt;)." Marks are saved with the record (§5).
  A mark changed elsewhere isn't replaced without a warning (§5).
- **From a file:** importing a class record file can add its sessions and marks (§12).
- **Deleting a session:** the date's menu, **Delete session** ("Delete the session on
  &lt;date&gt;? Its marks are deleted too when you save."), marks it as a deleted task is marked
  (§5) until the record is saved; **Restore session**, Undo or Discard changes brings it back.
- **Status:** Consult when the absences are more than the first threshold, Drop when more than the
  second, otherwise Active. A term's sheet counts that term's sessions; the Summary sheet and the
  student's card count the whole course's.
- **The student's card** on Subject Detail, under Official score changes, only while the class
  takes attendance: "Attendance" ("Your professor's record. It doesn't change your grade."), the
  absences and status, a line for the status ("You're within the class's allowed absences.",
  "You're past the class's limit before a consultation. Talk to your professor." or "You're past
  the class's limit for dropping. Talk to your professor.") with the class's counts, and each
  session's date and mark ("Not marked" when none). With no session: "No sessions yet. Your
  professor's attendance shows here."

- The professor adds class sessions (a date) on each term's sheet and marks each student present,
  late or absent.
- A student's **absences** count 1 for each absence and 0.5 for each late (both changeable per
  class). Their **status** is Active, Consult (more than 3) or Drop (more than 6), with the
  thresholds set per class.
- The student sees their own attendance and status on Subject Detail. Attendance doesn't change
  the grade.

## 11. Working in the class record — `[BUILT]` (T-JM-67, T-JM-86, T-JM-88, T-JM-96)

The record works like a spreadsheet (owner decision, 2026-12-02: faster, but still familiar to a
professor who used the Excel sheets; redesigned with the owner's decisions of 2026-12-03, T-JM-96).

- **Full screen:** the Class record tab opens in full screen: the sidebar, the app's header and
  footer, the back link, the class's heading and its tabs are hidden, and the bar has a menu named
  by the class's code and section that opens the class's Students, Class record and Class settings
  (unsaved changes are kept, as with the tabs). **Full screen** in the bar, or Esc when nothing
  else is open (below), leaves it; the choice is kept in this browser. Out of full screen the
  record fills the window below the class's tabs, without the footer.
- **The layout:** from top to bottom, the bar, the sheet, and the status bar with the sheet tabs.
  Only the sheet scrolls, with the header rows and the name column kept in view; the
  page doesn't scroll. Rows have one height (taller on touch screens), names stay on one line,
  numbers line up on the right, and messages never show inside a cell. A group's name stays in view
  while its columns scroll past. Only the rows and columns in view, and a few beyond them, are
  drawn, so a large class stays fast; screen readers still hear the sheet's full size and each
  cell's place in it.
- **Choosing and editing:** a cell is either chosen or being edited, and only the cell being
  edited is a text box. Clicking a cell chooses it; typing replaces what it holds; Enter, F2 or a
  double-click edits what it holds; Esc stops editing without changing it. Enter (down), Shift+Enter
  (up), Tab (right), Shift+Tab (left), an arrow key after typing, or clicking another cell keeps
  what was typed.
- **Moving:** the arrow keys always move between cells, the computed columns and footer rows
  included, so their values can be read; they can't be changed ("This column is worked out from
  the scores."). Tab and Shift+Tab move along a row and Enter and Shift+Enter down and up a column,
  skipping the computed columns, across the task row, the Number of items row, the scores and the
  attendance marks. Home and End go to the row's first and last cell, Ctrl+Home and Ctrl+End to
  the sheet's, Page Up and Page Down a screen up or down, and F6 between the bar's buttons, its
  cell field, the sheet and the status bar, skipping what is hidden.
- **The bar**, one row above the sheet: the button that hides it (below); in full screen, the
  class's menu; **Save**, **Discard changes**, **Undo** and **Redo**; where the chosen cell is
  ("Ana Cruz · Quiz 2 · out of 20", "Quiz 2 · Number of items", "Ana Cruz · Dec 2 · P, L or A")
  with a field that edits its value, and **Changes** for a score with a history (§5); then **⋯**,
  **Keyboard shortcuts** (also Ctrl+/, listing every key in this section) and **Full screen**. The
  **⋯** menu has **Copy**, **Clear**, **Fill down**, **Fill right**, **Select to here** (choose a
  cell, press it, then choose the block's last cell), **Import from a file** and **Download as
  Excel** (§12), and where the Number of items row goes (§5). Buttons without words have their name
  as a tooltip. On a phone the chosen cell and its field take a second line, and **Discard changes**
  and **Redo** move into **⋯**.
- **Hiding the bar** (owner decision, 2026-12-30): **⌃** at the bar's far left hides it, and **⌄**
  at the same spot, now the sheet's top-left corner beside "Student", shows it again; Ctrl+Shift+F
  does both, as in Google Sheets. While the bar is hidden, **Save** shows in that corner whenever
  something is unsaved. The bar shows at first, and the choice is kept in this browser. On a phone
  only the buttons hide: the chosen cell's line stays, because typing happens there. On a tablet,
  where that line shares the bar's row, there is no **⌃**.
- **The status bar**, below the sheet, has the sheet tabs (each with its count of cells to fix, and a
  lock for a finalized term, "Prelim, finalized" to a screen reader),
  the chosen cell's message or the record's last one, and with more than one score selected their
  **Count**, **Sum** and **Average** (1 decimal), counting only scores entered. While a saved score
  is changed, it also has the reason for the change (§5).
- **A finalized term's sheet** (§15, T-JM-211) is read-only: moving, selecting, copying, sorting and
  collapsing still work. Typing, pasting, cutting, filling and the **+** columns do nothing there and
  say "Prelim is finalized. Reopen it to make changes." The other sheets work as always.
- **A save that holds a change to a term finalized meanwhile** (in another tab, say) saves nothing and
  keeps what was typed: "Prelim is finalized, so nothing was saved. Discard its changes or reopen it,
  then save again." That sheet's tab is marked, and **Discard Prelim changes** removes only that term's
  changes, also from Undo and Redo.
- **Selecting:** Shift with the arrow keys, Shift-clicking or dragging selects a block. Clicking a
  task's title selects its column, and clicking a student's name selects their row (also Ctrl+Space
  and Shift+Space); Ctrl+A selects every score and mark on the sheet. The chosen cell has a thick
  border, its row is lightly tinted, and its student's name and column heading are tinted more. Each
  sheet keeps its own selection, by student and task: sorting keeps the chosen cell, and collapsing
  keeps only what still shows.
- **Copying:** Ctrl+C (⌘C on a Mac) copies the selection as rows and tabs for Excel or Google
  Sheets; Ctrl+X, or **Cut** in a cell's menu or the **⋯** menu, copies it and clears its scores and
  marks at once, as one undo step; Delete or Backspace only clears them.
- **Pasting:** a block copied from Excel or Google Sheets fills the scores (or the marks) from the
  chosen cell, one value per task (or session); the **+** columns aren't counted. A block that would
  reach a collapsed group's columns isn't pasted, because a block from a spreadsheet has a value for
  every task and those values would otherwise land in the wrong tasks or out of sight: "This block
  reaches the hidden &lt;group&gt; columns. Show them first, then paste again, so each value lands on
  its own task." Values past the last task or the last student aren't pasted: "&lt;n&gt; values
  weren't pasted: the block runs past the last task or the last student." A pasted value that isn't
  valid is marked, and nothing is saved until it's fixed.
- **Pasting by name:** a block whose first column holds students' names, pasted onto the name
  column, goes to the student each name matches, whatever the order; each row's values fill the
  row from the first task, as pasting does. Names match ignoring capitals, extra spaces, commas
  and word order ("Dela Cruz, Juan" matches "Juan Dela Cruz"). Rows that match no student, or more
  than one, aren't pasted: "Not pasted, no single student matches: &lt;names&gt;."
- **Filling:** Ctrl+D fills the selected block down from its top cell; Ctrl+R fills it right from
  its left cell, as pasting does across the **+** and collapsed columns. Dragging the small square at
  the selection's bottom-right corner down or right does the same, repeating the selection's values;
  it never counts up. The square isn't shown on touch screens, or on cells that can't be changed.
- **Finding a student:** Ctrl+F, or **Find a student** in the **⋯** menu, opens a field over the
  sheet. It goes to the first student whose name has what's typed, ignoring capitals and accents;
  Enter goes to the next and Shift+Enter to the one before, with "2 of 3" beside it, or "No student
  matches." Esc closes it, with that student's cell chosen in the same column as before.
- **Dragging past the edge** of the sheet, to select a block or to fill, scrolls it that way, faster
  the further out.
- **Undo and redo:** Ctrl+Z, and Ctrl+Y or Ctrl+Shift+Z, step through the unsaved changes, one
  entered cell, paste, fill, new or deleted task or session, or task's details at a time. Saving or
  discarding clears them. In a field outside the sheet (the reason, the task form), the keys undo
  that field's own typing only.
- **Menus:** each heading's ▾, right-clicking it, or long-pressing it on a touch screen (Shift+F10,
  the Menu key or Alt+Down from the keyboard) opens its menu: a task's (§5), a session's (§10), a
  group's and the computed columns' (collapsing, below), and the name's, the term grade's and
  Absences' (sorting, below). A cell's menu has **Cut**, **Copy**, **Paste**, **Clear**, **Fill down**,
  **Fill right** and, for a score with a history, **Changes**.
- **Touch screens:** tapping a cell chooses it without opening the keyboard; tapping the bar's
  field, or the chosen cell again, edits it in the bar, and **Done** or the keyboard's Enter keeps
  it and moves down. For a mark the bar has **P**, **L**, **A** and **Clear** in the field's place.
  One finger scrolls the sheet; **Select to here** selects a block.
- **Fill empty cells with 0** (a task's menu) puts 0 in that task's empty cells, as unsaved
  changes. When the rule already counts empty tasks as zero, the menu says so: "This rule already
  counts empty tasks as 0."
- **The + column** at the end of each leaf criterion's group adds the group's next task, named in
  its tooltip ("Add TLA.4"): the title continues the number at the end of the group's last task
  (TLA.3 → TLA.4, Quiz 2 → Quiz 3), past every number the term already uses: with TLA.1 to TLA.4 in
  CO1 and TLA.5 to TLA.8 in CO2, both offer TLA.9. A title with no number gets " 2". The first task
  of an empty group continues from the groups whose criterion has the same name, or is
  "&lt;criterion&gt; 1" when none has a task. Adding or deleting a task never renames another. Its
  Number of items cell is chosen, holding the group's last maximum (empty for the first task). Once a
  number is typed, Enter moves to the first student's score; with nothing typed, the first Enter
  edits the cell and the next one moves.
- **The + column** at the end of a term's attendance dates adds today's session ("Add today,
  &lt;date&gt;") while the class has none today (in Manila); otherwise the next meeting's ("Add the
  next meeting, &lt;date&gt;"): the first date after the latest session that falls on a weekday the
  past sessions used (from two sessions or more), or a week after the latest session. A date the
  class already has is skipped. The new date shows in its header and can be changed before saving.
- **A new date column** starts with every student present, so only lates and absences are typed.
- **Collapsing:** a group's menu and the computed columns' menu collapse their columns to one
  narrow column and back; kept in this browser.
- **Column widths:** dragging the right edge of a task's heading, or of the name column, changes its
  width, and double-clicking the edge fits it to its name. **Fit to name** and **Reset width** in the
  heading's menu do it without dragging. Kept in this browser; copying, pasting and saving don't
  depend on it.
- **Sorting:** the menus of the name, term grade and Absences headings (on the Summary sheet, the
  name, each term grade, the final grade and Absences) sort the rows once, A to Z or Z to A, lowest
  or highest first. The rows keep that order while scores change, until the professor sorts again
  or the record is opened again (by name at first); a new student goes last. Each sheet has its own
  order. It changes only the order shown.
- **Colours:** cells are white, with thin lines between them; headings and names are on light grey,
  and the computed columns on a fainter one. Each criterion's group heading has a line under it in
  its rule colour. The Summary sheet looks the same. An unsaved cell has a mark in its corner, a
  refused one is on the warning tint with a mark in the destructive colour, and a deleted task or
  session is struck through. Colour is never the only sign: each has its words for screen readers.
- **Highlighting:** a term grade or final grade below the rule's passing grade shows on the warning
  colour's tint with "Below passing" in its name for screen readers; Consult shows on that tint and
  Drop on the destructive colour, beside their words.
- **Unsaved changes:** they're kept while the professor switches to the class's Students or Class
  settings tab and back. Leaving the class's page inside CompUGrade (a link, the sidebar or the
  browser's Back button) with unsaved changes asks first: "Leave without saving?" ("Your &lt;n&gt;
  unsaved changes in this class record will be lost.", **Stay** or **Leave**). Closing or
  reloading the tab asks too (the browser's own question).
- **Esc** closes an open menu or Find a student; otherwise stops editing; otherwise shrinks a block
  to its chosen cell; otherwise leaves full screen.

## 12. Excel and Google Sheets files — `[BUILT]` (T-JM-224 to T-JM-228)

A professor can start from the class record file they already have, and download one laid out the same way
(owner decisions, 2026-12-31 and 2027-01-02). This replaces reading files on the server with PhpSpreadsheet
(2026-12-01).

### Reading a file

- **In the browser only.** Files are read and written by the app's own code on the professor's computer. A
  file is never uploaded, and nothing from it is kept: the API gets only what the professor saves.
- **Which files:** `.xlsx`, up to 5 MB, and up to 50 MB once opened. The first step says how to get one
  from Google Sheets: "In Google Sheets, choose File, Download, Microsoft Excel (.xlsx)."
- **Any layout with students in rows and scores in columns** (owner decision, 2027-01-02). The app works out
  which is which from how the sheet is built, not from fixed places or exact words:
  - **Students:** the rows that repeat the same formulas or hold a list of names. Headings such as "Name of
    students", "Learners' names" or "Student" help, and so do last and first names in two columns. Lines
    such as "Male" and "Female" aren't students.
  - **Highest scores:** the row of numbers that the students' formulas divide by, or the row of numbers above
    the students that no score goes over. Labels such as "Number of items", "Highest possible score" or
    "Total points" help.
  - **Tasks:** the columns where scores are typed. A task's criteria are the headings above it, then the
    letters its name starts with (TLA, AT). A task headed only by a number or "Score" takes its group's name
    ("Written Works 1").
  - **The term's grade:** the formula that rests on every task.
  - **Terms:** from the sheet's name or its headings (Prelim, Midterm, Finals, Term 1, First quarter). A
    sheet with several terms side by side is read as one part per term.
  - **Attendance:** columns of dates, or under a heading such as "Attendance".
- **It never guesses in silence.** What it found is always shown before anything happens, and what it isn't
  sure of is asked.
- **Files are treated as untrusted:** no macro or link in them is run, and everything in them is shown as
  plain text. Only the formulas needed to make a rule are worked out, by the app's own calculator.
- **When a file can't be read,** nothing changes and the message says what to do:

| The file | What it says |
| --- | --- |
| An old `.xls` | "This is an older Excel file. Open it and save it as .xlsx, then try again." |
| Locked with a password | "This file is locked with a password. Remove the password, then try again." |
| Not a spreadsheet, or damaged | "This file couldn't be opened. Check that it's an .xlsx file." |
| Nothing that looks like a class record | "We couldn't find the students and scores in this file.", with **Show where things are** (below) |
| Too big | "This file is too big. Remove pictures or extra sheets, then try again." |

### Show where things are — `[BUILT]` (T-JM-230)

For a layout the app can't read by itself, or reads wrongly. It opens by itself when something needed isn't
found, and **Something wrong? Show where things are** opens it at any time before the last step.

- It shows the sheet as it is in the file, with what the app found marked in colour and in words.
- It asks one thing at a time, each starting from what was found: "Which column has the students' names?",
  "Who is the first student?", "Who is the last student?", "Which row has the highest possible scores?" (or
  **There isn't one**), "Which columns are scores?" and "Which column is the term's grade?" (or **There isn't
  one**). The professor answers by choosing the cell, row or column. **Back** returns to the question before.
- With no row of highest scores, each task asks for its number, or one number for all: "Use 100 for every
  task".
- For the file's other sheets with the same layout it asks once: "Use this for Midterm and Finals too?"
- It works by keyboard and on a phone, where the sheet scrolls under the question.
- The answers are kept only while the file is open.

### Make a rule from a file — `[BUILT]` (T-JM-224)

- **Where:** on the professor's Grade Rules page (§4). A file with no students in it works too.
- **How:** the criteria come from the headings. The weights, the base, what an empty score counts as, the
  rounding, and any conversion table, grade scale or descriptors come from putting made-up scores through the
  file's own formulas, whatever they look like. Then 500 made-up students are graded both ways.
- **What opens** is the rule editor (F10) with a new rule that isn't saved, and one of these lines on top:
  - "Made from &lt;file&gt;. It gives the same grades as your file."
  - "Made from &lt;file&gt;. It gives the same grades as your file for &lt;n&gt; of 500 made-up students. For
    example, scores that give &lt;a&gt; in your file give &lt;b&gt; here. Check it before you save." (any
    difference over 0.1, before rounding)
  - "Made from &lt;file&gt;. Cell &lt;cell&gt; uses &lt;function&gt;, which CompUGrade can't read. The
    criteria are filled in; type their weights."
  - "Made from &lt;file&gt;. Its grades are typed, not calculated, so the weights come from its headings." When
    the headings have no percentages: "… so type the weights." The check then uses the file's own students:
    "It gives the grade in your file for &lt;n&gt; of &lt;n&gt; students."
- **What CompUGrade does differently** is said, not hidden: a file that leaves out the lowest score, adds a
  bonus, or works out the final grade in another way than the average of the terms: "Your file's final grade
  isn't the average of its terms. CompUGrade averages them."
- **What the file doesn't show,** such as a passing grade, starts at the usual setting, marked "Not in your
  file. Check this."
- **Names:** a criterion's name has at most 30 characters, so a longer heading becomes the part before its
  first colon, bracket or dash, or its first 30 characters, marked "Shortened from your file."
- **A rule that already fits:** if one of the professor's rules, or a template, gives the same grades, it
  says "&lt;rule&gt; already gives the same grades as this file.", with **Open it** and **Make a new one**.
- **More than one sheet:** when the term sheets don't give the same rule, it says "Your sheets are graded
  differently. Which one should the rule follow?" and the professor chooses.
- It never changes a saved rule or a class by itself.
- **Limits:** weights are kept to 0.01%, so grades can differ from the file by less than 0.01. A file that
  shares an unused criterion's weight among only some of the others differs from CompUGrade, which shares it
  among all of them (`spec/grading-rules.md` §4), until each has a task.

### Import tasks and scores — `[BUILT]` (T-JM-225)

**Import from a file** is in the class record's **⋯** menu, and on a record with no tasks. It works while
any term can still be changed, in past semesters too. Nothing in the class changes until the professor
presses Save.

1. **Unsaved changes first:** with something unsaved in the record, "Save or discard your changes first.",
   with **Save**, **Discard changes** and **Cancel**.
2. **Choose the file.**
3. **Check what was found:** each sheet and its term, which can be changed; the tasks already in the class,
   new and renamed; the students matched, not joined yet ("haven't joined") and "No longer in this class"
   (§3); rows with scores but no name; the new scores; and the grade check. **See all** opens each list.
   - A sheet for a finalized term reads "Finalized, so it isn't imported." (§15). One for a term under
     review adds "Students see each change to a score they already had."
   - **Tasks with a number of items but no scores** are listed apart and left out unless the professor ticks
     them. When the rule counts empty tasks as 0: "Tasks with no score count as 0, so adding these lowers
     every student's grade until they have scores."
   - A group of tasks the class's rule has no place for isn't imported, and the screen says so, with **Make a
     rule from this file** (T-JM-226). It opens the rule editor as above. Saving the rule, or choosing one that
     already fits, comes back to this import with the same file and asks "Use &lt;rule&gt; for &lt;code&gt;
     &lt;section&gt;?" (**Use this rule** or **Keep the class's rule**), with Class settings' own warning when
     the class has official scores (§8). Leaving the editor without saving comes back too.
   - While a term is finalized the class's rule can't change (§15), so it isn't offered: "Prelim is finalized,
     so this class's rule can't be changed. Reopen it first."
   - The file is kept only in the open page. Reloading, signing out or leaving the import forgets it.
   - With more than 100 new tasks: "One import can add up to 100 tasks. Import one term at a time."
4. **Resolve the conflicts** (below).
5. **Put in the class record** adds everything as unsaved changes, as if typed, in one step for Undo:
   "Imported &lt;n&gt; scores and &lt;n&gt; new tasks. Check them, then save." Then the record's own checks,
   Save, history and "changed since you opened it" apply (§5).

**How things are matched**

- **Sheets** by their term's name or heading; a file with one sheet goes to a class with one period. A sheet
  whose term isn't clear asks, and so does a file with more terms than the class, such as four quarters.
  Summary sheets are skipped.
- **Tasks** by name, compared as §5 compares them. A name the file repeats (AT1 and AT2 under each CO) is
  numbered on through the term in the sheet's order (AT1 to AT8), with each old and new name shown. On a
  later import those are matched by their place in the criterion, not their number, and a new one takes the
  next free name. A new task goes last in its criterion.
- **Students** by name, as pasting by name does (§11). A close name is suggested, never matched by itself.
  Students who haven't joined get no scores; importing the file again after they join adds only what is
  missing.
- **Scores:** an empty cell changes nothing, and never clears a score. One that is the same is skipped.
- Nothing in the class is deleted, and a task that isn't in the file is left alone.

**Conflicts.** The professor chooses for each one; nothing is chosen in advance, and no choice looks like
the recommended one.

| Kind | Conflict | Choices |
| --- | --- | --- |
| Tasks | A group whose criterion isn't clear | Choose the criterion, or Leave it out |
| Tasks | A different number of items | Keep &lt;n&gt;, or Use &lt;n&gt;, with how many saved scores it affects |
| Tasks | Scores with no number of items, or one that isn't a whole number | Type the number, or Leave it out |
| Tasks | A repeated name whose place may be wrong: its number of items differs, or more than half of the scores both have | Choose the task, Add it as a new task, or Leave it out |
| Students | A close name, or a name two students share | Choose the student, or Leave the row out |
| Scores | A score that differs from the saved one | Keep &lt;n&gt;, or Use &lt;n&gt;, with the term grade each gives |
| Scores | A score that isn't a whole number from 0 to the number of items, or a cell with an error | Type the score, or Leave it out |

- They come one at a time, tasks, then students, then scores: "Scores · Conflict 3 of 8 · 5 left after
  this". For a saved score it shows when it last changed and why, and when the file was last saved, if the
  file says.
- **Decide later** moves one to the end, and **Back** returns to the last one. **Do the same for the other
  &lt;n&gt;** lists the ones of the same kind first, then asks once.
- **Put in the class record** appears only when none is left, with what was chosen: "All 10 resolved. Kept 4
  saved scores, used 2 from your file, corrected 2 and matched 2 students." Each can still be changed.
- Leaving before that asks "Leave the import?" ("Nothing from the file has been added.", **Stay** or
  **Leave**).

**The grade check** compares the file's own term grades with the ones the class's rule gives, before and
after the conflicts: "&lt;n&gt; of &lt;n&gt; Prelim grades match your file.", with each student whose grade
differs by 0.1 or more. It is a warning only, and the file's grades are never saved. When empty scores are
the only cause it says that once: "Your file counts empty scores as 0. This class's rule doesn't." A file
with no term grades: "This file has no grades to compare."

### Import attendance — `[BUILT]` (T-JM-228)

The same import also reads the columns under "Attendance", for a class that takes attendance. For one that
doesn't: "This file has attendance, but this class doesn't take it. Turn it on in Class settings to import
it."

- **Dates:** a column with a date is a session of its sheet's term. One headed "Date", or with no marks, is
  skipped. A date the class already has in the same term adds to that session; in another term it is left
  out: "Dec 2 is already in Midterm."
- **Marks:** 1 is absent, 0.5 late and 0 present, as the sheets use them; the class's own counts and P, L
  and A work too. **An empty cell is Present when anyone has a mark on that date,** because the sheets count
  it as no absence.
- **More conflicts in the queue,** after the scores:

| Conflict | Choices |
| --- | --- |
| A heading that isn't a date, such as "12/2" typed as text | Choose the date, or Leave it out |
| A value with no clear meaning, once for the whole file: "What does 2 mean in this file?" | Present, Late, Absent, or Leave these cells out |
| A mark that differs from the saved one | Keep &lt;mark&gt;, or Use &lt;mark&gt; |

- Attendance never changes a grade, so the grade check doesn't look at it.

### Download as Excel — `[BUILT]` (T-JM-227)

**Download as Excel** in the class record's **⋯** menu saves an `.xlsx` file, made in the browser, that
opens in Excel and Google Sheets. It also works for finalized terms and past semesters.

- **It asks** which sheets: the term shown, or "All terms and the Summary", and says "This file has your
  students' names and grades. Keep it somewhere safe." The file has no emails or student numbers. With one
  period there is nothing to choose.
- **Unsaved changes:** the file has what is saved. With something unsaved: **Save and download**, **Download
  without them** or **Cancel**.
- **What is in it:** a sheet per term as the record shows it (§5), with the students by name: the group,
  task and Number of items rows (above or below, as chosen), the raw scores, the computed columns, and with
  attendance on, each date with the class's counts, the absences and the status. Under the students are the
  counts of passed and failed, the pass rate, and each course outcome's attainment (§9). Each criterion's
  weight is in the Number of items row above its grade. The Summary has each term's grade and the final
  grade. With a conversion table, a grade scale or descriptors, a "Grade tables" sheet has them.
- **Grades are formulas,** so changing a score in the file changes the grade, its counts and the Summary.
  Each cell also holds the grade CompUGrade shows, for viewers that don't calculate. If a rule uses
  something the formulas don't cover, its grades are plain numbers and the sheet says "These grades are
  numbers, not formulas. They don't change when you edit a score."
- **Names and titles are text,** so one that starts with "=" never runs as a formula.
- **Its name** is "&lt;code&gt; &lt;section&gt; Class Record.xlsx", without characters a file name can't
  have.
- **Bringing it back:** the file can be edited and imported again. With nothing edited, the import says
  "Nothing to import: this file matches your class."

## 13. Screens

| Route | Screen |
| --- | --- |
| `/professor/classes` | Classes list, with a semester picker and "New class" |
| `/professor/classes/:classId` | One class: Students, Class record and Class settings tabs (`?tab=students`, `scores`, `settings`; `?tab=attendance` opens the class record), and a Final grades tab (`?tab=grades`, §15) |
| `/professor/rules`, `/professor/rules/new`, `/professor/rules/:ruleId` | The rule pages (F10) |
| `/settings` | Settings (F14) |
| `/help` | Help (F30) |

The professor's sidebar has Classes, Grade Rules, Settings and Help, and lists the professor's classes
for the current semester under Classes, as the student's sidebar lists subjects (F13). Every screen
follows `AGENTS.md` §7.

After signing in, an active professor lands on `/professor/classes`. Every list and screen
follows F23's empty-state and "couldn't load" pattern, with the wording in §2 to §11.

## 14. Not in this version

- importing a whole school's records at once (`SPEC.md` §8)
- notifying students or parents as soon as scores are posted (`SPEC.md` §2). A parent can get one
  email a week (`spec/roles/parent.md` §8)
- several professors on one class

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
    final grade. Release anyway?" Under a rule that counts empty tasks as 0, its tasks count as 0, so
    the missing scores are listed instead.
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

## 16. Questions about a score — `[BUILT]` (T-JM-123)

What a student sends is in F28. The professor answers on the Final grades tab, which shows how many
questions aren't acknowledged.

- **A student who left** (§3): their questions stay in the list, marked "No longer in this class".
  They can't be answered while the student is away, and they don't hold up releasing or finalizing.
- **The list**, questions not yet acknowledged first: the student, the task, the details, the
  student's own score if they included it, the evidence, and the date. A photo opens in a viewer, and
  a PDF opens in its own tab or downloads.
- **Acknowledge** says the professor has read the question and its evidence. The student sees "Seen by
  your professor". It doesn't answer the question.
- **Reply** (up to 1000 characters) answers it, and acknowledges it if needed. A changed score is
  entered in the class record as always; the student sees it in their score changes (§5).
- **In the class record**, the cell of a score with a question not yet acknowledged is marked, with
  words in its tooltip.
- **Finalizing** a term with acknowledged questions about its tasks that have no reply says so first: "2
  questions have no reply yet. They will be closed." Once the term is finalized, they can't be answered
  unless it is reopened.
