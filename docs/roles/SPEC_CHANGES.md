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

## T-JM-67 · Professor: tasks, official scores and the spreadsheet-like grid

### T-JM-67/1 · `spec/roles/professor.md` §5: tasks and official scores are built

**Before**

```md
## 5. Tasks and official scores (`/professor/classes/:classId`, Scores tab)
```

**After**

```md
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
```

**Before**

```md
- "Save" sends the changed cells together, and they're saved all together or not at all. If a cell
  is refused, nothing is saved: each refused cell shows its message, and the rest keep what was
  typed, so the professor fixes the cell and saves again.
```

**After**

```md
- "Save &lt;criterion&gt; scores" sends the changed cells together, and they're saved all together
  or not at all ("Scores saved."; "Nothing to save." when nothing changed). If a cell is refused,
  nothing is saved: each refused cell shows its message ("Enter a score between 0 and
  &lt;max&gt;.", checked in the browser first), the rest keep what was typed, and the grid says
  "Fix the marked cells, then save again. Nothing was saved." A changed maximum is saved first;
  if the API refuses it ("Some scores are higher than this maximum.", which also counts the
  students' own scores the professor can't see), nothing else is saved.
```

**Before**

```md
- **History** (owner decision, CP3, 2026-11-29): every change to a saved official score is recorded with the old
  and new score, who made it, when, and the reason if the professor gives one (optional, up to 200
  characters, typed in the grid before saving). A cell with changes shows a small "Changed" mark;
  pressing it lists the changes. The student sees the same list for their own scores on Subject
  Detail. Entering a first score isn't a change.
```

**After**

```md
- **History** (owner decision, CP3, 2026-11-29): every change to a saved official score is recorded with the old
  and new score, who made it, when, and the reason if the professor gives one (optional, up to 200
  characters, in "Reason for changing saved scores (optional)" under the grid, which applies to
  every changed cell of that save: "Your students see it with each change to a score they already
  had."). A cell with changes shows a small "Changed" mark; pressing it lists the changes ("Changes
  to &lt;task&gt; for &lt;student&gt;", newest first: "&lt;old&gt; → &lt;new or no score&gt;, by
  &lt;who&gt; on &lt;when&gt;: &lt;reason&gt;"). The student sees the same list for their own
  scores on Subject Detail. Entering a first score isn't a change.
```

**Before**

```md
- **Someone else changed it:** if one of the scores was saved elsewhere after this grid loaded
  (another tab), nothing is saved, and that cell shows "This was changed since you opened it" with
  the newer value (`spec/api.md`, 409).
```

**After**

```md
- **Someone else changed it:** if one of the scores was saved elsewhere after this grid loaded
  (another tab), nothing is saved, and that cell shows "This was changed since you opened it" with
  the newer value, while the other cells keep what was typed; the grid says "Some scores were
  changed elsewhere. Nothing was saved; check them and save again." (`spec/api.md`, 409).
```

**Reason:** T-JM-67's Done when, with the wording drafted before it was built.

### T-JM-67/2 · `spec/roles/professor.md` §11: the grid and the summary are built

**Before**

```md
## 11. The grid and the class summary — `[PLANNED]`
```

**After**

```md
## 11. The grid and the class summary — `[BUILT]` (T-JM-67)
```

**Before**

```md
- Under the grid, a **summary row** for the term and for the final grade: the number of students
  passed, failed, and the pass rate.
```

**After**

```md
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

**Reason:** as built.

### T-JM-67/3 · `spec/api.md` §5.6: tasks and official scores are built

**Before**

```md
| `PUT /api/classes/{id}/official-scores` | its professor | `entries`: up to 500 of `{taskId, enrolmentId, officialScore, updatedAt, reason}`, where `officialScore` is digits as text or null and `reason` is optional (up to 200 characters) | 200, the saved scores. All entries are saved in one transaction, or none, and each change to a saved score writes a `score_changes` row in the same transaction (`spec/roles/professor.md` §5) | 409 with each changed entry's current score; 422 with `errors["entries.3.officialScore"]` |
```

**After**

```md
| `PUT /api/classes/{id}/official-scores` | its professor | `entries`: up to 500 of `{taskId, enrolmentId, officialScore, updatedAt, reason}`, where `officialScore` is digits as text or null, `updatedAt` is the score's as loaded (the roster's `scoreUpdatedAt`, null for none) and `reason` is optional (up to 200 characters) | 200, the saved cells, each `{taskId, enrolmentId, officialScore, updatedAt}`. All entries are saved in one transaction, or none, and each change to a saved score writes a `score_changes` row in the same transaction (`spec/roles/professor.md` §5) | 409 with `current`, each changed entry's cell as it is now; 422 with `errors["entries.3.officialScore"]`: "Enter a score between 0 and &lt;max&gt;." or "This score is not in this class." |
```

**Before**

```md
| `GET /api/classes/{id}/score-changes` | its professor | `taskId`, `enrolmentId` (optional filters) | the history of the class's official score changes: task, student, old and new score, who, when, reason | — |
```

**After**

```md
| `GET /api/classes/{id}/score-changes` | its professor | `taskId`, `enrolmentId` (optional filters) | the history of the class's official score changes, newest first: `taskId`, `taskTitle`, `enrolmentId`, `studentName`, `oldScore`, `newScore`, `changedBy`, `changedAt`, `reason` | 404 for another professor's class |
```

**Insert** after the §5.6 table (with T-JM-65/3's note):

```md
Tasks are built (T-JM-67): `GET /api/classes/{id}` includes the class's `tasks`, each `{id, term,
criterionKey, sequenceNumber, title, description, maxScore, updatedAt}`; `POST
/api/classes/{id}/tasks` numbers the task next in its term and criterion; the task form's 422
messages are `spec/roles/professor.md` §5's; a `PATCH /api/tasks/{id}` with an old `updatedAt`
answers 409 with `current`. A student's own task is a 404 to these routes.
```

**Reason:** what the built endpoints take and answer.

### T-JM-67/4 · `spec/features.md` F6: official scores can be entered

**Before**

```md
- **Missing:** nobody can enter an official score in the app yet. Official scores come only from the API's seed data until the professor workspace exists.
- **Planned:** the professor enters official scores for their subjects (§6).
```

