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
