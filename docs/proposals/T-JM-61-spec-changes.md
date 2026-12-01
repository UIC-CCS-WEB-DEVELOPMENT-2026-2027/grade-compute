# T-JM-61 · Spec changes for approval

Step 1 of the protocol in `AGENTS.md` §2: the exact text of every spec edit T-JM-61 proposes,
with the reason. Nothing here is the spec until the owner approves it (twice) and it is written
into `SPEC.md` or `spec/`. When every approved edit is applied, this file is deleted in the same
commit.

Sources: the document audit of 2026-12-01; the owner's decisions of 2026-12-01 (scope, the parents'
A/B test, the professor workflow); the college grading sheets the owner supplied
(`TEMPLATE_undergrad.xlsx`, `Masters.xlsx`); DepEd Order No. 015, s. 2026 (official PDF, read by
OCR).

Edits are grouped: **A** catch-up (the spec says what is built), **B** the owner's scope decisions,
**C** grading for every school level and the professor workflow. Each has an id for approving it
alone ("approve A1–A9, B1–B4, not C3").

---

## A. Catch-up: the spec says what is built

### A1. `SPEC.md`, "Where things are": the feature numbers

Reason: features now run to F25.

Before (twice): `F1–F20`
After (twice): `F1–F25`

### A2. `SPEC.md` §2: the app is deployed

Reason: T-JM-8 is done; the back-end plan is finished (it moves to `docs/archive/`, see A12).

Before:

```
**Today** the student experience runs on the back end below (T-JM-3 to T-JM-6): sign-in and
every student screen read and write through the API. Deploying it (T-JM-8) is still to come.

**The back end** (T-JM-3 to T-JM-8, `docs/LARAVEL_PLAN.md`). Phase 1 moves onto
a shared back end:
```

After:

```
**Today** the student experience runs on the back end below and is deployed (T-JM-3 to T-JM-8):
the React app on Vercel (`https://grade-compute.vercel.app`) and the API on Render, with its
database on TiDB Cloud.

**The back end** (T-JM-3 to T-JM-8, `docs/archive/LARAVEL_PLAN.md`). Phase 1 runs on
a shared back end:
```

Before: `` `spec/data-model.md` §5 every table. Once it is built, only per-browser display choices stay in ``
After: `` `spec/data-model.md` §5 every table. Only per-browser display choices stay in ``

### A3. `SPEC.md` §2: "After the clean-up job"

Reason: some of these are built.

Before:

```
**After the clean-up job.** These are owner-approved follow-up branches, not part of this job, and none of them is built yet:

- **Branding:** logo, product name, favicon and page title.
- **Semesters:** show the class's real semester on Subject Detail (AUDIT B7), and assign semesters without depending on today's date (AUDIT B12). With the back end, each class stores its semester
  and academic year, and the server works out the current semester in Manila time.
- **Features the UI already points to:** the CSV export promised in the sidebar Help, a real "Recent Updates" feed, and the header bell and profile menu (AUDIT B13).
- **Gauge enhancements (F17):** details to be decided then.
```

After:

```
**After the clean-up job.** Owner-approved follow-up branches:

- **Branding:** logo, product name, favicon and page title. Not built yet (T-16).
- **Semesters:** built (T-4, T-JM-6). Each class stores its semester and academic year, Subject
  Detail shows it (AUDIT B7), and the server works out the current semester in Manila time
  (AUDIT B12).
- **Features the UI already points to:** the CSV export promised in the sidebar Help, a real
  "Recent Updates" feed, and the header bell and profile menu (AUDIT B13). Not built yet (T-1 to
  T-3).
- **Gauge enhancements (F17):** details to be decided then (T-14).
```

### A4. `SPEC.md` §6: roles and access as the API enforces them

Reason: §6 still says rules are shared (they belong to their creator now), keeps the browser-era
list (a) to (g), and puts `[PLANNED]` over what is built.

Before: everything from `## 6. Roles and access (today)` down to the line before
`**Accounts**` (the "today" list, the (a)–(g) list and the heading `### With the back end — [PLANNED]`
with its first paragraph).

After:

```
## 6. Roles and access

The server enforces everything below: a Laravel policy checks each request, and the React app
only hides what a role can't use. A request that breaks a rule is refused with 403, or 404 for a
record the caller may not see (`spec/api.md`). The student's side is built; the professor,
administrator and parent workspaces are `[PLANNED]` (T-JM-9 to T-JM-11), and until each is built
its role is locked (below).
```

Before (the paragraph at the end of §6):

