# CompUGrade — Professor role `[PLANNED]`

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11. Nothing in this file is built yet: the workspace is
T-JM-9, after the switch-over to the back end.

The professor creates classes with their own computation rules, lets students in, creates the
class's tasks and enters the official scores that students see as locked (F6, D1, D2). The
professor works only on their own classes.

## 1. Account

- **Register** as Professor on the sign-in page (F1). The account starts as `pending`.
- **While pending**, signing in shows only: "Your professor account is waiting for an
  administrator's approval." An administrator approves or rejects it (`spec/roles/admin.md`).
- **Once approved** (`active`), the professor sees the professor workspace. Until that workspace is
  built, signing in shows "Login verified. The Professor Workspace is coming soon." (`SPEC.md` §6).
- **Settings** (`/settings`) works as it does for students (F14): profile, password, sessions,
  notifications. A professor's profile has no student number or year level.

## 2. Classes (`/professor/classes`)

A class is one section of one subject in one semester, taught by the professor.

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

## 3. Students (`/professor/classes/:classId`, Students tab)

- **The roster** lists each enrolled student: name, email, program section, the official
  prelim, midterm, finals and final grades (§4 of `spec/grading-rules.md`, official only), and
  the number of missing tasks.
- **Missing tasks:** a student's missing tasks are the class's tasks with no official score for
  them yet. Pressing the number lists them; a "Missing tasks" view
  lists them for the whole class, by task, with the students who have no score.
- **Join code:** 8 letters and digits, without look-alike characters such as 0 and O, shown with
  a copy button. "New code" makes another and stops the old one working. "Turn off" stops anyone
  joining until a new code is made.
- **Add by email:** the email of a registered student. If no student has it: "No student account
  uses this email." If that student already added this subject themselves in the same semester, they aren't added:
  "This student added this subject themselves. Ask them to join with the class code, so they can
  link it." (a link needs the student's confirmation, §6).
- **Remove a student** after a confirmation. It removes that student's enrolment in this class:
  their official scores, and their own tasks, scores, targets and sandbox plans for it.
- A student joins with the code in Add subject. If they already have a student-made subject with
  the same subject code in the same semester, they're offered the link in §6 instead.

## 4. Rules

- The professor uses the same rules list and rule editor as students (F10), at
  `/professor/rules`, `/professor/rules/new` and `/professor/rules/:ruleId`. The rules there are
  the professor's own, plus the template rules to duplicate.
- The impact warning lists the professor's classes that use the rule and the number of students
  in each.
- Tasks under a criterion the changed rule no longer has stay saved but don't count, as for
  students (`spec/grading-rules.md` §4).
- Students in the class can read the rule and duplicate it, but not change it (`SPEC.md` §6).

## 5. Tasks and official scores (`/professor/classes/:classId`, Scores tab)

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
- "Save" sends the changed cells together, and they're saved all together or not at all. If a cell
  is refused, nothing is saved: each refused cell shows its message, and the rest keep what was
  typed, so the professor fixes the cell and saves again.
- **Students see a saved score at once**, locked (F6, F8): it replaces their self-reported score
  in both grades, and their entry becomes the history's ghost point (F11).
- **Times:** a score's `officialScoredAt` is set when it's first entered, kept when it changes, and
  cleared when the score is cleared. The history orders tasks by it (`spec/grading-rules.md` §4).
- **History** (owner decision, CP3, 2026-11-29): every change to a saved official score is recorded with the old
  and new score, who made it, when, and the reason if the professor gives one (optional, up to 200
  characters, typed in the grid before saving). A cell with changes shows a small "Changed" mark;
  pressing it lists the changes. The student sees the same list for their own scores on Subject
  Detail. Entering a first score isn't a change.
- **Someone else changed it:** if one of the scores was saved elsewhere after this grid loaded
  (another tab), nothing is saved, and that cell shows "This was changed since you opened it" with
  the newer value (`spec/api.md`, 409).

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

## 8. Screens

| Route | Screen |
| --- | --- |
| `/professor/classes` | Classes list, with a semester picker and "New class" |
| `/professor/classes/:classId` | One class: Students, Scores and Class settings tabs |
| `/professor/rules`, `/professor/rules/new`, `/professor/rules/:ruleId` | The rule pages (F10) |
| `/settings` | Settings (F14) |

The professor's sidebar has Classes, Grade Rules and Settings, and lists the professor's classes
for the current semester under Classes, as the student's sidebar lists subjects (F13). Every screen
follows `AGENTS.md` §7.

## 9. Not in this version

- uploading or exporting scores as CSV or Excel (`SPEC.md` §8)
- notifying students or parents when scores are posted (`SPEC.md` §8)
- several professors on one class