**After**

```md
- **Official scores** are entered by the class's professor in the grid (`spec/roles/professor.md`
  §5, T-JM-67); the student sees each one at once, locked.
```

**Reason:** the professor's grid is built.

## T-JM-68 · Professor: class settings and course outcomes

### T-JM-68/1 · `spec/roles/professor.md` §8: class settings are built

**Before**

```md
## 8. Class settings — `[PLANNED]`
```

**After**

```md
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
```

**Reason:** T-JM-68's Done when, with its wording drafted before it was built.

### T-JM-68/2 · `spec/roles/professor.md` §9: course outcomes are built

**Before**

```md
## 9. Course outcomes — `[PLANNED]`
```

**After**

```md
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
```

**Reason:** as built.

### T-JM-68/3 · `spec/data-model.md` §5: the class's settings

**Before**

```md
| `units` | unsignedTinyInteger, default 3 | 1 to 10 |
```

**After**

```md
| `units` | unsignedTinyInteger, default 3 | 1 to 10 |
| `grading_periods` | string(30), default `prelim-midterm-finals` | `prelim-midterm-finals`, `whole-course` or `three-terms` (`spec/roles/professor.md` §8, T-JM-68) |
| `school_level` | string(20), null | `college`, `senior-high`, `junior-high` or `elementary`; only suggests templates |
| `course_outcomes` | json, null | The class's course outcomes, each `{criterionKey, label, passingMark, target}` (`spec/roles/professor.md` §9); null for none |
```

**Before**

```md
- `computation_rules.criteria`: a leaf may carry `isOutcome`, its passing mark and its target
- `school_classes.grading_periods` and `school_classes.school_level`; the attendance settings
```

**After**

```md
- the attendance settings
```

**Reason:** T-JM-68's migration; outcomes are stored on the class, not the rule, so classes that
share a rule can have their own.

### T-JM-68/4 · `spec/api.md` §5.6 and §5.3: the class's settings

**Before**

```md
| `POST /api/classes` | professor | `subjectCode`, `subjectName`, `programSection`, `semester`, `academicYear`, `units`, `computationRuleId` | 201, the class with its join code | 422: a rule that isn't the professor's; `units` 1–10 |
```

**After**

```md
| `POST /api/classes` | professor | `subjectCode`, `subjectName`, `programSection`, `semester`, `academicYear`, `units`, `computationRuleId`, and optionally `gradingPeriods`, `schoolLevel`, `courseOutcomes` | 201, the class with its join code, `gradingPeriods`, `schoolLevel`, `courseOutcomes` and `officialScoreCount` | 422: a rule that isn't the professor's; `units` 1–10; `spec/roles/professor.md` §8–§9's messages |
```

`spec/api.md` §5.3, **Before**

```md
| `GET /api/enrolments` | student | `semester`, `academicYear` (default: the current ones) | the student's enrolments, each as a full record in the shape `frontend/src/lib/` reads today (`grades.{term}.{criterionKey}` holds the task list, each task with its `officialScore` and `studentReportedScore`; `targetGradeSandbox` holds the targets and term plans) with its class (subject code and name, professor, section, semester, units, status), rule and verification request | — |
```

**After**

```md
| `GET /api/enrolments` | student | `semester`, `academicYear` (default: the current ones) | the student's enrolments, each as a full record in the shape `frontend/src/lib/` reads today (`grades.{term}.{criterionKey}` holds the task list, each task with its `officialScore` and `studentReportedScore`; `targetGradeSandbox` holds the targets and term plans) with its class (subject code and name, professor, section, semester, units, grading periods, status), rule and verification request | — |
```

**Reason:** what the API takes and answers.

## T-JM-69 · Professor: attendance

### T-JM-69/1 · `spec/roles/professor.md` §10: attendance is built

**Before**

```md
## 10. Attendance — `[PLANNED]` (can be turned off per class)
```

**After**

```md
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
```

**Reason:** T-JM-69's Done when, with the wording drafted before it was built.

### T-JM-69/2 · `spec/data-model.md` §5: attendance's columns and tables

**Before**

```md
- the attendance settings
- `class_sessions` (a class's dates) and `attendance_marks` (a student's present, late or absent
  for one session)
```

**After**

(removed: the column and tables are built, below)

**Insert** after the `course_outcomes` row of `school_classes`:

```md
| `attendance` | json, null | The attendance settings, `{absentWeight, lateWeight, consultAfter, dropAfter}`; null when the class doesn't take attendance (`spec/roles/professor.md` §10, T-JM-69) |
```

**Insert** after the `score_changes` table:

```md
**`class_sessions`** (a class's sessions for attendance; `spec/roles/professor.md` §10)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key to `school_classes`, cascade on delete | |
| `held_on` | date | Unique per class |
| timestamps | | |

**`attendance_marks`** (a student's mark for one session)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `class_session_id` | foreign key to `class_sessions`, cascade on delete | |
| `enrolment_id` | foreign key to `enrolments`, cascade on delete | |
| `status` | enum: `present`, `late`, `absent` | No row: not marked |
| timestamps | | |

Unique on (`class_session_id`, `enrolment_id`). Attendance never changes a grade.
```

**Reason:** T-JM-69's migrations.

### T-JM-69/3 · `spec/api.md` §5.6 and §5.4: the attendance endpoints

**Insert** at the end of §5.6's table:

```md
| `GET /api/classes/{id}/attendance` | its professor | — | the sessions, oldest first, each `{id, heldOn, marks: {enrolmentId: status}}` | 404 |
| `POST /api/classes/{id}/sessions` | its professor | `heldOn` (`YYYY-MM-DD`) | 201, the session | 422: "Choose the date of the session.", "This class already has a session on that date." or "Turn attendance on in Class settings first." |
| `DELETE /api/class-sessions/{id}` | its class's professor | — | 204, with its marks | 404 |
| `PUT /api/class-sessions/{id}/marks` | its class's professor | `marks`: up to 500 of `{enrolmentId, status}`, `status` `present`, `late`, `absent` or null to clear | the session, all marks saved in one transaction | 422: "This student is not in this class.", "Choose present, late or absent." |
```

**Insert** at the end of §5.4's table:

```md
| `GET /api/enrolments/{id}/attendance` | its student | — | `{settings, sessions: [{heldOn, status}]}`; `settings` null and no sessions when the class doesn't take attendance (T-JM-69) | 404 |
```

**Before** (§5.6)

```md
| `PATCH /api/classes/{id}` | its professor | any of the fields above, and `updatedAt` | the class | 409; 422 |
```

**After**

```md
| `PATCH /api/classes/{id}` | its professor | any of the fields above, `attendance` (the settings, or null to turn it off), and `updatedAt` | the class, with `attendance` | 409; 422 |
```

**Reason:** what the built endpoints take and answer. The session routes are `/api/class-sessions`
because `/api/sessions` is Settings' sign-in sessions.

## T-JM-70 · Professor: rule pages and the impact warning

### T-JM-70/1 · `spec/roles/professor.md` §4: the professor's rule pages are built

**Before**

```md
## 4. Rules
```

**After**

```md
## 4. Rules — `[BUILT]` (T-JM-70)
```

**Before**

```md
- The impact warning lists the professor's classes that use the rule and the number of students
  in each.
```

**After**

```md
- The impact warning lists the professor's classes that use the rule and the number of students
  in each: "Update this rule for every class?" ("This rule is used by &lt;n&gt; of your classes.
  Updating it recalculates their students' grades using the new rule:"), each class with "&lt;n&gt;
  students", then **Save as new rule** or **Update anyway**. The same pages serve students and
  professors; a professor's links, new rules and copies stay under `/professor/rules`, and the
  pages read no student data for a professor.
```

**Reason:** T-JM-70's Done when, with its wording drafted before it was built.

### T-JM-70/2 · `spec/api.md` §5.5: a rule's usage counts each class's students

**Before**

```md
| `GET /api/rules` | student, professor | — | the rules the user can use: their own, the templates, and (for a student) their classes' rules. Each has `isTemplate`, `canEdit` and its usage (the user's classes that use it) | — |
```

**After**

```md
| `GET /api/rules` | student, professor | — | the rules the user can use: their own, the templates, and (for a student) their classes' rules. Each has `isTemplate`, `canEdit` and its usage (the user's classes that use it, each `{classId, subjectCode, subjectName, programSection, studentCount}`) | — |
```

**Reason:** the professor's impact warning names each class's students.

### T-JM-70/3 · `spec/features.md` F10: the rule pages for professors

**Before**

```md
- **Who writes rules:** the student creates and edits them. The effective multipliers are applied automatically (§4).
```

**After**

```md
- **Who writes rules:** the student creates and edits them, and so does a professor, on the same pages at `/professor/rules` (`spec/roles/professor.md` §4, T-JM-70). The effective multipliers are applied automatically (§4).
```

**Reason:** the pages are shared.

## T-JM-71 · Administrator: overview, professor approvals and the activity-log record

### T-JM-71/1 · `spec/roles/admin.md` §2 and §3: the overview and the approvals are built

**Before**

```md
## 2. Overview (`/admin`)

Counts with links: professor accounts waiting for approval, verification requests waiting,
parent link requests waiting, and accounts by role.

## 3. Professor approvals (`/admin/professors`)

- A list of professor accounts with status `pending`: name, email and the date they registered.
- **Approve** makes the account `active`. **Reject** deactivates it, so signing in shows the
  deactivated-account message: "This account is deactivated. Contact your school's administrator."
  (`spec/api.md` §5.1).
```

**After**

```md
## 2. Overview (`/admin`) — `[BUILT]` (T-JM-71)

Counts with links: professor accounts waiting for approval, verification requests waiting,
parent link requests waiting, and accounts by role.

- "Waiting for you": each count links to its page (`/admin/professors`, `/admin/requests`,
  `/admin/parent-links`). "Accounts by role": a count per role, each linking to
  `/admin/accounts?role=<role>`.
- The sidebar's Professors, Requests and Parent links entries show the same waiting counts while
  they are above zero (hidden while the sidebar is minimised).

## 3. Professor approvals (`/admin/professors`) — `[BUILT]` (T-JM-71)

- A list of professor accounts with status `pending`, newest first, 25 to a page (`?page=`): name,
  email and the date they registered (Manila's day). With none, "No professors waiting" ("New
  professor accounts wait here for your approval.").
- **Approve** makes the account `active` at once: "&lt;name&gt; can now use the professor
  workspace." **Reject** first asks "Reject &lt;name&gt;?" (**Keep waiting** or **Reject
  account**), then deactivates the account and signs out its sessions, so signing in shows the
  deactivated-account message: "This account is deactivated. Contact your school's administrator."
  (`spec/api.md` §5.1).
- An account another administrator already decided answers "This account is not a professor
  waiting for approval." Each decision is in the activity log (§9).
```

**Reason:** T-JM-71's Done when, with the wording it was built with.

### T-JM-71/2 · `spec/roles/admin.md` §9: the activity log's writer

**Before**

```md
- Nobody can change or delete an entry from the app. Entries are deleted automatically two years
  after they were made. A temporary password is never written to the log, only that one was set.
```

**After**

```md
- Nobody can change or delete an entry from the app. Entries are deleted automatically two years
  after they were made. A temporary password is never written to the log, only that one was set.
- Each action writes its entry in the same transaction as the change, through one writer
  (`App\Support\AuditTrail`, T-JM-71): the administrator, the action (for example
  `professor.approved`, `professor.rejected`), the record (its kind in snake case, such as `user`,
  and its id) and a summary such as "Approved the professor account of &lt;name&gt;
  (&lt;email&gt;)." The list itself is T-JM-75.
```

**Reason:** every later admin task uses the same writer.

### T-JM-71/3 · `spec/api.md` §5.8: the summary's fields, and rejecting signs out

**Before**

```md
| `GET /api/admin/summary` | — | waiting professors, waiting verification requests, waiting parent link requests, accounts by role | — |
| `GET /api/admin/users` | `role`, `status`, `search`, `page` | accounts: name, email, role, status, registered; a student's section | — |
```

```md
| `POST /api/admin/users/{id}/reject` | — | the professor, now `deactivated` | 409 as above |
```

**After**

