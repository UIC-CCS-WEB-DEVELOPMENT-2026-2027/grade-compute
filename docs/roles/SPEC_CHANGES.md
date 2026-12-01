# Spec changes drafted by the role workflow

Every spec edit of the role workflow (`docs/roles/WORKFLOW.md` §6), grouped by task. Each has its
id, the file and section, the exact **Before** and **After** text, and the reason. Nothing here is
in the spec yet: T-JM-80 shows the list to the owner, applies the approved edits through the
protocol (`AGENTS.md` §2), and deletes this file in the same commit as the last edit.

## T-JM-58 · QA tasks day by day, with a writing guide

### T-JM-58/1 · `spec/features.md`, F25: parts and the next day

**Before**

```md
- **The open task** shows its number and title, the goal, and the roles it uses ("Use your
  accounts: student, parent"). It gives no help with the interface: no links to screens, no
  highlights, no guided tour.
```

**After**

```md
- **The open task** shows its number and title, the goal, and the roles it uses ("Use your
  accounts: student, parent"). It gives no help with the interface: no links to screens, no
  highlights, no guided tour.
- **A task in parts** (T-JM-58), one that uses several of the tester's accounts, lists its parts,
  each with the account it needs ("As your professor: …"), under "Part 1 of 2", with the current
  one marked and the finished ones marked "(done)". When the signed-in account isn't the one the
  current part needs, it says "This part needs your professor account. You're signed in as your
  student." **Next part** moves on; the task stays open whichever account is signed in.
- **A task that opens the next day** (T-JM-58) waits until the day after the tester finished the
  task before it, in Manila time. Until then the panel says "Your next task opens on Thursday, 3
  December, the day after your last one, as in a real term." instead of offering Next task.
```

**Reason:** T-JM-58's Done when: parts by role with the panel showing the account the current part
needs, and tasks that open on a later day with the panel saying when.

### T-JM-58/2 · `spec/api.md` §5.9: the state and the new route

**Before**

```md
any account that doesn't belong to a QA tester (`users.qa_tester_id`), so production has no QA
routes to find. Each answers the tester's state: `task` (the open task, or null) and `remaining`
(the tasks still to do that the tester's roles allow). A task has `key` (`QA-1`), `title`, `goal`,
`roles`, `stepsShown`, and `steps` once shown. The expected result is never sent.
```

**After**

```md
any account that doesn't belong to a QA tester (`users.qa_tester_id`), so production has no QA
routes to find. Each answers the tester's state: `task` (the open task, or null), `remaining`
(the tasks still to do that the tester's roles allow) and `opensAt` (with no task open, when the
next task opens if it waits for the next day; otherwise null). A task has `key` (`QA-1`),
`title`, `goal`, `roles`, `stepsShown`, and `steps` once shown; a task in parts also has `parts`
(each `{role, text}`) and `part`, the one the tester is on (from 1). The expected result is never
sent.
```

**Before**

```md
| `POST /api/qa/task/next` | — | the state, with the next task in order open; `task` stays null when none is left | 409: "Finish or skip your current task first." |
```

**After**

```md
| `POST /api/qa/task/next` | — | the state, with the next task in order open; `task` stays null when none is left | 409: "Finish or skip your current task first."; "Your next task opens on Thursday, 3 December." while it waits for the next day (Manila time) |
| `POST /api/qa/task/part` | — | the state, with the open task on its next part | 409: "This is the task's last part."; "Ask for a task first." |
```

**Reason:** the panel's parts and next-day opening (T-JM-58/1) need them.

### T-JM-58/3 · `spec/data-model.md` §5: `qa_tasks` and `qa_assignments`

**Before**

```md
| `steps` | json | The steps for a stuck tester, in order |
| `roles` | json | The roles the task uses, for example `["student"]` |
| `checkpoint` | string(30) | The checkpoint it starts from, which `qa:reset` restores |
```

**After**