```
When the back end is built, today's non-student pieces are replaced: (a) and (b) by the account
statuses and the coming-soon page above, (d) by the seeder's accounts (`spec/data-model.md` §5),
and (e) by the `verification_requests` table and the administrator's workspace
(`spec/roles/admin.md`).
```

After: removed.

Before: `` in while their workspace doesn't exist yet sees today's messages (§6 (b)): "Login verified. The ``
After: `` in while their workspace doesn't exist yet sees these messages (F1): "Login verified. The ``

The rest of §6 (accounts, the table, the rules, locked roles) stays as it is.

### A5. `SPEC.md` §7: empty states are built

Before: `- **Empty states:** every list and screen says what's happening and offers the next step — `[PLANNED]` (F23).`
After: `- **Empty states:** every list and screen says what's happening and offers the next step — `[BUILT]` (F23).`

### A6. `spec/features.md` F24 and F25

Reason: the 404 page is built; F25 wrongly says Subject Detail has no header (only its "isn't
available" state hides it).

Before: `` - With the back end `[PLANNED]` (T-JM-6): when the API answers 404 for a record (`spec/api.md` §4), the same page says ``
After: `` - Through the API (T-JM-6): when the API answers 404 for a record (`spec/api.md` §4), the same page says ``

Before:

```
- **Where:** a "QA task" button in the header opens the panel, a sheet from the right. It is on
  every signed-in screen with the header (Subject Detail has none), and shows only once the API
  has answered that the account is a tester's.
```

After:

```
- **Where:** a "QA task" button in the header opens the panel, a sheet from the right; on phones
  the button is an icon, still named "QA task". It is on every signed-in screen with the header
  (all but Subject Detail's "isn't available" state), and shows only once the API has answered
  that the account is a tester's.
```

### A7. `spec/api.md`: the title and intro

Before:

```
# CompUGrade — API `[PLANNED]`

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11. Sign-in and the student endpoints (§5.1 to §5.5, and
the student's side of §5.7) are built (T-JM-4, T-JM-5), and the React app uses them (T-JM-6).
```

After:

```
# CompUGrade — API

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11. Sign-in, the student endpoints (§5.1 to §5.5, and the
student's side of §5.7) and the QA routes (§5.9) are built (T-JM-4, T-JM-5, T-JM-51), and the
React app uses them (T-JM-6).
```

Before (twice): `` `docs/LARAVEL_PLAN.md` ``
After (twice): `` `docs/archive/LARAVEL_PLAN.md` ``

### A8. `spec/data-model.md` §5: the replaced browser database and the seeders

Reason: the browser database is gone; its 40-line description is history, and the seed note names
a file that no longer exists.

Before: from `## 5. Data model (as implemented)` down to the line before `### With the back end`
(the "Storage" list, the browser tables, relationships, seed data and `localStorage` keys).

After:

```
## 5. Data model

Every account and record lives in the API's database (below). Until T-JM-6 the app kept its data
in the browser (`localStorage` `compugrade_db`, seeded from `db.json`); that database and its seed
file are gone, and the shape they had is kept in `docs/AUDIT.md` §5. The tests' fixture
`frontend/src/test/seedDb.json` still uses it, because `frontend/src/lib/` reads the same record
shape.
```

Before: `` `php artisan migrate:fresh --seed` fills the database from `frontend/src/services/db.json`, with ``
After: `` `php artisan migrate:fresh --seed` fills the database from the seeders in `backend/database/seeders/` (written from the old `db.json`), with ``

The heading `### With the back end` becomes `### Storage and tables`.

### A9. The role specs: where each role lands, sidebars, empty states

Reason: T-JM-61's "Done when" asks for them; the professor's sidebar is the only one specified.

`spec/roles/professor.md`, "Screens" (§8 today, §13 after C3), after the table, add:

```
After signing in, an active professor lands on `/professor/classes`. Every list and screen
follows F23's empty-state and "couldn't load" pattern; T-JM-9 writes their wording into this file
through the protocol before it builds them.
```

`spec/roles/admin.md` §11, after the screens table, add:

```
After signing in, an administrator lands on `/admin`. The sidebar has Overview, Professors,
Requests, Classes, Parent links, Accounts, Subjects, Activity and Settings, each showing its
waiting count where it has one. Every list and screen follows F23's empty-state and "couldn't
load" pattern; T-JM-10 writes their wording here through the protocol before it builds them.
```

`spec/roles/parent.md` §6, after the screens table, add:

```
After signing in, a parent lands on `/parent`. The sidebar has Students (with the linked
students listed under it) and Settings. Every list and screen follows F23's pattern; T-JM-11
writes the wording here through the protocol before it builds them.
```

Headers: in each role file, "Nothing in this file is built yet: the workspace is T-JM-9, after
the switch-over to the back end." (and the admin and parent equivalents) become "Not built yet:
the workspace is T-JM-9." / "… T-JM-10, after the professor's (T-JM-9)." / "… T-JM-11, after the
administrator's workspace (T-JM-10). The student's side of §2 is built (T-JM-55)." In
`parent.md`, the sentence "The data privacy review (T-JM-27) may change §2 before the portal is
built." is removed (the review is done, T-JM-49).

### A10. `spec/roles/parent.md` §2: the A/B test (privacy review PR6)

Reason: owner decision, 2026-12-01.

Before:

```
**The A/B test** compares the variants by the share of parents who send a request, how long it
takes, and the share of requests approved, from the request records only (each records its
variant). Whether parents must be told about the test, and asked first, is for the privacy review
(T-JM-27). When the test ends, the owner keeps one variant.
```

After:

```
**The A/B test** compares the variants by the share of parents who send a request, how long it
takes, and the share of requests approved, from the request records only (each records its
variant). Every parent gets a variant at random, on the test site and in production alike, until
the owner ends the test and keeps one variant (owner decision, 2026-12-01; privacy review PR6).
```

### A11. `spec/features.md` F21: the archived plan

Before: `` - **Planned** (`docs/ACCESSIBILITY_PLAN.md` §2): further options, ``
After: `` - **Planned** (`docs/archive/ACCESSIBILITY_PLAN.md` §2): further options, ``

### A12. Moving the two finished plans (not a spec edit; needs the owner's OK)

With A2, A7 and A11, nothing in the spec links to `docs/LARAVEL_PLAN.md` or
`docs/ACCESSIBILITY_PLAN.md` any more. T-JM-61 would move both to `docs/archive/` in a moves-only
commit and repoint the other documents' links (outside its Areas, so the owner's OK is needed).