```md
| `GET /api/admin/summary` | — | `waitingProfessors`, `waitingRequests`, `waitingParentLinks`, and `accountsByRole` (a count for each role) | — |
| `GET /api/admin/users` | `role`, `status`, `search` (name or email), `page` | accounts, newest first: `id`, `name`, `email`, `role`, `status`, `registeredAt`; a student's `programSection` | — |
```

```md
| `POST /api/admin/users/{id}/reject` | — | the professor, now `deactivated`; its sessions are signed out | 409 as above |
```

**Reason:** the fields as built (T-JM-71); a rejected account must not stay signed in.

## T-JM-72 · Administrator: verification requests

### T-JM-72/1 · `spec/roles/admin.md` §5: the requests page is built

**Before**

```md
## 5. Verification requests (`/admin/requests`)

A request is made each time a student adds a subject themselves (F4). The list shows the waiting
ones first, 25 to a page: the student, the subject code and name, the section, the professor name
the student typed, and the date.
```

**After**

```md
## 5. Verification requests (`/admin/requests`) — `[BUILT]` (T-JM-72)

A request is made each time a student adds a subject themselves (F4). The list shows the waiting
ones first, 25 to a page: the student, the subject code and name, the section, the professor name
the student typed, and the date.

- **The page:** "Requests", with **Show** ("All, waiting ones first", Waiting, Link proposed,
  Linked, Not verified; `?status=` and `?page=` in the address). Each request shows its status in
  the student's words. A waiting one has **Link to a class** and **Reject**; a decided one shows
  the proposed class or the note, and who decided it and when. With none, "No requests".
- **Link to a class** opens "Link to a professor's class": a search of the professors' classes
  (the subject code to start with; a code, section or professor), each result with its code,
  section, professor, name and student count, one to choose, then **Propose link** ("Choose a
  class." if none is chosen). With no match: "No professor's class matches "&lt;search&gt;". A
  request whose class isn't in CompUGrade yet stays waiting." A class the student is already in
  is refused: "This student is already in that class."
- **Reject** opens "Reject &lt;code&gt;?" with **Note for the student** (required, "Write a note
  for the student."; up to 200 characters, counted under it), then **Reject request**.
- A request another administrator already decided answers "This request is no longer waiting for
  a decision."
```

**Reason:** T-JM-72's Done when, with the wording it was built with.

### T-JM-72/2 · `spec/api.md` §5.8: the requests' and classes' fields and messages

**Before**

```md
| `GET /api/admin/verification-requests` | `status`, `page` | requests, waiting ones first | — |
| `POST /api/admin/verification-requests/{id}/propose-link` | `classId` (a professor's class) | the request, now `link_proposed` | 409; 422 if the class isn't a professor's |
| `POST /api/admin/verification-requests/{id}/reject` | `note` (up to 200 characters) | the request; the class becomes `rejected` (still usable) | 409 |
| `GET /api/admin/classes` | `search`, `semester`, `kind` (`professor` or `student`), `page` | classes, with their student counts; professors' classes are the ones to pick for a link | — |
```

**After**

```md
| `GET /api/admin/verification-requests` | `status`, `page` | requests, waiting ones first, then the newest: `id`, `status`, `student` (`id`, `name`, `email`), `subjectCode`, `subjectName`, `programSection`, `professorName` (as typed), `requestedAt`, `note`, `proposedClass` (as in `classes`), `decidedBy` (a name), `decidedAt` | — |
| `POST /api/admin/verification-requests/{id}/propose-link` | `classId` (a professor's class) | the request, now `link_proposed` | 409: "This request is no longer waiting for a decision."; 422: "Choose a class a professor teaches." or "This student is already in that class." |
| `POST /api/admin/verification-requests/{id}/reject` | `note` (required, up to 200 characters) | the request; the class becomes `rejected` (still usable) | 409 as above; 422: "Write a note for the student." or "Keep the note to 200 characters or fewer." |
| `GET /api/admin/classes` | `search` (subject code or name, section, professor), `semester`, `kind` (`professor` or `student`), `page` | classes, newest first, with their student counts: `id`, `subjectCode`, `subjectName`, `programSection`, `semester`, `academicYear`, `professorName`, `kind`, `status`, `studentCount`; professors' classes are the ones to pick for a link | — |
```

**Reason:** the fields and messages as built (T-JM-72); `GET /api/admin/classes` was built here for the link's search, and T-JM-74 adds its page.

### T-JM-72/3 · `spec/features.md` F3: the statuses come from an administrator's decision

**Before**

```md
  rejected, from each enrolment's `verificationRequest` (`spec/roles/admin.md` §5); linked
```

**After**

```md
  rejected (by an administrator's link or rejection, T-JM-72), from each enrolment's `verificationRequest` (`spec/roles/admin.md` §5); linked
```

**Reason:** the statuses the student's card already showed now come from a real decision.

## T-JM-73 · Administrator: accounts

### T-JM-73/1 · `spec/roles/admin.md` §4: the accounts pages are built

**Before**

```md
## 4. Accounts (`/admin/accounts`)

- A list of every account, 25 to a page, with search (name or email) and filters (role, status).
```

**After**

```md
## 4. Accounts (`/admin/accounts`) — `[BUILT]` (T-JM-73)

- A list of every account, 25 to a page, with search (name or email) and filters (role, status).
- **The list:** "Accounts", newest first, with **Name or email** and **Search**, **Role** ("Every
  role", Student, Professor, Administrator, Parent) and **Status** ("Every status", Active,
  Waiting for approval, Deactivated), all in the address (`?search=`, `?role=`, `?status=`,
  `?page=`). Each account is a row opening its page: name, email, role, a student's section and
  the registration date, with a badge unless it is active. With none, "No accounts match" ("Try
  another name or email, or clear the filters.").
- **One account** (`/admin/accounts/:userId`): email, role, status, registration date and a
  student's section; "They must choose a new password when they next sign in." while that is so;
  **Deactivate** or **Reactivate** (not on your own account) and **Temporary password**; and for a
  student or a parent, **Parent links**: the person at the other end (opening their account), the
  relationship, the date and the status ("Waiting for the student", "Waiting for approval",
  "Approved", "Rejected"), or "No parent links." A professor waiting for approval has neither
  action, only a link to Professors. An account that doesn't exist: "This account isn't
  available".
- **Deactivate** asks "Deactivate &lt;name&gt;?" ("They are signed out everywhere, and signing in
  says the account is deactivated."); **Reactivate** asks "Reactivate &lt;name&gt;?" ("They can
  sign in again with their password.").
- **Temporary password** and **New administrator** show the password as typed, so the
  administrator can pass it on; it is checked by the API with F1's rules and messages.
```