```md
| `steps` | json | The steps for a stuck tester, in order |
| `parts` | json, null | A task that uses several of the tester's accounts: its parts in order, each `{role, text}`. Null for a task with one account |
| `roles` | json | The roles the task uses, for example `["student"]` |
| `checkpoint` | string(30) | The checkpoint it starts from, which `qa:reset` restores |
| `opens_next_day` | boolean, default false | The task waits until the day after the tester finished the one before it, in Manila time |
```

**Before**

```md
| `status` | enum: `open`, `done`, `skipped` | A tester has at most one `open` task |
| `steps_shown_at` | timestamp, null | When the tester first asked for the steps |
```

**After**

```md
| `status` | enum: `open`, `done`, `skipped` | A tester has at most one `open` task |
| `part` | unsignedTinyInteger, default 1 | The part of a task in parts the tester is on |
| `steps_shown_at` | timestamp, null | When the tester first asked for the steps |
```

**Reason:** T-JM-58's two migrations add these columns.

### T-JM-58/4 · `SPEC.md` §2: the test site's term

**Before**

```md
with made-up details: the roles that register do so through the normal form, and `QaSeeder`
makes only the administrator accounts (`spec/data-model.md` §5). A tester's data builds up from
task to task (`docs/qa/TASKS.md`) and is reset only by the owner, with
```

**After**

```md
with made-up details: the roles that register do so through the normal form, and `QaSeeder`
makes only the administrator accounts (`spec/data-model.md` §5). The tasks follow a real term of
about four weeks, day by day, some done in parts by different accounts and some opening only the
next day (`docs/qa/TASKS.md`, written as `docs/qa/WRITING_TASKS.md` says). A tester's data builds
up from task to task and is reset only by the owner, with
```

**Reason:** T-JM-58 makes the task list day by day, with a writing guide.

## T-JM-62 · Role-aware routing, landing pages and sidebars

### T-JM-62/1 · `SPEC.md` §6: each role's landing page instead of the locked roles

**Before**

```md
**Locked roles before their workspace is built.** A professor, administrator or parent who signs
in while their workspace doesn't exist yet sees these messages (F1): "Login verified. The
Professor Workspace is coming soon." for a professor, and "Login verified. This workspace is not
available yet." for the others. The commented-out professor and admin routes in
`frontend/src/app/App.jsx` stay as they are until their workspace's task replaces them.
```

**After**

```md
**Each role's own addresses (T-JM-62).** After signing in, each role lands on its own page: a
student on `/student/dashboard`, a professor on `/professor/classes`, an administrator on `/admin`
and a parent on `/parent`. Each role opens only its own addresses and `/settings`; another role's
address sends them to their own landing page, and a visitor who isn't signed in to the login page,
which brings them back afterwards. A `pending` professor sees only "Your professor account is
waiting for an administrator's approval.", and an account that `mustChangePassword` sees only
the form to choose a new password; both have Log Out (F1).
```

**Reason:** T-JM-62's Done when: a guard per role, each role's landing, the pending and
must-change screens, and the coming-soon messages removed.

### T-JM-62/2 · `spec/features.md` F1: locked roles and the route guard

**Before**

```md
- **Locked roles:** a professor or parent who registers or signs in sees "Professor account
  created. Your workspace is coming soon.", "Parent account created. This workspace is not
  available yet.", "Login verified. The Professor Workspace is coming soon." or "Login verified.
  This workspace is not available yet.", and is signed out again.
- **Route guard:** every route except `/` needs a signed-in student. While the API is asked, the
  page's shape shows; anyone else is sent to `/`, and comes back to the same path and query after
  signing in. A 401 or 419 from any request does the same (`spec/api.md` §4).
- **Files:** `frontend/src/pages/auth/LoginRegister.jsx`, `frontend/src/features/auth/hooks/useAuthForm.js`, `frontend/src/features/auth/lib/accounts.js`, `frontend/src/app/RequireStudent.jsx`, `frontend/src/services/auth.js`, `frontend/src/hooks/useSession.js`
```

