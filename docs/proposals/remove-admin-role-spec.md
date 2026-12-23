# Spec text: remove the administrator role (T-JM-112)

Written 2026-12-23 for the owner's approval, as one bundle (`AGENTS.md` §2). The reasons are in
[`remove-admin-role.md`](remove-admin-role.md), and the build in
[`remove-admin-role-plan.md`](remove-admin-role-plan.md). **Nothing here is in the spec until it is
approved and confirmed.**

Each change gives the text before, copied from the spec file, and after. Text the change doesn't
mention stays as it is.

## Calls I made that you haven't seen yet

1. **S4:** the spec gets ahead of the code, so §2 says what isn't built yet. T-JM-117's pull request
   removes that paragraph (S10), approved with this bundle.
2. **P3:** a professor who corrects a subject's code or name moves only their own class. The shared
   entry, which other classes may use, needs the server command.
3. **PA2:** a rejected request's "The school's note" becomes "Note", because the only notes left are
   old ones and the migration's.
4. **PA2:** the name-and-number way still shows a matched student's name in the parent's list. The
   spec now says so openly, and T-JM-81 is the fix.
5. **D1, D3, D5:** the unused values stay in the database's lists and are marked "no longer used",
   because TiDB doesn't document removing them.

## `SPEC.md`

### S1 · Where things are

**Why:** The administrator's file goes (R1).

**Before**

```text
| Administrator role `[BUILT]` | `spec/roles/admin.md` | touches the administrator workspace, verification requests, parent link requests or the activity log |
| Parent role `[BUILT]` | `spec/roles/parent.md` | touches the parent portal, parent links or guardian details |
| API `[BUILT]` | `spec/api.md` | reads or writes data through the API, or adds an endpoint |

**Role specs.** The professor, parent and administrator workspaces are `[BUILT]` (§6, F20;
the role workflow, T-JM-62 to T-JM-79), each described in `spec/roles/<role>.md`. A role file
describes only what that role sees and does. For shared rules it links to §4 and §5 instead of
repeating them. The student spec stays in `spec/features.md`.
```

**After**

```text
| Parent role `[BUILT]` | `spec/roles/parent.md` | touches the parent portal, parent links or guardian details |
| API `[BUILT]` | `spec/api.md` | reads or writes data through the API, or adds an endpoint |

**Role specs.** The professor and parent workspaces are `[BUILT]` (§6, F20; the role workflow,
T-JM-62 to T-JM-79), each described in `spec/roles/<role>.md`. A role file describes only what
that role sees and does. For shared rules it links to §4 and §5 instead of repeating them. The
student spec stays in `spec/features.md`. There is no administrator role (owner decision,
2026-12-23): its jobs moved to the student, the professor and the server commands (§6).
```

### S2 · §1, audience

**Why:** No administrators in the audience.

**Before**

```text
- **Secondary (future phases, all `[PLANNED]`):** high-school and elementary students, parents and guardians, professors and faculty, school counsellors and administrators.
```

**After**

```text
- **Secondary (future phases, all `[PLANNED]`):** high-school and elementary students, parents and guardians, professors and faculty, school counsellors.
```

### S3 · §2, the test site

**Why:** `QaSeeder` makes only the testers; three roles are tested.

**Before**

```text
redeploys included. Each tester has one account per role they test, `<lastname>.<role>@qa.test`,
with made-up details: the roles that register do so through the normal form, and `QaSeeder`
makes only the administrator accounts (`spec/data-model.md` §5). The tasks follow a real term of
about four weeks, day by day, some done in parts by different accounts and some opening only the
next day (`docs/qa/TASKS.md`, written as `docs/qa/WRITING_TASKS.md` says). A tester's data builds
up from task to task and is reset only by the owner, with
`php artisan qa:reset <tester> --from=<QA-n>`, which restores the checkpoint that task starts
from. Every role is tested there (`QA_ROLES=student,professor,admin,parent`), and every
checkpoint can be restored, the professor's, administrator's and parent's included (T-JM-78).
```

**After**

```text
redeploys included. Each tester has one account per role they test, `<lastname>.<role>@qa.test`,
with made-up details, and registers each one through the normal form; `QaSeeder` makes only the
testers themselves (`spec/data-model.md` §5). The tasks follow a real term of
about four weeks, day by day, some done in parts by different accounts and some opening only the
next day (`docs/qa/TASKS.md`, written as `docs/qa/WRITING_TASKS.md` says). A tester's data builds
up from task to task and is reset only by the owner, with
`php artisan qa:reset <tester> --from=<QA-n>`, which restores the checkpoint that task starts
from. Every role is tested there (`QA_ROLES=student,professor,parent`), and every
checkpoint can be restored, the professor's and parent's included (T-JM-78).
```

### S4 · §2, the role workspaces

**Why:** The administrator's entry goes, the parent's approval changes, and a note says what isn't built yet. T-JM-117's pull request removes that note (S10).

**Before**

```text
- **Administrator workspace** (`spec/roles/admin.md`, built in T-JM-71 to T-JM-75): approving
  professor accounts and parent links, verifying student-added subjects by linking them to their
  professor's class, managing accounts and classes, and an activity log.
- **Parent portal** (`spec/roles/parent.md`, built in T-JM-76 and T-JM-77): a read-only view of
  a linked student's official grades, once an administrator has approved the link.

Each role signs in to its own workspace (§6). Registrar and school (client) accounts aren't
specified yet (T-JM-35).
```

**After**

```text
- **Parent portal** (`spec/roles/parent.md`, built in T-JM-76 and T-JM-77): a read-only view of
  a linked student's official grades, once the student has agreed to the link.

Each role signs in to its own workspace (§6). Registrar and school (client) accounts aren't
specified yet (T-JM-35).

**Being built (T-JM-113 to T-JM-117).** The spec already describes CompUGrade without the
administrator role, and with a student's own tasks merging into their professor's class. Until
T-JM-117 is merged, the app still has the administrator's workspace and approvals.
```

### S5 · §6, intro and accounts

**Why:** Three roles; professors are active at once; who deactivates.

**Before**

```text
The server enforces everything below: a Laravel policy checks each request, and the React app
only hides what a role can't use. A request that breaks a rule is refused with 403, or 404 for a
record the caller may not see (`spec/api.md`). The student's side and the professor,
administrator and parent workspaces are built (T-JM-62 to T-JM-79); each role opens only its own
addresses (below).

**Accounts**

- Every account has one role: `student`, `professor`, `admin` or `parent`. One account, one role:
  an email holds only one account.
- Every account has a status:
  - `active`: can use its workspace
  - `pending`: a professor waiting for an administrator's approval. They can sign in, but only
    see a page saying the account is waiting for approval
  - `deactivated`: can't sign in. Set by an administrator; the data is kept. A student's or
    parent's account that is still deactivated two years later is deleted, with everything it
    owns, by the same daily job as the activity log (owner decision, 2026-11-29). Professors' and
    administrators' accounts are kept, because classes, official scores and decisions refer to
    them
- **Not signed in:** only `/` (log in or register).
- Students, professors and parents register themselves (F1). Administrators are created by
  another administrator, or by the seeder.
- Registrar and school (client) accounts aren't specified yet (T-JM-35).
```

**After**

```text
The server enforces everything below: a Laravel policy checks each request, and the React app
only hides what a role can't use. A request that breaks a rule is refused with 403, or 404 for a
record the caller may not see (`spec/api.md`). The student's side and the professor and parent
workspaces are built (T-JM-62 to T-JM-79); each role opens only its own addresses (below).

**Accounts**

- Every account has one role: `student`, `professor` or `parent`. One account, one role: an email
  holds only one account.
- Every account has a status:
  - `active`: can use its workspace. Every new account is active at once
  - `deactivated`: can't sign in. Set by a server command (below); the data is kept. A student's or
    parent's account that is still deactivated two years later is deleted, with everything it
    owns, by the same daily job as the activity log (owner decision, 2026-11-29). Professors'
    accounts are kept, because classes and official scores refer to them
- **Not signed in:** only `/` (log in or register) and `/changelog` (F26).
- Students, professors and parents register themselves (F1). Nobody checks that a professor is
  one: students join a class only with the code their professor gives them, as in Google Classroom
  (owner decision, 2026-12-23).
- Registrar and school (client) accounts aren't specified yet (T-JM-35).
```

### S6 · §6, who may read and write what

**Why:** The Administrator column, the verification requests and the activity log go. A student-made class is its student's alone.

**Before**