**Reason:** T-JM-73's Done when, with the wording it was built with.

### T-JM-73/2 · `spec/api.md` §5.8: the accounts' fields and messages

**Before**

```md
| `GET /api/admin/users/{id}` | — | one account, with its parent links | 404 |
| `POST /api/admin/users` | `name`, `email`, `temporaryPassword` | 201, a new administrator who must change the password | 422 |
| `PATCH /api/admin/users/{id}` | `status` (`active` or `deactivated`) | the account. Deactivating signs out its sessions | 422: "You can't deactivate your own account." or "At least one administrator must stay active." |
```

**After**

```md
| `GET /api/admin/users/{id}` | — | one account, as in the list plus `mustChangePassword`, with its `parentLinks` (as a student or as a parent): `id`, `relationship`, `status`, `otherId`, `otherName`, `otherEmail`, `createdAt` | 404 |
| `POST /api/admin/users` | `name`, `email`, `temporaryPassword` | 201, a new administrator who must change the password | 422: F1's name, email and password messages; "An account already uses this email." |
| `PATCH /api/admin/users/{id}` | `status` (`active` or `deactivated`) | the account. Deactivating signs out its sessions | 422: "You can't deactivate your own account.", "At least one administrator must stay active." or, for a professor waiting for approval, "This professor is waiting for approval. Approve or reject them first." |
```

**Reason:** the fields and messages as built (T-JM-73); a pending professor is decided only through approvals (§3), so the activity log says which it was.

### T-JM-73/3 · `spec/roles/admin.md` §9: the account actions' log entries

**Before**

```md
- Each action writes its entry in the same transaction as the change, through one writer
```

**After**

```md
- The account actions' entries (T-JM-73): `user.deactivated`, `user.reactivated`,
  `user.temporary_password` ("Set a temporary password for &lt;name&gt; (&lt;email&gt;).") and
  `user.created` for a new administrator.
- Each action writes its entry in the same transaction as the change, through one writer
```

**Reason:** the action names as built. This edit goes after T-JM-71/2, which adds the "Each action writes its entry" bullet.

## T-JM-74 · Administrator: classes and subjects

### T-JM-74/1 · `spec/roles/admin.md` §6 and §7: the classes and subjects pages are built

**Before**

```md
## 6. Classes (`/admin/classes`)

- Every class in CompUGrade, 25 to a page, with search (subject code, section or professor) and
  filters (semester, professor's or student-made).
- **A class** (`/admin/classes/:classId`) shows its subject, section, semester, professor and rule,
  and its roster: each enrolled student's name, email and program section. No scores or grades
  (owner decision, CP3, 2026-11-29).

## 7. Subjects (`/admin/subjects`)

- The catalogue of subject codes and names, with search.
- **Edit** fixes a code or a name (for example a typo). The change shows on every class of that
  subject. Two subjects can't end up with the same code and name.
```

**After**

```md
## 6. Classes (`/admin/classes`) — `[BUILT]` (T-JM-74)

- Every class in CompUGrade, 25 to a page, with search (subject code, section or professor) and
  filters (semester, professor's or student-made).
- **The list:** "Classes", newest first, with **Code, section or professor** and **Search**,
  **Semester** ("Every semester" or one) and **Kind** ("Every class", Professors', Student-made),
  all in the address (`?search=`, `?semester=`, `?kind=`, `?page=`). Each class is a row opening
  its page: code, section and professor, the subject name, semester and student count, and
  "Student-made" for a student's own. With none, "No classes match".
- **A class** (`/admin/classes/:classId`) shows its subject, section, semester, professor and rule,
  and its roster: each enrolled student's name, email and program section. No scores or grades
  (owner decision, CP3, 2026-11-29). A student-made class's professor is marked "(typed by the
  student)"; each student opens their account (§4). The roster is "Students (&lt;n&gt;)", or "No
  students in this class."; a class that doesn't exist: "This class isn't available".

## 7. Subjects (`/admin/subjects`) — `[BUILT]` (T-JM-74)

- The catalogue of subject codes and names, with search.
- **Edit** fixes a code or a name (for example a typo). The change shows on every class of that
  subject. Two subjects can't end up with the same code and name.
- **The page:** "Subjects", by code then name, 25 to a page, with **Code or name** and **Search**
  (`?search=`, `?page=`). Each subject shows how many classes use it, and **Edit** opens "Edit
  &lt;code&gt;" ("The change shows on all &lt;n&gt; of its classes."): **Subject code** (saved in
  capitals) and **Subject name**, then **Save subject** ("Saved &lt;code&gt; &lt;name&gt;."). Names
  are compared ignoring case, as Add subject and New class match them. Each edit is in the
  activity log as `subject.updated` ("Changed the subject &lt;before&gt; to &lt;after&gt;.").
```

**Reason:** T-JM-74's Done when, with the wording it was built with.

### T-JM-74/2 · `spec/api.md` §5.8: one class's and the subjects' fields

**Before**

```md
| `GET /api/admin/classes/{id}` | — | the class, and its roster: each student's name, email and section. No scores or grades | 404 |
| `GET /api/admin/subjects` | `search`, `page` | the subject catalogue | — |
| `PATCH /api/admin/subjects/{id}` | `subjectCode`, `subjectName` | the subject | 422: "A subject with this code and name already exists." |
```

**After**

```md
| `GET /api/admin/classes/{id}` | — | the class as in the list, with `ruleName` and its `roster`: each student's `id`, `name`, `email` and `programSection`. No scores or grades | 404 |
| `GET /api/admin/subjects` | `search` (code or name), `page` | the subject catalogue, by code then name: `id`, `subjectCode`, `subjectName`, `classCount` | — |
| `PATCH /api/admin/subjects/{id}` | `subjectCode` (saved in capitals, up to 20 characters), `subjectName` (up to 100) | the subject | 422: "A subject with this code and name already exists.", "Enter the subject code.", "Enter the subject name." |
```