**After**

```md
- **Every role signs in** (T-JM-62): after registering or signing in, each role opens its own
  landing page (`SPEC.md` §6), or the address of its own it was sent away from, with its query.
  The coming-soon messages are gone.
- **Route guards:** every route except `/` needs a signed-in account of the route's role:
  `/student/…` a student, `/professor/…` a professor, `/admin…` an administrator, `/parent…` a
  parent, and `/settings` any of them. While the API is asked, the page's shape shows. Anyone not
  signed in is sent to `/`, and comes back to the same path and query after signing in; a 401 or
  419 from any request does the same (`spec/api.md` §4). A signed-in account of another role goes
  to its own landing page.
- **Waiting for approval:** on every address, a `pending` professor sees only "Waiting for
  approval" and "Your professor account is waiting for an administrator's approval.", with
  **Log Out**, and no sidebar.
- **Choose a new password:** on every address, an account that `mustChangePassword` sees only
  "Choose a new password" ("An administrator set a temporary password for your account. Choose a
  new one to continue."), with **Temporary password**, **New password** and **Confirm new
  password**, **Save new password** and **Log Out**. The browser checks them first ("Enter your
  temporary password.", F1's password rules, "Please confirm your password.", "Passwords do not
  match."); the API's "The current password is incorrect." shows under the temporary password.
  Once saved (`PUT /api/user/password`), the account opens as usual.
- **Files:** `frontend/src/pages/auth/LoginRegister.jsx`, `frontend/src/features/auth/hooks/useAuthForm.js`, `frontend/src/features/auth/lib/accounts.js`, `frontend/src/features/auth/components/{PendingApproval,ChooseNewPassword}.jsx`, `frontend/src/app/{RequireRole,RequireStudent}.jsx`, `frontend/src/app/roles.js`, `frontend/src/services/auth.js`, `frontend/src/hooks/useSession.js`
```

**Reason:** as T-JM-62/1.

### T-JM-62/3 · `spec/features.md` F13: each role's sidebar

**Before**

```md
- **Contents:** enrolled subjects by semester, the sandbox button, and a Help popup.
```

**After**

```md
- **Contents:** for a student, enrolled subjects by semester, the sandbox button, and a Help
  popup. Each other role has its own menu (T-JM-62, `frontend/src/components/layout/RoleMenu.jsx`):
  a professor Classes and Grade Rules ("YOUR TEACHING"); an administrator Overview, Professors,
  Requests, Classes, Parent links, Accounts, Subjects and Activity ("ADMINISTRATION"); a parent
  Students ("YOUR STUDENTS"). Settings and Logout are everyone's; Help is the student's.
```

**Reason:** T-JM-62's Done when: each role sees its own sidebar.

### T-JM-62/4 · `spec/features.md` F14: Settings for every role

**Before**

```md
  - Account Actions: "Download account data" saves a JSON file of everything the account owns; "Delete my account" (students and parents, after typing their password) deletes it and signs out; the confirmed Log Out signs out (AUDIT B1, fixed in T-JM-6)
```

**After**

```md
  - Account Actions: "Download account data" saves a JSON file of everything the account owns; "Delete my account" (students and parents, after typing their password) deletes it and signs out, and isn't offered to professors and administrators; the confirmed Log Out signs out (AUDIT B1, fixed in T-JM-6)
- **Every role** (T-JM-62): Settings opens for every role. The Profile badge names the role
  (Student, Professor, Administrator or Parent); the student ID, program and year level, in
  Profile and Account, are a student's only. Back goes to the role's landing page.
```

**Reason:** the role specs' §1: Settings works for every role, and a professor's or parent's
profile has no student number, program or year level.

### T-JM-62/5 · `spec/features.md` F24: the way back for every role

**Before**

