# CompUGrade — Specification

This file and the files in `spec/` record what CompUGrade is and does. They change only through the protocol in `AGENTS.md` §2.

- **Sources:** `docs/AUDIT.md` (what the code does, read at commit `7c3178a`) and `docs/project_details.md` (what the project intends).
- **Tags:** `[BUILT]` exists in code · `[PARTIAL]` partly exists · `[PLANNED]` in the project details, not in code.
- "Phase 1" and "Phase 2" in this file are **product** phases, not phases of the clean-up job.

## Where things are

Section and feature numbers (§1–§11, F1–F20) are the same in every file, so a reference
such as "SPEC.md §4" or "F9" still points to one place.

| Section | File | Read it when the task |
| --- | --- | --- |
| §1, §2, §6–§11 | this file | always |
| §3 Features (F1–F20) | `spec/features.md` | touches a screen or feature. Read only its F entries |
| §4 Grading rules | `spec/grading-rules.md` | computes, rounds or displays a grade, score, target or status |
| §5 Data model | `spec/data-model.md` | reads or writes stored data |
| Professor role `[PLANNED]` | `spec/roles/professor.md` | touches the professor workspace, a professor's classes, tasks or official scores |
| Administrator role `[PLANNED]` | `spec/roles/admin.md` | touches the administrator workspace, verification requests, parent link requests or the activity log |
| Parent role `[PLANNED]` | `spec/roles/parent.md` | touches the parent portal, parent links or guardian details |
| API `[PLANNED]` | `spec/api.md` | reads or writes data through the API, or adds an endpoint |

**Role specs.** Professor, parent and administrator workspaces are `[PLANNED]` (§6, F20).
When the owner approves a task for one, its spec starts as `spec/roles/<role>.md` (for
example `spec/roles/professor.md`), through the protocol. A role file describes only what
that role sees and does. For shared rules it links to §4 and §5 instead of repeating them.
The student is the only built role, so the student spec stays in `spec/features.md`.

**One changelog.** A change to any spec file is logged in §11 of this file.

## 1. Purpose and audience

CompUGrade turns syllabus grading rules into a dashboard. Students use it to track their official grades, enter their own scores, see how their grades are computed, and work out what they need to reach a target grade.

Goals (from the project details):

1. **Transparency:** students always know where they stand, without doing the maths by hand.
2. **Strategic learning:** students simulate future grades to decide where to put their effort.
3. **Standard grading expectations:** each subject's computation rule is applied accurately and automatically.

Audience:

- **Primary (Phase 1):** college and graduate students.
- **Secondary (future phases, all `[PLANNED]`):** high-school and elementary students, parents and guardians, professors and faculty, school counsellors and administrators.

## 2. Scope by phase

**Phase 1 (MVP)** is the student experience:

- sign-in
- the Student Hub
- subjects
- the 3-state grading engine
- the Target Grade Sandbox
- grade computation rules
- grade history
- account settings

**Today** the student experience runs on the back end below (T-JM-3 to T-JM-6): sign-in and
every student screen read and write through the API. Deploying it (T-JM-8) is still to come.

**The back end** (T-JM-3 to T-JM-8, `docs/LARAVEL_PLAN.md`). Phase 1 moves onto
a shared back end: `backend/`, a Laravel 12 REST API with Sanctum's cookie sign-in, stores every
account and record in a MySQL database (MySQL 8 on Laragon locally, TiDB Cloud when hosted). The
React app (`frontend/`) calls it through `frontend/src/services/`. Grades are still computed in
the browser by `frontend/src/lib/` (§4). The API stores rules and scores, checks every input, and
decides who may read and write each record (§6). `spec/api.md` lists every endpoint, and
`spec/data-model.md` §5 every table. Once it is built, only per-browser display choices stay in
`localStorage`: the sidebar's minimised state and the rule-card thumbnail.