```text
**Who may read and write what**

| Record | Student | Professor | Administrator | Parent |
| --- | --- | --- | --- | --- |
| Their own account and Settings | read, write | read, write | read, write | read, write |
| Other accounts | no | the names and emails of students in their classes | read; change status; set a temporary password | no |
| Subjects (the code-and-name catalogue) | read; add through Add subject | read; add through a new class | read, write | no |
| A student-made class (one student's own subject) | its student: read, write, remove | no | read, with its roster; link or reject | no |
| A professor's class | its students: read | its professor: read, write | read, with its roster | no |
| Rules | their own: read, write; templates and their classes' rules: read and duplicate | the same as a student | read | read: the rules of a linked student's professors' classes, through the portal (T-JM-77) |
| Tasks of a professor's class | its students: read | its professor: read, write | no | linked parents: read |
| Custom tasks | their own: read, write | no | no | no |
| Official scores | their own: read | their classes': read, write | no | linked students': read |
| Changes to official scores | their own: read | their classes': read | no | no |
| Self-reported scores, targets, sandbox plans and draft scores | their own: read, write | no | no | no |
| Verification requests | their own: read; accept or decline a proposed link | no | read; decide | no |
| Parent links | their own: read, create a link code, remove; their guardian details: read, write | no | read; approve or reject a request; remove | their own: read, request, remove |
| The activity log (administrators' actions) | no | no | read | no |

- **Official scores are written only by the class's professor.** A student can't write one, even
  on their own student-made class: there, every score is self-reported (F6).
- **A student can only see their own enrolments and scores**, as today.
- **Rules belong to their creator.** Template rules (made by the seeder, with no owner) can be
  read and duplicated by everyone. A student enrolled in a professor's class can read that
  class's rule and duplicate it, but not change it.
- Professors, administrators and parents never see self-reported scores, custom tasks, targets
  or sandbox plans. A parent sees only what an approved link allows, and only official subjects
  (`spec/roles/parent.md`).
```

**After**

```text
**Who may read and write what**

| Record | Student | Professor | Parent |
| --- | --- | --- | --- |
| Their own account and Settings | read, write | read, write | read, write |
| Other accounts | no | the names and emails of students in their classes | no |
| Subjects (the code-and-name catalogue) | read; add through Add subject | read; add through a new class | no |
| A student-made class (one student's own subject) | its student: read, write, remove | no | no |
| A professor's class | its students: read | its professor: read, write | no |
| Rules | their own: read, write; templates and their classes' rules: read and duplicate | the same as a student | read: the rules of a linked student's professors' classes, through the portal (T-JM-77) |
| Tasks of a professor's class | its students: read | its professor: read, write | linked parents: read |
| Custom tasks | their own: read, write | no | no |
| Official scores | their own: read | their classes': read, write | linked students': read |
| Changes to official scores | their own: read | their classes': read | no |
| Self-reported scores, targets, sandbox plans and draft scores | their own: read, write | no | no |
| Parent links | their own: read, create a link code, allow or decline, remove; their guardian details: read, write | no | their own: read, request, remove |

- **Official scores are written only by the class's professor.** A student can't write one, even
  on their own student-made class: there, every score is self-reported (F6).
- **A student can only see their own enrolments and scores**, as today.
- **Rules belong to their creator.** Template rules (made by the seeder, with no owner) can be
  read and duplicated by everyone. A student enrolled in a professor's class can read that
  class's rule and duplicate it, but not change it.
- Professors and parents never see self-reported scores, custom tasks, targets or sandbox plans.
  A parent sees only what an approved link allows, and only official subjects
  (`spec/roles/parent.md`).

**Server commands.** What no role can do in the app is done by whoever runs the server, in
`backend/`. Each command asks before it changes anything (`--force` skips the question, except
for the password) and writes an activity log entry (`audit_logs`, `spec/data-model.md` §5), which
only the database shows.

| Command | Does |
| --- | --- |
| `php artisan account:deactivate <email>` | Deactivates the account and signs out its sessions |
| `php artisan account:reactivate <email>` | Lets it sign in again |
| `php artisan account:temporary-password <email>` | Asks for a password that meets F1's rules, twice and hidden; the account must choose a new one when it next signs in (`mustChangePassword`), and its sessions are signed out. The password is never shown or logged |
| `php artisan subject:rename <code> <name> --new-code= --new-name=` | Fixes the code or name of a subject in the shared catalogue, on every class that uses it. Two subjects can't end up with the same code and name |

An email no account uses says "No account uses this email." A password reset by email isn't built
yet (T-JM-125).
```

### S7 · §6, each role's own addresses

**Why:** No `/admin`, no page for waiting professors.

**Before**

```text
**Each role's own addresses (T-JM-62).** After signing in, each role lands on its own page: a
student on `/student/dashboard`, a professor on `/professor/classes`, an administrator on `/admin`
and a parent on `/parent`. Each role opens only its own addresses and `/settings`; another role's
address sends them to their own landing page, and a visitor who isn't signed in to the login page,
which brings them back afterwards. A `pending` professor sees only "Your professor account is
waiting for an administrator's approval.", and an account that `mustChangePassword` sees only
the form to choose a new password; both have Log Out (F1).
```

**After**

```text
**Each role's own addresses (T-JM-62).** After signing in, each role lands on its own page: a
student on `/student/dashboard`, a professor on `/professor/classes` and a parent on `/parent`.
Each role opens only its own addresses and `/settings`; another role's address sends them to their
own landing page, and a visitor who isn't signed in to the login page, which brings them back
afterwards. An account that `mustChangePassword` sees only the form to choose a new password, with
Log Out (F1).
```

### S8 · §10, the open question

**Why:** Your answers settle it.

**Before**

```text
1. **Linking a student-made subject to a professor-made one (F10):** does "overwritten" cover only the rule, or also the student's tasks and self-reported scores? To be discussed when the feature is implemented.
```

**After**

```text
None at the moment. The last one, what linking a student-made subject overwrites (F10), was settled on 2026-12-23: the rule and the task list become the professor's, matching tasks merge with the student's own scores kept, and the student decides about the rest (`spec/roles/professor.md` §6).
```

### S9 · §10, D11

**Why:** Verification goes.

**Before**

```text
- **D11 Verification:** admin-side and built (`spec/roles/admin.md` §5, T-JM-72); unverified subjects are usable (F3).
```

**After**

```text
- **D11 Verification:** removed with the administrator role (owner decision, 2026-12-23). A subject a student adds is their own and fully usable (F3); joining with the class code makes it official.
```

### S10 · §2, when T-JM-117 is merged

**Why:** the app then matches the spec. T-JM-117's own pull request makes this change.

**Before**

```text
**Being built (T-JM-113 to T-JM-117).** The spec already describes CompUGrade without the
administrator role, and with a student's own tasks merging into their professor's class. Until
T-JM-117 is merged, the app still has the administrator's workspace and approvals.
```

**After:** nothing; the paragraph is removed.

### S11 · §11, the changelog

**Why:** one line per file, added at the end.

**Added**

```text
- **2026-12-23:** "Where things are", §1, §2, §6 and §10: the administrator role is removed (suggested by the course instructor): three roles, professors active at registration, the account and subject server commands, D11 and the open question about linking settled; `spec/roles/admin.md` deleted (T-JM-112, owner approved).
- **2026-12-23:** F1, F3, F4, F10, F13, F14, F20 and F24 (`spec/features.md`): the same for the screens; "Not verified" becomes "Your own subject"; joining a class offers to link the student's own subject by its code or title (T-JM-112, owner approved).
- **2026-12-23:** `spec/roles/professor.md` §1, §2, §3, §6 and §7: no approval of professors; linking merges matching tasks, and the student pairs, keeps or removes the rest in a preview (T-JM-112, owner approved).
- **2026-12-23:** `spec/roles/parent.md` §1, §2, §3, §5 and §7: the student alone approves a parent's link, every parent can use all three ways, and the A/B test ends (T-JM-112, owner approved).
- **2026-12-23:** `spec/api.md`: the administrator's and the verification request endpoints removed; the join preview, the join's `outcomes` and the parent link's `method` (T-JM-112, owner approved).
- **2026-12-23:** §5 (`spec/data-model.md`): `audit_logs.source` and `verification_requests.closed_at` added, `profiles.parent_link_variant` dropped, the unused enum values, and the seed data without an administrator (T-JM-112, owner approved).
```

## `spec/features.md`

### F1a · F1, register

**Why:** Professors are active at once.

**Before**

```text
- **Register** as Student, Professor or Parent ("Choose Student, Professor or Parent."); a new
  student is signed in. Passwords are hashed on the server, and a new professor waits for an
  administrator's approval (`SPEC.md` §6). The API's messages show under the fields, and the
  button shows that it's working while the request is on its way.
```

**After**

```text
- **Register** as Student, Professor or Parent ("Choose Student, Professor or Parent."); the new
  account is active and signed in. Passwords are hashed on the server. The API's messages show
  under the fields, and the button shows that it's working while the request is on its way.
```

### F1b · F1, route guards, waiting for approval, temporary password

**Why:** No `/admin`, no waiting page, and the temporary password's line.

**Before**

```text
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
```

**After**

