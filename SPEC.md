# CompUGrade — Specification

This file and the files in `spec/` record what CompUGrade is and does. They change only through the protocol in `AGENTS.md` §2.

- **Sources:** `docs/AUDIT.md` (what the code does, read at commit `7c3178a`) and `docs/project_details.md` (what the project intends).
- **Tags:** `[BUILT]` exists in code · `[PARTIAL]` partly exists · `[PLANNED]` in the project details, not in code.
- "Phase 1" and "Phase 2" in this file are **product** phases, not phases of the clean-up job.

## Where things are

Section and feature numbers (§1–§11, F1–F31) are the same in every file, so a reference
such as "SPEC.md §4" or "F9" still points to one place.

| Section | File | Read it when the task |
| --- | --- | --- |
| §1, §2, §6–§11 | this file | always |
| §3 Features (F1–F31) | `spec/features.md` | touches a screen or feature. Read only its F entries |
| §4 Grading rules | `spec/grading-rules.md` | computes, rounds or displays a grade, score, target or status |
| §5 Data model | `spec/data-model.md` | reads or writes stored data |
| Professor role `[BUILT]` | `spec/roles/professor.md` | touches the professor workspace, a professor's classes, tasks or official scores |
| Parent role `[BUILT]` | `spec/roles/parent.md` | touches the parent portal, parent links or guardian details |
| API `[BUILT]` | `spec/api.md` | reads or writes data through the API, or adds an endpoint |
| The Privacy Notice's wording (F31) | `spec/privacy-notice.md` | shows or changes the notice |

**Role specs.** The professor and parent workspaces are `[BUILT]` (§6, F20; the role workflow,
T-JM-62 to T-JM-79), each described in `spec/roles/<role>.md`. A role file describes only what
that role sees and does. For shared rules it links to §4 and §5 instead of repeating them. The
student spec stays in `spec/features.md`. There is no administrator role (owner decision,
2026-12-23): its jobs moved to the student, the professor and the server commands (§6).

**One changelog.** A change to any spec file is logged in §11 of this file.

## 1. Purpose and audience

CompUGrade turns syllabus grading rules into a dashboard. Students use it to track their official grades, enter their own scores, see how their grades are computed, and work out what they need to reach a target grade.

Goals (from the project details):

1. **Transparency:** students always know where they stand, without doing the maths by hand.
2. **Strategic learning:** students simulate future grades to decide where to put their effort.
3. **Standard grading expectations:** each subject's computation rule is applied accurately and automatically.

Audience:

- **Primary (Phase 1):** college and graduate students.
- **Secondary:** professors and faculty, and parents and guardians (`[BUILT]`); high-school and elementary students, with Simple view (F29, `[BUILT]`); school counsellors (a future phase, `[PLANNED]`).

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

**Today** the student experience runs on the back end below and is deployed (T-JM-3 to T-JM-8):
the React app on Vercel (`https://grade-compute.vercel.app`) and the API on Render, with its
database on TiDB Cloud.

**The back end** (T-JM-3 to T-JM-8, `docs/archive/LARAVEL_PLAN.md`). Phase 1 runs on
a shared back end: `backend/`, a Laravel 13 REST API with Sanctum's cookie sign-in, stores every
account and record in a MySQL database (MySQL 8 on Laragon locally, TiDB Cloud when hosted). The
React app (`frontend/`) calls it through `frontend/src/services/`. Grades are still computed in
the browser by `frontend/src/lib/` (§4). The API stores rules and scores, checks every input, and
decides who may read and write each record (§6). `spec/api.md` lists every endpoint, and
`spec/data-model.md` §5 every table. Only per-browser display choices stay in
`localStorage` (`spec/data-model.md` §5).

**The test site (QA, M18).** A second copy of the app runs as a test site: the same Docker image,
hosts and deploy steps as production (T-JM-8), with its own TiDB database, `APP_ENV=staging`, and
its own front end (`docs/qa/SETUP.md`). Testers use it as real users would, cold starts and
redeploys included. Each tester has one account per role they test, `<lastname>.<role>@qa.test`,
with made-up details, and registers each one through the normal form; `QaSeeder` makes only the
testers themselves (`spec/data-model.md` §5). The tasks follow a real term of
about four weeks, day by day, some done in parts by different accounts and some opening only the
next day (`docs/qa/TASKS.md`, written as `docs/qa/WRITING_TASKS.md` says). A tester's data builds
up from task to task and is reset only by the owner, with
`php artisan qa:reset <tester> --from=<QA-n>`, which restores the checkpoint that task starts
from. Every role is tested there (`QA_ROLES=student,professor,parent`), and every
checkpoint can be restored, the professor's and parent's included (T-JM-78).
For a full class, `php artisan qa:roster <tester>` adds 40 made-up students with Prelim scores to
the tester's professor class (`spec/data-model.md` §5); production has its own demo class with
the same roster (T-JM-89).
QA exists only on the test site and locally: with `APP_ENV=production` the seeder and every
`qa:` command refuse to run, and no account belongs to a tester. Testers ask for their tasks and
give feedback on the QA task panel (F25), which production leaves out.

**After Phase 1, the role workspaces** (`[BUILT]` in the role workflow, T-JM-62 to T-JM-79,
each in `spec/roles/`):

- **Professor workspace** (`spec/roles/professor.md`, built in T-JM-65 to T-JM-70): classes with
  the professor's own rules, a roster with missing tasks, tasks, and official scores with their
  change history, class settings, course outcomes and attendance. Releasing and finalizing each
  term's grades (§15) and answering questions about a score (§16) are `[BUILT]`
  (T-JM-120, T-JM-123). Making a grading rule from an Excel or Google Sheets class record, importing one
  and downloading one are `[BUILT]` too (§12; T-JM-224 to T-JM-228).
- **Parent portal** (`spec/roles/parent.md`, built in T-JM-76 and T-JM-77): a read-only view of
  a linked student's official grades, once the student has agreed to the link.

Each role signs in to its own workspace (§6). Registrar and school (client) accounts aren't
specified yet (T-JM-35).