---

## B. The owner's scope decisions (2026-12-01)

### B1. `SPEC.md` §2: what is excluded

Before:

```
**Excluded from Phase 1 and from the role workspaces:**

- integrations (Google Classroom, Microsoft Teams), bulk CSV or Excel upload and export
- email and SMS notifications and alerts
- chat, tickets and "Report a problem", until their specs are approved (T-JM-36 to T-JM-38)
- several schools in one deployment
- everything in §8
```

After:

```
**Approved, each built only once its spec is written and approved:**

- email and SMS notifications and alerts (owner decision, 2026-12-01)
- chat, tickets and "Report a problem" (T-JM-36 to T-JM-38; owner decision, 2026-12-01)

**Excluded for now:**

- several schools in one deployment (owner decision, 2026-12-01)
- the long-term vision in §8 until the owner brings an item forward
```

### B2. `SPEC.md` §8: the long-term vision is approved, on the back burner

Before: `## 8. Long-term vision (Phase 2 and beyond — not in scope)` and its first line
`- **Professor workspaces:** create classes, set computation formulas, push official grades.`

After:

```
## 8. Long-term vision (approved, on the back burner)

The owner approved every item below on 2026-12-01, but none is scheduled: each is complex and
changes a lot, so it waits until the owner brings it forward, as its own task with its own spec.
The professor workspace, once listed here, is planned now (§2, `spec/roles/professor.md`).
```

The other items stay, with these changes:
- `**Parental portals and alerts:** linked accounts, plus email or SMS summaries and threshold alerts.`
  → `**Parent alerts:** email or SMS summaries and threshold alerts (the parent portal itself is planned in §2).`
- `**Integrations:** Google Classroom and Microsoft Teams sync, bulk Excel/CSV upload and export.`
  → `**Integrations:** Google Classroom and Microsoft Teams sync, and bulk import of a whole school's records. (Excel import and export for one class is part of the professor workspace, `spec/roles/professor.md` §12.)`
- `**Secondary audiences** in §1.` → `**Every school level as an audience:** elementary and high-school learners, counsellors and parents, alongside college students (§1). Grading for every level is specified in §4 already (C1).`

### B3. `SPEC.md` §9: the backlog