```text
- **Route guards:** every route except `/` and `/changelog` needs a signed-in account of the
  route's role: `/student/…` a student, `/professor/…` a professor, `/parent…` a parent, and
  `/settings` any of them. While the API is asked, the page's shape shows. Anyone not
  signed in is sent to `/`, and comes back to the same path and query after signing in; a 401 or
  419 from any request does the same (`spec/api.md` §4). A signed-in account of another role goes
  to its own landing page.
- **Choose a new password:** on every address, an account that `mustChangePassword` sees only
  "Choose a new password" ("A temporary password was set for your account. Choose a new one to
  continue."), with **Temporary password**, **New password** and **Confirm new
```

### F1c · F1, files

**Why:** `PendingApproval` goes.

**Before**

```text
- **Files:** `frontend/src/pages/auth/LoginRegister.jsx`, `frontend/src/features/auth/hooks/useAuthForm.js`, `frontend/src/features/auth/lib/accounts.js`, `frontend/src/features/auth/components/{PendingApproval,ChooseNewPassword}.jsx`, `frontend/src/app/{RequireRole,RequireStudent}.jsx`, `frontend/src/app/roles.js`, `frontend/src/services/auth.js`, `frontend/src/hooks/useSession.js`
```

**After**

```text
- **Files:** `frontend/src/pages/auth/LoginRegister.jsx`, `frontend/src/features/auth/hooks/useAuthForm.js`, `frontend/src/features/auth/lib/accounts.js`, `frontend/src/features/auth/components/ChooseNewPassword.jsx`, `frontend/src/app/{RequireRole,RequireStudent}.jsx`, `frontend/src/app/roles.js`, `frontend/src/services/auth.js`, `frontend/src/hooks/useSession.js`
```

### F3 · F3, verification

**Why:** The requests card goes; "Not verified" becomes "Your own subject".

**Before**

```text
- **Verification:** an admin-side feature (`spec/roles/admin.md` §5, T-JM-72). A pending (unverified) subject is fully usable by the student.
- **Requests awaiting verification** (T-JM-53): above the subjects table, a card lists the
  semester's subjects whose verification request is `link proposed` (first), waiting or
  rejected (by an administrator's link or rejection, T-JM-72), from each enrolment's `verificationRequest` (`spec/roles/admin.md` §5); linked
  requests aren't listed, and the card doesn't show when there are none. Each shows the subject,
  its professor and a badge: "Link proposed", "Waiting" or "Not verified".
  - **Link proposed:** "Your professor has this subject in CompUGrade. Link it to see official
    scores?", with what linking changes (`spec/roles/professor.md` §6), and **Link it**
    (`accept-link`) or **Decline** (`decline-link`, back to waiting). A link that no longer
    waits shows the API's "This link is no longer waiting for your answer."
  - **Waiting:** "Waiting for the school to match it with your professor's class. You can use it
    meanwhile."
  - **Not verified:** "The school couldn't verify this subject. You can keep using it.", with the
    school's note if there is one.
  - The browser-only list that could never appear (AUDIT B8) was removed with the browser
    database.
- **Files:** `frontend/src/pages/student/SubjectMenu.jsx`, `frontend/src/features/subjects/components/VerificationRequests.jsx`, `frontend/src/lib/subjects.js` (`getVerificationRequests`), `frontend/src/services/enrolments.js`
```

**After**

```text
- **Your own subject:** a subject the student added themselves (F4) has the badge "Your own
  subject" in the subjects table and on Subject Detail, and is fully usable. A subject in a
  professor's class has no badge. Nobody verifies a subject: joining the professor's class with
  its code links it (`spec/roles/professor.md` §6).
- **Files:** `frontend/src/pages/student/SubjectMenu.jsx`, `frontend/src/lib/subjects.js`, `frontend/src/services/enrolments.js`
```

### F4 · F4, what it creates, and joining with a code

**Why:** No request is made, and joining offers the link with its preview.

**Before**

```text
- **What it creates:** a student-made class in the current semester, with status `pending`, 3
  units and a target of 90, and a verification request.
- **Join with a class code** (T-JM-52): Add subject's second tab, "Join with a class code"
  (`spec/roles/professor.md` §3). The student types the code, in any case, and presses "Find
  class" (`GET /api/classes/join/{code}`), which shows the class it opens: subject, professor,
  section, semester and rule. If they already added a subject with the same code this semester,
  it lists what linking changes (`spec/roles/professor.md` §6), and "Link and join" confirms the
  link; otherwise "Join class" joins (`POST /api/enrolments/join`). An empty code shows "Please
  enter your class code."; the API's "This code isn't valid. Ask your professor for a new one."
  and "You're already in this class." show under the code.
- **Files:** `frontend/src/features/subjects/components/AddSubjectForm.jsx`, `frontend/src/features/subjects/components/JoinClassForm.jsx`, `frontend/src/services/enrolments.js`, `frontend/src/lib/subjects.js` (`getInitialRuleId`, `getLinkChangeLines`)
```

**After**

```text
- **What it creates:** a student-made class in the current semester, with 3 units and a target of
  90: the student's own subject (F3).
- **Join with a class code** (T-JM-52, T-JM-113): Add subject's second tab, "Join with a class code"
  (`spec/roles/professor.md` §3). The student types the code, in any case, and presses "Find
  class" (`GET /api/classes/join/{code}`), which shows the class it opens: subject, professor,
  section, semester and rule. With no subject of their own that semester, "Join class" joins
  (`POST /api/enrolments/join`). An empty code shows "Please enter your class code."; the API's
  "This code isn't valid. Ask your professor for a new one." and "You're already in this class."
  show under the code.
- **Linking while joining** (T-JM-113), when the student has subjects of their own that semester:
  - **One has the same code:** the link is needed to join, so its preview shows at once.
  - **Otherwise** the form asks "Do you already track this class yourself?": "Yes" with the subject
    that has the same title, if there is one (chosen to start with), "Yes, another one" to pick any
    of their own subjects that semester, and "No, just join" (chosen when nothing is suggested).
  - Choosing a subject shows the preview of the link (`spec/roles/professor.md` §6), and "Link and
    join" confirms it.
- **Files:** `frontend/src/features/subjects/components/{AddSubjectForm,JoinClassForm,LinkPreview}.jsx`, `frontend/src/features/subjects/lib/linkPreview.js`, `frontend/src/services/enrolments.js`, `frontend/src/lib/subjects.js` (`getInitialRuleId`)
```

### F10 · F10, a linked subject's rule

**Why:** Says what happens now, without the open question.

**Before**

```text
  - If a student-made subject is later linked to a professor-made one, it is overwritten by the professor-made subject and its rule (see §10).
```

**After**

```text
  - If a student-made subject is later linked to a professor's class, the professor's rule and task list replace its own, and the student's scores merge into them (`spec/roles/professor.md` §6).
```

### F13 · F13, the menus

**Why:** No administrator menu.

**Before**

```text
- **Contents:** for a student, enrolled subjects by semester, the sandbox button, and a Help
  popup. Each other role has its own menu (T-JM-62, `frontend/src/components/layout/RoleMenu.jsx`):
  a professor Classes and Grade Rules ("YOUR TEACHING"); an administrator Overview, Professors,
  Requests, Classes, Parent links, Accounts, Subjects and Activity ("ADMINISTRATION"); a parent
  Students ("YOUR STUDENTS"). Settings and Logout are everyone's; Help is the student's.
```

**After**

```text
- **Contents:** for a student, enrolled subjects by semester, the sandbox button, and a Help
  popup. Each other role has its own menu (T-JM-62, `frontend/src/components/layout/RoleMenu.jsx`):
  a professor Classes and Grade Rules ("YOUR TEACHING"); a parent Students ("YOUR STUDENTS").
  Settings and Logout are everyone's; Help is the student's.
```

### F14a · F14, links and requests

**Why:** The student's agreement is the only approval.

**Before**

```text
  - Account, **Parents and guardians** (students only, T-JM-55; `spec/roles/parent.md` §2,
    `spec/api.md` §5.2 and §5.7), in three parts, each with its loading, empty and "couldn't
    load" states:
    - **Links and requests:** each parent's name, email, relationship and a badge: "Waiting for
      you", "Waiting for the school", "Linked" or "Not approved" (with the school's note, if
      any). A request waiting for the student says "*Name* asks to see your official grades as
      your *relationship*." with **Allow** and **Decline**; one that no longer waits shows the
      API's "This request isn't waiting for your answer." Any other link or request has
      **Remove**, after a confirmation. With none: "No parents linked yet".
```

**After**