**The test site (QA, M18).** A second copy of the app runs as a test site: the same Docker image,
hosts and deploy steps as production (T-JM-8), with its own TiDB database, `APP_ENV=staging`, and
its own front end (`docs/qa/SETUP.md`). Testers use it as real users would, cold starts and
redeploys included. Each tester has one account per role they test, `<lastname>.<role>@qa.test`,
with made-up details: the roles that register do so through the normal form, and `QaSeeder`
makes only the administrator accounts (`spec/data-model.md` §5). A tester's data builds up from
task to task (`docs/qa/TASKS.md`) and is reset only by the owner, with
`php artisan qa:reset <tester> --from=<QA-n>`, which restores the checkpoint that task starts
from. QA exists only on the test site and locally: with `APP_ENV=production` the seeder and every
`qa:` command refuse to run, and no account belongs to a tester. Testers ask for their tasks and
give feedback on the QA task panel (F25), which production leaves out.

**After Phase 1, specified ahead and built one at a time** (`[PLANNED]`, each in `spec/roles/`):

- **Professor workspace** (`spec/roles/professor.md`): classes with the professor's own rules,
  a roster with missing tasks, tasks, and official scores with their change history.
- **Administrator workspace** (`spec/roles/admin.md`): approving professor accounts and parent
  links, verifying student-added subjects by linking them to their professor's class, managing
  accounts and classes, and an activity log.
- **Parent portal** (`spec/roles/parent.md`): a read-only view of a linked student's official
  grades, once an administrator has approved the link.

Until a workspace is built, its role can sign in only to a page that says the workspace is coming
soon (§6). Registrar and school (client) accounts aren't specified yet (T-JM-35).

**Excluded from Phase 1 and from the role workspaces:**

- integrations (Google Classroom, Microsoft Teams), bulk CSV or Excel upload and export
- email and SMS notifications and alerts
- chat, tickets and "Report a problem", until their specs are approved (T-JM-36 to T-JM-38)
- several schools in one deployment
- everything in §8

**After the clean-up job.** These are owner-approved follow-up branches, not part of this job, and none of them is built yet:

- **Branding:** logo, product name, favicon and page title.
- **Semesters:** show the class's real semester on Subject Detail (AUDIT B7), and assign semesters without depending on today's date (AUDIT B12). With the back end, each class stores its semester
  and academic year, and the server works out the current semester in Manila time.
- **Features the UI already points to:** the CSV export promised in the sidebar Help, a real "Recent Updates" feed, and the header bell and profile menu (AUDIT B13).
- **Gauge enhancements (F17):** details to be decided then.

## 3. Features

Moved to `spec/features.md`.

## 4. Grading rules (exactly as implemented)

Moved to `spec/grading-rules.md`.

## 5. Data model (as implemented)

Moved to `spec/data-model.md`.

## 6. Roles and access (today)

- **Not signed in:** only `/` (log in or register).
- **Student:**
  - can use everything in §3, but only sees and edits their own enrolments and scores
  - can create, edit and delete any rule (rules are shared)
  - cannot enter official scores
- **Professor, parent, administrator:** `[PLANNED]`. No workspace exists for any of them. Intended:
  - the professor creates subjects with their own rules and enters official scores (F6, F10)
  - the administrator verifies subjects (F3)

The code contains, or contained, these non-student pieces. (f) and (g) are gone; the rest are kept. None of them gives access to anything:

- (a) **Registering as a Professor** saves the account and shows "Professor account created. Your workspace is coming soon."
- (b) **Professor and admin logins** are checked and then stopped, with "Login verified. The Professor Workspace is coming soon." or "Login verified. This workspace is not available yet."
- (c) **Commented-out routes and imports** in `frontend/src/app/App.jsx` point to professor and admin pages that don't exist.
- (d) **Seed accounts:** professor `U2` and admin `U3`.
- (e) **Verification data:** `verificationQueue` requests and the class `status` field. `addSubject` writes them, but no one can act on them yet.
- (f) **An unused prototype:** the "Dev: Switch Workspace" prototype (`src/pages/StudentSettingsPrototype.jsx`), with its CSS. It was dead code and was deleted in Phase 5a of the clean-up job (T5a.1; owner decision, Gate 3, 2026-11-11).
- (g) **Settings** shows the label "Workspace: Student", left over from a discontinued workspace-switching feature. It was removed when Settings moved onto the shared page shell (T7.L0, 2026-11-12; owner decision, 2026-11-11).