```md
- An address that matches no screen shows "This page doesn't exist" and "The link may be wrong, or the page has moved." instead of quietly opening the login page. It offers one way back: **Go to the Dashboard** when a student is signed in, **Go to the login page** otherwise. Like the error screen (F22), it has no sidebar.
```

**After**

```md
- An address that matches no screen shows "This page doesn't exist" and "The link may be wrong, or the page has moved." instead of quietly opening the login page. It offers one way back, to the signed-in user's landing page: **Go to the Dashboard** (a student), **Go to Classes** (a professor), **Go to the Overview** (an administrator) or **Go to Students** (a parent); **Go to the login page** otherwise. Like the error screen (F22), it has no sidebar.
```

**Reason:** every role now signs in (T-JM-62).

### T-JM-62/6 · The role specs' §1: no more "until the workspace is built"

`spec/roles/professor.md` §1, **Before**

```md
- **Once approved** (`active`), the professor sees the professor workspace. Until that workspace is
  built, signing in shows "Login verified. The Professor Workspace is coming soon." (`SPEC.md` §6).
```

**After**

```md
- **Once approved** (`active`), the professor sees the professor workspace, starting at
  `/professor/classes` (`SPEC.md` §6).
```

`spec/roles/admin.md` §1, **Before**

```md
- Until the workspace is built, signing in shows "Login verified. This workspace is not available
  yet." (`SPEC.md` §6).
```

**After**

```md
- Signing in opens the Overview, `/admin` (`SPEC.md` §6).
```

`spec/roles/parent.md` §1, **Before**

```md
- Until the portal is built, signing in shows "Login verified. This workspace is not available
  yet." (`SPEC.md` §6).
```

**After**

```md
- Signing in opens Students, `/parent` (`SPEC.md` §6).
```

**Reason:** the coming-soon messages are removed (T-JM-62).

### T-JM-62/7 · `SPEC.md` §10, D14

**Before**

```md
- **D14 Locked roles:** placeholder code exists (§6).
```

**After**

```md
- **D14 Locked roles:** replaced by each role's own addresses (§6, T-JM-62).
```

**Reason:** the locked roles no longer exist.

## T-JM-63 · Rule settings in the grading engine

### T-JM-63/1 · `spec/grading-rules.md` §4: the rule settings are built

**Before**

```md
**Rule settings for every school level — `[PLANNED]`** (owner decision, 2026-12-01)
```

**After**

```md
**Rule settings for every school level — `[BUILT]`** (owner decision, 2026-12-01; T-JM-63,
`frontend/src/lib/ruleSettings.js`)
```

**Before**

```md
A criterion may also be marked a **course outcome** (`spec/roles/professor.md` §9).
```

**After**

```md
A criterion may also be marked a **course outcome** (`spec/roles/professor.md` §9).

How the engine applies them (T-JM-63):

- **Order:** each task's percentage (lifted by a linear base), each criterion's grade (the mean of
  its tasks, or with component totals Σ score / Σ maximum, lifted once), the weighted term grade
  renormalised over the criteria that have scores (the *initial grade*), then the conversion
  table, then rounding. The final grade is the mean of the term grades, then rounding.
- **Tables** are rows in ascending order, the first starting at 0, each `{min, …}`: a grade takes
  the last row whose `min` it reaches. A conversion table's rows give the term grade (`grade`), a
  grade scale's what is shown beside the grade (`value`, up to 10 characters), and descriptors'
  the status's words (`label`, up to 30 characters).
- **Rounding** is half up (84.5 becomes 85).
- **Empty tasks counted as zero** count a professor's task with no official score as 0 in the
  official grade only. A student's own tasks never do, and the expected grade, the history and the
  sandbox keep treating empty tasks as still to come.
- **Status:** "passing" or "below" comes from the rule's passing grade; its words are the
  descriptor of the grade, when the rule has descriptors, otherwise Passing, Below passing and No
  grades yet. The subjects table shows them, and the grade scale's value in brackets beside each
  grade. The history's passing line is at the rule's passing grade, on Subject Detail and in the
  sandbox; the Dashboard's all-subjects chart keeps 75.
- **The sandbox** solves for the raw percentage needed on the remaining tasks. A linear base and
  component totals keep the plan a straight line in R; with component totals an upcoming task is
  assumed to have the mean maximum of its criterion's tasks (100 when it has none). With a
  conversion table or rounding, it solves for the lowest initial grade the rule turns into the
  target (half a point below a whole target when rounded), and shows the term grade the rule
  gives.
- **The editor's checks**, with the API's words: "Choose a conversion.", "Enter a base from 0 to
  99.", "Add the table's rows, starting from 0.", "Each row starts above the one before it, from 0
  to 100.", "Choose how empty tasks count.", "Choose a rounding.", "Enter a passing grade from 0 to
  100.", "Give each row a value, and start the first row at 0." and "Give each row a word, and
  start the first row at 0."
```