```text
  - Account, **Parents and guardians** (students only, T-JM-55; `spec/roles/parent.md` §2,
    `spec/api.md` §5.2 and §5.7), in three parts, each with its loading, empty and "couldn't
    load" states. It starts with "A parent sees your official grades only after you agree.":
    - **Links and requests:** each parent's name, email, relationship and a badge: "Waiting for
      you", "Linked" or "Not approved" (with its note, if there is one). A request waiting for the
      student says "*Name* asks to see your official grades as
      your *relationship*." with **Allow** and **Decline**; one that no longer waits shows the
      API's "This request isn't waiting for your answer." Any other link or request has
      **Remove**, after a confirmation. With none: "No parents linked yet".
```

### F14b · F14, the link code

**Why:** Now that a code links at once, the student should know what it does.

**Before**

```text
    - **Link code:** "Create a link code" shows the new code once, with when it stops working
      (48 hours later); a new code replaces the old one.
```

**After**

```text
    - **Link code:** "Create a link code" shows the new code once, with when it stops working
      (48 hours later) and "Anyone you give this code to can follow your official grades. Give it
      only to your parent or guardian."; a new code replaces the old one.
```

### F14c · F14, account actions and every role

**Why:** Two roles instead of three.

**Before**

```text
  - Account Actions: "Download account data" saves a JSON file of everything the account owns; "Delete my account" (students and parents, after typing their password) deletes it and signs out, and isn't offered to professors and administrators; the confirmed Log Out signs out (AUDIT B1, fixed in T-JM-6)
- **Every role** (T-JM-62): Settings opens for every role. The Profile badge names the role
  (Student, Professor, Administrator or Parent); the student ID, program and year level, in
  Profile and Account, are a student's only. Back goes to the role's landing page.
```

**After**

```text
  - Account Actions: "Download account data" saves a JSON file of everything the account owns; "Delete my account" (students and parents, after typing their password) deletes it and signs out, and isn't offered to professors; the confirmed Log Out signs out (AUDIT B1, fixed in T-JM-6)
- **Every role** (T-JM-62): Settings opens for every role. The Profile badge names the role
  (Student, Professor or Parent); the student ID, program and year level, in
  Profile and Account, are a student's only. Back goes to the role's landing page.
```

### F20 · F20

**Why:** Two workspaces.

**Before**

```text
### F20. Professor, parent and administrator workspaces — [BUILT]

Built in the role workflow (T-JM-62 to T-JM-79, `docs/archive/ROLES_WORKFLOW.md`): each role signs in to
its own workspace (F1, `SPEC.md` §6), described in `spec/roles/professor.md`,
`spec/roles/admin.md` and `spec/roles/parent.md`. Excel import and export for a class
(`spec/roles/professor.md` §12) stays `[PLANNED]`.
```

**After**

```text
### F20. Professor and parent workspaces — [BUILT]

Built in the role workflow (T-JM-62 to T-JM-79, `docs/archive/ROLES_WORKFLOW.md`): each role signs in to
its own workspace (F1, `SPEC.md` §6), described in `spec/roles/professor.md` and
`spec/roles/parent.md`. Excel import and export for a class (`spec/roles/professor.md` §12) stays
`[PLANNED]`. The administrator workspace built with them was removed (T-JM-116, T-JM-117).
```

### F24 · F24, the way back

**Why:** No Overview.

**Before**

```text
- An address that matches no screen shows "This page doesn't exist" and "The link may be wrong, or the page has moved." instead of quietly opening the login page. It offers one way back, to the signed-in user's landing page: **Go to the Dashboard** (a student), **Go to Classes** (a professor), **Go to the Overview** (an administrator) or **Go to Students** (a parent); **Go to the login page** otherwise. Like the error screen (F22), it has no sidebar.
```

**After**

```text
- An address that matches no screen shows "This page doesn't exist" and "The link may be wrong, or the page has moved." instead of quietly opening the login page. It offers one way back, to the signed-in user's landing page: **Go to the Dashboard** (a student), **Go to Classes** (a professor) or **Go to Students** (a parent); **Go to the login page** otherwise. Like the error screen (F22), it has no sidebar.
```

## `spec/roles/professor.md`

### P1 · §1, account

**Why:** Active at registration.

**Before**

```text
- **Register** as Professor on the sign-in page (F1). The account starts as `pending`.
- **While pending**, signing in shows only: "Your professor account is waiting for an
  administrator's approval." An administrator approves or rejects it (`spec/roles/admin.md`).
- **Once approved** (`active`), the professor sees the professor workspace, starting at
  `/professor/classes` (`SPEC.md` §6).
```

**After**

```text
- **Register** as Professor on the sign-in page (F1). The account is `active` at once and opens the
  professor workspace, starting at `/professor/classes` (`SPEC.md` §6). Trust comes from the class
  code: a student joins a class only with the code their professor gave them (§3).
```

### P2 · §2, New class

**Why:** There is no check to mention any more.

**Before**

```text
- **New class** opens a form in a dialog ("Students join it with its class code. It needs no
  check by the school."): Subject code (saved in capitals), Subject name, Section, Semester,
```

**After**

```text
- **New class** opens a form in a dialog ("Students join it with its class code."): Subject code
  (saved in capitals), Subject name, Section, Semester,
```

### P3 · §2, what it creates and Edit

**Why:** The same, and what fixing a subject's code or name does now that no administrator can.

**Before**

```text
- **What it creates:** a class with status `verified`, owned by the professor, with a new join code.
  A professor's class needs no administrator's check: the account was already approved.
- **Edit** changes any of those fields. Changing the rule shows the impact warning (§4).
```

**After**

```text
- **What it creates:** a class with status `verified`, owned by the professor, with a new join code.
- **Edit** changes any of those fields. Changing the rule shows the impact warning (§4). A changed
  code or name moves only this class to that subject; other classes keep theirs.
```

### P4 · §3, a student who already has the subject

**Why:** Same rule as §6: compared ignoring capitals, spaces and punctuation.

**Before**

```text
- **Add by email:** the email of a registered student. If no student has it: "No student account
  uses this email." If that student already added this subject themselves in the same semester, they aren't added:
  "This student added this subject themselves. Ask them to join with the class code, so they can
  link it." (a link needs the student's confirmation, §6).
- **Remove a student** after a confirmation. It removes that student's enrolment in this class:
  their official scores, and their own tasks, scores, targets and sandbox plans for it.
- A student joins with the code in Add subject. If they already have a student-made subject with
  the same subject code in the same semester, they're offered the link in §6 instead.
```

**After**

```text
- **Add by email:** the email of a registered student. If no student has it: "No student account
  uses this email." If that student already added a subject with the same code themselves in the
  same semester (compared as in §6), they aren't added:
  "This student added this subject themselves. Ask them to join with the class code, so they can
  link it." (a link needs the student's confirmation, §6).
- **Remove a student** after a confirmation. It removes that student's enrolment in this class:
  their official scores, and their own tasks, scores, targets and sandbox plans for it.
- A student joins with the code in Add subject (F4). If they already track the subject themselves,
  they link it as §6 says.
```

### P6 · §6, linking

**Why:** The whole section: tasks merge, and the student decides about the rest.

**Before**

```text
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
```

**After**

```text
## 6. Linking a student's own subject to a professor's class (T-JM-113)

Before the professor's class existed, a student may have added the same subject themselves (F4).
They link it when they join the professor's class with its code; there is no other way (owner
decision, 2026-12-23).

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
   doesn't count.
4. **Targets** (`desiredFinalGrade`, per term and overall) carry over. **Sandbox plans** carry
   over for the criteria the professor's rule also has; draft scores are dropped, because they
   belonged to the old tasks.
5. **The professor sees none of it:** neither the student's scores nor their custom tasks
   (`SPEC.md` §6).

Nothing is linked without the student's confirmation, and nothing the student typed is deleted
unless they chose Remove, or paired a score that is too high after the preview said so. If the
tasks of either subject changed since the preview, nothing is saved: "The tasks changed since you
opened this. Look at the link again."
```

### P7 · §7, what a professor can't do

**Why:** No administrator; what remains true is about the shared catalogue.

**Before**

```text
- Approve accounts or verify subjects (that's the administrator's).
```

**After**

```text
- Change a subject's code or name for another professor's classes (a server command does,
  `SPEC.md` §6).
```

## `spec/roles/parent.md`

### PA1 · Intro and §1

**Why:** The student approves, not the school.

**Before**

```text
A parent or guardian, linked to a student once an administrator has checked the link against the
school's guardian record, sees that student's official grades, read-only (`SPEC.md` §1, §8). They
can't change anything of the student's.

## 1. Account

- **Register** as Parent on the sign-in page (F1). The account is `active` at once: it shows
  nothing until a link is approved (§2).
```

**After**

```text
A parent or guardian, linked to a student who has agreed to it, sees that student's official
grades, read-only (`SPEC.md` §1, §8). They can't change anything of the student's.

## 1. Account

- **Register** as Parent on the sign-in page (F1). The account is `active` at once: it shows
  nothing until a student has agreed to a link (§2).
```

