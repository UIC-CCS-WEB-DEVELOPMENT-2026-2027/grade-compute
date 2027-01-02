# Changelog

Every notable change to CompUGrade, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com), and the versions follow
[Semantic Versioning](https://semver.org). Versions up to 1.2.0 were numbered after the fact
(T-JM-93): 0.0.x is the first build of the front end, 0.1.x the clean-up, and 1.0.0 the day the
app went live with its back end. Items with no `(#n)` were committed straight to `main`. `(#n)` is the pull request;
spec changes are logged in `SPEC.md` §11. The app shows the same list, in words for users, at
[`/changelog`](https://grade-compute.vercel.app/changelog).

## [1.8.0] – 2027-01-02
**Summary:** A professor can start from the class record they already keep in Excel or Google Sheets,
and take CompUGrade's out as one; a student can download their grades for a spreadsheet.

#### Added
- Make a rule from a file: a professor's class record (`.xlsx`) becomes a grading rule, read from its
  headings and formulas, with a check of whether both give the same grades. Nothing is saved before
  the professor saves it (#422)
- Import a file into the class record: its tasks and scores, in any layout with students in rows and
  scores in columns. Everything that differs from the class is asked one at a time, with the grade
  each answer gives, and nothing changes before Save (#424)
- Show where things are: for a file CompUGrade can't read by itself, the professor points at the
  names, the scores and the grade (#423)
- When a file's tasks don't fit the class's rule, a rule can be made from the file on the way, and the
  import goes on (#425)
- Attendance comes in with the same file, for a class that takes it (#427)
- Download the class record as an Excel file whose grades are formulas, so changing a score there
  changes the grade. It can be imported again (#426)
- A student downloads all their scores and grades as a CSV file for Excel or Google Sheets, in
  Settings (#420)

Files are read and made in the browser: they are never uploaded.

#### Fixed
- A grade of exactly a half always rounds up. About one student in 300 got one point less under a rule
  that rounds (#419)
- Saving many scores for a large class is much faster. On the test site such a save could fail after
  30 seconds (#421)

<details>
<summary><b>[1.7.0] – 2027-01-01</b> — What's new, and a goal for the course</summary>

**Summary:** Students see what's new in their classes, from the bell on every screen, and a goal for
the whole course keeps each term's target up to date.

#### Added
- Recent Updates shows what happened in a student's classes in the last 14 days: new, changed and
  removed scores, each term's grades released, finalized or reopened, and answered questions. Each
  one opens the subject at that task or term (#404)
- The bell at the top opens the same updates on every screen, in Simple view too, with a dot when
  something is new (#404)
- The menu beside the name opens Settings and Help, and logs out (#404)
- The sandbox's goal for the whole course is saved. A term's target that follows it changes when the
  goal changes or a term's grade becomes final, and the update says what changed (#405)
- A target the student typed is never changed without asking: the update offers the new one or
  keeps theirs (#405)

</details>

<details>
<summary><b>[1.6.0] – 2026-12-31</b> — Each term final on its own</summary>

**Summary:** Each grading term is released and finalized on its own, emails can be confirmed and
passwords reset, and everyone agrees to a Privacy Notice.

#### Added
- Each grading term is released for review, finalized and reopened on its own, in any order. The
  final grade is the average of the terms, is final once every term is, and shows as "Final grade so
  far" until every term is released; parents see each term's status
- A Privacy Notice that everyone agrees to; a parent or guardian agrees for a student under 18
  (#393)
- Confirm your email with a 6-digit code, which can be skipped; joining classes, inviting, new
  classes and parent links wait for it (#368)
- Reset a forgotten password through a link sent by email (#370)
- Students and parents see a professor's email and "Not verified" until the professor types the
  school's code (#354)
- Students accept an invitation to a class, and can leave a class without losing their records; a
  professor sees former students and can allow them to rejoin (#347, #355)
- A student gives a parent a link as a QR code, a link or a code, and a parent's request shows above
  the subjects (#390)
- A parent can get one email a week about new official scores, if the student agrees, and can stop
  it from the email (#394)
- Parents see "Grade so far" until every term's grades are released, and new scores on each student's card (#374)
- The Dashboard shows one next step (#390)
- The sandbox plans a final grade for the whole course (#389)
- A student moves their own subject to another grading rule and chooses where its tasks count (#391)
- A task can be added with its score, and "Save and add another" keeps the form open (#388)
- A preview of Standard and Simple when a student creates an account (#372)
- Class record: one bar that can be hidden, fill by dragging, Cut, Find a student, and column widths
  (#396, #397, #398)

#### Changed
- A released term counts official scores only, its sandbox closes, and the grade review is about
  that term; a finalized term can't be changed, and its class record sheet is read-only
- A term a class doesn't show doesn't count in the final grade, with a warning before the change and
  before release (#348)
- A class's task names can't repeat within a term (#382)
- A first subject asks for its grading rule (#380)
- Subject Detail, the sandbox and the grade history open on the last term with a score (#387)
- The class record draws only what's in view, so a large class stays fast, and has a plainer look
  (#395)
- A parent is linked with a link code or guardian details; a declined request can only be followed
  by a link code (#353)

#### Removed
- Settings' notification switches that did nothing (#392)
- Linking a parent by the student's name and student number (#353)

#### Fixed
- Official scores always fit their task's maximum, and a lowered maximum is checked against official
  scores only; a student's own score above it is kept and doesn't count (#343, #349)
- Grading rules are checked before they are saved, and a rule that can't be read says what to do
  (#346)
- A score typed just before the sandbox opens, or while a subject loads, is saved and counted (#376)
- A score typed in the class record is kept when another cell is pressed, the record stays open when
  a right-clicked column is gone, the chosen cell shows its border, and Alt+Down opens a heading's
  menu (#378, #383, #384, #399)
- Passwords that start or end with a space work, and a malformed email gets a normal message (#337,
  #338)
- The account export matches what the screens show (#334, #344)
- The product name is spelled CompUGrade (#332)

#### Security
- Signing in, passwords, sessions, links and requests are safer, and private information stays more
  private (#333, #335, #339, #340, #342, #344, #349, #350, #351, #352, #353, #356, #373)

</details>

<details>
<summary><b>[1.5.0] – 2026-12-24</b> — A new look and Simple view</summary>

**Summary:** A new look on every screen, Simple view for students who want less on the screen, and
a Help page.

#### Added
- Simple view: bigger text and simpler student screens, one thing at a time, turned on in Settings,
  Display or when registering: Home with one next step, My Subjects, Subject Detail, and My Goal in
  three steps. Grades are worked out the same way in both views
- A Help page (`/help`) for every role, with topics and a search, in place of the Help pop-ups

#### Changed
- Every screen has the redesign's colours, cards and layout; no feature was removed
- "+ Add Custom Task" is at the top of Current Term Records, and template rules have a "Template"
  label

#### Fixed
- Saving many scores, or acknowledging many questions, within a minute no longer reaches the API's
  request limit; a page that couldn't refresh says it may be out of date
- Opening a task from a chart highlights it the first time too
- Two tabs or two people changing the same thing at once: every save is checked again against what
  is saved at that moment, so a finalized class can't change, a reply isn't written over, and the
  second save gets a message instead of an error
- A student typing their own score no longer makes the professor's save of that task fail
- A tab follows when another tab signs in with a different account, so nothing is saved to the
  wrong one
- A score over the maximum saves nothing: 25 out of 20 no longer saves the 2
- A subject whose class has Term 1 to Term 3, or one period for the whole course, shows its
  grades, tasks and saved target on Subject Detail
- A score that couldn't be saved stays, with its own Try again, while the student types other
  scores or opens another term
- A page reloaded in the middle of a save shows the saved value after a few seconds
- The grade review says so when a student entered no scores of their own to compare
- The greeting uses a professor's first name, not "Prof.", and old wording about requests,
  verification and simulated sessions is gone

</details>

<details>
<summary><b>[1.4.0] – 2026-12-24</b> — A semester that ends properly</summary>

**Summary:** A semester now ends properly: grades go under review, students check them, and the
professor makes them final.

#### Added
- Final grades: a professor releases a class's grades for review, finalizes them and can reopen
  them with a reason; a finalized class can't be changed (#302)
- The grade review: under review, a student sees where the official final grade differs from their
  own scores, which tasks to check and what changed since the release (#304)
- Questions about a score: a student asks the class's professor, with their own score and up to
  three photos or PDFs; the professor acknowledges and replies, and grades can't be released or
  finalized while a question is unread (#305)
- My Subjects lists past semesters (#303)

#### Changed
- Once released, a subject shows its official final grade instead of the expected grade and target,
  and its sandbox closes; parents see "Under review" or "Final" (#303)
- A professor's class is read-only for its students after its semester (#303)
- Evidence files are deleted one year after the grades are final, or two years after they were sent
  (#305)

</details>

<details>
<summary><b>[1.3.0] – 2026-12-23</b> — Merged tasks, and no administrator</summary>

**Summary:** Joining a class merges the tasks you already track, parents link with the student's
agreement alone, and the administrator role is gone.

#### Added
- Joining a class you already track yourself merges your matching tasks into the professor's, after
  a preview where you keep, pair or remove the tasks with no match (#295)
- Server commands to deactivate and reactivate an account, set a temporary password and rename a
  subject (#296)
- A sign-in page demo that visitors can try without an account (#274)
- The class record in full screen, with a cell bar, keyboard movement between cells, a status bar
  with Count, Sum and Average, and touch editing (#279 to #282)

#### Changed
- A professor's account works as soon as they register; students trust a class by its code
  (#296)
- A parent is linked once the student agrees, by giving a link code or choosing Allow, and every
  parent can choose any of the three ways to link (#297)
- "Not verified" is now "Your own subject" (#295)
- Edit details, Delete task and Delete session in the class record wait for Save (#279)

#### Removed
- The administrator role: its accounts, screens, API and verification requests (#298, #299)

#### Fixed
- The class record keeps unsaved changes and asks before leaving; undo keys in a dialog no longer
  change the sheet (#276)

#### Security
- Packages with security advisories updated in the front end and the back end (#293)

</details>

<details>
<summary><b>[1.2.0] – 2026-12-03</b> — The class record</summary>

**Summary:** Professors keep their grades in a class record that works like their grading spreadsheet.

#### Added
- The class record: one sheet per term and a Summary sheet, laid out like the school's grading
  sheets, with the computed columns and the passed, failed and pass-rate rows worked out by the
  grading engine (#264)
- Attendance on each term's sheet: type a date to add a meeting, then mark P, L or A; absences
  and the Active, Consult or Drop status per term and for the course (#265)
- Spreadsheet shortcuts: select a block, copy, delete, paste (also by student name, with a
  "Not pasted" list), Ctrl+D and Ctrl+R, undo and redo, "Fill empty cells with 0",
  "+ add next", "+ Today" and "+ Next meeting", each with a button for touch and screen-reader
  users (#266)
- Collapsible groups and computed columns, sortable rows, and a question before leaving with
  unsaved changes (#266)
- A demo class (CS301 BSCS-3A) of 40 students with Prelim scores, in production and on the QA
  test site (`app:demo-roster`, `qa:roster`) (#263)

#### Changed
- One Save stores a term's new tasks, scores, meetings and marks together (#264, #265)
- The class record replaces the Scores and Attendance tabs and the class summary and attainment
  cards; students' screens don't change (#264, #265)
- Grades below passing and Consult or Drop are marked with words, not colour alone (#266)
- The docs and the archive brought up to date after the class record (#267)

</details>

<details>
<summary><b>[1.1.0] – 2026-12-02</b> — Professor, administrator and parent workspaces</summary>

**Summary:** Professors, administrators and parents each get their own workspace.

#### Added
- Each role signs in to its own landing page and sidebar; a new professor waits for an
  administrator's approval, and a temporary password must be changed first (#239)
- Rule settings in the grading engine: conversion (linear or table), component totals, empty
  tasks, rounding, passing grade, grade scale and descriptors (#240)
- Read-only template rules for college (outcomes-based) and DepEd subject groups, with DepEd's
  transmutation table (#241)
- **Professor:** classes with join codes (#242); a roster with missing tasks (#243); tasks and
  official scores in a spreadsheet-like grid that takes a block pasted from Excel or Google
  Sheets (#244); grading periods, school level and course outcomes with an attainment report
  (#245); attendance (#246); their own rules, with a warning listing the classes a change
  affects (#247)
- **Administrator:** an overview and professor approvals (#248); verification requests (#249);
  accounts, with deactivate, reactivate and temporary passwords (#250); classes and the subject
  catalogue (#251); parent-link approvals and the activity log (#252)
- **Parent:** linking a student (#253), and a read-only view of a linked student's official
  subjects and grades (#254)
- QA tasks day by day with a writing guide (#238), and QA checkpoints for every role (#255)
- End-to-end tests and screenshots for every role (#256)

#### Changed
- Students see their class's own grading periods on Subject Detail and in the sandbox, and their
  attendance and status (#245, #246)
- The spec describes the three workspaces as built (#257)

#### Fixed
- The end-to-end test of an account's Deactivate and Reactivate buttons no longer matches the
  confirmation dialog's button (#261)

</details>

<details>
<summary><b>[1.0.0] – 2026-12-01</b> — The back end, going live and new student screens</summary>

**Summary:** The app moved from a browser-only prototype to a Laravel API with a database, and
went live.

#### Added
- **The back end:** a Laravel 12 API with Sanctum's cookie sign-in and a MySQL database (TiDB
  Cloud when hosted): accounts with roles and statuses, every student endpoint, policies for who
  may see what, rate limits and one error format (#142, #155, #165, #192, #194–#200)
- **Deployment:** the React app on Vercel and the API on Render in Docker, with the database on
  TiDB Cloud; a database backup plan (#177, #215)
- Joining a professor's class with its code, and linking a subject you added yourself (#220)
- Requests awaiting verification on My Subjects, with Link it or Decline for a proposed link
  (#221)
- Official score changes on Subject Detail: what changed, who, when and why (#222)
- Parents and guardians in Settings: link codes, guardian details, and Allow, Decline or Remove
  for a parent's request (#223)
- Easier reading in Settings › Display, saved on the account (#219)
- Empty states on every screen, a "Not found" page and an app-wide error screen (#162,
  #178–#189, #190)
- The QA test site: testers' accounts, a task list through a real term, and an in-app QA task
  panel with feedback, on the test site only (#227, #228, #229)
- API tests (Pest), end-to-end tests (Playwright) and a performance budget in CI (#211, #212,
  #213, #226)
- The back-end spec, a data privacy review, an accessibility audit, a load-performance report
  and a Code Defense Guide (#135, #144, #155, #160, #176)

#### Changed
- Every screen reads and writes through the API, with loading, "couldn't load" and "Starting the
  server…" states (#202–#209)
- Sign-in is by email only, with one message for a wrong email or password (#192)
- Rules belong to the person who makes them; templates are duplicated, not edited (#194–#200)
- A code you already have is refused only within the same semester, so a retake is allowed
- Subject Detail shows the class's own semester (#209)
- Settings is saved on the server: profile and photo, password, sessions, notifications, a data
  download and account deletion (#159, #166, #202–#209)
- Accessibility: a visible focus ring everywhere, focus and scroll after changing page, form
  purposes, reflow and touch-target fixes, headings and text sizes (#167–#172, #174)
- Faster first load: pages and the history chart load separately, and fonts are smaller (#173,
  #175, #180)
- The React app moved into `frontend/` (#134)

#### Removed
- The browser database (`localStorage`), its seed file and its upgrade code: data lives on the
  server now
- The made-up "Recent Updates" on the Dashboard (until T-1 builds a real feed)
- Settings' simulated two-factor sign-in and verification code

#### Fixed
- Log Out in Settings signs out (#209)
- A damaged record no longer crashes a screen (#138); the rule pages save and show fresh data
  (#139, #141)
- An out-of-range target says why it wasn't saved (#164)
- A class's other students no longer see one student's verification request (#225)

#### Security
- Development tools updated for two npm security advisories (#232)

</details>

<details>
<summary><b>[0.1.1] – 2026-11-13</b> — Clean-up follow-ups</summary>

**Summary:** The open items from the clean-up's final check (`docs/archive/TASKS.md` §9);
behaviour unchanged (#119).

#### Changed
- Page logic moved into feature hooks
- Remove-subject logic and the remaining grade maths moved into `lib/`, with tests
- Shared chart kit moved to `src/components/history-chart/`
- One card padding for Settings and Subject Detail
- Login bars and confetti use classes, not inline styles
- Control outlines darkened to 3:1 contrast

#### Removed
- The last one-off text sizes
- `DraftInput`'s unused plain input

</details>

<details>
<summary><b>[0.1.0] – 2026-11-13</b> — Codebase and UI clean-up</summary>

**Summary:** A codebase and UI clean-up; grades, saved data, navigation and branding behave as
before, and the known bugs are listed in `docs/archive/REFACTOR_REPORT.md` (#118).

#### Added
- Tailwind CSS v4 and shadcn/ui on Base UI
- Design tokens and text roles in one stylesheet
- Prettier formatting; lint now passes
- 369 unit and characterization tests (Vitest)
- Screenshot script for four screen widths
- Behaviour checklist covering every student flow
- `SPEC.md`: what the app is and does
- `@/` import alias for imports across folders

#### Changed
- Files grouped into app, pages, features, lib, services
- Grade logic moved out of components into `lib/`
- Every screen rebuilt on shadcn components
- Sidebar rebuilt on shadcn Sidebar, same look
- Phone menu up to 767px; tablets minimised to 1023px
- Settings uses the shared page layout and tabs
- Every screen fits 375, 768, 1024 and 1440 wide
- 44px touch targets below 1024px or on touchscreens
- Darker muted and error text for readable contrast
- Rule delete confirmation uses an in-app dialog
- Repeated markup merged into shared components
- Named exports in every file

#### Removed
- 19 per-screen stylesheets
- Unused Settings prototype, files, assets and exports
- Unreachable dark theme
- "Workspace: Student" label in Settings
- Unused `@types/react` packages

#### Fixed
- Sandbox draft scores no longer change real scores
- Lint errors

</details>

<details>
<summary><b>[0.0.3] – 2026-10-27</b> — The first working app</summary>

**Summary:** Grades are computed from the syllabus rules, and the dashboard, Subject Detail,
Grade Rules and the Target Grade Sandbox work on the browser's mock database.

#### Added
- The grading engine with effective multipliers, and the Grade Rules creator with criteria
  colours and the rule slider (#73)
- The Student Dashboard connected to the mock database, with a target line on the focus
  subject (#74)
- Subject Detail: locked official scores, custom tasks, pending verification requests, and the
  target-reached message (#75)
- The Target Grade Sandbox as its own page (#75, #97)
- Grade history charts on the dashboard, Subject Detail and the sandbox (Recharts) (#71)
- A shared subject table and add-subject form that uses a grade rule
- A minimisable sidebar and the phone layout (#102)
- The Help & Resources popup (#94)
- The app's own browser-tab icon (#96)

#### Changed
- The login page redesigned, with an animation, and the password limit fixed (#94, #103)
- The dashboard, Subject Detail, sandbox and Grade Rules redesigned, with a success message
  when a rule is saved (#97)
- The settings page updated (#108)
- Switch Workspace replaced by a Log Out button

#### Fixed
- Scores and the target are saved when you leave the box, so the target celebration no longer
  shows by mistake
- The signed-in student is used instead of a hard-coded one
- The mock database is set up again when the browser's storage is empty
- History charts: padding above 100%, the sandbox chart always shown, only the hovered point
  in tooltips
- Sign-in bugs and the password visibility icon (#103)

</details>

<details>
<summary><b>[0.0.2] – 2026-10-20</b> — The screens take shape</summary>

**Summary:** The main student screens, the header and the phone layout of the login page.

#### Added
- The Student Dashboard's layout: overview banner, subject table and a placeholder "Recent
  Updates" list (#54)
- Subject Detail and Current Term Records, and a subject management page (#41)
- A header on every page (#55)
- Professor sign-up, the phone layout and error messages on the login page (#51)
- Global styles and the first settings page (#52)

#### Fixed
- Routing, and utility files that had been deleted
- Duplicate files and changes outside a page's own styles (#52)

</details>

<details>
<summary><b>[0.0.1] – 2026-10-07</b> — Project start</summary>

**Summary:** The React app is set up, with a mock database in the browser and the first
screens.

#### Added
- The Vite + React app, its folder structure and a static JSON database with an import and
  export helper
- The sidebar with the student's subjects, and the My Subjects page for adding subjects (#26)
- The first login and registration screen
- The first drafts of the Student Dashboard and the settings page

</details>