**Reason:** T-JM-63's Done when: the engine applies every setting to the official grade, the
expected grade, the history, the sandbox and the status; a rule without settings grades as
today.

### T-JM-63/2 · `spec/data-model.md` §5: `computation_rules.settings`

**Before**

```md
| `effective_multipliers` | json | `{leafId: fraction}`, checked by the API to match the tree's leaves and add up to 1 |
| `copied_from_rule_id` | foreign key to `computation_rules`, null, set null on delete | Set by Duplicate. Replaces `isCopy` |
```

**After**

```md
| `effective_multipliers` | json | `{leafId: fraction}`, checked by the API to match the tree's leaves and add up to 1 |
| `settings` | json, null | The rule settings (`spec/grading-rules.md` §4): `conversion` (`none`, `linear`, `table`), `conversionBase` (0–99, linear only), `conversionTable` (`[{min, grade}]`, table only), `componentTotals`, `emptyTasks` (`skip`, `zero`), `rounding` (`none`, `whole`), `passingGrade` (0–100), `gradeScale` (`[{min, value}]`), `descriptors` (`[{min, label}]`). Stored with every default filled in; null means today's behaviour. Duplicate copies it (T-JM-63) |
| `copied_from_rule_id` | foreign key to `computation_rules`, null, set null on delete | Set by Duplicate. Replaces `isCopy` |
```

**Before**

```md
- `computation_rules.settings`: json, null: the rule settings (conversion, component totals, empty
  tasks, rounding, passing grade, grade scale, descriptors). Null means today's behaviour
```

**After**

(removed: the column is built, above)

**Reason:** T-JM-63's migration adds the column.

### T-JM-63/3 · `spec/api.md` §5.5: rules take and return their settings

**Before**

```md
| `POST /api/rules` | student, professor | `ruleName`, `tags`, `schools`, `criteria`, `effectiveMultipliers` | 201, the rule, owned by the caller | 422: the rule editor's messages (`spec/grading-rules.md` §4, rule maths); multipliers that don't match the tree's leaves or don't add up to 1 |
```

**After**

```md
| `POST /api/rules` | student, professor | `ruleName`, `tags`, `schools`, `criteria`, `effectiveMultipliers`, and `settings` (optional; an object, or null for none) | 201, the rule, owned by the caller, with its `settings` (every default filled in, or null) | 422: the rule editor's messages (`spec/grading-rules.md` §4, rule maths and rule settings), a setting's under `settings.<name>`; multipliers that don't match the tree's leaves or don't add up to 1 |
```

**Before**

```md
"At least one grade computation rule must exist" no longer applies: the template rules always do.
```

**After**

```md
"At least one grade computation rule must exist" no longer applies: the template rules always do.

Every rule the API returns, here and as an enrolment's `rule` (§5.3), has its `settings`, or null
for today's behaviour (T-JM-63).
```