**Reason:** the fields and messages as built (T-JM-74).

## T-JM-75 · Administrator: parent links and the activity log

### T-JM-75/1 · `spec/roles/admin.md` §8: the parent link pages are built

**Before**

```md
## 8. Parent links (`/admin/parent-links`)
```

**After**

```md
## 8. Parent links (`/admin/parent-links`) — `[BUILT]` (T-JM-75)
```

and, after the section's last bullet ("…The student and the parent each see that it's gone."), add:

```md
- **The page:** "Parent links" ("Check each request against the school's guardian record before
  you approve it."), with **Show** ("All, waiting ones first", Waiting for approval, Approved,
  Rejected; `?status=` and `?page=`). Each request: "&lt;parent&gt;, &lt;relationship&gt;", the
  parent's email, "asked &lt;date&gt; with a link code / the guardian details / the student's name
  and number", and "For &lt;student&gt; · &lt;number&gt; · &lt;section&gt;" (the student opens their
  account). A waiting one has **Approve** ("&lt;parent&gt; can now follow &lt;student&gt;'s
  official grades.") and **Reject**, which opens "Reject &lt;parent&gt;'s request?" with **Note for
  the parent** (required, "Write a note for the parent."; up to 200 characters). A decided one
  shows the note and who decided it when. With none, "No parent link requests" ("A request shows
  here once the student has agreed to it."). A request already decided: "This request was already
  decided."
- **Remove** is on each link of an account's page (§4): "Remove the link with &lt;name&gt;?" ("The
  parent no longer sees the student's grades, and each of them sees that the link is gone."),
  **Keep it** or **Remove link**.
```

**Reason:** T-JM-75's Done when, with the wording it was built with.

### T-JM-75/2 · `spec/roles/admin.md` §9: the activity log page is built

**Before**

```md
## 9. Activity log (`/admin/activity`)
```

**After**

```md
## 9. Activity log (`/admin/activity`) — `[BUILT]` (T-JM-75)
```

and, after the bullet T-JM-73/3 adds, add:

```md
- The parent link entries: `parent_link.approved`, `parent_link.rejected` and
  `parent_link.removed` ("… &lt;parent&gt; (&lt;email&gt;) as &lt;relationship&gt; of &lt;student&gt;
  (&lt;email&gt;)"), and `subject.updated` for a subject edit (§7).
- **The page:** "Activity", each entry's summary over its action's name, the administrator ("A
  removed administrator" if the account is gone) and its Manila date and time. Filters:
  **Administrator**, **Action** (each action by name), **From** and **To** (Manila days, "The end
  date must be on or after the start date."), all in the address (`?userId=`, `?action=`,
  `?from=`, `?to=`, `?page=`). With none, "No activity".
```

**Reason:** the log's page as built (T-JM-75).

### T-JM-75/3 · `spec/api.md` §5.8: the parent links' and log's fields

**Before**

```md
| `POST /api/admin/parent-links/{id}/approve` | — | the link, now `approved` | 409 if it's already decided |
| `POST /api/admin/parent-links/{id}/reject` | `note` (up to 200 characters) | the link, now `rejected` | 409 |
| `DELETE /api/admin/parent-links/{id}` | — | 204 | 404 |
| `GET /api/admin/audit-logs` | `userId`, `action`, `from`, `to`, `page` | the activity log, newest first | — |
```

**After**

```md
| `POST /api/admin/parent-links/{id}/approve` | — | the link, now `approved`: `id`, `status`, `method`, `relationship`, `parent` (`id`, `name`, `email`), `student` (`id`, `name`, `email`, `studentNumber`, `programSection`), `requestedAt`, `note`, `decidedBy`, `decidedAt`; the list's items have the same fields | 409: "This request was already decided." (also for one still waiting for the student) |
| `POST /api/admin/parent-links/{id}/reject` | `note` (required, up to 200 characters) | the link, now `rejected` | 409 as above; 422: "Write a note for the parent." or "Keep the note to 200 characters or fewer." |
| `DELETE /api/admin/parent-links/{id}` | — | 204. Any link or request, with its `parent_link.removed` entry | 404 |
| `GET /api/admin/audit-logs` | `userId`, `action`, `from`, `to` (Manila days, `Y-m-d`), `page` | the activity log, newest first: `id`, `at`, `adminId`, `adminName`, `action`, `subjectType`, `subjectId`, `summary` | 422: "The end date must be on or after the start date." |
```

**Reason:** the fields and messages as built (T-JM-75).

## T-JM-76 · Parent: the link variant and linking a student

### T-JM-76/1 · `spec/roles/parent.md` §2: the parent's side is built

**Before**

```md
## 2. Linking (owner decision, CP3, 2026-11-29)
```

**After**

```md
## 2. Linking (owner decision, CP3, 2026-11-29) — `[BUILT]` (T-JM-55, T-JM-76)
```

and **Before**

```md
Each parent is given one variant at random when they register, and keeps it.
```

**After**

```md
Each parent is given one variant at random when they register, and keeps it. A parent account
made before the variants existed gets one the first time it signs in (T-JM-76).
```

and, after the paragraph that ends "…so the form can't be used to find out who is a student.", add:

```md
**"Link a student" as built (T-JM-76).** On `/parent`, a "Link a student" card with the
variant's line and fields, all required, checked in the browser with the API's own messages:

| Variant | Line | Fields |
| --- | --- | --- |
| A | "Ask the student to create a link code in their CompUGrade settings and give it to you." | **Relationship**, **Link code** |
| B | "Use the student's student number, and your name and email exactly as the student entered them in their guardian details." | **Relationship**, **Student number**, **Your full name**, **Your email** |
| C | "Give the student's full name and student number. The student and the school check every request." | **Relationship**, **Student's full name**, **Student number** |

- **Relationship** suggests "e.g. Mother, Guardian". Empty fields: "Relationship is required.",
  "Enter the link code.", "Student number is required.", "Full name is required.", "Email is
  required."; a wrong email: "Enter a valid email address."; anything too long: "Use
  &lt;n&gt; characters or fewer."
- **Send request** sends it. Once sent, the form empties and says "Request sent. The school will
  check it." (A) or "Request sent. The student and the school will check it." (B and C). A's and
  B's refusals show under the form, word for word as above, and so do "You're already linked to
  this student, or waiting for the school to confirm." and the five-a-minute limit's "Too many
  attempts. Try again in a minute."
- **Requests** lists the parent's requests that aren't approved, newest first: the student's
  name, "as &lt;relationship&gt;", and "Waiting for the student to confirm",
  "Waiting for the school to confirm" or "Not approved" with "This request wasn't approved." and,
  when the school wrote one, "The school's note: &lt;note&gt;". The list shows only when there is
  a request.
```