**Every school level.** CompUGrade serves elementary, high-school and college classes. A school
level changes only the class's settings and its rule's settings (grading periods, score
conversion, rounding, the grade scale and its descriptors; `spec/grading-rules.md` §4,
`spec/roles/professor.md` §8), never the app's screens or the grading engine. The Philippine
public-school rules are those of DepEd Order No. 015, s. 2026. Simple view (F29, `[BUILT]`) is
the student's own choice at any school level; a class never turns it on.

**Approved, each built only once its spec is written and approved:**

- SMS notifications and alerts, and email ones other than a parent's weekly email
  (`spec/roles/parent.md` §8; owner decision, 2026-12-01)
- chat, tickets and "Report a problem" (T-JM-36 to T-JM-38; owner decision, 2026-12-01)

**Excluded for now:**

- several schools in one deployment (owner decision, 2026-12-01)
- the long-term vision in §8 until the owner brings an item forward

**After the clean-up job.** Owner-approved follow-up branches:

- **Branding:** logo, product name, favicon and page title. Not built yet (T-16).
- **Semesters:** built (T-4, T-JM-6). Each class stores its semester and academic year, Subject
  Detail shows it (AUDIT B7), and the server works out the current semester in Manila time
  (AUDIT B12).
- **Features the UI already points to:** the "Recent Updates" feed, and the header's bell and
  profile menu (AUDIT B13), are built (T-1, T-2; F2a, F13), and so is the CSV export, for a
  student's own grades (T-3; F14).
- **Gauge enhancements (F17):** details to be decided then (T-14).

## 3. Features

Moved to `spec/features.md`.

## 4. Grading rules (exactly as implemented)

Moved to `spec/grading-rules.md`.

## 5. Data model (as implemented)

Moved to `spec/data-model.md`.

## 6. Roles and access

The server enforces everything below: a Laravel policy checks each request, and the React app
only hides what a role can't use. A request that breaks a rule is refused with 403, or 404 for a
record the caller may not see (`spec/api.md`). The student's side and the professor and parent
workspaces are built (T-JM-62 to T-JM-79); each role opens only its own addresses (below).

**Accounts**

- Every account has one role: `student`, `professor` or `parent`. One account, one role: an email
  holds only one account.
- Every account has a status:
  - `active`: can use its workspace. Every new account is active at once
  - `deactivated`: can't sign in. Set by a server command (below); the data is kept. Until the
    account is active again, a student's linked parents don't see their grades, and nobody can join
    a professor's classes (owner decision, 2026-12-25). A student's or
    parent's account that is still deactivated two years later is deleted, with everything it
    owns, by the same daily job as the activity log (owner decision, 2026-11-29). Professors'
    accounts are kept, because classes and official scores refer to them
- **Not signed in:** only `/` (log in or register), `/reset-password` (F1), `/link` and
  `/stop-emails` (`spec/roles/parent.md` §2 and §8), `/privacy` and `/consent` (F31), and `/changelog`
  (F26).
- Students, professors and parents register themselves (F1). A student is in a professor's class only
  after agreeing to it: they type the class code, or accept an invitation (owner decisions,
  2026-12-23 and 2026-12-25).
- **Verified professors** (T-JM-171, owner decision, 2026-12-25). Whoever runs the site sets a
  professor code (`PROFESSOR_CODE`, at least 12 characters) and gives it to the school's professors.
  A professor who types it, when registering or in Settings, is verified at once.
  - Until then they can use everything, but students and linked parents see **Not verified** beside
    their name. The professor's email always shows beside it, verified or not.
  - Changing the code stops the old one and leaves verified professors as they are. With no code
    set, the app doesn't offer the field.
  - A professor who changes their name has to be verified again.
- **Confirmed emails** (T-JM-177, owner decision, 2026-12-30). A person confirms that an email is
  theirs with a 6-digit code sent to it, when registering or later (F1). They can skip it. Until an
  account's email is confirmed, only what connects it to other people waits:
  - **Student:** joining a class with its code, seeing and answering class invitations, making a
    parent link code and allowing a parent
  - **Professor:** creating a class, inviting students, making a new class code and using the
    professor code
  - **Parent:** linking to a student
  - Everything else works, and classes, links, grades and verifications made before stay as they are.
  - Demo accounts count as confirmed, and on the test site so does every `@qa.test` account.
  - Emails are sent only when the site has an email key (`RESEND_API_KEY`). Without one, nobody is
    asked to confirm and nothing waits.
  - An email with a code has only the code: no name, and nothing about an account.
- **Emails to demo and QA accounts** (T-JM-182, owner decision, 2026-12-30). Nobody has an inbox at
  these addresses, so the app never sends to them. Their emails go to one real inbox, which whoever
  runs the site sets (`TEST_MAIL_TO`), and the subject starts with the account's email.
  - It covers the demo accounts on both sites and, on the test site, every `@qa.test` account.
    Everyone else's emails go to their own address.
  - With no inbox set, these emails aren't sent.
  - In production at most 20 of them are sent a day, because the demo password is public. The rest
    aren't sent.
  - It covers every email the app sends, now and later. These accounts still count as confirmed.
- **Forgotten passwords** (T-JM-125, owner decision, 2026-12-30). Where the site can send emails, a
  person sets a new password through a link sent to their account's email (F1), confirmed or not.
  Using it confirms the email.
  - The link works once, for 60 minutes. A newer link, or any other change of the password, ends it.
  - The new password signs the account out everywhere, replaces a temporary one, and is followed by
    an email that says it was changed. A deactivated account stays deactivated.
  - The app never says whether an email has an account.
- **Consent** (T-JM-128, owner decision, 2026-12-30). An account opens only once someone has agreed to
  the Privacy Notice (`spec/privacy-notice.md`): the person themselves or, for a student under 18, a
  parent or guardian, through a link sent to the email the student gives (F31).
  - An account keeps only that its student is "18 or older" or "under 18", as they say. Never a birth
    date or an ID.
  - Until then, and after a refusal, the account opens only the consent screen, Download account data,
    Delete my account and Log Out.
  - A new account that nobody agreed to is deleted: at once on a refusal, or after 14 days without an
    answer. An account used before stays closed with its records while it waits, and is deleted 30 days
    after a refusal.
  - A parent's or guardian's agreement doesn't link them to the student's grades
    (`spec/roles/parent.md` §2).
  - Without an email key, a student under 18 can't register.
  - Demo accounts count as agreed, and on the test site so does every `@qa.test` account.