### PA2 · §2, linking

**Why:** The whole section: every parent can use all three ways, the student alone approves, and the A/B test ends.

**Before**

```text
## 2. Linking (owner decision, CP3, 2026-11-29) — `[BUILT]` (T-JM-55, T-JM-76)

**Every link is approved by an administrator** against the school's own guardian record
(`spec/roles/admin.md` §8), after the student has agreed to it (owner decision, 2026-11-29). A parent starts the request in one of three ways (the A/B variants).
Each parent is given one variant at random when they register, and keeps it. A parent account
made before the variants existed gets one the first time it signs in (T-JM-76).

**The student's side.** In Settings, Account, "Parents and guardians", the student can:

- enter their guardian details: name, relationship (for example Mother, Guardian) and email, for
  each parent or guardian (variant B uses them)
- press "Create a link code" (variant A). The code (8 letters and digits) is shown once, with when
  it expires (48 hours later). A new code replaces the old one
- see each link and request: the parent's name and email, and whether it is waiting for them,
  waiting for the school, or approved

**The parent's side.** In the portal, "Link a student", the parent gives their relationship to the
student and then, depending on their variant:

- **A, a link code:** the code the student gave them. If it's wrong or expired: "This code isn't
  valid. Ask the student for a new one." A used code stops working.
- **B, guardian details:** the student's student number, and their own name and email exactly as
  the student entered them. If they don't match the student's guardian details: "These details
  don't match a student's guardian details. Ask the student to check their Settings."
- **C, the student's name and number:** the student's full name and student number. The answer is
  always "Request sent. The student and the school will check it.", whether or not a student matches, so the
  form can't be used to find out who is a student.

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

**Then, for every variant:**

1. **The student agrees.** A request made with guardian details (B) or the student's name and
   number (C) first waits for the student, in Settings, "Parents and guardians": "*Name* asks to
   see your official grades as your *relationship*.", with **Allow** and **Decline**. The parent
   sees "Waiting for the student to confirm". A request made with a link code (A) skips this
   step: making the code and giving it to the parent is the student's agreement. **Decline** ends
   the request, and the parent sees "This request wasn't approved." Nothing tells the parent
   whether the student or the school said no.
2. The request then waits for an administrator, who checks it against the school's guardian
   record and approves or rejects it (with a note). The parent sees "Waiting for the school to
   confirm" until then.
3. **Once approved**, the parent sees the student, and the student sees the parent under "Parents
   and guardians".
4. **Removing:** the student can remove a linked parent or a waiting request, and a parent can
   remove a linked student, each after a confirmation. An administrator can also remove a link
   (`spec/roles/admin.md` §8).

A student can have several linked parents, and a parent several linked students.

**The A/B test** compares the variants by the share of parents who send a request, how long it
takes, and the share of requests approved, from the request records only (each records its
variant). Every parent gets a variant at random, on the test site and in production alike, until
the owner ends the test and keeps one variant (owner decision, 2026-12-01; privacy review PR6).
```

**After**

```text
## 2. Linking (owner decisions, CP3, 2026-11-29, and 2026-12-23) — `[BUILT]` (T-JM-55, T-JM-76, T-JM-115)

**Every link is approved by the student, and only by the student.** A parent starts it in one of
three ways, whichever suits them. Every parent can use all three.

**The student's side.** In Settings, Account, "Parents and guardians", the student can:

- enter their guardian details: name, relationship (for example Mother, Guardian) and email, for
  each parent or guardian (the guardian details way uses them)
- press "Create a link code". The code (8 letters and digits) is shown once, with when
  it expires (48 hours later). A new code replaces the old one
- see each link and request: the parent's name and email, and whether it is waiting for them or
  linked

**The parent's side.** On `/parent`, a "Link a student" card starts with **How do you want to
link?**, a choice of three ways with the link code first. The fields under it follow the choice;
changing it keeps the relationship. All fields are required, and are checked in the browser with
the API's own messages:

| Way | Line | Fields |
| --- | --- | --- |
| **Link code** | "Ask the student to create a link code in their CompUGrade settings and give it to you." | **Relationship**, **Link code** |
| **Guardian details** | "Use the student's student number, and your name and email exactly as the student entered them in their guardian details." | **Relationship**, **Student number**, **Your full name**, **Your email** |
| **Name and student number** | "Give the student's full name and student number. The student checks every request." | **Relationship**, **Student's full name**, **Student number** |

- **A link code** that is wrong, expired or used: "This code isn't valid. Ask the student for a new
  one." A used code stops working.
- **Guardian details** that don't match: "These details don't match a student's guardian details.
  Ask the student to check their Settings."
- **Name and student number** always answers "Request sent. The student will check it.", whether or
  not a student matches, so the answer can't be used to find out who is a student. A request that
  matched does show in the parent's list, with the student's name (T-JM-81).
- **Relationship** suggests "e.g. Mother, Guardian". Empty fields: "Relationship is required.",
  "Enter the link code.", "Student number is required.", "Full name is required.", "Email is
  required."; a wrong email: "Enter a valid email address."; anything too long: "Use
  &lt;n&gt; characters or fewer."
- **Send request** sends it (**Link student** with a link code). Once sent, the form empties and
  says "Linked. You can now follow this student's official grades." (a link code) or "Request sent.
  The student will check it." (the other two). Refusals show under the form, and so do "You're
  already linked to this student, or waiting for them to confirm." and the five-a-minute limit's
  "Too many attempts. Try again in a minute."
- **Requests** lists the parent's requests that aren't approved, newest first: the student's
  name, "as &lt;relationship&gt;", and "Waiting for the student to confirm" or "Not approved" with
  "This request wasn't approved." and, when it has a note, "Note: &lt;note&gt;". The list shows
  only when there is a request.

**Then:**

1. **The student agrees.** Making a link code and giving it to the parent is the student's
   agreement, so a right code links at once. A request made the other two ways waits for the
   student, in Settings, "Parents and guardians": "*Name* asks to see your official grades as your
   *relationship*.", with **Allow** and **Decline**. **Allow** links them at once. **Decline** ends
   the request, and the parent sees "This request wasn't approved."; they can send a new one.
2. **Once linked**, the parent sees the student, and the student sees the parent under "Parents
   and guardians".
3. **Removing:** the student can remove a linked parent, and a parent can remove a linked student
   or their own request, each after a confirmation.

A student can have several linked parents, and a parent several linked students.

**Requests from before 2026-12-23.** Every request still waiting when the school's approval step was
removed became "Not approved", with the note "The school approval step was removed. Ask the student
for a new link."
```

### PA3 · §3, no linked student

**Why:** The student approves.

**Before**

```text
- With no linked student: "No linked students yet" ("A student shows here once the school
  approves your link."). The requests and "Link a student" follow (§2).
```

**After**

```text
- With no linked student: "No linked students yet" ("A student shows here once they agree to your
  link."). The requests and "Link a student" follow (§2).
```

### PA5 · §5, what a parent can't do

**Why:** The student approves.

**Before**

```text
- See a student whose link an administrator hasn't approved.
```

**After**

```text
- See a student who hasn't agreed to the link.
```

### PA7 · §7, not in this version

**Why:** Settled: the student always agrees. The device-only account is the future task you asked for.

**Before**

```text
- whether an adult student must also consent to a link (T-JM-27)
```

**After**

```text
- a parent account kept only on the device, with no registration (T-JM-126)
```

## `spec/api.md`

### A1 · Intro

**Why:** Two workspaces.

**Before**

```text
The professor, parent and administrator endpoints are built too (T-JM-62 to T-JM-77, the role
workflow), and the role workspaces use them.
```

**After**

```text
The professor and parent endpoints are built too (T-JM-62 to T-JM-77, the role workflow), and the
role workspaces use them.
```

### A2 · §1, lists

**Why:** Only the administrator's lists had pages.

**Before**

```text
- **Responses:** one record is `{ "data": { … } }`; a list is `{ "data": [ … ] }`; a paginated list
  adds Laravel's `links` and `meta` (`page`, `perPage` up to 100, default 25). Create answers 201,
  and delete 204 with no body.
```

**After**

```text
- **Responses:** one record is `{ "data": { … } }`; a list is `{ "data": [ … ] }`. Lists have no
  pages: each holds one user's own data. Create answers 201,
  and delete 204 with no body.
```

### A3 · §2, account status

**Why:** No `pending` accounts.

**Before**

```text
2. **Account status:** a `pending` professor or an account that `mustChangePassword` can call only
   `GET /api/user`, `PUT /api/user/password` and `POST /api/logout`; anything else gets 403 with
   "Your professor account is waiting for an administrator's approval." or "Choose a new password
   to continue." A `deactivated` account can't sign in.
```

**After**

```text
2. **Account status:** an account that `mustChangePassword` can call only
   `GET /api/user`, `PUT /api/user/password` and `POST /api/logout`; anything else gets 403 with
   "Choose a new password to continue." A `deactivated` account can't sign in.
```