**Reason:** the editor saves the settings, and the browser computes grades with them.

### T-JM-63/4 · `spec/features.md` F10: the editor's grading settings

**Before**

```md
  - an impact-warning dialog
```

**After**

```md
  - an impact-warning dialog
  - **Grading settings** (T-JM-63): score conversion (None, Linear base with its base, or Table
    with its rows), "Add up each criterion's scores", empty tasks (Not counted or Counted as zero),
    rounding (None or To a whole number), the passing grade, a grade scale and descriptors, each
    table with Add row and a remove button per row. A rule that isn't being edited shows them as a
    summary. Each setting's error shows under it
```

**Reason:** T-JM-63's Done when: the rule editor sets each setting.

## T-JM-64 · Template rules for every school level (partly built)

### T-JM-64/1 · `spec/grading-rules.md` §4: the templates built so far

**Before**

```md
**Template rules for school levels — `[PLANNED]`.** The seeder adds templates, read-only and
duplicated before use (F10):
```

**After**

```md
**Template rules for school levels — `[PARTIAL]`.** The seeder adds templates, read-only and
duplicated before use (F10). Built (T-JM-64, `backend/database/seeders/data/level-templates.json`,
`LevelTemplateSeeder`, which adds only what is missing, so the owner can run it on a database that
already has data): "College, outcomes-based (CO1–CO3)", and "DepEd: English, Filipino, Math,
Science, AP, GMRC/VE (from SY 2027–2028)" with no conversion. Not built yet, waiting for the
official sources: the Master's template (its full 1.0–2.0 scale and the grade where "Passed"
starts), the other DepEd subject groups of Tables 9 and 10, and the adjusted transmutation table
of Annex D for SY 2026–2027.
```

**Before**

```md
- "College, outcomes-based (CO1–CO3)": each course outcome 30% TLA and 70% AT, the outcomes
  averaged for 70%, the exam 30%; linear base 40; empty tasks counted as zero
```

**After**

```md
- "College, outcomes-based (CO1–CO3)" `[BUILT]`: each course outcome 30% TLA and 70% AT, the
  outcomes averaged for 70% (33.33%, 33.33% and 33.34%), the exam 30%; linear base 40; empty tasks
  counted as zero
```

**Reason:** T-JM-64 built what the spec states in full; the rest needs sources the run couldn't
read (Annex D isn't on DepEd's site in a readable copy, and secondary copies disagree).

### T-JM-64/2 · `spec/data-model.md` §5, Seed data

**Before**

```md
- the rule `Standard IT Rule (70/30)` as a template (no owner), and a copy owned by the professor
```

**After**

```md
- the rule `Standard IT Rule (70/30)` as a template (no owner), and a copy owned by the professor
- the template rules for school levels (`spec/grading-rules.md` §4), from
  `backend/database/seeders/data/level-templates.json` (`LevelTemplateSeeder`, T-JM-64)
```

**Reason:** the demo data now has the level templates.

## T-JM-65 · Professor: classes

### T-JM-65/1 · `spec/roles/professor.md` §2: the classes are built

**Before**

```md
## 2. Classes (`/professor/classes`)

A class is one section of one subject in one semester, taught by the professor.
```

**After**

```md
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
```

**Reason:** T-JM-65's Done when, with the screens' words drafted before they were built.

### T-JM-65/2 · `spec/roles/professor.md` §3: the class code

**Before**

```md
- **Join code:** 8 letters and digits, without look-alike characters such as 0 and O, shown with
  a copy button. "New code" makes another and stops the old one working. "Turn off" stops anyone
  joining until a new code is made.
```

**After**

```md
- **Join code** `[BUILT]` (T-JM-65): on the Students tab, a "Class code" card ("Students join
  this class with this code, from Add subject."): 8 letters and digits, without look-alike
  characters such as 0 and O, with **Copy** ("Code copied."). **New code** makes another and stops
  the old one working. **Turn off** stops anyone joining until a new code is made ("Joining is
  off. Make a new code to let students join again.").
```