**Reason:** T-JM-76's Done when: the variant at registration, the variant's fields and answers,
and each request's status, with the wording they were built with.

### T-JM-76/2 · `spec/api.md` §5.1: the user carries the parent's variant

**Before**

```md
| `GET /api/user` | signed in, any status | — | the user: `id`, `name`, `email`, `role`, `status`, `mustChangePassword`, `hasPhoto` | — |
```

**After**

```md
| `GET /api/user` | signed in, any status | — | the user: `id`, `name`, `email`, `role`, `status`, `mustChangePassword`, `hasPhoto`, and `linkVariant`: a parent's A/B variant (`code`, `details` or `name_number`; given then if the account had none), null for other roles | — |
```

and in `POST /api/register`'s row, **Before** "201, the user, signed in" **After** "201, the user,
signed in. A parent is given a variant at random (`spec/roles/parent.md` §2)".

**Reason:** the parent's screen asks only for its variant's fields, so it needs to know it.

### T-JM-76/3 · `spec/api.md` §5.7: linking a student, as built

**Before**

```md
| `POST /api/parent-links` | parent | `relationship`, and by the parent's variant (`spec/roles/parent.md` §2): A `code`; B `studentNumber`, `name`, `email`; C `studentName`, `studentNumber` | A: 201, the request, `pending`. B: 201, the request, `waiting_for_student`. C: 202, with no body, whether or not a student matches | 403 if the fields don't belong to the parent's variant; A, 422: "This code isn't valid. Ask the student for a new one."; B, 422: "These details don't match a student's guardian details. Ask the student to check their Settings."; 409: "You're already linked to this student, or waiting for the school to confirm." |
```

**After**

```md
| `POST /api/parent-links` | parent | `relationship`, and by the parent's variant (`spec/roles/parent.md` §2): A `code`; B `studentNumber`, `name`, `email`; C `studentName`, `studentNumber` | A: 201, the request, `pending`; the code stops working. B: 201, the request, `waiting_for_student`. C: 202, with no body, whether or not a student matches; a match makes a `waiting_for_student` request. A student is matched among active students by their student number, then B by a guardian detail with the same name (ignoring case) and email, C by the same full name (ignoring case). A rejected request between the same parent and student is replaced by the new one | 403: "This way of linking isn't available for your account." if a field belongs to another variant; 422: the field messages of `spec/roles/parent.md` §2; A, 422 (`code`): "This code isn't valid. Ask the student for a new one." (wrong, expired or used); B, 422 (`details`): "These details don't match a student's guardian details. Ask the student to check their Settings."; A and B, 409: "You're already linked to this student, or waiting for the school to confirm." (C answers 202 instead); 429 after five a minute |
```

**Reason:** the matching, the replaced rejected request and the messages as built (T-JM-76).

### T-JM-76/4 · `spec/data-model.md` §5: `profiles.parent_link_variant`

**Before**

```md
| `parent_link_variant` | enum: `code`, `details`, `name_number`, null | Parents only: the A/B variant given at random when they register (`spec/roles/parent.md` §2) |
```

**After**

```md
| `parent_link_variant` | enum: `code`, `details`, `name_number`, null | Parents only: the A/B variant given at random when they register, or the first time an older parent account signs in (`spec/roles/parent.md` §2) |
```

**Reason:** as T-JM-76/1.

## T-JM-77 · Parent: linked students and official subjects

### T-JM-77/1 · `spec/roles/parent.md`: the portal is built

**Before** (the title and the paragraph under it)

```md
# CompUGrade — Parent role `[PLANNED]`

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11. Not built yet: the portal is T-JM-11, after the
administrator's workspace (T-JM-10). The student's side of §2 is built (T-JM-55).
```

**After**

```md
# CompUGrade — Parent role `[BUILT]`

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11. Built: the student's side of §2 (T-JM-55), the
parent's side (T-JM-76) and the portal, §3 to §6 (T-JM-77).
```

**Reason:** T-JM-76 and T-JM-77 build the parent's side.

### T-JM-77/2 · `spec/roles/parent.md` §3: linked students, as built

**Before**

```md
## 3. Linked students (`/parent`)
```

**After**

```md
## 3. Linked students (`/parent`) — `[BUILT]` (T-JM-77)
```

and, after the section's last paragraph ("…The student's own status uses the expected grade."), add:

```md
- **A card for each linked student**, by name: the student's name (opening their subjects, §4),
  "&lt;section&gt; · your &lt;relationship&gt;" ("No section yet" without one), and their
  official subjects in the current semester ("&lt;Semester&gt; &lt;year&gt;"): each subject's
  code and name, its official final grade (one decimal, "—" with none) and status; the
  semester's name above them. With none:
  "No official subjects this semester" ("Subjects show here once the student is in their
  professors' classes."). Each card has its own loading and "couldn't load" state.
- **Remove** on each card opens "Remove the link with &lt;name&gt;?" ("You won't see their
  grades any more. To follow them again, send a new request."), with **Keep it** and **Remove
  link**; the link is deleted (`DELETE /api/parent-links/{id}`), and the student sees that it's
  gone.
- With no linked student: "No linked students yet" ("A student shows here once the school
  approves your link."). The requests and "Link a student" follow (§2).
- The sidebar lists the linked students under Students, each opening their subjects.
```

**Reason:** T-JM-77's Done when, with the wording it was built with.

### T-JM-77/3 · `spec/roles/parent.md` §4: a student's subjects, as built

**Before**

```md
## 4. A student's subjects (`/parent/students/:studentId`)
```

**After**

```md
## 4. A student's subjects (`/parent/students/:studentId`) — `[BUILT]` (T-JM-77)
```