### A4 · §5.1, register, login and user

**Why:** No variant, and the deactivated message names the school instead of its administrator.

**Before**

```text
| `POST /api/register` | guest | `name`, `email`, `password`, `passwordConfirmation`, `role` (`student`, `professor` or `parent`) | 201, the user, signed in. A parent is given a variant at random (`spec/roles/parent.md` §2) | 422: F1's messages; the role message becomes "Choose Student, Professor or Parent." |
| `POST /api/login` | guest | `email`, `password`, `remember` | 200, the user | 422: "The email or password is incorrect."; 403: "This account is deactivated. Contact your school's administrator." |
| `POST /api/logout` | signed in | — | 204 | — |
| `GET /api/user` | signed in, any status | — | the user: `id`, `name`, `email`, `role`, `status`, `mustChangePassword`, `hasPhoto`, and `linkVariant`: a parent's A/B variant (`code`, `details` or `name_number`; given then if the account had none), null for other roles | — |
```

**After**

```text
| `POST /api/register` | guest | `name`, `email`, `password`, `passwordConfirmation`, `role` (`student`, `professor` or `parent`) | 201, the user, `active` and signed in | 422: F1's messages; the role message becomes "Choose Student, Professor or Parent." |
| `POST /api/login` | guest | `email`, `password`, `remember` | 200, the user | 422: "The email or password is incorrect."; 403: "This account is deactivated. Contact your school." |
| `POST /api/logout` | signed in | — | 204 | — |
| `GET /api/user` | signed in, any status | — | the user: `id`, `name`, `email`, `role`, `status`, `mustChangePassword`, `hasPhoto` | — |
```

### A5 · §5.3, enrolments and joining

**Why:** No verification requests; the join preview carries both task lists; the join sends one outcome per task.

**Before**

```text
| `GET /api/enrolments` | student | `semester`, `academicYear` (default: the current ones) | the student's enrolments, each as a full record in the shape `frontend/src/lib/` reads today (`grades.{term}.{criterionKey}` holds the task list, each task with its `officialScore` and `studentReportedScore`; `targetGradeSandbox` holds the targets and term plans) with its class (subject code and name, professor, section, semester, units, grading periods, status), rule and verification request | — |
| `GET /api/enrolments/{id}` | its student | — | one record | 404 |
| `POST /api/enrolments` | student | `subjectCode`, `subjectName`, `professorName`, `programSection`, `computationRuleId` | 201. A student-made class in the current semester (`pending`, 3 units, target 90), its enrolment and a verification request (F4) | 422: "You already have a subject with that code this semester." (the check is per semester and academic year, so a retake is allowed); a rule the student can't use |
| `GET /api/classes/join/{code}` | student | — | the professor's class: subject, professor, section, semester, rule name; and `linksEnrolmentId` if the student has a student-made subject with the same code in the same semester, with `linkChanges`: `ruleFrom`, `ruleTo`, `tasksKept`, `tasksNotCounted`, `draftScoresDropped` (`spec/roles/professor.md` §6) | 404: "This code isn't valid. Ask your professor for a new one."; 409: "You're already in this class." |
| `POST /api/enrolments/join` | student | `joinCode`, and `linkEnrolmentId` to confirm a link | 201, the new record | 404, 409 as above; 422: "Confirm the link to join this class." when a same-code subject exists and `linkEnrolmentId` is missing |
| `POST /api/verification-requests/{id}/accept-link` | its student | — | 200, the linked record | 404; 409 if the request isn't `link_proposed` |
| `POST /api/verification-requests/{id}/decline-link` | its student | — | 200, the request back to `pending` | 404; 409 as above |
| `DELETE /api/enrolments/{id}` | its student | — | 204 (F5). A student-made class with no other student goes too, with its request | 404 |

Joining with a link and accepting a proposed link run in one database transaction: either the
whole link happens, or nothing changes.
```

**After**

```text
| `GET /api/enrolments` | student | `semester`, `academicYear` (default: the current ones) | the student's enrolments, each as a full record in the shape `frontend/src/lib/` reads today (`grades.{term}.{criterionKey}` holds the task list, each task with its `officialScore` and `studentReportedScore`; `targetGradeSandbox` holds the targets and term plans) with its class (subject code and name, professor, section, semester, units, grading periods, `isProfessorsClass`) and rule | — |
| `GET /api/enrolments/{id}` | its student | — | one record | 404 |
| `POST /api/enrolments` | student | `subjectCode`, `subjectName`, `professorName`, `programSection`, `computationRuleId` | 201. A student-made class in the current semester (3 units, target 90) and its enrolment (F4) | 422: "You already have a subject with that code this semester." (the check is per semester and academic year, so a retake is allowed); a rule the student can't use |
| `GET /api/classes/join/{code}` | student | — | the professor's class: subject, professor, section, semester, rule name; its `tasks`, each `{id, term, title, criterionName, maxScore}`; and `ownSubjects`, the student's own subjects in the same semester, each `{enrolmentId, subjectCode, subjectName, reason, ruleFrom, draftScoresDropped, tasks}`, where `reason` is `code`, `title` or null (`spec/roles/professor.md` §6) and each task is `{id, term, title, score, maxScore, matchId, countsIfKept}`, `matchId` being the professor's task it matches, or null | 404: "This code isn't valid. Ask your professor for a new one."; 409: "You're already in this class." |
| `POST /api/enrolments/join` | student | `joinCode`; to link, also `linkEnrolmentId` and `outcomes`, one per task of the student's own subject: `{ownTaskId, action, taskId}`, `action` being `pair` (with the professor's `taskId`), `keep` or `remove` | 201, the new record | 404, 409 as above; 422: "Confirm the link to join this class." when a same-code subject exists and `linkEnrolmentId` is missing; 422 (`outcomes`): "The tasks changed since you opened this. Look at the link again." when the outcomes don't fit both classes' tasks as they are now |
| `DELETE /api/enrolments/{id}` | its student | — | 204 (F5). A student-made class with no other student goes too | 404 |

Joining with a link runs in one database transaction: either the whole link happens, or nothing
changes.
```

### A6 · §5.7, links, requests, allow and decline

**Why:** Every parent picks a method; a code or Allow approves.

**Before**

```text
| `GET /api/parent-links` | student, parent | — | the user's links and requests, each with its `status` (`waiting_for_student`, `pending`, `approved`, `rejected`) and, when rejected, the note: for a student, the parents' names and emails; for a parent, the students' names, and for an approved link also their `id` and section | — |
| `POST /api/parent-links` | parent | `relationship`, and by the parent's variant (`spec/roles/parent.md` §2): A `code`; B `studentNumber`, `name`, `email`; C `studentName`, `studentNumber` | A: 201, the request, `pending`; the code stops working. B: 201, the request, `waiting_for_student`. C: 202, with no body, whether or not a student matches; a match makes a `waiting_for_student` request. A student is matched among active students by their student number, then B by a guardian detail with the same name (ignoring case) and email, C by the same full name (ignoring case). A rejected request between the same parent and student is replaced by the new one | 403: "This way of linking isn't available for your account." if a field belongs to another variant; 422: the field messages of `spec/roles/parent.md` §2; A, 422 (`code`): "This code isn't valid. Ask the student for a new one." (wrong, expired or used); B, 422 (`details`): "These details don't match a student's guardian details. Ask the student to check their Settings."; A and B, 409: "You're already linked to this student, or waiting for the school to confirm." (C answers 202 instead); 429 after five a minute |
| `POST /api/parent-links/{id}/allow` | the link's student | — | the request, now `pending` | 404; 409 if it isn't waiting for the student |
| `POST /api/parent-links/{id}/decline` | the link's student | — | the request, now `rejected` | 404; 409 as above |
```

**After**

```text
| `GET /api/parent-links` | student, parent | — | the user's links and requests, each with its `status` (`waiting_for_student`, `approved`, `rejected`) and, when rejected, its note, if any: for a student, the parents' names and emails; for a parent, the students' names, and for an approved link also their `id` and section | — |
| `POST /api/parent-links` | parent | `relationship`, `method`, and that method's fields (`spec/roles/parent.md` §2): `code`: `code`; `details`: `studentNumber`, `name`, `email`; `name_number`: `studentName`, `studentNumber`. Another method's fields are ignored | `code`: 201, the link, `approved`; the code stops working. `details`: 201, the request, `waiting_for_student`. `name_number`: 202, with no body, whether or not a student matches; a match makes a `waiting_for_student` request. A student is matched among active students by their student number, then `details` by a guardian detail with the same name (ignoring case) and email, `name_number` by the same full name (ignoring case). A rejected request between the same parent and student is replaced by the new one | 422: "Choose how to link." (`method`); the field messages of `spec/roles/parent.md` §2; 422 (`code`): "This code isn't valid. Ask the student for a new one." (wrong, expired or used); 422 (`details`): "These details don't match a student's guardian details. Ask the student to check their Settings."; `code` and `details`, 409: "You're already linked to this student, or waiting for them to confirm." (`name_number` answers 202 instead); 429 after five a minute |
| `POST /api/parent-links/{id}/allow` | the link's student | — | the link, now `approved` | 404; 409 if it isn't waiting for the student |
| `POST /api/parent-links/{id}/decline` | the link's student | — | the request, now `rejected` | 404; 409 as above |
```