Before: the whole of §9 (the three agent suggestions and the owner's homepage hero).

After:

```
## 9. Backlog

- **Interactive homepage hero:** approved (owner decision, 2026-12-01), task T-12: the sign-in
  page's hero becomes something visitors can try, such as a grade calculator; a professor sees a
  grade inputter. Its spec comes first, through the protocol.

Done and removed (2026-12-01): hashing passwords (the back end stores bcrypt hashes, AUDIT B15)
and linking Settings to the signed-in account (AUDIT B4). Which other bugs in `docs/AUDIT.md` §12
to fix is decided one task at a time on `docs/BOARD.md`.
```

### B4. `SPEC.md` §2: every school level

Reason: owner decision, 2026-12-01: CompUGrade is for elementary, high school and university, and
the computation rule carries that flexibility.

Add after the "After Phase 1, specified ahead and built one at a time" list:

```
**Every school level.** CompUGrade serves elementary, high-school and college classes. A school
level changes only the class's settings and its rule's settings (grading periods, score
conversion, rounding, the grade scale and its descriptors; `spec/grading-rules.md` §4,
`spec/roles/professor.md` §8), never the app's screens or the grading engine. The Philippine
public-school rules are those of DepEd Order No. 015, s. 2026.
```

---

## C. Grading for every school level and the professor workflow

Basis: the owner's college sheets and DepEd Order No. 015, s. 2026. Everything here is
`[PLANNED]`: built with or after the professor workspace (T-JM-9), each part switchable, so that
a rule or class with every setting at its default grades exactly as today.

### C1. `spec/grading-rules.md` §4: rule settings (new section, appended)

```
**Rule settings for every school level — `[PLANNED]`** (owner decision, 2026-12-01)

Each rule may carry the settings below. Every one has a default that gives today's behaviour, so
existing rules don't change.

- **Score conversion** (default: none). How a score becomes a percentage:
  - *none:* `score / maxScore × 100`, as today
  - *linear base:* `score / maxScore × (100 − base) + base`, applied to each task. With base 40
    (the college sheets): 0 becomes 40 and a full score 100
  - *table:* the term's initial grade is looked up in a conversion table (for example DepEd's
    adjusted transmutation table for SY 2026–2027, where an initial grade of 70.00 becomes 75)
- **Component totals** (default: off). When on, a criterion's grade is its total score over its
  total maximum (DepEd: `total raw score / highest possible score × 100`), instead of the mean of
  its task percentages.
- **Empty tasks** (default: not counted). *Counted as zero* makes a task with no score count as
  0 (the undergraduate sheet). It applies to the official grade; the expected grade and the
  sandbox keep treating empty tasks as still to come.
- **Rounding** (default: none). The term grade and the final grade may be rounded to a whole
  number (DepEd, the Master's sheet). Display rounding (above) is unchanged.
- **Passing grade** (default 75), used by the status, the history's passing line and every count
  of who passed. "At or above the passing grade" passes, everywhere.
- **Grade scale** (default: none). A table that turns the grade into another scale, for example
  99+ → 1.0, 97–98 → 1.1, … below 81 → 2.0 (the Master's sheet), shown beside the grade.
- **Descriptors** (default: Passing, Below passing, No grades yet, as today). A table of ranges
  and words, for example DepEd's Advancing (90–100), Benchmarking (80–89), Connecting (75–79),
  Developing (65–74) and Emerging (0–64), or "Passed" / "No Credit".
- **Final grade** (default: the mean of the term grades that have one). The class's grading
  periods (`spec/roles/professor.md` §8) decide which terms there are.

A criterion may also be marked a **course outcome** (`spec/roles/professor.md` §9).
```

### C2. `spec/grading-rules.md` §4: rule templates (appended after C1)

```
**Template rules for school levels — `[PLANNED]`.** The seeder adds templates, read-only and
duplicated before use (F10):

- "College, outcomes-based (CO1–CO3)": each course outcome 30% TLA and 70% AT, the outcomes
  averaged for 70%, the exam 30%; linear base 40; empty tasks counted as zero
- "College, Master's": TLA 30%, assessment tasks by course outcome 40%, exams 30%; linear base
  40; rounded; the 1.0–2.0 scale; "Passed" below 1.8, otherwise "No Credit"
- DepEd, one per subject group of DO 015, s. 2026 Tables 9 and 10 (for example English, Filipino,
  Mathematics, Science, AP and GMRC/VE: Written/Oral Works 20%, Performance Tasks 50%,
  Examinations 30%, with Examinations split 30/30/40 into Summative Tests 1 and 2 and the Term
  Exam); component totals; rounded; DepEd's descriptors; the adjusted transmutation table for SY
  2026–2027 and no conversion from SY 2027–2028
```

### C3. `spec/roles/professor.md`: class settings, outcomes, attendance, the grid, Excel (new §8–§12)

The header sentence becomes "Not built yet: the workspace is T-JM-9. §8–§12 add the settings and
tools that match the grading sheets teachers use today (owner decision, 2026-12-01)." New
sections, before `## 8. Screens` is renumbered to stay last (the new sections are §8–§12 and
Screens and "Not in this version" become §13 and §14; references elsewhere updated):

```
## 8. Class settings — `[PLANNED]`

- **Grading periods:** Prelim, Midterm and Finals (default); one period for the whole course
  (a graduate class); or Term 1 to Term 3 (DepEd's three-term school year). Students see the
  class's periods on Subject Detail and the sandbox.
- **School level:** college, senior high, junior high or elementary. It only suggests templates
  (`spec/grading-rules.md` §4); it changes nothing by itself.
- Every setting can be changed while the class has no official scores; after that, a change
  shows the impact warning first.

## 9. Course outcomes — `[PLANNED]`

- Any criterion of the class's rule can be marked a **course outcome** (CO1, CO2, …), with a
  passing mark (default 75; the Master's sheet uses 85) and an attainment target (default 70% of
  students).
- The **attainment report**, per term and for the course: for each outcome, the number of students
  at or above its passing mark, the number below, the rate, and "Attained" when the rate reaches
  the target. Students don't see it.

## 10. Attendance — `[PLANNED]` (can be turned off per class)

- The professor adds class sessions (a date) and marks each student present, late or absent.
- A student's **absences** count 1 for each absence and 0.5 for each late (both changeable per
  class). Their **status** is Active, Consult (more than 3) or Drop (more than 6), with the
  thresholds set per class.
- The student sees their own attendance and status on Subject Detail. Attendance doesn't change
  the grade.

## 11. The grid and the class summary — `[PLANNED]`

- The official-scores grid (§5) works like a spreadsheet: the maximum score ("number of items")
  is a row at the top, edited in place; arrow keys, Tab and Enter move between cells; and a block
  of scores copied from Excel or Google Sheets can be pasted, filling the cells from the selected
  one. A pasted value that isn't a valid score is marked, and nothing is saved until it's fixed.
- Under the grid, a **summary row** for the term and for the final grade: the number of students
  passed, failed, and the pass rate.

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
```

`## 9. Not in this version` (to become §14) changes:

Before: `- uploading or exporting scores as CSV or Excel (`SPEC.md` §8)`
After: `- importing a whole school's records at once (`SPEC.md` §8)`

### C4. `spec/data-model.md` §5: the planned columns and tables

Appended at the end of the tables:

```
**Planned for the professor workspace's settings — `[PLANNED]`** (`spec/grading-rules.md` §4,
`spec/roles/professor.md` §8–§11). Their exact columns are written here through the protocol by
the task that builds them:

- `computation_rules.settings`: json, null: the rule settings (conversion, component totals, empty
  tasks, rounding, passing grade, grade scale, descriptors). Null means today's behaviour
- `computation_rules.criteria`: a leaf may carry `isOutcome`, its passing mark and its target
- `school_classes.grading_periods` and `school_classes.school_level`; the attendance settings
- `class_sessions` (a class's dates) and `attendance_marks` (a student's present, late or absent
  for one session)
```

---

## Changelog lines (`SPEC.md` §11), one per approved group

- `- **2026-12-01:** §2, §6, §7, F21, F24, F25, `spec/api.md`, `spec/data-model.md` §5 and the three role specs: the spec says what is built (deployed; roles and access as the API enforces them; the browser database removed; F25's header correction; landing pages, sidebars and empty states for the role workspaces) (T-JM-61, owner approved).`
- `- **2026-12-01:** `spec/roles/parent.md` §2: the parents' A/B test gives every parent a random variant on every site until the owner ends it (T-JM-61, privacy review PR6, owner approved).`
- `- **2026-12-01:** §2, §8, §9: notifications, chat, tickets and Report a problem approved; several schools excluded for now; the long-term vision approved on the back burner; the homepage hero approved (T-JM-12); every school level (T-JM-61, owner approved).`
- `- **2026-12-01:** §4 (`spec/grading-rules.md`), `spec/roles/professor.md` §8–§12, `spec/data-model.md` §5: rule settings and templates for every school level, class settings, course outcomes, attendance, the spreadsheet-like grid and Excel (on the back burner), all `[PLANNED]` (T-JM-61, owner approved).`