and, after the section's last bullet ("…from official scores only."), add:

```md
- **As built:** "All students" goes back to `/parent`. The title is the student's name, with
  "&lt;section&gt; · your &lt;relationship&gt;". **Semester** lists last academic year's
  semesters and this one's (`?semester=first-2026-2027`), the current one by default. Each
  official subject: code and name, "&lt;professor&gt; · &lt;section&gt;", its official final
  grade (one decimal) and status, and **View grades**. With none: "No official subjects in
  &lt;semester&gt;" ("Subjects show here once the student is in their professors' classes.").
- **A subject** (`?subject=<enrolmentId>&term=<term>`): "All subjects" replaces "All students"
  and goes back to the list; the title is "&lt;code&gt; &lt;name&gt;", with "&lt;professor&gt; ·
  &lt;section&gt; · &lt;semester&gt;". The class's own terms (`spec/roles/professor.md` §8) as
  buttons when it has more than one; "&lt;term&gt; grade" and "Final grade", two decimals, each
  with its status. Then each criterion of the rule, named with its parents ("Classwork · AT")
  and its share ("· 49%"), and its tasks in the term: the title and "&lt;score&gt; /
  &lt;max&gt;", or "No score yet". A criterion with no task in the term: "No tasks yet."
- A student who isn't linked to the parent (or whose link was removed, or isn't approved yet):
  "This student isn't available" ("The link may have been removed, or it isn't approved yet."),
  with **Back to Students**. A subject that isn't theirs: "This subject isn't available" ("It
  isn't one of the student's official subjects in this semester.").
```

**Reason:** as T-JM-77/2.

### T-JM-77/4 · `spec/roles/parent.md` §6: the sidebar's students

**Before**

```md
After signing in, a parent lands on `/parent`. The sidebar has Students (with the linked
students listed under it) and Settings. Every list and screen follows F23's pattern; T-JM-11
writes the wording here through the protocol before it builds them.
```

**After**

```md
After signing in, a parent lands on `/parent`. The sidebar has Students (with the linked
students listed under it, T-JM-77) and Settings. Every list and screen follows F23's pattern,
with the wording in §2 to §4.
```

**Reason:** the sidebar's list is built, and the wording is in the sections above.

### T-JM-77/5 · `spec/api.md` §5.7: the portal's endpoint and the parent's list

**Before**

```md
| `GET /api/parent/students/{studentId}/enrolments` | a linked parent | `semester`, `academicYear` | the student's enrolments, official data only: no custom tasks, self-reported scores, targets or term plans (`spec/roles/parent.md`) | 404 if not linked |
```

**After**

```md
| `GET /api/parent/students/{studentId}/enrolments` | a parent with an approved link to the student | `semester`, `academicYear` (the current semester by default) | the student's enrolments in professors' classes that semester, official data only: `id`, `class` (`id`, `subjectCode`, `subjectName`, `professorName`, `programSection`, `semester`, `academicYear`, `units`, `gradingPeriods`), `rule` (`ruleName`, `criteria`, `effectiveMultipliers`, `settings`) and `grades` (by term and criterion, the class's tasks: `id`, `type`, `sequenceNumber`, `title`, `maxScore`, `officialScore`, `officialScoredAt`). No custom tasks, self-reported scores, targets or term plans (`spec/roles/parent.md`) | 404 if not linked, or the link isn't approved; 422: "Choose first, second or summer." or "Write the academic year as 2026-2027." |
```

and in `GET /api/parent-links`'s row, **Before** "for a parent, the students' names and sections
(approved links only show the section)" **After** "for a parent, the students' names, and for an
approved link also their `id` and section".

**Reason:** the fields as built (T-JM-77); the portal opens a student by their id.

### T-JM-77/6 · `spec/api.md` §6: the parent's screens

After the student screens' table ("Which endpoints each student screen uses"), add:

```md
**The parent's screens** (`spec/roles/parent.md`, T-JM-76, T-JM-77):

| Screen | Reads | Writes |
| --- | --- | --- |
| Students (`/parent`), the sidebar's list | `parent-links`, `semesters/current`, `parent/students/{id}/enrolments` | `POST parent-links`, `DELETE parent-links/{id}` |
| A student's subjects (`/parent/students/:studentId`) | `parent-links`, `semesters/current`, `parent/students/{id}/enrolments` | — |
```

**Reason:** the table lists each screen's calls; the parent's are new.

### T-JM-77/7 · `SPEC.md` §2, §6 and F20: the parent portal is built

`SPEC.md` §2, **Before**

```md
- **Parent portal** (`spec/roles/parent.md`): a read-only view of a linked student's official
  grades, once an administrator has approved the link.
```

**After**

```md
- **Parent portal** (`spec/roles/parent.md`, built in T-JM-76 and T-JM-77): a read-only view of
  a linked student's official grades, once an administrator has approved the link.
```

**Reason:** the portal is built. (T-JM-80 merges this with the professor's and administrator's
lines if their drafts change the same list.)

## T-JM-78 · QA for every role

### T-JM-78/1 · `SPEC.md` §2: every role on the test site

**Before**

```md
`php artisan qa:reset <tester> --from=<QA-n>`, which restores the checkpoint that task starts
from. QA exists only on the test site and locally: with `APP_ENV=production` the seeder and every
```

**After**

```md
`php artisan qa:reset <tester> --from=<QA-n>`, which restores the checkpoint that task starts
from. Every role is tested there (`QA_ROLES=student,professor,admin,parent`), and every
checkpoint can be restored, the professor's, administrator's and parent's included (T-JM-78).
QA exists only on the test site and locally: with `APP_ENV=production` the seeder and every
```

**Reason:** T-JM-78's Done when: `qa:reset` restores the professor-class checkpoint and every role
checkpoint, and the test site adds `professor,admin,parent` to `QA_ROLES`.

## T-JM-79 · End-to-end tests and screenshots for every role

No spec edit. The end-to-end tests, the screenshots and the Behaviour Checklist describe the app;
the spec doesn't list them. The two bugs the tests found ("Changes saved." lost after saving a
class's grading or attendance) were fixed to match T-JM-68/1 and T-JM-69/1 as drafted, so those
drafts stay as they are.