### A7 · §5.8, the administrator's endpoints

**Why:** All of them go. The number stays, so §5.9 keeps its own.

**Before**

```text
### 5.8 Administrator

Every endpoint here is for the `admin` role only. Lists are paginated (§1).

| Method and path | Accepts | Returns | Errors |
| --- | --- | --- | --- |
| `GET /api/admin/summary` | — | `waitingProfessors`, `waitingRequests`, `waitingParentLinks`, and `accountsByRole` (a count for each role) | — |
| `GET /api/admin/users` | `role`, `status`, `search` (name or email), `page` | accounts, newest first: `id`, `name`, `email`, `role`, `status`, `registeredAt`; a student's `programSection` | — |
| `GET /api/admin/users/{id}` | — | one account, as in the list plus `mustChangePassword`, with its `parentLinks` (as a student or as a parent): `id`, `relationship`, `status`, `otherId`, `otherName`, `otherEmail`, `createdAt` | 404 |
| `POST /api/admin/users` | `name`, `email`, `temporaryPassword` | 201, a new administrator who must change the password | 422: F1's name, email and password messages; "An account already uses this email." |
| `PATCH /api/admin/users/{id}` | `status` (`active` or `deactivated`) | the account. Deactivating signs out its sessions | 422: "You can't deactivate your own account.", "At least one administrator must stay active." or, for a professor waiting for approval, "This professor is waiting for approval. Approve or reject them first." |
| `POST /api/admin/users/{id}/approve` | — | the professor, now `active` | 409 if not a pending professor |
| `POST /api/admin/users/{id}/reject` | — | the professor, now `deactivated`; its sessions are signed out | 409 as above |
| `PUT /api/admin/users/{id}/temporary-password` | `password` | 204. The account must change it, and its sessions are signed out | 422: F1's password rules |
| `GET /api/admin/verification-requests` | `status`, `page` | requests, waiting ones first, then the newest: `id`, `status`, `student` (`id`, `name`, `email`), `subjectCode`, `subjectName`, `programSection`, `professorName` (as typed), `requestedAt`, `note`, `proposedClass` (as in `classes`), `decidedBy` (a name), `decidedAt` | — |
| `POST /api/admin/verification-requests/{id}/propose-link` | `classId` (a professor's class) | the request, now `link_proposed` | 409: "This request is no longer waiting for a decision."; 422: "Choose a class a professor teaches." or "This student is already in that class." |
| `POST /api/admin/verification-requests/{id}/reject` | `note` (required, up to 200 characters) | the request; the class becomes `rejected` (still usable) | 409 as above; 422: "Write a note for the student." or "Keep the note to 200 characters or fewer." |
| `GET /api/admin/classes` | `search` (subject code or name, section, professor), `semester`, `kind` (`professor` or `student`), `page` | classes, newest first, with their student counts: `id`, `subjectCode`, `subjectName`, `programSection`, `semester`, `academicYear`, `professorName`, `kind`, `status`, `studentCount`; professors' classes are the ones to pick for a link | — |
| `GET /api/admin/classes/{id}` | — | the class as in the list, with `ruleName` and its `roster`: each student's `id`, `name`, `email` and `programSection`. No scores or grades | 404 |
| `GET /api/admin/subjects` | `search` (code or name), `page` | the subject catalogue, by code then name: `id`, `subjectCode`, `subjectName`, `classCount` | — |
| `PATCH /api/admin/subjects/{id}` | `subjectCode` (saved in capitals, up to 20 characters), `subjectName` (up to 100) | the subject | 422: "A subject with this code and name already exists.", "Enter the subject code.", "Enter the subject name." |
| `GET /api/admin/parent-links` | `status`, `page` | parent link requests, waiting ones first (never one still waiting for the student): the parent, the relationship, the student (name, number, section), the variant, the date | — |
| `POST /api/admin/parent-links/{id}/approve` | — | the link, now `approved`: `id`, `status`, `method`, `relationship`, `parent` (`id`, `name`, `email`), `student` (`id`, `name`, `email`, `studentNumber`, `programSection`), `requestedAt`, `note`, `decidedBy`, `decidedAt`; the list's items have the same fields | 409: "This request was already decided." (also for one still waiting for the student) |
| `POST /api/admin/parent-links/{id}/reject` | `note` (required, up to 200 characters) | the link, now `rejected` | 409 as above; 422: "Write a note for the parent." or "Keep the note to 200 characters or fewer." |
| `DELETE /api/admin/parent-links/{id}` | — | 204. Any link or request, with its `parent_link.removed` entry | 404 |
| `GET /api/admin/audit-logs` | `userId`, `action`, `from`, `to` (Manila days, `Y-m-d`), `page` | the activity log, newest first: `id`, `at`, `adminId`, `adminName`, `action`, `subjectType`, `subjectId`, `summary` | 422: "The end date must be on or after the start date." |

Each administrator action writes an `audit_logs` row in the same transaction as the action itself:
who, what, which record, a short summary, when (`spec/roles/admin.md` §9, owner decision, CP3, 2026-11-29). A
temporary password is never written to it.
```

**After**

```text
### 5.8 Administrator (removed)

Removed with the administrator role (owner decision, 2026-12-23). The account and subject actions
that remain are server commands (`SPEC.md` §6).
```

### A8 · §6, the Student Hub's endpoints

**Why:** No accept or decline.

**Before**

```text
| Student Hub, My Subjects (F2, F3) | `enrolments`, `semesters/current` | `enrolments` (Add subject, join), `verification-requests/{id}/accept-link` or `decline-link` |
```

**After**

```text
| Student Hub, My Subjects (F2, F3) | `enrolments`, `semesters/current`, `classes/join/{code}` | `enrolments` (Add subject, join) |
```

### A9 · §7, pagination

**Why:** Nothing is paginated.

**Before**

```text
- **Pagination:** `paginate()` with API Resources for the administrator's lists; other lists are
  bounded by one user's own data.
```

**After**

```text
- **No pagination:** every list is bounded by one user's own data.
```

### A10 · §7, transactions

**Why:** Commands instead of administrator actions.

**Before**

```text
- **Transactions** (`DB::transaction`) for writes that change several rows: joining with a link,
  official scores and their history, deleting a rule with a replacement, deleting an account, and
  every administrator action with its log entry.
```

**After**

```text
- **Transactions** (`DB::transaction`) for writes that change several rows: joining with a link,
  official scores and their history, deleting a rule with a replacement, deleting an account, and
  every server command with its log entry (`SPEC.md` §6).
```

## `spec/data-model.md`

### D1 · `users`

**Why:** The app's own lists shrink; the enum columns stay as they are.

**Before**

```text
| `role` | enum: `student`, `professor`, `admin`, `parent` | |
| `status` | enum: `active`, `pending`, `deactivated` | New professors start `pending` (`SPEC.md` §6) |
| `deactivated_at` | timestamp, null | Set when an administrator deactivates the account, cleared on reactivation. The two-year deletion counts from it (`SPEC.md` §6) |
| `must_change_password` | boolean, default false | Set by a temporary password (`spec/roles/admin.md` §4) |
```

**After**

```text
| `role` | enum: `student`, `professor`, `parent` | `admin` is no longer used (T-JM-117). The enum still lists it, because TiDB doesn't document removing a value |
| `status` | enum: `active`, `deactivated` | Every new account is `active`. `pending` is no longer used, and stays in the enum as `admin` does |
| `deactivated_at` | timestamp, null | Set when a server command deactivates the account, cleared on reactivation. The two-year deletion counts from it (`SPEC.md` §6) |
| `must_change_password` | boolean, default false | Set by a temporary password (`SPEC.md` §6, Server commands) |
```

### D2 · `profiles`

**Why:** The A/B test ends, and the column is dropped. After: the line is removed.

**Before**

```text
| `parent_link_variant` | enum: `code`, `details`, `name_number`, null | Parents only: the A/B variant given at random when they register, or the first time an older parent account signs in (`spec/roles/parent.md` §2) |
```

**After:** nothing; the line is removed.

### D3 · `school_classes.status`

**Why:** Nothing is rejected any more.

**Before**

```text
| `status` | enum: `verified`, `pending`, `rejected` | A professor's class is `verified`. A student-made one starts `pending`, and is `rejected` if an administrator rejects its request; it never becomes `verified` itself, because a link replaces it with an enrolment in the professor's class (`spec/roles/admin.md` §5) |
```