- Registrar and school (client) accounts aren't specified yet (T-JM-35).

**Who may read and write what**

| Record | Student | Professor | Parent |
| --- | --- | --- | --- |
| Their own account and Settings | read, write | read, write | read, write |
| Other accounts | their professors' names, emails and whether they are verified | the names and emails of students in their classes, and of those who left | the same as a student, for a linked student's professors |
| Class invitations (T-JM-161) | their own: read, accept, decline | their classes': send, read, cancel | no |
| Subjects (the code-and-name catalogue) | read; add through Add subject | read; add through a new class | no |
| A student-made class (one student's own subject) | its student: read, write, remove | no | no |
| A professor's class | its students: read | its professor: read, write | no |
| Rules | their own: read, write; templates and their classes' rules: read and duplicate | the same as a student | read: the rules of a linked student's professors' classes, through the portal (T-JM-77) |
| Tasks of a professor's class | its students: read | its professor: read, write | linked parents: read |
| Custom tasks | their own: read, write | no | no |
| Official scores | their own: read, while in the class | their classes': read, write; a former student's: read | linked students': read |
| Changes to official scores | their own: read | their classes': read | no |
| A professor's class's grade status, for each term `[BUILT]` (T-JM-120, T-JM-209) | its students: read, with the reason for a reopening | its professor: read; release, finalize, reopen | linked parents: read the status only |
| Questions about a score, and their files `[BUILT]` (T-JM-123) | their own: read; send until the grades of the score's term are finalized | their classes': read, acknowledge, reply | no |
| Self-reported scores, targets, sandbox plans and draft scores | their own: read, write | no | no |
| Parent links | their own: read, create a link code, allow or decline, choose the weekly email, remove; their guardian details: read, write | no | their own: read, request, remove |

- **Official scores are written only by the class's professor.** A student can't write one, even
  on their own student-made class: there, every score is self-reported (F6).
- **A student can only see their own enrolments and scores**, as today.
- **Rules belong to their creator.** Template rules (made by the seeder, with no owner) can be
  read and duplicated by everyone. A student enrolled in a professor's class can read that
  class's rule and duplicate it, but not change it.
- Professors and parents never see self-reported scores, custom tasks, targets or sandbox plans, and
  nothing the API answers them depends on one (T-JM-165). The one exception: a student who asks about a score may include their own score for that task,
  and the class's professor then sees that copy (F28).
- **A finalized term can't be changed** `[BUILT]` (T-JM-120, T-JM-209): its professor reopens it
  first, with a reason (`spec/roles/professor.md` §15). Its students can't change anything in it
  either (F27). Once every term is finalized, the whole class can't be changed.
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
| `php artisan rules:check` | Lists the saved rules the app wouldn't accept today. It changes nothing, so it asks nothing and writes no log entry (T-JM-162) |

An email no account uses says "No account uses this email." `account:temporary-password` is for
someone who can't open their email: the others reset their password themselves (F1).

**Each role's own addresses (T-JM-62).** After signing in, each role lands on its own page: a
student on `/student/dashboard`, a professor on `/professor/classes` and a parent on `/parent`.
Each role opens only its own addresses, `/settings` and `/help`; another role's address sends them to their
own landing page, and a visitor who isn't signed in to the login page, which brings them back
afterwards. An account that `mustChangePassword` sees only the form to choose a new password, with
Log Out (F1).

## 7. UX principles (from the project details)

- **Supportive, not stressful:** the design aims to reduce academic anxiety. The Hub is a clean, distraction-free summary.
- **Personalised aesthetics:** a custom emoji and accent colour per subject — `[PLANNED]` (F16).
- **Visual progress metaphors:** the project details describe a bar; owner decision (2026-11-11): a gauge. `[BUILT]` (F17).
- **Conversational copywriting:** encouraging, conversational sandbox predictions — `[PARTIAL]` (F18).
- **Micro-interactions and milestones:** a confetti burst when an officially locked grade meets the target — `[BUILT]`, differs (F12, D3).
- **Supportive mascot:** in empty states and sandbox predictions — `[PLANNED]` (F19).
- **Empty states:** every list and screen says what's happening and offers the next step — `[BUILT]` (F23).
- **Checking a grade together:** the grade review and questions about a score explain and suggest ("Check these before your grade is final"). They never call a difference an error or a mistake — `[BUILT]` (F27, F28).
- **One thing at a time:** Simple view gives younger students bigger text and simpler screens, with the same grades — `[BUILT]` (F29).

## 8. Long-term vision (approved, on the back burner)

The owner approved every item below on 2026-12-01, but none is scheduled: each is complex and
changes a lot, so it waits until the owner brings it forward, as its own task with its own spec.
The professor workspace, once listed here, is planned now (§2, `spec/roles/professor.md`).

- **Parent alerts:** texts (SMS) and threshold alerts. The weekly email is built
  (`spec/roles/parent.md` §8).
- **Study-group and peer-tutoring suggestions.**
- **Integrations:** Google Classroom and Microsoft Teams sync, and bulk import of a whole school's records. (Excel import and export for one class is part of the professor workspace, `spec/roles/professor.md` §12.)
- **Institutional integration:** automated sectioning, campus-wide adoption, verifiable reports and transcripts.
- **A full school system:** CompUGrade grows, step by step, into a system for the whole school,
  with class schedules, enrolment status ("Officially enrolled", seen by students and parents)
  and more, after the research on deployment, onboarding and the registrar (T-JM-35; the Week 1
  meeting, owner decision, CP3, 2026-11-29).
- **Every school level as an audience:** elementary and high-school learners, counsellors and parents, alongside college students (§1). Grading for every level is specified in §4 already (`spec/grading-rules.md`).

## 9. Backlog

Done and removed (2026-12-01): hashing passwords (the back end stores bcrypt hashes, AUDIT B15)
and linking Settings to the signed-in account (AUDIT B4). Done and removed (2026-12-03): the
interactive homepage hero (F1's try-it hero, T-12). Which other bugs in `docs/AUDIT.md` §12
to fix is decided one task at a time on `docs/BOARD.md`.

## 10. Open questions

None at the moment. The last one, what linking a student-made subject overwrites (F10), was settled on 2026-12-23: the rule and the task list become the professor's, matching tasks merge with the student's own scores kept, and the student decides about the rest (`spec/roles/professor.md` §6).

**Code vs project details.** The owner settled these on 2026-11-11, and none of them changes during the clean-up job.

**Recorded as the code behaves:**

- **D1 Official scores:** entered by the class's professor in the professor workspace (F6, T-JM-67).
- **D3 Celebration:** also fires on the expected grade (F12, AUDIT B17), until the term's grades are released (F27).
- **D4 Historical analytics:** term grade only; GPA and category trends are `[PARTIAL]` (F11).
- **D6 Subject emoji and accent colour:** `[PLANNED]` (F16).
- **D7 Mascot:** `[PLANNED]` (F19).
- **D8 Conversational copy:** `[PARTIAL]` (F18).
- **D13 "Empty":** a recorded task with no score; future tasks are only the sandbox's upcoming count (F6).
- **D14 Locked roles:** replaced by each role's own addresses (§6, T-JM-62).

**Settled with an owner decision:**

- **D2 Who writes rules:** professor-made subjects use the professor's rule, and student-made subjects use the student's (F10).
- **D5 Progress metaphor:** a gauge, to be enhanced after the clean-up job (F17, §2).
- **D9, D10 Semesters:** fixed in a follow-up branch (§2).
- **D11 Verification:** removed with the administrator role (owner decision, 2026-12-23). A subject a student adds is their own and fully usable (F3); joining with the class code makes it official.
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
- **2026-12-01:** §2, §6, §7, F21, F24, F25, `spec/api.md`, `spec/data-model.md` §5 and the three role specs: the spec says what is built (deployed; roles and access as the API enforces them; the browser database removed; F25's header correction; landing pages, sidebars and empty states for the role workspaces) (T-JM-61, owner approved).
- **2026-12-01:** `spec/roles/parent.md` §2: the parents' A/B test gives every parent a random variant on every site until the owner ends it (T-JM-61, privacy review PR6, owner approved).
- **2026-12-01:** §2, §8, §9: notifications, chat, tickets and Report a problem approved; several schools excluded for now; the long-term vision approved on the back burner; the homepage hero approved (T-JM-12); every school level (T-JM-61, owner approved).
- **2026-12-01:** §4 (`spec/grading-rules.md`), `spec/roles/professor.md` §8–§12, `spec/data-model.md` §5: rule settings and templates for every school level, class settings, course outcomes, attendance, the spreadsheet-like grid and Excel (on the back burner), all `[PLANNED]` (T-JM-61, owner approved).
- **2026-12-02:** F25 (`spec/features.md`): the QA panel's tasks in parts and tasks that open the next day (T-JM-58, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.9: the QA state's `opensAt`, `parts` and `part`, and `POST /api/qa/task/part` (T-JM-58, owner approved, 2026-12-02).
- **2026-12-02:** §5 (`spec/data-model.md`): `qa_tasks.parts`, `qa_tasks.opens_next_day` and `qa_assignments.part` (T-JM-58, owner approved, 2026-12-02).
- **2026-12-02:** §2: the test site's tasks follow a real term, day by day, some in parts and some opening the next day (T-JM-58, owner approved, 2026-12-02).
- **2026-12-02:** §6: each role's own landing page and addresses replace the locked roles (T-JM-62, owner approved, 2026-12-02).
- **2026-12-02:** F1 (`spec/features.md`): every role signs in, the route guard per role, the waiting-for-approval and choose-a-new-password screens (T-JM-62, owner approved, 2026-12-02).
- **2026-12-02:** F13 (`spec/features.md`): each role's sidebar menu (T-JM-62, owner approved, 2026-12-02).
- **2026-12-02:** F14 (`spec/features.md`): Settings for every role; Delete my account isn't offered to professors and administrators (T-JM-62, owner approved, 2026-12-02).
- **2026-12-02:** F24 (`spec/features.md`): the Not found page's way back for every role (T-JM-62, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/professor.md`, `admin.md` and `parent.md` §1: signing in opens the role's workspace; the coming-soon messages are gone (T-JM-62, owner approved, 2026-12-02).
- **2026-12-02:** §10, D14: the locked roles are replaced by each role's own addresses (T-JM-62, owner approved, 2026-12-02).
- **2026-12-02:** §4 (`spec/grading-rules.md`): the rule settings are `[BUILT]`, with how the engine applies them and the editor's messages (T-JM-63, owner approved, 2026-12-02).
- **2026-12-02:** §5 (`spec/data-model.md`): `computation_rules.settings` (T-JM-63, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.5: rules take and return their `settings` (T-JM-63, owner approved, 2026-12-02).
- **2026-12-02:** F10 (`spec/features.md`): the rule editor's Grading settings (T-JM-63, owner approved, 2026-12-02).
- **2026-12-02:** §4 (`spec/grading-rules.md`): the school-level templates are `[PARTIAL]`: the college outcomes-based and DepEd (from SY 2027–2028) templates are built; the Master's, the other DepEd groups and Annex D wait for their sources (T-JM-64, owner approved, 2026-12-02).
- **2026-12-02:** §5 (`spec/data-model.md`), seed data: the level templates from `level-templates.json` (T-JM-64, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/professor.md` §2: the classes are built, with their wording (T-JM-65, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/professor.md` §3: the class code card (T-JM-65, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.6: the class endpoints as built, with their 409 (T-JM-65, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/professor.md` §13: the class page's tabs in the address (T-JM-65, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/professor.md` §3: the roster, missing tasks, adding and removing a student (T-JM-66, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.6: the roster endpoints' fields and messages (T-JM-66, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §6: the message helper keeps the API's own words for an ambiguous 404 or 409 (T-JM-66, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/professor.md` §5: tasks and the official-scores grid's saves, history and 409, with their wording (T-JM-67, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/professor.md` §11: the spreadsheet-like grid and the class summary are built (T-JM-67, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.6: official scores, score changes and tasks as built (T-JM-67, owner approved, 2026-12-02).
- **2026-12-02:** F6 (`spec/features.md`): professors enter official scores (T-JM-67, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/professor.md` §8: grading periods and school level are built (T-JM-68, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/professor.md` §9: course outcomes and the attainment report are built (T-JM-68, owner approved, 2026-12-02).
- **2026-12-02:** §5 (`spec/data-model.md`): `school_classes.grading_periods`, `school_level` and `course_outcomes` (T-JM-68, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.6 and §5.3: the class's settings fields (T-JM-68, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/professor.md` §10: attendance is built, with the student's card (T-JM-69, owner approved, 2026-12-02).
- **2026-12-02:** §5 (`spec/data-model.md`): `school_classes.attendance`, `class_sessions` and `attendance_marks` (T-JM-69, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.6 and §5.4: the attendance endpoints (T-JM-69, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/professor.md` §4: the professor's rule pages and the impact warning's wording (T-JM-70, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.5: a rule's usage counts each class's students (T-JM-70, owner approved, 2026-12-02).
- **2026-12-02:** F10 (`spec/features.md`): professors use the same rule pages (T-JM-70, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/admin.md` §2 and §3: the overview and professor approvals are built (T-JM-71, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/admin.md` §9: the activity log's single writer, `AuditTrail` (T-JM-71, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.8: the summary's and users' fields; rejecting a professor signs out their sessions (T-JM-71, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/admin.md` §5: the verification requests page, the link dialog and rejecting (T-JM-72, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.8: the requests' and classes' fields and messages (T-JM-72, owner approved, 2026-12-02).
- **2026-12-02:** F3 (`spec/features.md`): the requests' statuses come from an administrator's decision (T-JM-72, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/admin.md` §4: the accounts list and one account's page (T-JM-73, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.8: the accounts' fields and messages (T-JM-73, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/admin.md` §9: the account actions' log entries (T-JM-73, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/admin.md` §6 and §7: the classes and subjects pages (T-JM-74, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.8: one class's and the subjects' fields (T-JM-74, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/admin.md` §8: the parent links page and removing a link (T-JM-75, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/admin.md` §9: the activity log page and the parent-link and subject entries (T-JM-75, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.8: the parent links' and the activity log's fields (T-JM-75, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/parent.md` §2: "Link a student" as built, per variant (T-JM-76, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.1: `GET /api/user` carries a parent's `linkVariant`; registration gives a parent a variant (T-JM-76, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.7: `POST /api/parent-links` as built: matching, the replaced rejected request and the messages (T-JM-76, owner approved, 2026-12-02).
- **2026-12-02:** §5 (`spec/data-model.md`): an older parent account gets its variant on its first sign-in (T-JM-76, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/parent.md`: the parent role is `[BUILT]` (T-JM-77, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/parent.md` §3: the linked students' cards, Remove and the sidebar's list (T-JM-77, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/parent.md` §4: a student's subjects and one subject, read-only (T-JM-77, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/parent.md` §6: the sidebar's students, and where the wording is (T-JM-77, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §5.7: the portal endpoint's fields; a parent's link list carries an approved student's id (T-JM-77, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md` §6: the parent's screens and the endpoints they use (T-JM-77, owner approved, 2026-12-02).
- **2026-12-02:** §2: the parent portal is built (merged into the workspaces' list with T-JM-80's edit) (T-JM-77, owner approved, 2026-12-02).
- **2026-12-02:** §6, "Who may read and write what": a parent reads the rules of a linked student's professors' classes, through the portal (T-JM-77, owner approved, 2026-12-02).
- **2026-12-02:** §2: every role on the test site, and every checkpoint restorable (T-JM-78, owner approved, 2026-12-02).
- **2026-12-02:** "Where things are": the professor, administrator, parent and API rows are `[BUILT]` (T-JM-80, owner approved, 2026-12-02).
- **2026-12-02:** "Where things are", the role-specs paragraph: the workspaces are built (T-JM-80, owner approved, 2026-12-02).
- **2026-12-02:** §2: the three role workspaces are built, Excel stays `[PLANNED]`, and the coming-soon sentence is removed (T-JM-80, owner approved, 2026-12-02).
- **2026-12-02:** §6: the workspaces are built and each role opens only its own addresses (T-JM-80, owner approved, 2026-12-02).
- **2026-12-02:** §10: D1 (professors enter official scores) and D11 (verification is built) (T-JM-80, owner approved, 2026-12-02).
- **2026-12-02:** F20 (`spec/features.md`): the professor, parent and administrator workspaces are `[BUILT]` (T-JM-80, owner approved, 2026-12-02).
- **2026-12-02:** F3, F6 and F10 (`spec/features.md`): verification built, F6 `[BUILT]`, F10's planned rule ownership built (T-JM-80, owner approved, 2026-12-02).
- **2026-12-02:** `spec/roles/professor.md` and `spec/roles/admin.md`: `[BUILT]`, without the "not built yet" and "writes the wording" lines; Excel stays `[PLANNED]` (T-JM-80, owner approved, 2026-12-02).
- **2026-12-02:** `spec/api.md`: the professor, parent and administrator endpoints are built (T-JM-80, owner approved, 2026-12-02).
- **2026-12-02:** §5 (`spec/data-model.md`): the role workspaces use their tables, and the emptied "Planned for the professor workspace's settings" list is removed (T-JM-80, owner approved, 2026-12-02).
- **2026-12-03:** §2 and §5 (`spec/data-model.md`): the demo roster (40 made-up students with Prelim scores in a class laid out like the college sheet) and `qa:roster` (T-JM-89, owner approved, 2026-12-02).
- **2026-12-03:** `spec/roles/professor.md` §5, §9, §11, `spec/api.md` §5.6 and §5 (`spec/data-model.md`): the class record, one sheet per term laid out like the grading sheets, with a Summary sheet and one save; the save has no fixed limit and the record opens on the latest term with tasks (owner decisions, 2026-12-03) (T-JM-86, owner approved, 2026-12-02).
- **2026-12-03:** `spec/roles/professor.md` §5, §10, §11, §13, `spec/api.md` §5.6 and §5 (`spec/data-model.md`): attendance on each term's sheet, sessions with a term, and the class page's tabs; marks save with no fixed limit, as scores do (T-JM-87, owner approved, 2026-12-02).
- **2026-12-03:** `spec/roles/professor.md` §5, §10, §11 and §5 (`spec/data-model.md`): working faster in the class record (T-JM-88, owner approved, 2026-12-02).
- **2026-12-03:** `spec/roles/professor.md` §5, §8, §11 and `spec/features.md`: the class record's toolbar, the term an unused address opens, and the role workflow's archived path (T-JM-90, owner approved, 2026-12-03).
- **2026-12-03:** F26 and F13 (spec/features.md), "Where things are": the public What's new page and its footer and login links (T-JM-93, owner approved).
- **2026-12-03:** F1 and §9: the try-it hero on the sign-in page, with student and professor modes (T-12, owner approved).
- **2026-12-03:** `spec/roles/professor.md` §11: unsaved changes in the class record are kept across the class's tabs and leaving the class's page asks first; undo keys in a field outside the sheet undo that field only (T-JM-95, owner approved).
- **2026-12-03:** `spec/roles/professor.md` §5, §10, §11: the class record redesigned as a spreadsheet: full screen by default, select first then type, a cell bar, a status bar with the sheet tabs at the bottom, header menus, colours with meaning, one-off sorting (the Summary sheet too), paste that skips the + columns and refuses hidden ones, and Edit details and deleted tasks and sessions waiting for Save (T-JM-96, owner approved).
- **2026-12-03:** `spec/api.md` §5.6: the record's save takes task descriptions, `deletedTasks` and `deletedSessions` (T-JM-96, owner approved).
- **2026-12-03:** §5 (`spec/data-model.md`): `compugrade-record-full-screen` in what stays in the browser (T-JM-96, owner approved).
- **2026-12-03:** §2: the browser's display choices point to their list in `spec/data-model.md` §5 instead of naming two of them (T-JM-96, owner approved).
- **2026-12-23:** "Where things are", §1, §2, §6 and §10: the administrator role is removed (suggested by the course instructor): three roles, professors active at registration, the account and subject server commands, D11 and the open question about linking settled; `spec/roles/admin.md` deleted (T-JM-112, owner approved).
- **2026-12-23:** F1, F3, F4, F10, F13, F14, F20 and F24 (`spec/features.md`): the same for the screens; "Not verified" becomes "Your own subject"; joining a class offers to link the student's own subject by its code or title (T-JM-112, owner approved).
- **2026-12-23:** `spec/roles/professor.md` §1, §2, §3, §6 and §7: no approval of professors; linking merges matching tasks, and the student pairs, keeps or removes the rest in a preview (T-JM-112, owner approved).
- **2026-12-23:** `spec/roles/parent.md` §1, §2, §3, §5 and §7: the student alone approves a parent's link, every parent can use all three ways, and the A/B test ends (T-JM-112, owner approved).
- **2026-12-23:** `spec/api.md`: the administrator's and the verification request endpoints removed; the join preview, the join's `outcomes` and the parent link's `method` (T-JM-112, owner approved).
- **2026-12-23:** §5 (`spec/data-model.md`): `audit_logs.source` and `verification_requests.closed_at` added, `profiles.parent_link_variant` dropped, the unused enum values, and the seed data without an administrator (T-JM-112, owner approved).
- **2026-12-23:** §2: the "Being built" note is removed, because the app now matches the spec (T-JM-117, owner approved with T-JM-112's changes).
- **2026-12-23:** §2, §6, §7, §10, F2 to F12, F27, F28, §4, §5, `spec/api.md` §3 and §5.10, `spec/roles/professor.md` §5, §7, §13, §15 and §16, `spec/roles/parent.md` §4 and §5: the end of the semester, `[PLANNED]`: a class's grades go under review and are finalized, students check them with a grade review, past semesters open read-only, and a student can ask about a score with evidence (T-JM-119, owner approved).
- **2026-12-23:** §6, §5 (`spec/data-model.md`) and `spec/roles/professor.md` §7, §13 and §15: a class's grade status, its Final grades tab and the lock of a finalized class are `[BUILT]` (T-JM-120, owner approved with T-JM-119's changes).
- **2026-12-23:** F2, F3, F5, F7, F8, F9 and F12 (`spec/features.md`), §4 (`spec/grading-rules.md`) and `spec/roles/parent.md` §4: what students and parents see by grade status, and read-only past semesters, are built; F3's semester picker lists the current semester and the others the student has subjects in. F27 keeps `[PLANNED]` until its grade review is built (T-JM-121, owner approved with T-JM-119's changes).
- **2026-12-24:** F27 (`spec/features.md`) and §4 (`spec/grading-rules.md`): the grade review is built, so F27 and the released grades' rules are `[BUILT]` (T-JM-122, owner approved with T-JM-119's changes).
- **2026-12-24:** §2, §6, §7, F8 and F28 (`spec/features.md`), §5 (`spec/data-model.md`), `spec/api.md` §3 and §5.10, `spec/roles/professor.md` §5, §7 and §16, and `spec/roles/parent.md` §5: questions about a score, with their evidence, are `[BUILT]`, and with them the end of the semester (T-JM-123, owner approved with T-JM-119's changes).
- **2026-12-24:** `spec/api.md` §6: the endpoints the student's screens read and write, brought up to date with the code; §5 (`spec/data-model.md`): the account export still reads `verification_requests` (owner approved).
- **2026-12-24:** §1 and §4 (`spec/grading-rules.md`): professors and parents are built, and tasks have their `createdAt` (owner approved).
- **2026-12-24:** §1, §2, §7, F29 and F30 (`spec/features.md`), §5 (`spec/data-model.md`), `spec/api.md` §5.1, §5.2 and §6, and `spec/roles/parent.md` §3: Simple view, the Help page, and reading again only what a save changed, all `[PLANNED]` (T-JM-129, owner approved).
- **2026-12-24:** §1, §2, §6, §7, F1, F13, F14, F21, F29 and F30 (`spec/features.md`), `spec/api.md` §5.1, §5.2 and §6, §5 (`spec/data-model.md`), `spec/roles/professor.md` §13 and `spec/roles/parent.md` §3 and §6: the redesign, Simple view, the Help page, and reading again only what a save changed are built (T-JM-143, owner approved).
- **2026-12-24:** two tabs and saving: a second reply is refused (`spec/api.md` §5.10), only a changed official score stops a professor's save (§5.6), a tab follows another account's sign-in and a reload during a save reads again (§6), and a score that isn't allowed saves nothing (F8) (T-JM-144, T-JM-145, owner approved).
- **2026-12-25:** `spec/api.md` §3: joining a class by code is limited to 5 a minute per user, like the class preview (T-JM-156, owner approved).
- **2026-12-25:** "The back end" and `spec/api.md`'s references: the API runs on Laravel 13 (T-JM-154, owner approved).
- **2026-12-25:** `spec/api.md` §3: a sign-in limit per account, the visitor's address as Vercel reports it, and the hosted API answers only through Vercel (T-JM-152, owner approved).
- **2026-12-25:** `spec/api.md` §4 and `spec/roles/parent.md` §2: the message for too many attempts says how long to wait (T-JM-152, owner approved).
- **2026-12-25:** §6, F4, F5, F14, F27, F29, `spec/roles/professor.md` §1 to §3, §6 and §16, `spec/roles/parent.md` §4, `spec/api.md` and `spec/data-model.md` §5: students accept an invitation to a class, leaving a class keeps its records, and a deactivated account's grades and classes close (T-JM-161, owner approved).
- **2026-12-25:** §6, F10, `spec/grading-rules.md` §4 and `spec/api.md` §5.5: the limits on a saved rule, a rule that can't be read, a student's copy of a rule after leaving a class, and `rules:check` (T-JM-162, owner approved).
- **2026-12-25:** `spec/api.md` §5.6: the messages for an entry that is in one save twice (T-JM-163, owner approved).
- **2026-12-25:** `spec/grading-rules.md` §4, `spec/roles/professor.md` §8 and §15, and `spec/api.md` §5.6: terms a class doesn't show don't count in the final grade, with a warning before the change and before release (T-JM-164, owner approved).
- **2026-12-25:** §6, F8, `spec/roles/professor.md` §5, `spec/api.md` §5.6 and `spec/data-model.md` §5: lowering a task's maximum checks official scores only, and a student's own score above it is kept but doesn't count (T-JM-165, owner approved).
- **2026-12-25:** F13 and `spec/api.md` §6: logging out says when it failed, kept answers are deleted after 30 seconds, and the API refuses a save from a tab that shows another account (T-JM-166, owner approved).
- **2026-12-25:** F1 and `spec/api.md` §1, §3, §5.1 and §5.2: a sign-in limit per address, sign-in only from the app's own site, no "remember me", a new session id after a password change, and the longest and most common passwords (T-JM-167, owner approved).
- **2026-12-25:** F28 and `spec/api.md` §1, §4, §5.4 and §5.10: the largest request, photo and evidence storage, and clear errors for malformed requests (T-JM-168, owner approved).
- **2026-12-25:** `spec/roles/parent.md` §2, `spec/api.md` §5.7 and `spec/data-model.md` §5: linking by name and student number removed, only a link code works after a decline, and a request shows only what the parent typed (T-JM-169, owner approved).
- **2026-12-25:** §6, F1, F3, F14, `spec/roles/professor.md` §1, `spec/roles/parent.md` §4, `spec/api.md` §3, §5.1 and §5.3, and `spec/data-model.md` §5: a professor's email shows to students and parents, with "Not verified" until they type the school's professor code (T-JM-171, owner approved).
- **2026-12-26:** F4, `spec/roles/professor.md` §3 and §5, `spec/api.md` §3 and §5.6, and `spec/data-model.md` §5: a former student's score no longer blocks a lower maximum, "Removed on" stays after Allow to rejoin, new wording on the invite form and when declining, and the daily limit on wrong professor codes when registering (T-JM-175, owner approved).
- **2026-12-26:** `spec/api.md` §3 and `spec/data-model.md` §5: a browser that has signed in to an account before has its own sign-in limit, and reaching an email's limit is written to the activity log for 90 days (T-JM-176, owner approved).
- **2026-12-30:** §6, F1, F4, F14, F29, `spec/roles/professor.md` §1, `spec/roles/parent.md` §1, `spec/api.md` §2 to §6, and `spec/data-model.md` §5: confirming an email with a code, which can be skipped, and what waits for it (T-JM-177, owner approved).
- **2026-12-30:** §6: emails to demo and QA accounts go to one real inbox (T-JM-182, owner approved).
- **2026-12-30:** §6, F1, `spec/api.md` §1, §3, §5.1 and §6, and `spec/data-model.md` §5: a forgotten password is reset through a link sent by email (T-JM-125, owner approved).
- **2026-12-30:** `spec/api.md` §5.1: `POST /api/forgot-password` answers with the email instead of 204, because Apache holds a 204 until the link is sent, which showed who has an account (T-JM-125, owner approved).
- **2026-12-30:** F1 and F29 (`spec/features.md`): a preview of Standard and Simple when a student creates an account (T-JM-183, owner approved).
- **2026-12-30:** `spec/roles/parent.md` §3 and §4: a parent sees "Grade so far" until the grades are released, whether an empty task counts as 0, and new scores on each student's card, whose subjects open from it (T-JM-194, owner approved).
- **2026-12-30:** F4: with no subject yet this semester, Add subject asks the student to choose a rule (T-JM-187, owner approved).
- **2026-12-30:** `spec/roles/professor.md` §5 and §11, `spec/api.md` §5.6: task names don't repeat in a term, and the **+** column continues past every number the term uses (T-JM-199, owner approved).
- **2026-12-30:** §6, `spec/roles/parent.md` §2 and §6, F1, F4, F14 and F29 (`spec/features.md`): a student gives a parent one link, as a QR code, a link or a code, and a parent's request shows above the student's subjects (T-JM-195, owner approved).
- **2026-12-30:** F14 and F21 (`spec/features.md`), `spec/roles/professor.md` §1 and `spec/data-model.md` §5: Settings has no notification switches until something uses them (T-JM-192, owner approved).
- **2026-12-31:** F2, F7, F9: without a term in the address, Subject Detail, the sandbox and the Dashboard's grade history open on the last term that has a score (T-JM-188, owner approved).
- **2026-12-31:** F8, F29: a custom task can be added with its score, and Save and add another keeps the form open (T-JM-189, owner approved).
- **2026-12-31:** F9 and grading-rules §4: the sandbox plans a final grade for the whole course (T-JM-193, owner approved).
- **2026-12-31:** F2: the Standard Dashboard shows one next step above the grade history (T-JM-190, owner approved).
- **2026-12-31:** F7, `spec/api.md` §5.4 and §6, and `spec/data-model.md` §5: a student moves their own subject to another rule and chooses where its tasks count (T-JM-191, owner approved).
- **2026-12-31:** §6, F1, F14 and a new F31 (`spec/features.md`), `spec/api.md` §2, §3 and §5.1, `spec/data-model.md` §5 and the new `spec/privacy-notice.md`: everyone agrees to the Privacy Notice, and a parent or guardian agrees for a student under 18 (T-JM-128, owner approved).
- **2026-12-31:** `spec/privacy-notice.md`: the notice says who runs CompUGrade and where to write (T-JM-128, owner approved).
- **2026-12-31:** `spec/api.md` §3 and §5.1, `spec/data-model.md` §5 and `spec/privacy-notice.md`: the limit per IP address, the day an account is deleted, the 409 answers, and how long an account nobody agreed to is kept (T-JM-128, owner approved).
- **2026-12-31:** `spec/privacy-notice.md`: the date the notice goes live (T-JM-128, owner approved).
- **2026-12-31:** `spec/privacy-notice.md`: who runs CompUGrade, until the school and the data protection officer have answered (T-JM-128, owner approved).
- **2026-12-31:** §6, §8, `spec/roles/parent.md` §6, §7 and a new §8, F1 and F14 (`spec/features.md`), `spec/api.md` §3 and §5.7, and `spec/data-model.md` §5: a parent gets one email a week when there are new official scores, if the student agrees (T-JM-196, owner approved).
- **2026-12-31:** §2, `spec/data-model.md` §5, `spec/roles/parent.md` §8 and `spec/roles/professor.md` §14: only the current semester's scores send the weekly email, and lines the email made out of date (T-JM-196, owner approved).
- **2026-12-31:** `spec/roles/professor.md` §11: the class record draws only what's in view, with a plainer look (T-JM-200, owner approved).
- **2026-12-31:** `spec/roles/professor.md` §5 and §11: the toolbar and cell bar become one bar that can be hidden, and the reason moves to the status bar (T-JM-201, owner approved).
- **2026-12-31:** `spec/roles/professor.md` §11: the fill corner, Cut, Find a student, and scrolling while dragging (T-JM-202, owner approved).
- **2026-12-31:** `spec/roles/professor.md` §11: column widths (T-JM-203, owner approved).
- **2026-12-31:** `spec/roles/professor.md` §11: Alt+Down opens a heading's menu (T-JM-212, owner approved).
- **2026-12-31:** §6, `spec/data-model.md` §5 and `spec/api.md` §5.10: each term of a class has its own grade status, and a finalized term can't be changed (T-JM-209, owner approved).
- **2026-12-31:** F2, F3, F5, F7 to F9, F12, F27 to F29, §10 D3, `spec/grading-rules.md` §4 and `spec/roles/parent.md` §3 and §4: a released term counts official scores only, the grade review is about one term, and a parent sees each term's status (T-JM-210, owner approved).
- **2026-12-31:** §2 and `spec/roles/professor.md` §7, §8, §10, §11, §15 and §16: a professor releases, finalizes and reopens each term, and the final grade is final once every term is (T-JM-211, owner approved).
- **2027-01-01:** `spec/roles/professor.md` §15: under a rule that counts empty tasks as 0, releasing a term with no official score lists its missing scores (T-JM-211, owner approved).
- **2027-01-01:** F2a, F13, F23, §2, `spec/api.md` §5.3 and §6, and `spec/data-model.md` §5: Recent Updates shows what happened in the student's classes, the bell opens it, and the menu beside the name works (T-1 and T-2, owner approved).
- **2027-01-01:** F2a, F9, `spec/grading-rules.md` §4, `spec/api.md` §5.3, §5.4 and §6, and `spec/data-model.md` §5: the course goal is saved, and when a term's grade becomes final the student is told what they need now, and their target changes or asks (T-JM-214, owner approved).
- **2027-01-01:** `spec/roles/professor.md` §11: what Enter does in a new task's Number of items cell (T-JM-219, owner approved).
- **2027-01-01:** F27 and F29: the course's grade says when empty tasks count as 0 (T-JM-218, owner approved).
- **2027-01-01:** `spec/roles/professor.md` §8 and `spec/api.md` §5.3: the link preview uses the class's own term names (T-JM-149, owner approved).
- **2027-01-01:** F7, `spec/roles/professor.md` §6 and `spec/api.md` §5.3 and §5.4: the student chooses where tasks go in a class with one grading period (T-JM-147, owner approved).
- **2027-01-01:** `spec/roles/professor.md` §5 and §10, and `spec/api.md` §5.6: a mark changed elsewhere stops the save (T-JM-146, owner approved).
- **2027-01-02:** §4 (`spec/grading-rules.md`): a grade of exactly a half rounds up, also when the computer holds it as slightly less (T-JM-222, owner approved).
- **2027-01-02:** §2, F14, F30 (`spec/features.md`) and `spec/api.md` §6: a student can download their own scores and grades as a CSV file (T-3, owner approved).
- **2027-01-02:** §2, `spec/roles/professor.md` intro, §4 and §12, F10 and F20 (`spec/features.md`), and §4 (`spec/grading-rules.md`): files are read in the browser with the app's own code, not on the server with PhpSpreadsheet; a professor can make a rule from a class record file; the Master's template isn't planned any more (T-JM-224, owner approved).
- **2027-01-02:** `spec/roles/professor.md` §12: a professor can show the app where the students, scores and grades are in a file whose layout it can't read by itself (T-JM-230, owner approved).
- **2027-01-02:** §2, `spec/roles/professor.md` §11 and §12: importing a class record file's tasks and scores, with a queue for everything that differs from the class and a check of the file's own grades (T-JM-225, owner approved).
- **2027-01-02:** `spec/roles/professor.md` §12: making the class's rule from the file being imported, then going on with the import (T-JM-226, owner approved).
- **2027-01-02:** §2, `spec/roles/professor.md` §11 and §12, F20 (`spec/features.md`): downloading the class record as an Excel file whose grades are formulas (T-JM-227, owner approved).
- **2027-01-02:** §2, `spec/roles/professor.md` intro, §10 and §12, F20 (`spec/features.md`): importing attendance; §12 is built (T-JM-228, owner approved).
- **2027-01-02:** §5 (`spec/data-model.md`): the demo classes are in the semester of the day they are seeded, and the demo roster's sessions follow it (T-JM-233, owner approved).