### With the back end — `[PLANNED]`

The server enforces everything below: a Laravel policy checks each request, and the React app
only hides what a role can't use. A request that breaks a rule is refused with 403, or 404 for a
record the caller may not see (`spec/api.md`).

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

**Who may read and write what**

| Record | Student | Professor | Administrator | Parent |
| --- | --- | --- | --- | --- |
| Their own account and Settings | read, write | read, write | read, write | read, write |
| Other accounts | no | the names and emails of students in their classes | read; change status; set a temporary password | no |
| Subjects (the code-and-name catalogue) | read; add through Add subject | read; add through a new class | read, write | no |
| A student-made class (one student's own subject) | its student: read, write, remove | no | read, with its roster; link or reject | no |
| A professor's class | its students: read | its professor: read, write | read, with its roster | no |
| Rules | their own: read, write; templates and their classes' rules: read and duplicate | the same as a student | read | no |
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

**Locked roles before their workspace is built.** A professor, administrator or parent who signs
in while their workspace doesn't exist yet sees today's messages (§6 (b)): "Login verified. The
Professor Workspace is coming soon." for a professor, and "Login verified. This workspace is not
available yet." for the others. The commented-out professor and admin routes in
`frontend/src/app/App.jsx` stay as they are until their workspace's task replaces them.

When the back end is built, today's non-student pieces are replaced: (a) and (b) by the account
statuses and the coming-soon page above, (d) by the seeder's accounts (`spec/data-model.md` §5),
and (e) by the `verification_requests` table and the administrator's workspace
(`spec/roles/admin.md`).

## 7. UX principles (from the project details)

- **Supportive, not stressful:** the design aims to reduce academic anxiety. The Hub is a clean, distraction-free summary.
- **Personalised aesthetics:** a custom emoji and accent colour per subject — `[PLANNED]` (F16).
- **Visual progress metaphors:** the project details describe a bar; owner decision (2026-11-11): a gauge. `[BUILT]` (F17).
- **Conversational copywriting:** encouraging, conversational sandbox predictions — `[PARTIAL]` (F18).
- **Micro-interactions and milestones:** a confetti burst when an officially locked grade meets the target — `[BUILT]`, differs (F12, D3).
- **Supportive mascot:** in empty states and sandbox predictions — `[PLANNED]` (F19).
- **Empty states:** every list and screen says what's happening and offers the next step — `[PLANNED]` (F23).

## 8. Long-term vision (Phase 2 and beyond — not in scope)

- **Professor workspaces:** create classes, set computation formulas, push official grades.
- **Parental portals and alerts:** linked accounts, plus email or SMS summaries and threshold alerts.
- **Study-group and peer-tutoring suggestions.**
- **Integrations:** Google Classroom and Microsoft Teams sync, bulk Excel/CSV upload and export.
- **Institutional integration:** automated sectioning, campus-wide adoption, verifiable reports and transcripts.
- **A full school system:** CompUGrade grows, step by step, into a system for the whole school,
  with class schedules, enrolment status ("Officially enrolled", seen by students and parents)
  and more, after the research on deployment, onboarding and the registrar (T-JM-35; the Week 1
  meeting, owner decision, CP3, 2026-11-29).
- **Secondary audiences** in §1.

## 9. Backlog (not approved; nothing here is a commitment)

Suggested by the agent on 2026-11-11:

- After the freeze, decide one by one which bugs in `docs/AUDIT.md` §12 to fix.
- Hash the login passwords, or move accounts to a backend (AUDIT B15).
- Link the Settings account to the signed-in user in `db.users` (AUDIT B4).

Suggested by the owner on 2026-11-11:

- **Interactive homepage hero:** replace the hero section of the sign-in page (`/`) with something visitors can try, such as a grade calculator. When a professor is on the homepage, it switches to a grade inputter. Professor features are `[PLANNED]` (§6).

## 10. Open questions

1. **Linking a student-made subject to a professor-made one (F10):** does "overwritten" cover only the rule, or also the student's tasks and self-reported scores? To be discussed when the feature is implemented.

**Code vs project details.** The owner settled these on 2026-11-11, and none of them changes during the clean-up job.

**Recorded as the code behaves:**

- **D1 Official scores:** only in stored data until the professor workspace exists (F6).
- **D3 Celebration:** also fires on the expected grade (F12, AUDIT B17).
- **D4 Historical analytics:** term grade only; GPA and category trends are `[PARTIAL]` (F11).
- **D6 Subject emoji and accent colour:** `[PLANNED]` (F16).
- **D7 Mascot:** `[PLANNED]` (F19).
- **D8 Conversational copy:** `[PARTIAL]` (F18).
- **D13 "Empty":** a recorded task with no score; future tasks are only the sandbox's upcoming count (F6).
- **D14 Locked roles:** placeholder code exists (§6).

**Settled with an owner decision:**

- **D2 Who writes rules:** professor-made subjects use the professor's rule, and student-made subjects use the student's (F10).
- **D5 Progress metaphor:** a gauge, to be enhanced after the clean-up job (F17, §2).
- **D9, D10 Semesters:** fixed in a follow-up branch (§2).
- **D11 Verification:** admin-side and `[PLANNED]`; unverified subjects are usable (F3).
- **D12 Things the UI shows that don't exist:** built in a follow-up branch (§2).
- **D15 Sandbox draft scores:** a bug with an approved fix (§4 note).

## 11. Changelog

- **2026-11-11:** Created from `docs/AUDIT.md` (code at `7c3178a`) and `docs/project_details.md` in Phase 1 of the clean-up job. Owner decisions on D1–D15 are recorded in §10.
- **2026-11-11:** §6 (f): the unused settings prototype is marked as dead code to delete in Phase 5a (owner decision, Gate 3).
- **2026-11-11:** §9: added the owner's interactive-homepage idea to the Backlog.
- **2026-11-11:** §6 (g): the "Workspace: Student" label in Settings is marked for removal in T7.L0 (owner decision).
- **2026-11-12:** §3, §5 and §6: file paths updated after the Phase 5 moves and the Phase 6 extractions (owner approved).
- **2026-11-12:** F9, §4 and §5: the B9 fix has shipped. Sandbox drafts are draft-only (`draftScores`), and the chart draws them after the real scores (owner approved).
- **2026-11-12:** F13: sidebar thresholds (767/1023) and the Ctrl/⌘+B shortcut, after the sidebar rebuild (owner approved).
- **2026-11-12:** F14: Settings uses the shared page shell, with its sections as tabs (T7.L0, owner approved).
- **2026-11-12:** §6 (g): the "Workspace: Student" label has been removed (T7.L0, owner approved).
- **2026-11-13:** F10, F11, F14, F17, §4 and §6: file lists, score validation, score-percentage rounding and the deleted prototype brought up to date after the clean-up (T9.6, owner approved).
- **2026-11-13:** F1, F5, F7, F9–F12, F14 and §4: file paths updated after the follow-up tasks (FU1–FU3, owner approved).
- **2026-11-24:** §3, §4 and §5 moved word for word into `spec/features.md`, `spec/grading-rules.md` and `spec/data-model.md`. Added "Where things are" and the role-spec rule. Section and feature numbers are unchanged (owner approved).
- **2026-11-28:** §6 (c), F1–F15, F17, F18 and §5: file paths start with `frontend/` after the React app moved there (T-JM-14, owner approved).
- **2026-11-29:** §2: the back end and the three role workspaces added as `[PLANNED]` beside today's scope; registrar and school accounts not specified yet; chat, tickets and "Report a problem" excluded until their specs (T-JM-1, CP3, owner approved).
- **2026-11-29:** §6: "With the back end `[PLANNED]`" added after today's roles, starting with the accounts: one role per account, the `active`, `pending` and `deactivated` statuses, and who registers (T-JM-1, CP3, owner approved).
- **2026-11-29:** §6: the planned "Who may read and write what" table and its rules, the locked roles before their workspaces, and which of today's (a)–(e) the back end replaces (T-JM-1, CP3, owner approved).
- **2026-11-29:** `spec/roles/professor.md` created, `[PLANNED]`: the professor's account, classes, roster with missing tasks, rules, tasks, official scores with their change history, and linking a student-made subject; with its row in "Where things are" (T-JM-1, CP3, owner approved).
- **2026-11-29:** `spec/roles/admin.md` created, `[PLANNED]`: professor approvals, verification by linking to the professor's class, accounts, classes with their rosters, subjects, parent link approvals and the activity log; with its row in "Where things are" (T-JM-1, CP3, owner approved).
- **2026-11-29:** `spec/roles/parent.md` created, `[PLANNED]`: the parent's account, links approved by an administrator and started in three A/B variants, and a read-only view of a linked student's official subjects; with its row in "Where things are" (T-JM-1, CP3, owner approved).
- **2026-11-29:** §5 (`spec/data-model.md`): "With the back end `[PLANNED]`" added after today's storage, with the database's storage and naming and the tables `users` to `score_changes` (T-JM-1, CP3, owner approved).
- **2026-11-29:** §5 (`spec/data-model.md`): the planned tables `verification_requests` to `audit_logs`, Laravel's own tables, the relationships, the mapping from today's data, the seed data and what stays in the browser (T-JM-1, CP3, owner approved).
- **2026-11-29:** §5 (`spec/data-model.md`): two references to the drafts' question numbers removed from the planned tables; "(D7)" clashed with §10's D7 (T-JM-1, CP3, owner approved).
- **2026-11-29:** `spec/api.md` created, `[PLANNED]`, with §1–§4: the basics (address, format, Sanctum sign-in, responses, ids), who may call what, rate limits and errors; with its row in "Where things are" (T-JM-1, CP3, owner approved).
- **2026-11-29:** `spec/roles/professor.md` §3 and §4, `spec/roles/parent.md` §3 and `spec/data-model.md` §5: details from the CP3 answers that the drafts kept only in their questions: the join code's format, tasks under a removed criterion, the parent's status, and the `SchoolClass` model name (T-JM-1, CP3, owner approved).
- **2026-11-29:** `spec/api.md` §5: every planned endpoint (sign-in and account, Settings, subjects and enrolments, tasks and scores, rules, professors' classes and official scores, parent links, the administrator), with who may call each, what it accepts and returns, and its errors (T-JM-1, CP3, owner approved).
- **2026-11-29:** `spec/api.md` §6 and §7: how the React app calls the API (one Axios instance, a sleeping host, cancelling, no double submits, retries, expired sessions, loading, messages, and the endpoints each screen uses) and the Laravel practices it follows (T-JM-1, CP3, owner approved).
- **2026-11-29:** `spec/api.md` §5.6: a draft question number replaced by its reference. §4 (`spec/grading-rules.md`), History: a `[PLANNED]` note that the task order no longer needs the `CUSTOM-<ms>` timestamp with the back end (T-JM-1, CP3, owner approved).
- **2026-11-29:** F1, F3, F4, F10 and F14 (`spec/features.md`): a "With the back end `[PLANNED]`" bullet each, for what students will see change: sign-in by email, the requests list, retakes, rule owners and templates, and Settings on the server (T-JM-1, CP3, owner approved).
- **2026-11-29:** §8: "A full school system" added to the long-term vision: class schedules, enrolment status and more, after T-JM-35 (T-JM-1, CP3, owner approved).
- **2026-11-29:** §5 (`spec/data-model.md`): `users.privacy_accepted_at` and `users.privacy_notice_version`, to record consent to the Privacy Notice and the Terms, set by registration once T-JM-48 adds them (T-JM-49, privacy review PR3, owner approved).
- **2026-11-29:** `spec/roles/parent.md` §2, `spec/data-model.md` §5, `spec/api.md` §5 and §6, `spec/roles/admin.md` §8: a parent link made with guardian details (B) or name and number (C) waits for the student's Allow or Decline before an administrator sees it; a link code (A) is the student's agreement. Adds the `waiting_for_student` status and the allow and decline endpoints (T-JM-49, privacy review PR5, owner approved).
- **2026-11-29:** `spec/data-model.md` §5 and `spec/roles/admin.md` §9: activity log entries are deleted by a daily job two years after they were made (T-JM-49, privacy review PR7, owner approved).
- **2026-11-29:** §6 and `spec/data-model.md` §5: a student's or parent's account still deactivated two years later is deleted with everything it owns, counted from the new `users.deactivated_at`; professors' and administrators' accounts are kept (T-JM-49, privacy review PR8, owner approved).
- **2026-11-29:** F22 (`spec/features.md`): the app-wide error screen (T-25, owner approved).
- **2026-11-30:** §4 (`spec/grading-rules.md`), Targets: a Subject Detail target that is empty, text or outside 0–100 shows "Enter a target grade from 0 to 100." and goes back to the saved target, as the sandbox does; `spec/api.md` §5: the target's 422 message uses the same words (T-30, owner approved).
- **2026-11-30:** §5 (`spec/data-model.md`): `school_classes.created_by` is restrict on delete, not cascade, so deleting a professor can't remove their classes and their students' scores (T-JM-3, owner approved).
- **2026-11-30:** F14 (`spec/features.md`): a chosen Settings photo is cropped and resized to 256 by 256 px (JPEG) before it is saved, one still over 300 KB is refused, and a file that can't be read says so (T-26, owner approved).
- **2026-11-30:** F23 (`spec/features.md`): empty states, one pattern and the agreed wording for each screen; F2a: the Dashboard's made-up Recent Updates are removed and the card shows F23's "No updates yet" until T-1; §7: an empty-states bullet (T-JM-20, owner approved).
- **2026-11-30:** F23 (`spec/features.md`): the Dashboard's two empty states are built; the grade history's names the term shown (`<term>`) instead of always "Prelim" (T-JM-20, owner approved).
- **2026-11-30:** F23 (`spec/features.md`): the empty states for Enrolled Subjects, Current Term Records, Subject Detail, the sandbox and the rule pages are built; the "Needs attention" and empty-semester descriptions match what the app does; new rows for the sidebar's subject list and the sandbox subject picker, whose Add subject opens the form on My Subjects (T-JM-20, owner approved).
- **2026-11-30:** F24 (`spec/features.md`): an unknown address shows a "Not found" page with a way back instead of the login page, and the API's 404 will use it (T-JM-21, owner approved).
- **2026-11-30:** `spec/api.md` §5.2: what three Settings endpoints return, as built: the profile photo as `{ "data": { "photo": … } }`, each session named by a SHA-256 hash of its id with its browser, device, last activity and whether it's the current one, and an export whose records keep their database column names (T-JM-5, owner approved).
- **2026-11-30:** `spec/roles/professor.md` §6 and `spec/roles/admin.md` §5: a linked verification request is kept, pointing at the professor's class, and a declined link goes back to the waiting list with no class proposed and no note; `spec/api.md` §5.3: the join preview's `linkChanges` fields; §5.4: a student's score is a whole number (T-JM-5, owner approved).
- **2026-11-30:** F1, F2, F3, F4, F5, F6, F7, F8, F9, F10, F14 and F23 (`spec/features.md`): the screens as built on the API, with the locked roles' messages (the parent's is new), the class's own semester on Subject Detail (AUDIT B7 fixed), rules the student can only duplicate, Settings on the server with a read-only email, Download, Delete my account and a working Log Out (AUDIT B1 fixed), and every "couldn't load" state; F15 removed with the browser database; the join code, the requests list and the parents and guardians section point to T-JM-52, T-JM-53 and T-JM-55 (T-JM-6, owner approved).
- **2026-11-30:** `spec/api.md`: sign-in and the student endpoints are built; §4: the wording for 401/419 and 500; §6: the host is woken with `GET /sanctum/csrf-cookie` instead of `/up`, reads are shared and reused for 30 seconds (kept in the tab's `sessionStorage` for a reload), and the sandbox saves its changes together (T-JM-6, owner approved).
- **2026-11-30:** §4 (`spec/grading-rules.md`): a score is a whole number, with the message "Enter a score between 0 and &lt;maxScore&gt;."; §5 (`spec/data-model.md`): the browser database is replaced by the API's, and what stays in the browser adds the tab's 30-second API answers; §2: the student experience runs on the back end (T-JM-6, owner approved).
- **2026-12-01:** F21 (`spec/features.md`): accessibility and reading preferences, a Display section in Settings with Easier reading, saved on the account and applied before the first screen draws; F14 lists the section (T-JM-13, owner approved).
- **2026-12-01:** §5 (`spec/data-model.md`): `profiles.display_preferences` and the browser's `compugrade-display` copy; `spec/api.md` §5.2: `displayPreferences` in the profile (T-JM-13, owner approved).
- **2026-12-01:** F21 (`spec/features.md`): headings get about half of Easier reading's spacing, and the Display section's line (T-JM-13, owner approved).
- **2026-12-01:** F3 and F4 (`spec/features.md`): joining a professor's class with its code is built, from Add subject's "Join with a class code" tab, with the class shown first, what linking a same-code subject changes, and the API's messages (T-JM-52, owner approved, bundled, 2026-12-01).
- **2026-12-01:** F3 (`spec/features.md`): "Requests awaiting verification" is built, with each request's status, the school's note, and Link it or Decline for a proposed link; F3 is `[BUILT]` (T-JM-53, owner approved, bundled, 2026-12-01).
- **2026-12-01:** F7 (`spec/features.md`): Subject Detail's "Official score changes" card is built: each change's task, old and new score, who, when and reason, with its loading, empty and couldn't-load states (T-JM-54, owner approved, bundled, 2026-12-01).
- **2026-12-01:** F14 (`spec/features.md`): a student's "Parents and guardians" in Settings, Account, is built: links and requests with Allow, Decline and Remove, a link code shown once, and guardian details to add, change and remove (T-JM-55, owner approved, bundled, 2026-12-01).
- **2026-12-01:** §2: the test site (QA): set up like production with its own database, testers' role accounts, `qa:reset`, and nothing QA in production (T-JM-45, owner approved, bundled, 2026-12-01).
- **2026-12-01:** §5 (`spec/data-model.md`): `users.qa_tester_id`, the `qa_testers` table and `QaSeeder` (T-JM-45, owner approved, bundled, 2026-12-01).
- **2026-12-01:** F25 (`spec/features.md`): the QA task panel, on the test site only; §2 names it (T-JM-51, owner approved, bundled, 2026-12-01).
- **2026-12-01:** `spec/api.md` §5.9: the QA routes, refused in production; §5 (`spec/data-model.md`): the `qa_tasks` and `qa_assignments` tables (T-JM-51, owner approved, bundled, 2026-12-01).