**After**

```text
| `status` | enum: `verified`, `pending`, `rejected` | A professor's class is `verified`, and a student-made one, the student's own subject, is `pending`; a link replaces it with an enrolment in the professor's class (`spec/roles/professor.md` §6). `rejected` is no longer used (T-JM-117) |
```

### D4 · `verification_requests`

**Why:** Kept as history only.

**Before**

```text
**`verification_requests`** (a student-made class waiting for an administrator; F3)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key to `school_classes`, cascade on delete | The student's class. Removing the subject removes the request |
| `requested_by` | foreign key to `users`, cascade on delete | |
| `requested_professor_name` | string(100), null | |
| `status` | enum: `pending`, `link_proposed`, `linked`, `rejected` | `spec/roles/admin.md` §5. There is no approval without a link |
| `proposed_class_id` | foreign key to `school_classes`, null, set null on delete | The professor's class an administrator proposed |
| `note` | string(200), null | The administrator's note, shown to the student |
| `decided_by` | foreign key to `users`, null, set null on delete | |
| `decided_at` | timestamp, null | |
| timestamps | | |

The subject code, name, section and rule that today's `verificationQueue` copies are read through
the class.
```

**After**

```text
**`verification_requests`** (history only: nothing reads or writes it since T-JM-117)

Until 2026-12-23 a student-made class waited here for an administrator to link it to its
professor's class. The rows are kept.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key to `school_classes`, cascade on delete | The student's class, or the professor's once linked. Removing the subject removes the request |
| `requested_by` | foreign key to `users`, cascade on delete | |
| `requested_professor_name` | string(100), null | |
| `status` | enum: `pending`, `link_proposed`, `linked`, `rejected` | As it was when the request was decided or closed |
| `proposed_class_id` | foreign key to `school_classes`, null, set null on delete | The professor's class that was proposed |
| `note` | string(200), null | |
| `decided_by` | foreign key to `users`, null, set null on delete | Null once the administrator's account was deleted |
| `decided_at` | timestamp, null | |
| `closed_at` | timestamp, null | Set by T-JM-117's migration on the requests still open |
| timestamps | | |
```

### D5 · `parent_links`

**Why:** The student decides.

**Before**

```text
| `method` | enum: `code`, `details`, `name_number` | The A/B variant the request came through |
| `status` | enum: `waiting_for_student`, `pending`, `approved`, `rejected` | A variant B or C request starts `waiting_for_student`; allowing it makes it `pending` (waiting for an administrator); declining makes it `rejected`, with `decided_by` set to the student and no note. Only `approved` links show anything (`spec/roles/parent.md` §2) |
| `note` | string(200), null | The administrator's note on a rejection, shown to the parent |
| `decided_by` | foreign key to `users`, null, set null on delete | |
| `decided_at` | timestamp, null | |
| timestamps | | |

Unique on (`parent_id`, `student_id`). A variant C request that matches no student makes no row.
```

**After**

```text
| `method` | enum: `code`, `details`, `name_number` | The way the parent chose |
| `status` | enum: `waiting_for_student`, `pending`, `approved`, `rejected` | A link code makes it `approved` at once. The other two start `waiting_for_student`; allowing makes it `approved`, declining `rejected`. Only `approved` links show anything (`spec/roles/parent.md` §2). `pending` is no longer used (T-JM-117) |
| `note` | string(200), null | On requests rejected by an administrator, or by T-JM-117's migration; the parent and the student see it. New rejections have none |
| `decided_by` | foreign key to `users`, null, set null on delete | The student who agreed or declined |
| `decided_at` | timestamp, null | |
| timestamps | | |

Unique on (`parent_id`, `student_id`). A `name_number` request that matches no student makes no row.
```

### D6 · `student_guardians`, the title

**Why:** No variants.

**Before**

```text
**`student_guardians`** (the guardian details a student enters in Settings; variant B)
```

**After**

```text
**`student_guardians`** (the guardian details a student enters in Settings; the `details` way uses them)
```

### D7 · `student_guardians.email`

**Why:** No variants.

**Before**

```text
| `email` | string | Stored in lowercase. A variant B request matches on the name (ignoring case) and the email |
```

**After**

```text
| `email` | string | Stored in lowercase. A `details` request matches on the name (ignoring case) and the email |
```

### D8 · `audit_logs`

**Why:** It records the server commands from now on.

**Before**

```text
**`audit_logs`** (administrators' actions; `spec/roles/admin.md` §9)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `user_id` | foreign key to `users`, null, set null on delete | The administrator |
| `action` | string(60) | For example `professor.approved`, `parent_link.rejected`, `user.temporary_password` |
| `subject_type` | string(60) | The kind of record, for example `user` or `verification_request` |
| `subject_id` | unsignedBigInteger | The record's id |
| `summary` | string(255) | A short summary of the change. Never a password |
| timestamps | | `created_at` is when it happened |

Rows are written by the API and never edited or deleted from the app. Each row is kept for two
years from `created_at`, then deleted by a daily scheduled job (Laravel's `Prunable` models,
`php artisan model:prune`) (owner decision, 2026-11-29).
```

**After**

```text
**`audit_logs`** (the activity log: server commands, and administrators' actions until 2026-12-23)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `user_id` | foreign key to `users`, null, set null on delete | The administrator who acted, for old entries; null for a server command, and once that account was deleted |
| `source` | string(20), default `admin` | `command` for a server command, `admin` for the old entries |
| `action` | string(60) | `user.deactivated`, `user.reactivated`, `user.temporary_password` or `subject.updated`; old entries also have others, such as `professor.approved` |
| `subject_type` | string(60) | The kind of record, for example `user` or `subject` |
| `subject_id` | unsignedBigInteger | The record's id |
| `summary` | string(255) | A short summary of the change. Never a password |
| timestamps | | `created_at` is when it happened |

Rows are written in the same transaction as the change, and no screen shows, edits or deletes
them. Each row is kept for two
years from `created_at`, then deleted by a daily scheduled job (Laravel's `Prunable` models,
`php artisan model:prune`) (owner decision, 2026-11-29).
```

### D9 · Relationships

**Why:** Requests are history; commands have no account.

**Before**

```text
- A student-made class has at most one verification request.
- A parent and a student are linked through `parent_links`, which shows anything only once
  `approved`. A student has at most one link code, and any number of guardian details.
- An audit log entry belongs to the administrator who acted, and names one record.
```

**After**

```text
- A student-made class has at most one verification request (history only).
- A parent and a student are linked through `parent_links`, which shows anything only once
  `approved`. A student has at most one link code, and any number of guardian details.
- An audit log entry names one record, and the administrator who acted if it is an old one.
```

### D10 · Seed data, the accounts

**Why:** No seeded administrator.

**Before**

```text
- student `Ysa Ang` (`ysa@student.edu`), professor `Prof. Maria Santos` (`maria@faculty.edu`,
  `active`) and administrator `System Admin` (`admin@compugrade.edu`), with today's demo
  passwords. `admin` is too short for the password rules (F1), so the seeded administrator gets
  `password123` like the others
```

**After**

```text
- student `Ysa Ang` (`ysa@student.edu`) and professor `Prof. Maria Santos` (`maria@faculty.edu`),
  both `active`, with today's demo passwords
```

### D11 · Seed data, Ysa's own subject

**Why:** The request goes, the subject stays.

**Before**

```text
- the request `REQ-1`, pointing to a second, student-made subject of Ysa's (owner decision, CP3, 2026-11-29)
```

**After**

```text
- a second, student-made subject of Ysa's, `GE101` (owner decision, CP3, 2026-11-29)
```

### D12 · The QA testers

**Why:** No administrator accounts on the test site, so no `QA_PASSWORD`.

**Before**

```text
On the test site only, `php artisan db:seed --class=QaSeeder` adds the QA testers
(`qa_testers`) and, for each tester who tests the `admin` role, their administrator account
`<lastname>.admin@qa.test`, with the password `QA_PASSWORD` from `.env`. It only adds what is
missing, so running it again changes nothing, and it refuses to run with `APP_ENV=production`.
`DatabaseSeeder` never calls it.
```

**After**

```text
On the test site only, `php artisan db:seed --class=QaSeeder` adds the QA testers
(`qa_testers`); each tester registers their own accounts. It only adds what is
missing, so running it again changes nothing, and it refuses to run with `APP_ENV=production`.
`DatabaseSeeder` never calls it.
```

## `spec/roles/admin.md`

### R1 · The whole file

**Why:** the role it describes is gone.

**Before:** the file as it is on `main` (233 lines, §1 to §12).

**After:** the file is deleted. Git keeps its history, and what stays of it is in S6 (the server
commands), P6 (linking) and PA2 (parent links).