**Reason:** as built.

### T-JM-65/3 · `spec/api.md` §5.6: the class endpoints are built

**Before**

```md
### 5.6 Classes, tasks and official scores (professor)
```

**After**

```md
### 5.6 Classes, tasks and official scores (professor)

The classes and their join codes are built (T-JM-65). A class is `{id, subjectCode, subjectName,
programSection, semester, academicYear, units, status, joinCode, studentCount, rule,
updatedAt}`; `rule` is the whole rule (§5.5). `POST /api/classes/{id}/join-code` answers the
class with its new code. The 422 messages are `spec/roles/professor.md` §2's; a `PATCH` whose
`updatedAt` is out of date answers 409 with `message` "This class was changed since you opened
it." and `current`, the class now. Another professor's class is a 404 on every route.
```

**Reason:** what the built endpoints answer.

### T-JM-65/4 · `spec/roles/professor.md` §13: the class page's tabs so far

**Before**

```md
| `/professor/classes/:classId` | One class: Students, Scores and Class settings tabs |
```

**After**

```md
| `/professor/classes/:classId` | One class: Students, Scores and Class settings tabs (`?tab=students`, `scores`, `settings`) |
```

**Reason:** the tabs are addressable.

## T-JM-66 · Professor: roster and missing tasks

### T-JM-66/1 · `spec/roles/professor.md` §3: the roster is built

**Before**

```md
## 3. Students (`/professor/classes/:classId`, Students tab)
```

**After**

```md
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
```

**Reason:** T-JM-66's Done when, with its wording drafted before it was built.

### T-JM-66/2 · `spec/api.md` §5.6: the roster endpoints are built

**Before**

```md
| `GET /api/classes/{id}/students` | its professor | — | the roster: each student's name, email and section, and their official scores (the enrolment shape in §5.3, official fields only). The browser works out each student's missing tasks from it (`spec/roles/professor.md` §3) | — |
```

**After**

```md
| `GET /api/classes/{id}/students` | its professor | — | the roster, by name: each `{id (the enrolment), studentId, name, email, programSection, grades}`, where `grades` has the class's tasks in the enrolment shape of §5.3 with official fields only (`officialScore`, `officialScoredAt`, and `scoreUpdatedAt` for the grid's saves), never a self-reported score, a custom task, a target or a plan. The browser works out each student's missing tasks from it (`spec/roles/professor.md` §3) | 404 for another professor's class |
```

**Before**

```md
| `POST /api/classes/{id}/students` | its professor | `email` | 201, the enrolment | 404: "No student account uses this email."; 409: "This student is already in this class." or "This student added this subject themselves. Ask them to join with the class code, so they can link it." |
```

**After**

```md
| `POST /api/classes/{id}/students` | its professor | `email` (any case) | 201, the student's roster entry (above), with a target of 90 | 404: "No student account uses this email." (also for an email of another role); 409: "This student is already in this class." or "This student added this subject themselves. Ask them to join with the class code, so they can link it."; 422: "Enter the student's email." or "Enter a valid email address." |
```

**Reason:** what the built endpoints take and answer.

### T-JM-66/3 · `spec/api.md` §6: the API's own words for a 404 or 409

**Before**

```md
- **Messages** come from one helper in `frontend/src/services/` (T-JM-6), which turns the statuses
  in §4 into their wording, so every screen words the same error the same way.
```

**After**

```md
- **Messages** come from one helper in `frontend/src/services/` (T-JM-6), which turns the statuses
  in §4 into their wording, so every screen words the same error the same way. It also keeps the
  API's own message (never a 500's), for a form whose 404 or 409 can mean more than one thing,
  such as adding a student by email (T-JM-66).
```

**Reason:** `frontend/src/services/apiErrors.js` gained `apiMessage`.
