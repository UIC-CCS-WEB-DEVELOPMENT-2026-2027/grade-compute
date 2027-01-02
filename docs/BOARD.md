# CompUGrade — Task Board

The team's to-do tracker. How to use it: [`docs/TEAM_WORKFLOW.md`](https://github.com/UIC-CCS-WEB-DEVELOPMENT-2026-2027/grade-compute/blob/main/docs/TEAM_WORKFLOW.md) §2–3. The
order of work until the back end was deployed is kept, finished, in
[`docs/archive/ROADMAP.md`](https://github.com/UIC-CCS-WEB-DEVELOPMENT-2026-2027/grade-compute/blob/main/docs/archive/ROADMAP.md) ("The full order").

This file lives only on the `board` branch, which is never merged into `main`, so no pull request can
conflict with it (owner decision, 2026-12-24).

**Quick rules**

- To claim: on `board`, change only your task's **State** line, commit `chore(board): claim T-n`,
  and push right away. If the push is rejected, pull and check you still have it.
- Never move, reorder or reformat blocks. Add new tasks at the end of their area's section, with
  IDs `T-<your initials>-<n>`.
- States: `proposed` · `todo` · `claimed by <github-username> on <YYYY-MM-DD>, branch <branch>` ·
  `done in PR #<n>` · `blocked: <reason>` · `dropped: <reason>`.
- `proposed` tasks need the owner's approval (and, for features, a `SPEC.md` update through its
  protocol) before anyone claims them.

The seed tasks below come from `SPEC.md` (2026-11-12): the owner-approved follow-up branches in
§2 are `todo`; the other unfinished features and the backlog in §9 are `proposed`. Areas are the
ones in TEAM_WORKFLOW.md §4.

---

## dashboard

### T-1 · Real "Recent Updates" feed

- State: done in PR #404
- Areas: dashboard; updates (a new `frontend/src/features/updates/`); services (a new `updates.js`); shared (the fake API and its data, `frontend/src/test/api.js` and `apiFixtures.js`); backend-api (`GET /api/updates`, `POST /api/updates/seen` and their tests); backend-data (LOCK-data: `profiles.updates_seen_at`); SPEC.md, spec/ (LOCK-spec)
- Spec: F2a; SPEC.md §2 (features the UI already points to); AUDIT B13
- Done when: the Dashboard's "Recent Updates" list shows real data instead of the fixed sample text. What counts as an update is decided with the owner before work starts

### T-JM-190 · Your next step on the Standard Dashboard

- State: done in PR #390
- Areas: dashboard; `frontend/src/lib/simpleView.js` (`getNextStep`, shared by both views); its new component in `frontend/src/features/subjects/components/`; `frontend/src/components/SandboxSubjectPicker.jsx`; tooling (`frontend/e2e/subjects.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: Owner decision, 2026-12-30 (the student workflow review). F2. The wording goes through the protocol first (LOCK-spec). The page says "Your subjects, progress, and next step." and shows no next step; Simple view's Home does (F29)
- Done when:
  - one next step shows above the grade history, chosen by the same rules as Simple view's, in Standard's words
  - tests cover each step; checked at 375, 768, 1024 and 1440

## layout

### T-2 · Header bell and profile menu

- State: done in PR #404
- Areas: layout; updates (a new `frontend/src/features/updates/`); services (a new `updates.js`); shared (the fake API and its data, `frontend/src/test/api.js` and `apiFixtures.js`); backend-api (`GET /api/updates`, `POST /api/updates/seen` and their tests); backend-data (LOCK-data: `profiles.updates_seen_at`); SPEC.md, spec/ (LOCK-spec)
- Spec: SPEC.md §2 (features the UI already points to); AUDIT B13
- Done when: the header's bell and profile chevron do what the owner decides; today they do nothing

### T-27 · Damaged records don't crash screens

- State: done in PR #138
- Areas: layout (Sidebar), term-records (frontend/src/lib/grades.js)
- Spec: docs/archive/ERROR_HANDLING_REVIEW.md E7, E8 (T-21); AUDIT §12
- Done when: the Sidebar treats a missing `studentRecords` or `subjects` list as empty, `toTaskList` drops task entries that aren't objects, and tests cover each damaged shape in the review's §4

### T-3 · A student downloads their grades as a CSV

- State: done in PR #420
- Areas: settings; shared (`frontend/src/lib/`); professor (`frontend/src/features/professor/lib/record.js`, one import); `frontend/src/features/help/questions.js`; tooling (`frontend/e2e/account.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: SPEC.md §2, AUDIT B13 (the CSV the old Help promised). Owner decision, 2027-01-02: for a student's own grades, in Settings, Account Actions; professors get Excel (T-JM-227). F14, F30, `spec/api.md` §6; the wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 2. After T-JM-222
- Done when:
  - a student can download one row per task for every semester, in Standard and Simple view; a professor, a parent and the consent screen don't have it
  - names with ñ open right in Excel, and no text runs as a formula
  - tests cover the rows and the file; checked at 375, 768, 1024 and 1440; lint, format check, build, tests and the end-to-end tests pass

### T-JM-93 · Versioned changelog in the README and a public "What's new" page

- State: done in PR #271
- Areas: README.md, CHANGELOG.md; layout (`frontend/src/components/layout/PageFooter.jsx`); auth (`frontend/src/pages/auth/LoginRegister.jsx`, a link only); a new `frontend/src/features/changelog/` and `frontend/src/pages/Changelog.jsx`; one route in `frontend/src/app/App.jsx`; `spec/features.md` (LOCK-spec, through the protocol)
- Spec: owner request, 2026-12-03, following the owner's changelog format guide (Keep a Changelog with a summary line per version, Semantic Versioning, older versions collapsed). Versions numbered after the fact: 0.0.1 to 0.0.3 the first build of the front end (2026-10-05 to 2026-10-27, owner request), 0.1.0 the clean-up (PR #118), 0.1.1 its follow-ups (PR #119), 1.0.0 the back end and going live, 1.1.0 the role workspaces, 1.2.0 the class record. One task for the repo changelog and the page (owner decision). Needs a new F entry in `spec/features.md`
- Done when: `CHANGELOG.md` lists every version newest first, each with its date, a **Summary:** line, the fixed categories (Added, Changed, Deprecated, Removed, Fixed, Security, only those used) and PR links, with every version but the newest in `<details>`; `README.md` has a Changelog section with the latest version and a link to `CHANGELOG.md`; a public `/changelog` page, open without signing in and without the sidebar, lists the same versions in words for users (no PR numbers or task codes), the newest open and the older ones collapsed, with a way back to the signed-in user's landing page or the login page; the page footer and the login page link to it; Vitest covers the page and its links; the page is checked at 375, 768, 1024 and 1440; `spec/features.md` describes it, through the protocol

### T-JM-216 · Simple view: the bell doesn't cover the greeting on a tablet

- State: done in PR #408
- Areas: layout (`frontend/src/components/layout/Header.jsx` and its test); docs/BEHAVIOUR_CHECKLIST.md
- Spec: none, and no spec text change (F13, F29). Owner request, 2027-01-01. Found in T-2, and there before it: at 768 wide Simple view's menu stays open, so the header is narrow. "Welcome back, <first name>!" wraps onto three lines, and a longer first name runs under the bell
- Done when:
  - from 768 to 1023 wide in Simple view, with a long first name, the whole greeting can be read, and the bell, the initials, the name and the menu don't touch it; the same in Standard, and with Easier reading on
  - the page has no sideways scroll, and the header looks as before at 375, 1024 and 1440
  - lint, format check, build, tests and the end-to-end tests pass

## subjects

### T-4 · Semesters: real semester on Subject Detail, no dependence on today's date

- State: done in PR #209
- Areas: subjects, subject-detail, shared (frontend/src/lib/subjects.js)
- Spec: SPEC.md §2 (Semesters); AUDIT B7, B12; SPEC.md §10 D9, D10
- Done when: Subject Detail shows the class's real semester, and semester assignment no longer depends on the current date. May need LOCK-data

### T-5 · Personalised subject emoji and accent colour

- State: proposed
- Areas: subjects, subject-detail, dashboard
- Spec: F16 [PLANNED]; SPEC.md §7
- Done when: to be specified in SPEC.md. Changes stored data, so it needs LOCK-data

### T-JM-52 · Join a professor's class by its code

- State: done in PR #220
- Areas: subjects, shared (frontend/src/services/enrolments.js)
- Spec: spec/api.md §5.3 (`GET /api/classes/join/{code}`, `POST /api/enrolments/join`); spec/roles/professor.md §6. Owner decision, 2026-11-30 (left out of T-JM-6)
- Done when: on My Subjects a student can type a class code, see the class it opens (and, when they already have a subject with the same code, what linking changes), and join it, with the API's messages for an invalid code, a class they're already in, and a link to confirm. `SPEC.md` F3 describes it through its protocol

### T-JM-53 · Accept or decline a proposed link

- State: done in PR #221
- Areas: subjects, shared (frontend/src/services/enrolments.js)
- Spec: spec/api.md §5.3 (`POST /api/verification-requests/{id}/accept-link`, `decline-link`); F3's planned "Requests awaiting verification"; spec/roles/admin.md §5. Owner decision, 2026-11-30 (left out of T-JM-6)
- Done when: My Subjects lists the student's waiting, link-proposed and rejected requests, and the student can accept or decline a proposed link, from each enrolment's `verificationRequest`. `SPEC.md` F3 marks it built through its protocol

### T-JM-187 · Add subject asks for the grading rule

- State: done in PR #380
- Areas: subjects (`AddSubjectForm.jsx`, `useAddSubjectForm.js`, `frontend/src/lib/subjects.js` and their tests); tooling (`frontend/e2e/helpers.js`, `frontend/e2e/subjects.spec.js`); SPEC.md, spec/ (LOCK-spec)
- Spec: Owner decision, 2026-12-30 (the student workflow review). F4. The wording goes through the protocol first (LOCK-spec). A student with no subject yet starts on the first rule in the list, so any subject can be saved with "Standard IT Rule (70/30)" without the student noticing. Simple view already asks (F29)
- Done when:
  - with no rule used before, nothing is chosen and the form asks for one; with one, it starts on the last one used, as now
  - tests cover both; checked at 375, 768, 1024 and 1440

### T-JM-191 · A student changes the grading rule of their own subject

- State: done in PR #391
- Areas: subjects; subject-detail; grade-rules (`frontend/src/lib/rules.js`, the impact preview); backend-api (`EnrolmentController`, a Form Request, its policy and tests); tooling (`frontend/e2e/subjects.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: Owner decision, 2026-12-30 (the student workflow review). F4, F7, F10 and `spec/api.md` §5.3. The wording goes through the protocol first (LOCK-spec). A subject added with a template rule can't be moved to another rule: templates can't be edited or deleted, so the student has to remove the subject and lose its scores. A professor can already change a class's rule
- Done when:
  - a student changes the rule of a subject of their own, and first sees what it does to their grade and which tasks stop counting
  - no task or score is deleted; a subject in a professor's class can't be changed, in the app or through the API
  - Pest and component tests cover it; checked at 375, 768, 1024 and 1440

## term-records

### T-22 · Refine how tasks are tagged

- State: todo
- Areas: term-records
- Spec: AUDIT B22 (owner to-do, 2026-11-13). Changes user-facing wording, so `SPEC.md` F8 gets the tag rules through its protocol
- Done when: the tags in Current Term Records reflect both the kind of task and whether it has a score (for example a custom task with a student score, and a regular task with no score yet), as agreed with the owner, and `docs/BEHAVIOUR_CHECKLIST.md` H-items are updated in the same PR

### T-JM-189 · Add a task and its score in one step

- State: done in PR #388
- Areas: term-records (`AddTaskForm.jsx`, `CurrentTermRecords.jsx` and their tests); Simple view's own-task form, which is the same component (its tests: `frontend/src/pages/student/simple/SimpleSubjectDetail.test.jsx`, `frontend/e2e/simpleView.spec.js`); tooling (`frontend/e2e/subjects.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: Owner decision, 2026-12-30 (the student workflow review). F8 and F29. The wording goes through the protocol first (LOCK-spec). Each own task takes two taps and three fields, and its score goes in another box further down once the form has closed
- Done when:
  - the form takes the score too, optional, with F8's checks; the task and its score are saved with the endpoints there are now
  - "Save and add another" keeps the form open on the same criterion, ready for the next name
  - if the task is saved and its score isn't, the task shows with the score still to save; tests cover it; checked at 375, 768, 1024 and 1440

## subject-detail

### T-30 · Out-of-range target message on Subject Detail

- State: done in PR #164
- Areas: subject-detail
- Spec: docs/archive/ERROR_HANDLING_REVIEW.md E21 (T-21); AUDIT §12. Changes `SPEC.md` §4 through its protocol
- Done when: a Subject Detail target outside 0–100 shows "Enter a target grade from 0 to 100." (wording approved at CP3, 2026-11-29: the sandbox's message; corrected 2026-11-30), as the sandbox does, instead of quietly going back to the old value

### T-JM-54 · History of official score changes

- State: done in PR #222
- Areas: subject-detail, shared (frontend/src/services/enrolments.js)
- Spec: spec/api.md §5.4 (`GET /api/enrolments/{id}/score-changes`); spec/roles/professor.md §5. Owner decision, 2026-11-30 (left out of T-JM-6)
- Done when: Subject Detail shows the history of the official scores in the subject: each change's task, old and new score, who made it, when, and the reason, with its loading, empty and couldn't-load states. `SPEC.md` F7 describes it through its protocol

### T-JM-188 · Subject Detail opens on the latest term with a score

- State: done in PR #387
- Areas: subject-detail; history (`frontend/src/features/history/components/AllSubjectsHistory.jsx`, its starting term); sandbox (`frontend/src/pages/student/TargetGradeSandboxPage.jsx` and its test, its starting term); shared (`frontend/src/hooks/useLatestTerm.js` only); tooling (`frontend/e2e/subjects.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: Owner decision, 2026-12-30 (the student workflow review). F2 and F7. The wording goes through the protocol first (LOCK-spec). Standard always opens on Prelim, also during Finals. Simple view already opens on the last term with a score (`openLatest`, F29)
- Done when:
  - without `?term=`, Subject Detail opens on the last term that has a score, or the first; an address with `?term=` opens that term, as now
  - the Dashboard's grade history starts the same way
  - a score saved in another term doesn't move the student off the term they are on; tests cover it

### T-JM-218 · The course grade says when empty tasks count as 0

- State: done in PR #412
- Areas: subject-detail (`frontend/src/features/subjects/components/CourseGradeCard.jsx` and its test); Simple view (`frontend/src/features/simple-view/components/SimpleCourseGrade.jsx` and its test); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decision, 2027-01-01. F27 and F29; the wording goes through the protocol first (LOCK-spec). Found in T-JM-210: with a rule that counts empty tasks as 0, the course's "Final grade so far" can be very low with nothing to say why. A parent's page already says it (`spec/roles/parent.md` §4)
- Done when:
  - with such a rule, and a task of the professor's with no score, the course's grade says so in Standard and in Simple view; with any other rule, or no empty task, nothing changes
  - no grade changes; tests cover both views; checked at 375, 768, 1024 and 1440

## sandbox

### T-6 · Conversational sandbox copy

- State: proposed
- Areas: sandbox
- Spec: F18 [PARTIAL]; SPEC.md §10 D8
- Done when: the sandbox result messages use encouraging wording approved by the owner, with short, light motivational quotes against burnout (the Week 1 meeting; CP3, 2026-11-29)

### T-JM-186 · The sandbox counts a score typed just before it opens

- State: done in PR #376
- Areas: sandbox (`frontend/src/pages/student/TargetGradeSandboxPage.jsx` and its test); shared (`frontend/src/hooks/useApiData.js`, `frontend/src/services/apiCache.js` and their tests)
- Spec: Owner decision, 2026-12-30 (the student workflow review). A bug, no spec change: F9, `spec/api.md` §6. Typing a score on Subject Detail and pressing "Target grade sandbox" straight away opens the sandbox on the copy from before the score, and it stays that way until a reload (6 of 6 tries at 375 and 1440). The score itself is saved
- Done when:
  - the sandbox's first answer counts the score that was just typed, also on a slow connection, and no older answer shows before it
  - nothing typed in the sandbox is replaced by a read that arrives late
  - every other screen reads as it does now; tests cover both, and the flow is checked in a browser at 375 and 1440

### T-JM-193 · A goal for the whole course, across its terms

- State: done in PR #389
- Areas: sandbox (`frontend/src/lib/sandbox.js`, `frontend/src/features/sandbox/`); subject-detail; My Goal in Simple view if its spec says so; tooling (`frontend/e2e/subjects.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: Owner decision, 2026-12-30 (the student workflow review). F9, F29 and `spec/grading-rules.md` §4. The wording goes through the protocol first (LOCK-spec). The sandbox plans one term at a time, so no screen says what the terms left need for the course's final grade
- Done when:
  - a student sees what the terms without a grade need, on average, for a final grade they choose, starting from the rule's passing grade
  - it follows the class's grading periods and the rule's rounding and conversion, and says when the goal is reached or out of reach
  - the maths is a pure function in `frontend/src/lib/` with tests; checked at 375, 768, 1024 and 1440

### T-JM-214 · The course goal is saved, and a final term updates the target

- State: done in PR #405
- Areas: sandbox (`frontend/src/lib/sandbox.js`, new `courseGoal.js` and `coursePlanText.js` beside it, `frontend/src/features/sandbox/`); subject-detail (the sandbox page); updates (`frontend/src/features/updates/`); dashboard; services (`enrolments.js`, `updates.js`); layout (`Header.test.jsx`); shared (the fake API in `frontend/src/test/`); backend-api (`PATCH /api/enrolments/{id}`, `PATCH /api/enrolments/{id}/terms/{term}`, `GET /api/updates` and their tests); backend-data (LOCK-data: `enrolments.course_goal`, `term_plans.follows_goal`, `term_plans.goal_change`); tooling (`frontend/e2e/`); docs/BEHAVIOUR_CHECKLIST.md; docs/proposals/; SPEC.md, spec/ (LOCK-spec)
- Spec: owner request, 2026-12-31, and its text's first approval, 2027-01-01. F2a, F9, `spec/grading-rules.md` §4, `spec/api.md` §5.3 and §5.4, `spec/data-model.md` §5; the second approval comes before it is written (LOCK-spec). `docs/proposals/updates-and-goal-spec.md`, Part B. After T-1 with T-2, on top of its branch
- Done when:
  - the course goal is saved once the student types it
  - a target set with "Use as my … target" follows the goal when the goal changes or a term's grade becomes final, and the page says so; a typed target never changes by itself
  - when a term becomes final, the update says what the student needs now: it shows the changed target, or asks before changing one the student typed, with the old and the new number
  - in the student's own subject, which has no final terms, nothing promises an automatic change
  - tests cover each case; checked at 375, 768, 1024 and 1440; lint, format check, build, tests, `vendor/bin/pint --test`, `vendor/bin/pest` and the end-to-end tests pass

## grade-rules

### T-23 · Rule pages save fresh data

- State: done in PR #139
- Areas: grade-rules
- Spec: docs/archive/ERROR_HANDLING_REVIEW.md E9, E15 (T-21); AUDIT §12. Fixes the worst data loss the review found
- Done when: Grade Rules and the rule editor build every save from the data as it is at the moment of saving, so a subject removed in the Sidebar (or in another tab) doesn't come back; a failed Duplicate on the rule editor shows its error; a test covers removing a subject and then pressing Duplicate

### T-32 · Rule pages show current data

- State: done in PR #141
- Areas: grade-rules
- Spec: owner decision, 2026-11-28, after T-23 (docs/archive/ERROR_HANDLING_REVIEW.md E9). Builds on T-23's branch
- Done when: Grade Rules and the rule editor re-read the data when it is saved elsewhere on the page (the Sidebar), so their subject counts, "used by" line and delete dialogs are current; a rule-page save whose stored data can't be read saves nothing and says "Your changes could not be saved because local data is unavailable."; tests cover both

### T-JM-162 · Grading rules are checked fully before they're saved

- State: done in PR #346
- Areas: grade-rules; history (`frontend/src/lib/history.js`); dashboard; backend-api (`StoreRuleRequest`, `backend/app/Support/RuleMath.php`, `RuleController`)
- Spec: Owner approved, 2026-12-25 (T-JM-44's follow-up). The details are in the owner's private report, not here. `spec/grading-rules.md`; `spec/data-model.md` §5. A spec change only if the limits are written there, through the protocol
- Done when:
  - the API saves only the known parts of a rule, as lists, with limits on ids, names and the number of schools, and refuses the rest with a message
  - a subject whose rule can't be read shows a message in its own place, and the Dashboard and the other subjects still work
  - rules already saved are checked, and the owner is told of any that don't fit
  - after a student leaves a class, their own subjects no longer depend on that professor's rule
  - Pest and Vitest tests cover each

## history

### T-7 · GPA growth and category trends

- State: proposed
- Areas: history, dashboard
- Spec: F11 [PARTIAL]; SPEC.md §10 D4
- Done when: to be specified in SPEC.md (semester-over-semester GPA growth, trends across subject categories)

## settings

### T-8 · Log Out in Settings works

- State: done in PR #209
- Areas: settings
- Spec: F14; AUDIT B1 (bug: needs the owner's approval to fix)
- Done when: Settings' Log Out signs the student out like the sidebar's Logout

### T-9 · Help & Resources opens from every Settings section

- State: dropped: Help & Resources already opens from every Settings section (F14; owner decision, 2027-01-01)
- Areas: settings
- Spec: F14; AUDIT B2 (bug: needs the owner's approval to fix)
- Done when: the Help button works in every section, not only Security

### T-10 · Notification toggles are saved; Download and Clear work

- State: proposed
- Areas: settings
- Spec: F14; AUDIT B3 (bug: needs the owner's approval to fix)
- Done when: to be specified with the owner. Saving toggles changes stored data, so it needs LOCK-data

### T-11 · Link the Settings account to the signed-in user

- State: dropped: the back end links Settings to the signed-in account (T-JM-5, T-JM-6; owner decision, 2026-12-01)
- Areas: settings, auth
- Spec: F14; AUDIT B4; SPEC.md §9 backlog
- Done when: to be specified with the owner. Changes stored data, so it needs LOCK-data

### T-20 · 2FA "Turn on" explains why it can't start

- State: dropped: Settings no longer offers two-factor sign-in, so there is no "Turn on" (owner decision, 2027-01-01)
- Areas: settings
- Spec: F14; AUDIT B21 (owner: fix after the clean-up, 2026-11-13)
- Done when: with no verified email or phone, "Turn on" shows "Add and verify an email address or phone number before enabling two-factor authentication." (today the message is set but never rendered), and `docs/BEHAVIOUR_CHECKLIST.md` L7 is updated in the same PR

### T-26 · Settings photo upload fails safely

- State: done in PR #166
- Areas: settings
- Spec: docs/archive/ERROR_HANDLING_REVIEW.md E19 and E17's photo size (T-21); AUDIT §12; F14 in `SPEC.md` through its protocol. The photo size limit: resize, then cap (owner decision, CP3, 2026-11-29; `docs/proposals/data-model.md` D3). Narrowed (owner decision, 2026-11-28): E16, E18 and the rest of E17 only fix `localStorage`, so they are dropped
- Done when: an unreadable image says "That image couldn't be read. Try another file."; a chosen photo is resized to 256 by 256 px (JPEG) before it is saved, and one still over 300 KB is refused with "This photo is too large."

### T-JM-28 · Replace the placeholder Settings bio

- State: done in PR #159
- Areas: settings, docs/defense/features/settings.md
- Spec: docs/AUDIT.md B4 (the default bio is "pangit", Tagalog for "ugly"); found while writing the Code Defense Guide (T-JM-15); owner decision, 2026-11-28. No spec change: the spec doesn't describe the default account
- Done when: the default bio in `frontend/src/services/localAccountStore.js` is empty; an account that still has "pangit" as its bio gets the new default when it loads, the way `previousDefaultProfile` already replaces older defaults; the rest of the default account (B4) stays as it is (T-11); `docs/defense/features/settings.md` §6 no longer mentions it

### T-JM-55 · Parents and guardians in Settings

- State: done in PR #223
- Areas: settings, shared (frontend/src/services/profile.js)
- Spec: F14's planned "Parents and guardians" section; spec/roles/parent.md §2; spec/api.md §5.2 and §5.7 (`guardians`, `parent-link-codes`, `parent-links` with allow, decline and remove). Owner decision, 2026-11-30 (left out of T-JM-6)
- Done when: a student's Settings has a "Parents and guardians" section: their guardian details (add, change, remove), a parent link code, and their parents' links and requests with Allow, Decline and Remove. `SPEC.md` F14 marks it built through its protocol

### T-JM-151 · Spell the product name "CompUGrade" in Settings and the page title

- State: done in PR #332
- Areas: settings; `frontend/index.html`
- Spec: owner request, 2026-12-25. docs/AUDIT.md (the spellings of the name). Wording only. The page title is branding (T-16), but the owner decided to fix its spelling here (2026-12-25). On branch `Manla_fix-product-name`, waiting for its pull request
- Done when: Settings' account details and "Log out", and the browser tab's title, say "CompUGrade", not "CompuGrade"

### T-JM-192 · No notification switches until something uses them

- State: done in PR #392
- Areas: settings (`NotificationsSection.jsx`, `GlobalSettings.jsx` and their tests); SPEC.md, spec/ (LOCK-spec)
- Spec: Owner decision, 2026-12-30 (the student workflow review). F14. The wording goes through the protocol first (LOCK-spec). The three switches are saved, but nothing in the app or the API reads them, and one promises "Get reminded when tasks are graded or submitted." With T-1 and T-2, which show new scores
- Done when:
  - Settings offers only switches that do something; the saved columns stay, so no migration
  - tests and `docs/BEHAVIOUR_CHECKLIST.md` follow

## auth

### T-12 · Interactive homepage hero

- State: done in PR #274
- Areas: auth
- Spec: F1's try-it hero in `spec/features.md` (owner approved, 2026-12-03, through the protocol, LOCK-spec); SPEC.md §9 backlog (owner suggestion, 2026-11-11). Student and professor modes behind one switch (owner decision, 2026-12-03); the professor workspace (F20) is built, so the professor mode no longer waits for it
- Done when: from 768 pixels wide the sign-in page's hero is the try-it card F1 describes, with a Student / Professor switch: the student calculator (grade so far and the average needed on the blank criteria) and the professor's small class record (term grades, Passed / Failed, footer rows), computed by pure tested functions and nothing saved or sent to the API; `AcademicPreview` is removed; Vitest covers the logic and both modes; the page is checked at 375, 768, 1024 and 1440

### T-13 · Hash the login passwords

- State: dropped: the back end stores passwords as bcrypt hashes (T-JM-4; owner decision, 2026-12-01)
- Areas: auth, shared (frontend/src/services/)
- Spec: SPEC.md §9 backlog; AUDIT B15
- Done when: to be specified with the owner. Changes stored data, so it needs LOCK-data

### T-JM-125 · Forgotten password by email

- State: done in PR #370
- Areas: auth; app (the route in `App.jsx`); shared (`frontend/src/services/auth.js`); backend-api; backend-config (`AppServiceProvider.php`, `backend/docker/start.sh`); docs/qa/SETUP.md; docs/DEVELOPER_GUIDE.md; docs/proposals/; SPEC.md, spec/ (LOCK-spec)
- Spec: owner approved the design and its spec text, 2026-12-30 (`docs/proposals/forgot-password.md`, on the task's branch). F1; `SPEC.md` §6; `spec/api.md`; `spec/data-model.md` §5, through the protocol. After T-JM-177, whose email setup it needs. No migration and no new package
- Done when:
  - "Forgot password?" under Log In's password sends a link to the account's email, confirmed or not; the page and the API never say whether an account exists
  - the link works once, for 60 minutes, and ends when a newer one is made or the password changes another way
  - it opens a page to choose a new password; saving signs the account out everywhere, replaces a temporary password, confirms the email and sends an email that says it was changed. A deactivated account stays deactivated
  - requests are limited per email and per address, and the server's answer is measured to arrive before the email is sent
  - where the site can't send emails, "Forgot password?" says so
  - Pest and component tests cover it; the screens are checked at 375, 768, 1024 and 1440
  - with the email setup done, the whole flow is checked once with a real email

### T-JM-197 · A reset request doesn't show who has an account by slowing the next one

- State: done in PR #373
- Areas: backend-api (`backend/app/Support/PasswordReset.php`, `backend/app/Support/AuditTrail.php` and their Pest tests); docs/proposals/forgot-password.md
- Spec: owner request, 2026-12-30. No spec change: `SPEC.md` §6 already says that nothing shows whether an account exists. Found by the live check of T-JM-125: the answer to `POST /api/forgot-password` takes the same time either way, but the request right after it took about 0.95 seconds with an account and 0.33 without, because the server makes the token and the email after answering. No new package
- Done when:
  - without an account, the server does the same work after answering, but saves no token and sends nothing; Pest tests cover it
  - it is measured on the hosted test site, with and without an account in a mixed order: the answer and the request after it. The result is in the design document, with whatever gap is left
  - the log entry for blocked sign-ins (`AuditTrail::signInBlocked`), which also works after answering, is measured, and fixed the same way if it shows an account

### T-JM-183 · A preview of Standard and Simple when choosing a view

- State: done in PR #372
- Areas: auth (`frontend/src/pages/auth/LoginRegister.jsx`, `frontend/src/features/auth/`); SPEC.md, spec/ (LOCK-spec)
- Spec: owner request, 2026-12-30. F29 ("Creating a student account") and F1; how the preview looks and its wording go through the protocol first. After T-JM-142, which added the choice with words only, and after T-JM-125, which changes the same page
- Done when:
  - a student registering sees what Standard and Simple look like before choosing, and the preview follows the choice; professors and parents aren't asked, as now
  - the preview uses made-up data, matches the two views as they are, and has a text description for screen readers
  - it works at 375, 768, 1024 and 1440 and with Easier reading on, and doesn't push the first page over its size limit (`docs/LOAD_PERFORMANCE.md` §5)
  - component tests cover it

## backend

A Laravel 12 API in `backend/` behind the React app in `frontend/` (`docs/archive/LARAVEL_PLAN.md`).
The move into `frontend/` (T-JM-14) comes first. The backend scaffold (T-JM-17) and the spec
drafts (T-JM-16) follow it and don't wait for the spec. Then spec first: T-JM-1 comes before
T-JM-3 to T-JM-5, which follow in order.

### T-JM-1 · Back end: spec

- State: done in PR #155
- Areas: SPEC.md, spec/ (LOCK-spec)
- Spec: docs/archive/LARAVEL_PLAN.md §3, §4; the drafts in docs/proposals/
- Done when: from the owner-approved drafts in `docs/proposals/`, and through the protocol, `SPEC.md` §2 and §6, `spec/roles/professor.md`, `spec/roles/admin.md` and `spec/roles/parent.md` (each in full), `spec/data-model.md` §5 (every role's tables) and a new `spec/api.md` (every endpoint and its error cases) describe the back end, each new file with a row in "Where things are"

### T-JM-2 · API error format

- State: dropped: the error format is part of T-JM-4, which adds the first endpoints (owner decision, 2026-11-28)
- Areas: backend/
- Spec: docs/archive/LARAVEL_PLAN.md §5, §7
- Done when: not done

### T-JM-3 · Database schema and seed data

- State: done in PR #165
- Areas: backend/ (database/, app/Models/)
- Spec: docs/archive/LARAVEL_PLAN.md §3 (data-model notes), §8; spec/data-model.md §5; spec/roles/
- Done when: migrations (made with `php artisan make:model <Name> -m`, never in Workbench), models and seeders cover every table in `spec/data-model.md`, the roles' tables included; the seeders are written fresh from `frontend/src/services/db.json`; `php artisan migrate:fresh --seed` runs on Laragon's MySQL (`webdev2`)

### T-JM-4 · Accounts, sign-in and roles

- State: done in PR #192
- Areas: backend/ (auth)
- Spec: docs/archive/LARAVEL_PLAN.md §1.6, §4 (B3), §7; F1, F15; spec/api.md; replaces T-11 and T-13
- Done when: register, sign in and sign out work through Sanctum's SPA cookie auth with hashed passwords; every user has a role; policies let only the right people read and write each record, and the tests try every role against every kind of record (OWASP A01:2025, Broken Access Control); every API error (401, 403, 404, 419, 422, 500) comes back in the one format `spec/api.md` gives, and a 500 shows no details outside Laravel's log; Pest tests cover each

### T-JM-5 · Student endpoints

- State: done in PRs #194 to #200
- Areas: backend/
- Spec: spec/api.md; spec/grading-rules.md §4 (ranges to check); docs/archive/LARAVEL_PLAN.md §8
- Done when: every endpoint the student screens need (subjects, enrolments, tasks and scores, rules, targets, sandbox settings and drafts, Settings) exists as `spec/api.md` describes, through Eloquent with no raw SQL, with its input validated and Pest tests. Built one resource at a time; split into one task per resource once the spec exists

### T-JM-6 · The React app uses the API

- State: done in PRs #202 to #209
- Areas: shared (frontend/src/services/, frontend/src/hooks/useDb.js), then each screen's area
- Spec: docs/archive/LARAVEL_PLAN.md §2, §7; spec/api.md
- Done when: one area at a time, `frontend/src/services/` calls the API through Axios (`withCredentials`, `withXSRFToken`) instead of `localStorage`, and every screen shows loading and error states as `spec/api.md` describes; loading states follow one convention: shadcn's `Skeleton` for layouts whose shape is known (tables, cards, charts) and a pending button or spinner for actions, checked against the full NN/g skeleton-screens article; the `localStorage` storage is removed once the last area has moved. Split into one task per area once the spec exists

### T-JM-7 · Bring over browser data

- State: dropped: a fresh start with seeders from db.json, no browser data to import (owner decision, 2026-11-28)
- Areas: shared (frontend/src/services/), backend/
- Spec: docs/archive/LARAVEL_PLAN.md §1.5, §4 (B4)
- Done when: not done

### T-JM-8 · Switch over to the back end

- State: done in PR #215
- Areas: hosting (frontend/vercel.json, backend/ Docker files), backend-api (backend/routes/console.php), docs/
- Spec: docs/archive/LARAVEL_PLAN.md §1.6, §4 (B2), §5 step 9; spec/data-model.md §5 (`audit_logs`) and SPEC.md §6 (deactivated accounts) for the pruning
- Done when: the React app is on Vercel (Root Directory `frontend`) with rewrites for `/api/*` and `/sanctum/*` to the API and then an SPA catch-all, and `x-vercel-enable-rewrite-caching: 0` on `/api/*`; `frontend/vercel.json` also sets security headers: a `Content-Security-Policy` (with `frame-ancestors`), `X-Content-Type-Options: nosniff` and a `Referrer-Policy`, where the CSP's `style-src` allows shadcn's chart `<style>` and the inline accent-colour variables (`'unsafe-inline'` or hashes, decided in this task); the API runs with `APP_DEBUG=false` and `php artisan optimize` on every deploy (OWASP A02:2025, Security Misconfiguration); the API runs on Render in Docker (`rootDir` `backend`) with TiDB Cloud; `backend/routes/console.php` schedules `php artisan model:prune` daily and the host runs Laravel's scheduler (check that Render's plan can), so activity log entries and deactivated student and parent accounts are deleted two years on (the models are prunable since T-JM-3; T-JM-45 also edits `routes/console.php`); every screen passes `docs/BEHAVIOUR_CHECKLIST.md`; `localStorage` holds only per-browser settings (such as the sidebar state). Needs the owner's TiDB, Render and Vercel accounts first

### T-JM-16 · Back-end spec drafts

- State: done in PR #143
- Areas: docs/proposals/
- Spec: docs/archive/LARAVEL_PLAN.md §3, §4, §6, §7; SPEC.md; spec/. After T-JM-14
- Done when: drafts in `docs/proposals/` cover the scope (`SPEC.md` §2 and §6), the professor, administrator and parent role specs in full, the database tables for `spec/data-model.md` §5 (every role's), and `spec/api.md` (every endpoint, who may call it, what it accepts, and its error cases). The `spec/api.md` draft also says how the React app calls the API (a request is cancelled when its screen closes, a form can't be submitted twice, network errors can be retried) and which Laravel practices the API follows (rate-limited sign-in, Form Requests for validation, API Resources for responses, pagination, eager loading against N+1 queries). Each draft starts with its open questions, each with a recommended answer. Among them: B5; what the student sees while a sleeping host wakes up (a free host can take about a minute: a "Starting the server…" state, a longer timeout and an automatic retry); where uploaded files such as profile photos are kept, since a host's disk can be wiped on every redeploy (a size-limited database column, or a file-storage service); and dates (stored in UTC, shown in Manila time, UTC+8, sent as ISO 8601). Nothing in `SPEC.md` or `spec/` changes: T-JM-1 writes the approved drafts there

### T-JM-17 · Backend scaffold

- State: done in PR #142
- Areas: backend/, tooling (.github/, frontend/vite.config.js), docs/DEVELOPER_GUIDE.md, docs/TEAM_WORKFLOW.md §4, AGENTS.md §4–5
- Spec: docs/archive/LARAVEL_PLAN.md §1, §5 step 2, §8. After T-JM-14
- Done when: `composer create-project laravel/laravel:^12.0 backend` and `php artisan install:api` give a Laravel 12 API in `backend/` that runs on Laragon with `DB_DATABASE=webdev2` (no tables or endpoints of our own yet; `.env` is not committed, `.env.example` is); Pest runs, and `./vendor/bin/pint --test` passes; CI gets a back-end job next to the React one; the Vite dev server's `server.proxy` sends `/api` and `/sanctum` to `127.0.0.1:8000`; CI also runs `npm audit` and `composer audit`, and `.github/dependabot.yml` checks npm, Composer and GitHub Actions (OWASP A03:2025, Software Supply Chain Failures); `docs/DEVELOPER_GUIDE.md` explains the back-end setup (Laragon, not Herd) and warns that every `VITE_*` variable is bundled into the browser's code, so the front end holds no keys; `docs/TEAM_WORKFLOW.md` §4 gets the `backend/` areas and `AGENTS.md` §4–5 the back-end stack and folders

### T-JM-26 · Database backup plan

- State: done in PR #177
- Areas: docs/, backend/ (only if the plan needs a scheduled export)
- Spec: the hosted database's backup docs. TiDB Cloud Starter's free tier keeps automatic backups for 1 day, with no point-in-time restore
- Done when: a backup plan in `docs/` says what is backed up, how often, where the copies are kept (never in the repository) and how long, and how a restore is tested once; it is agreed with the owner before T-JM-8 switches over

### T-JM-29 · Back-end checks in the docs

- State: done in PR #157
- Areas: README.md, AGENTS.md §6 and §8, docs/DEVELOPER_GUIDE.md, docs/TEAM_WORKFLOW.md
- Spec: found after T-JM-17 (owner request, 2026-11-29). T-JM-17 added the back end's commands to `AGENTS.md` §4 and `docs/DEVELOPER_GUIDE.md` §2, but the checklists elsewhere name only the React app's. No spec change
- Done when: every place that lists the checks to run before a commit or a pull request (`README.md`, `AGENTS.md` §6 and §8, `docs/DEVELOPER_GUIDE.md`'s steps, `docs/TEAM_WORKFLOW.md`'s formatting rule and pull-request checklist) also says that a change in `backend/` needs `vendor/bin/pint --test` and `vendor/bin/pest` to pass, run in `backend/`; `README.md` says how to set up and start the API, or points to `docs/DEVELOPER_GUIDE.md` §2 for it

### T-JM-45 · QA test site and accounts

- State: done in PR #227
- Areas: backend-data (`backend/database/seeders/`), backend-api (an Artisan command in `backend/routes/console.php`), hosting (a second Render service and TiDB database, set up as in T-JM-8)
- Spec: M18, changed by the owner on 2026-11-30 (`docs/proposals/README.md`): QA works the way real use will, tasks build on each other, and testers don't wait on one another. After T-JM-4 and T-JM-8. API5: sign-in is by email only. Role accounts only for the roles that exist (T-JM-9 to T-JM-11)
- Done when: a test site runs the same Docker image, hosts and deploy steps as production (T-JM-8), with its own TiDB database and `APP_ENV=staging`; it runs `migrate` only, never `migrate:fresh`, and nothing keeps it awake, so testers meet cold starts and redeploys as real users will; each tester has one account per role they test, `<lastname>.<role>@qa.test` with made-up details: the roles that sign up do so through the real register form, and a `QaSeeder` makes only the accounts a real administrator would create, with a password read from `.env` (it refuses to run when `APP_ENV=production`); a tester's role accounts are linked to each other the real way (the parent link confirmed by the tester's own student account and approved by their own administrator account, M2, PR5), so no tester ever waits on another; each account records which tester it belongs to; a tester's data builds up from task to task and is never reset, except by the owner with `php artisan qa:reset <tester> --from=<QA-n>`, which restores the checkpoint that task starts from (T-JM-46); Pest tests cover the seeder, the production refusal and `qa:reset`

### T-JM-49 · Privacy decisions into the spec

- State: done in PR #161
- Areas: SPEC.md, spec/ (LOCK-spec)
- Spec: `docs/proposals/privacy-review.md` (T-JM-27) PR3, PR5, PR7 and PR8, approved by the owner on 2026-11-29. Before B2 (T-JM-3)
- Done when: `spec/` and `SPEC.md` record consent at registration (PR3), the student's confirmation of a parent link (PR5), and how long the activity log and deactivated accounts are kept (PR7, PR8), each change made through the protocol in `AGENTS.md` §2 and logged in `SPEC.md` §11

### T-JM-56 · An enrolment shows only its own student's verification request

- State: done in PR #225
- Areas: backend-data (`backend/app/Models/`), backend-api (`backend/app/Http/Resources/`)
- Spec: spec/api.md §5.3 (each enrolment carries its own verification request); spec/roles/professor.md §6 step 5. Bug found in T-JM-53 (owner decision, 2026-12-01). No migration, no spec change
- Done when: after a student's own subject is linked to a professor's class, the other students in that class get `verificationRequest: null` in `GET /api/enrolments` and `GET /api/enrolments/{id}`, and the linked student still gets their own request; Pest tests cover both

### T-JM-152 · Rate limits count each visitor correctly

- State: done in PRs #339 and #342
- Areas: backend-config (`backend/bootstrap/app.php`, `backend/app/Providers/AppServiceProvider.php`); SPEC.md, spec/ (LOCK-spec)
- Spec: T-JM-44, RT-1 and RT-7 (owner approved, 2026-12-25). `spec/api.md` §3 changes through the protocol, since sign-in gains a limit of its own per account. The details are in the owner's private report, not here. T-JM-155 and T-JM-157 change the same files, so do them one after the other
- Done when: the limits per IP address count the visitor's real address behind Vercel and Render, two visitors never share one, sign-in also has a limit per account, and Pest tests cover each

### T-JM-153 · Deactivating an account signs it out everywhere

- State: done in PR #333
- Areas: backend-api (`backend/app/Support/AccountActions.php`, `backend/app/Http/Middleware/EnsureAccountIsUsable.php`)
- Spec: T-JM-44, RT-2 (owner approved, 2026-12-25). `SPEC.md` §6 (server commands), `spec/api.md` §2. No spec change expected. The details are in the owner's private report, not here
- Done when:
  - `account:deactivate` and `account:temporary-password` end every way the account stays signed in
  - a deactivated account can use nothing but sign-out, and the React app still shows its deactivated message
  - Pest tests cover both commands

### T-JM-154 · Move the API to Laravel 13 and PHP 8.6

- State: done in PR #336
- Areas: backend-config (`backend/Dockerfile`, `backend/composer.json`, `backend/composer.lock`, `backend/config/`); tooling (`.github/workflows/ci.yml`); AGENTS.md §4 and the other docs that name PHP 8.2 or Laravel 12; SPEC.md, spec/ (LOCK-spec)
- Spec: T-JM-44, RT-6. Owner decision, 2026-12-25: PHP 8.6 with Laravel 13, together, because Laravel 12 supports only PHP 8.2 to 8.5. PHP 8.2's security support ends on 2026-12-31 (php.net) and Laravel 12's on 2027-02-24 (laravel.com). `SPEC.md` and `spec/api.md` name Laravel 12, so they change through the protocol
- Done when: the Docker image and CI use PHP 8.6 and the API runs on Laravel 13; Pint, Pest and the end-to-end tests pass; the image starts and signs in locally; the docs and the spec name the new versions

### T-JM-155 · Sign-in answers a malformed email with a normal error

- State: done in PR #337
- Areas: backend-config (`backend/app/Providers/AppServiceProvider.php`)
- Spec: T-JM-44, RT-8 (owner approved, 2026-12-25). `spec/api.md` §3 and §4. No spec change
- Done when: `POST /api/login` answers 422 when the email isn't text, the attempt counts toward the sign-in limit, and Pest tests cover it

### T-JM-156 · Joining a class uses the join-code limit

- State: done in PR #335
- Areas: backend-api (`backend/routes/api.php`); SPEC.md, spec/ (LOCK-spec)
- Spec: T-JM-44, RT-9 (owner approved, 2026-12-25). `spec/api.md` §3: `POST /api/enrolments/join` joins the 5-a-minute row, through the protocol
- Done when: `POST /api/enrolments/join` is limited to 5 a minute per user, like the class preview, and a Pest test covers it

### T-JM-157 · Passwords that start or end with a space work

- State: done in PR #338
- Areas: backend-config (`backend/bootstrap/app.php`)
- Spec: T-JM-44, RT-13 (owner approved, 2026-12-25). F1 and F14 (`spec/features.md`). No spec change
- Done when: registering and changing a password both work when the password starts or ends with a space, and Pest tests cover both

### T-JM-158 · Safer headers and start steps in the API's image

- State: done in PR #340
- Areas: backend-config (`backend/Dockerfile`, `backend/docker/`)
- Spec: T-JM-44, RT-11, RT-16 and RT-17 (owner approved, 2026-12-25). No spec change
- Done when: the API's answers no longer name the PHP and Apache versions; answers sent straight from the API carry `X-Content-Type-Options: nosniff` and `Referrer-Policy`; the start steps run as `www-data` where they can; all checked on the image locally

### T-JM-159 · Account export matches the screens, and ids are numbers on every route

- State: done in PR #334
- Areas: backend-api (`backend/app/Http/Controllers/AccountController.php`, `backend/routes/api.php`); SPEC.md, spec/ (LOCK-spec, only if the export's description changes)
- Spec: T-JM-44, RT-14 and RT-15 (owner approved, 2026-12-25). `spec/api.md` §5.2 (the export), through the protocol if its text changes. T-JM-156 changes the routes file too, so do them one after the other
- Done when: the export has only what the account's own screens show, every route that takes a record's id accepts only numbers, and Pest tests cover both

### T-JM-167 · Sign-in follow-ups: limits, sessions and temporary passwords

- State: done in PR #351
- Areas: backend-config (`AppServiceProvider.php`, `bootstrap/app.php`); backend-api (`AuthController`, `SessionController`, `PasswordController`, `UpdatePasswordRequest`, `routes/api.php`); SPEC.md, spec/ (LOCK-spec)
- Spec: Owner approved, 2026-12-25 (T-JM-44's follow-up). The details are in the owner's private report, not here. `spec/api.md` §1 to §3 and §5.1; F1 and F14. The limits change through the protocol. After T-JM-152 is merged
- Done when:
  - signing out other sessions, or one session, ends every way that browser stays signed in
  - changing the password renews the current session, and a temporary password can't be kept as the new one
  - wrong sign-ins are also limited per address, sized for a class behind one school address; tries made at the same moment can't pass a limit; deleting an account has the password form's limit
  - sign-in answers don't show whether an account exists, and registering or signing in needs the app's own site
  - once both sites send Vercel's secret, the hosted API doesn't start without it
  - passwords have a longest length, and the most common ones are refused; Pest tests cover each

### T-JM-168 · The API refuses requests that are too large or have the wrong shape

- State: done in PR #352
- Areas: backend-api (Form Requests, `backend/app/Support/EvidenceFile.php`); backend-config (`backend/Dockerfile`, `backend/config/`); SPEC.md, spec/ (LOCK-spec, for the new limits)
- Spec: Owner approved, 2026-12-25 (T-JM-44's follow-up). The details are in the owner's private report, not here. `spec/api.md` §3 and §4; F28. New limits go in the spec through the protocol
- Done when:
  - a list that is too long is refused before it is read in full, and a request that is too large gets a clear error in the API's format
  - the image uses PHP's production settings
  - evidence images have a largest width and height, and file names are cleaned
  - a sandbox plan keeps only its rule's criteria, and each account has a limit on stored evidence
  - malformed values answer 422 instead of 500, and other sites can't read the API's answers; Pest tests cover each

### T-JM-176 · A known browser has its own sign-in limit

- State: done in PR #356
- Areas: backend-config (`AppServiceProvider.php`); backend-api (`AuthController`, the limit middleware, `AuditLog`); SPEC.md, spec/ (LOCK-spec)
- Spec: Owner approved, 2026-12-26. `spec/api.md` §3; `spec/data-model.md` §5 (`audit_logs`). After T-JM-175; no migration
- Done when:
  - a browser that has signed in to an account before is counted apart from every other browser when it signs in to that account again
  - reaching an email's limit is written to `audit_logs` once per block, and deleted after 90 days
  - Pest tests cover them

### T-JM-178 · Update Carbon for two security advisories

- State: done in PR #363
- Areas: backend-config (`backend/composer.lock`)
- Spec: owner approved, 2026-12-27. GHSA-5cvh-686p-h46c and GHSA-3hfg-7jjg-93f8, published on 2026-12-26, make CI's back-end audit fail. An approved package updated; no new dependency and no spec change
- Done when: `composer audit` reports nothing in `backend/`, and Pint, Pest and the end-to-end tests pass

### T-JM-179 · Update three back-end packages for four security advisories

- State: done in PR #365
- Areas: backend-config (`backend/composer.lock`)
- Spec: owner approved, 2026-12-30. `egulias/email-validator` (GHSA-gqww-hx7q-rvqm, GHSA-8fc8-4g95-gg3h), `league/commonmark` (GHSA-5gh6-chcf-gvwv) and `nette/utils` (GHSA-hccp-p4jh-xqp3) make CI's back-end audit fail. Approved packages updated; no new dependency and no spec change
- Done when: `composer audit` reports nothing in `backend/`, and Pint, Pest and the end-to-end tests pass

### T-JM-223 · A whole class saves quickly

- State: done in PR #421
- Areas: backend-api (`ClassRecordController.php`, `backend/app/Support/OfficialScores.php` and their tests); tooling (a new `frontend/scripts/measure-record-save.mjs`); docs/LOAD_PERFORMANCE.md
- Spec: none: what the API accepts and returns doesn't change. Owner decision, 2027-01-02. `docs/proposals/class-record-import-export-plan.md`, Task 3. Merged with no other API change waiting. A save of 60 students, 48 tasks and 42 dates makes about 8,100 queries, and the app stops waiting after 20 seconds. Needs the owner to run `qa:roster` on the QA site first
- Done when:
  - a save of 40 students, 48 tasks and 28 dates is measured on the QA site, and the numbers are in docs/LOAD_PERFORMANCE.md
  - if one took 5 seconds or more: first scores and marks are written many at a time, 40 students with 16 tasks and 14 dates take at most 100 queries, and the new time is under 5 seconds; if not, no code changes
  - `vendor/bin/pint --test` and `vendor/bin/pest` pass, with no existing test changed

### T-JM-101 · Read caching with Cache::remember

- State: todo
- Areas: backend-api (the controllers of the reads chosen), backend-data (`backend/app/Models/`, to forget the cache when a record changes); backend tests
- Spec: CC013.23 deliverables, BE 10 ("read caching (Cache::remember)"). Owner request, 2026-12-09. The cache store is already `database` (`render.yaml`, `.env.example`). Which reads are cached is decided with the owner before work starts: reads that many users make and that rarely change (for example the level templates and the subject list), never a student's own scores. No spec change, no behaviour change
- Done when: the chosen reads use `Cache::remember` with a key per read (and per account where the answer depends on who asks); every write that changes what they return forgets that key, so no screen ever shows stale data; Pest tests show a second read doesn't query the database and that a write makes the next read fresh; `docs/defense/backend.md` says what is cached and why

### T-JM-233 · The demo classes are in the current semester

- State: done in PR #436
- Areas: backend-data (`SchoolClassSeeder.php`, `DemoRosterSeeder.php`, and the comments in `DatabaseSeeder.php` and `UserSeeder.php`) and their tests; docs/BEHAVIOUR_CHECKLIST.md; docs/defense/role-guide.md; `spec/data-model.md` §5 (LOCK-data, LOCK-spec)
- Spec: owner decision, 2027-01-02. `spec/data-model.md` §5, "Seed data"; the wording goes through the protocol first. IT101 and CS301 are fixed to the first semester of 2026-2027, so since 1 January a student can't enter a score in them. `docs/proposals/role-guide.md` §4, D1 and D2
- Done when:
  - a fresh seed puts IT101, GE101 and the demo roster in the semester of the day it runs, and the demo student can enter a score in IT101
  - the seeders' comments name files that exist; tests cover a seed in each semester
  - Pint, Pest and the end-to-end tests pass; the checklist and the role guide say how to bring the live site's IT101 along

### T-JM-247 · Two tests the API is missing: the finalize lock and the start script

- State: todo
- Areas: backend tests (`backend/tests/Feature/`: a term's status, `DemoRosterTest.php`); docs/defense/ (`role-guide.md`, `testing.md`); AGENTS.md (the Pest count in §4). No app code
- Spec: none. Owner request, 2027-01-02. Found in T-JM-245. Deleting `lockForUpdate()` in `GradeStatus::move`, or `|| echo …` after `app:demo-roster` in `docker/start.sh`, fails no test. Without the lock, a score saved at the same moment could slip into a term that was just finalized; without `|| echo`, a mistake in the made-up class would keep the live API from starting. The tests run on SQLite, and Laravel leaves the lock out of SQLite's queries, so a test has to make it visible first (for example, a grammar used only in the test that writes the lock as a comment). That proves the lock is asked for, not that MySQL holds it; the security review tried that on a real database. After T-JM-246, which changes the same answers in the guide
- Done when:
  - deleting any of the four `lockForUpdate()` calls in `GradeStatus.php` makes a test fail
  - deleting `|| echo …` after `app:demo-roster` makes a test fail
  - each test was seen to fail with its line deleted, and the line was put back
  - the guide's two "Change this line" answers and "What would you test next?" say what the tests now notice, and its checker finds nothing; Pint and Pest pass

## roles

Each role's spec is written in full before the database design (T-JM-1); its workspace is built
after the switch (`docs/archive/LARAVEL_PLAN.md` §6). Each workspace is split into smaller tasks from its
spec, and adds React screens and the API endpoints behind them.

### T-JM-9 · Professor workspace

- State: split into T-JM-62 to T-JM-70 for the role workflow (owner decision, 2026-12-02)
- Areas: to be set from its spec (React pages and features for the professor, backend/)
- Spec: F20; SPEC.md §6, §10 question 1, D1, D2; F6, F10; spec/roles/professor.md
- Done when: the workspace works as `spec/roles/professor.md` describes: professors create subjects with their own rules and enter official scores that students see as locked; the professor's QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes (T-JM-58), the tasks that need the professor role are checked against the built workspace, and `qa:reset` can restore the `professor-class` checkpoint

### T-JM-10 · Administrator workspace

- State: split into T-JM-71 to T-JM-75 for the role workflow (owner decision, 2026-12-02)
- Areas: to be set from its spec (React pages and features for the administrator, backend/)
- Spec: F20; SPEC.md §6, D11; F3; spec/roles/admin.md
- Done when: the workspace works as `spec/roles/admin.md` describes: administrators verify subjects; the administrator's QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes (T-JM-58), and the tasks that need the admin role are checked against the built workspace

### T-JM-11 · Parent portal

- State: split into T-JM-76 and T-JM-77 for the role workflow (owner decision, 2026-12-02)
- Areas: to be set from its spec (React pages and features for the parent, backend/)
- Spec: F20; SPEC.md §1, §8; spec/roles/parent.md
- Done when: the portal works as `spec/roles/parent.md` describes: a parent linked to a student sees that student's grades, read-only; registering as a parent gives the account a link variant at random (`profiles.parent_link_variant`, `spec/roles/parent.md` §2; owner decision, 2026-12-01: random on every site until the owner ends the A/B test); the parent's QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes (T-JM-58), and the tasks that need the parent role are checked against the built portal

### T-JM-62 · Role-aware routing, landing pages and sidebars

- State: done in PR #239
- Areas: layout; `frontend/src/app/` (App.jsx, the route guards); `frontend/src/pages/` (a page per role's landing); auth (`frontend/src/features/auth/`); backend-api only if a check is missing
- Spec: `SPEC.md` §6 (locked roles, statuses); F1, F13, F20; the Screens sections of `spec/roles/professor.md`, `admin.md` and `parent.md`. Replaces the commented-out professor and admin routes in `App.jsx` (`AGENTS.md` §6). Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: each signed-in role reaches its own routes and no other's (a route guard per role, with the student's guard unchanged), lands where its role spec says after signing in, and sees its own sidebar; a pending professor sees only "Your professor account is waiting for an administrator's approval." and an account that must change its password sees only the password form, both with Log Out; the coming-soon messages are removed for the roles this workflow builds; Vitest covers every guard and landing; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-63 · Rule settings in the grading engine

- State: done in PR #240
- Areas: `frontend/src/lib/` (grades, rules, history, sandbox, targets, subjects); grade-rules; term-records; subject-detail; sandbox; history; backend-data (a migration for `computation_rules.settings`, LOCK-data); backend-api (rules validation and resources)
- Spec: `spec/grading-rules.md` §4, "Rule settings for every school level" (T-JM-61, owner approved); `spec/data-model.md` §5 (planned columns); F10. Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: a rule stores its settings (conversion: none, linear base or table; component totals; empty tasks; rounding; passing grade; grade scale; descriptors) and the engine applies them to the official grade, the expected grade, the history, the sandbox and the status; a rule with no settings grades exactly as today (the existing tests pass unchanged); the rule editor sets each setting; the API validates them; Vitest and Pest cover each setting and the defaults; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-64 · Template rules for every school level

- State: done in PR #241 (partial: the Master's template, the other DepEd subject groups and Annex D's table wait for their sources)
- Areas: backend-data (seeders, LOCK-data); grade-rules (templates shown read-only)
- Spec: `spec/grading-rules.md` §4, "Template rules for school levels"; DepEd Order No. 015, s. 2026 Tables 9 and 10 and Annex D (the adjusted transmutation table for SY 2026–2027); the owner's college sheets. Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: the seeder adds the college outcomes-based and Master's templates and one DepEd template per subject group, read-only and duplicable, with DepEd's transmutation table transcribed from Annex D and checked by a test at its row edges; a computed example from each college sheet and from DepEd's Annex D steps matches the template's grade in a test; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-65 · Professor: classes

- State: done in PR #242
- Areas: new folders `frontend/src/features/professor/`, `frontend/src/pages/professor/`; `frontend/src/services/` (a classes service); backend-api (`/api/classes` routes, controllers, requests, resources, policies)
- Spec: `spec/roles/professor.md` §2, §13; `spec/api.md` §5.6 (classes, join code). Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: a professor lists their classes by semester, creates, edits and deletes a class as §2 describes (a subject reused by code and name; units 1–10; their own rule), and makes a new join code or turns joining off; another professor's class is a 404; Pest and Vitest cover each; its QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-66 · Professor: roster and missing tasks

- State: done in PR #243
- Areas: professor (features, pages); backend-api (students routes)
- Spec: `spec/roles/professor.md` §3; `spec/api.md` §5.6 (students). Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: a class's Students tab lists each student with their official term and final grades and missing-task count, opens the missing tasks per student and for the whole class, adds a student by email with §3's messages, and removes a student after a confirmation; Pest and Vitest cover each; its QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-67 · Professor: tasks, official scores and the spreadsheet-like grid

- State: done in PR #244
- Areas: professor (features, pages); backend-api (tasks, official scores, score changes)
- Spec: `spec/roles/professor.md` §5, §11; `spec/api.md` §5.6 (tasks, official-scores, score-changes); F6, F8, F11. Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: the Scores tab adds, edits and deletes tasks per term and criterion; the grid saves official scores together or not at all with each change recorded (old, new, who, when, optional reason) and a 409 for a cell changed elsewhere; the maximum-score row is edited in place, arrow keys, Tab and Enter move between cells, a block pasted from Excel or Google Sheets fills the cells with invalid values marked and nothing saved until fixed; a summary row shows passed, failed and the pass rate for the term and the final grade; students see the scores locked at once; Pest and Vitest cover each; its QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-68 · Professor: class settings and course outcomes

- State: done in PR #245
- Areas: professor (features, pages); backend-data (`school_classes` columns, LOCK-data); backend-api; subject-detail and sandbox (the class's grading periods)
- Spec: `spec/roles/professor.md` §8, §9; `spec/data-model.md` §5 (planned columns). Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: a class's settings set its grading periods (Prelim/Midterm/Finals, one period, or Term 1–3) and school level, guarded by the impact warning once official scores exist; students' Subject Detail and sandbox show the class's periods; criteria can be marked course outcomes with a passing mark and target, and the attainment report shows passed, failed, rate and Attained per outcome, per term and for the course; Pest and Vitest cover each; its QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-69 · Professor: attendance

- State: done in PR #246
- Areas: professor (features, pages); backend-data (`class_sessions`, `attendance_marks`, LOCK-data); backend-api; subject-detail (the student's own attendance)
- Spec: `spec/roles/professor.md` §10; `spec/data-model.md` §5 (planned tables). Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: attendance can be turned on per class; the professor adds sessions and marks each student present, late or absent; absences count 1 and lates 0.5 (changeable), with Active, Consult and Drop at the class's thresholds (default 3 and 6); the student sees their own attendance and status on Subject Detail; the grade doesn't change; Pest and Vitest cover each; its QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-70 · Professor: rule pages and the impact warning

- State: done in PR #247
- Areas: grade-rules (the professor's routes reuse the rule pages); professor
- Spec: `spec/roles/professor.md` §4; F10. Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: a professor uses the rule list and editor at `/professor/rules` with their own rules and the templates; the impact warning lists their classes using the rule with each one's student count; students of the class can read and duplicate the rule but not change it; Vitest covers each; its QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-71 · Administrator: overview, professor approvals and the activity-log record

- State: done in PR #248
- Areas: new folders `frontend/src/features/admin/`, `frontend/src/pages/admin/`; `frontend/src/services/` (an admin service); backend-api (`/api/admin` summary and user approval routes; an audit-log writer used by every admin action)
- Spec: `spec/roles/admin.md` §2, §3, §9; `spec/api.md` §5.8 (summary, approve, reject). Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: `/admin` shows the waiting counts and accounts by role with links; pending professors are approved or rejected as §3 describes; every administrator action from here on writes its `audit_logs` row in the same transaction (never a password); Pest and Vitest cover each; its QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-72 · Administrator: verification requests

- State: done in PR #249
- Areas: admin (features, pages); backend-api (admin verification requests)
- Spec: `spec/roles/admin.md` §5; `spec/roles/professor.md` §6; `spec/api.md` §5.8; F3 (the student's side, built). Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: the waiting list, 25 to a page, waiting ones first; proposing a link to a professor's class (searched by code, section or professor) makes the request `link_proposed` and the student's existing card offers Link it or Decline; rejecting with a note marks the class not verified; Pest and Vitest cover each; its QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-73 · Administrator: accounts

- State: done in PR #250
- Areas: admin (features, pages); backend-api (admin users)
- Spec: `spec/roles/admin.md` §1, §4; `spec/api.md` §5.8 (users). Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: the account list with search and filters; deactivate and reactivate (not yourself, not the last administrator; sessions signed out); a temporary password that forces a change at the next sign-in (T-JM-62's screen); a new administrator; one account's page with its parent links; Pest and Vitest cover each; its QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-74 · Administrator: classes and subjects

- State: done in PR #251
- Areas: admin (features, pages); backend-api (admin classes, subjects)
- Spec: `spec/roles/admin.md` §6, §7; `spec/api.md` §5.8. Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: every class with search and filters, and one class's roster with no scores or grades; the subject catalogue with search, and editing a code or name with the duplicate check; Pest and Vitest cover each; its QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-75 · Administrator: parent links and the activity log

- State: done in PR #252
- Areas: admin (features, pages); backend-api (admin parent links, audit logs)
- Spec: `spec/roles/admin.md` §8, §9; `spec/roles/parent.md` §2; `spec/api.md` §5.8. Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: the parent-link waiting list (never a request still waiting for the student) with each request's details and variant; approve, reject with a note, and remove a link; the read-only activity log, newest first, with its filters; Pest and Vitest cover each; its QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-76 · Parent: the link variant and linking a student

- State: done in PR #253
- Areas: new folders `frontend/src/features/parent/`, `frontend/src/pages/parent/`; auth (registration); backend-api (`POST /api/parent-links`, registration); backend-data only if a column is missing (LOCK-data)
- Spec: `spec/roles/parent.md` §1, §2 (the A/B test: a random variant for every parent on every site, owner decision, 2026-12-01); `spec/api.md` §5.7. Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: registering as a parent stores a variant chosen at random; "Link a student" asks only for the parent's variant's fields and answers as §2 describes for A, B and C (C always "Request sent…"), with 403 for another variant's fields and the 5-a-minute limit; the parent sees each request's status; Pest and Vitest cover each; its QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-77 · Parent: linked students and official subjects

- State: done in PR #254
- Areas: parent (features, pages); backend-api (`/api/parent/students/{id}/enrolments`)
- Spec: `spec/roles/parent.md` §3–§6; `spec/api.md` §5.7. Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: `/parent` shows a card per approved linked student with their official subjects, final grades and status; a student's page has a semester picker and each official subject read-only with term tabs and official scores only (no self-reported scores, custom tasks, targets or sandbox); an unlinked student is a 404; a parent can remove a link; Pest and Vitest cover each; its QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-78 · QA for every role

- State: done in PR #255
- Areas: docs/qa/; backend-api (`backend/app/Support/Qa/`, `routes/console.php`); backend-data (QaSeeder, LOCK-data)
- Spec: M18; `docs/qa/README.md`; T-JM-45, T-JM-51, T-JM-58. Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: the gated QA tasks (joining a professor's class, a corrected official score, a parent link) are rewritten against the built screens; `qa:reset` restores the professor-class checkpoint and every new role checkpoint; `docs/qa/SETUP.md` says to add `professor,admin,parent` to `QA_ROLES` on the test site; `TASKS.md` still passes its rule-checking test; Pest covers each checkpoint; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-79 · End-to-end tests and screenshots for every role

- State: done in PR #256
- Areas: tooling (`frontend/e2e/`, `frontend/scripts/screenshots.mjs`); `docs/BEHAVIOUR_CHECKLIST.md`
- Spec: every task of the role workflow (T-JM-62 to T-JM-78). Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: Playwright tests against the local API cover each role's main flows (a professor's class, roster, grid with a paste, settings, attendance; an administrator's approvals, requests, accounts, parent links; a parent's link and read-only view), with test data made without changing the seeders' demo data; `npm run screenshots` adds each role's screens; the Behaviour Checklist gains a section per role; any bug found is fixed in its area and listed; its spec text is drafted in `docs/roles/SPEC_CHANGES.md` and applied by T-JM-80; the workflow's common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-80 · Apply the role workflow's spec changes

- State: done in PR #257
- Areas: SPEC.md, spec/ (LOCK-spec); `docs/roles/SPEC_CHANGES.md` (deleted)
- Spec: `docs/roles/SPEC_CHANGES.md`, written by T-JM-62 to T-JM-79; `AGENTS.md` §2. Owner decision, 2026-12-02: the owner approves the drafted text at the end of the unattended run, and each edit's permission prompt is the confirmation. Part of the role workflow (`docs/archive/ROLES_WORKFLOW.md`)
- Done when: every edit the owner approves is applied with the normal file-edit tool, each with its dated `SPEC.md` §11 line; edits the owner declines are left out and listed; the draft is deleted in the same commit; the role specs' `[PLANNED]` tags become `[BUILT]` where built, and F20 says the workspaces are built

### T-JM-27 · Data privacy review

- State: done in PR #160
- Areas: docs/proposals/
- Spec: the Data Privacy Act of 2012 (RA 10173) and its IRR; NPC guidance for schools. Grades are likely sensitive personal information (a secondary source; to check against the law). Before the role workspaces (T-JM-9 to T-JM-11) and before any real user. M2's A/B test runs only during development; the deployed app keeps one variant for every parent (owner decision, 2026-11-29). The privacy notice and the Terms and Conditions are T-JM-48 (split, owner decision, 2026-11-29)
- Done when: a review in `docs/proposals/`, checked against the primary sources, says what the Act asks of CompUGrade: the lawful basis, a privacy notice, showing each role only what it needs, how a parent–student link is verified (the administrator's approval and its A/B test, `docs/proposals/README.md` M2), whether an adult student must also consent to a parent link, whether parents are told about the A/B test, how long the activity log (`audit_logs`) is kept, and what happens after a breach; it drafts the notice's wording and outlines the Terms and Conditions for T-JM-48, and lists the questions for the professor or UIC's data protection officer

### T-JM-35 · Research: deployment, client onboarding and the registrar role

- State: proposed
- Areas: docs/proposals/
- Spec: M3, M13, M15 (CP3, 2026-11-29; `docs/proposals/README.md`); `docs/proposals/meeting-week1.md`. Research only: any spec change goes through the protocol afterwards
- Done when: a write-up in `docs/proposals/`, with open questions and recommended answers like the CP3 drafts, proposes: how a client school is set up before it starts (its official grade computation, its school level, which features are on, whether students may make their own rules, the first administrator); which settings users can change and which the school locks; support and updates after deployment; the registrar role (official grades only, and exports to Excel and print-ready school or government templates); and whether administrators work for the whole school or for one college or department

### T-JM-39 · Advice for parents on low grades

- State: proposed
- Areas: set by its spec (the parent portal)
- Spec: M6 (CP3, 2026-11-29; `docs/proposals/README.md`); `docs/proposals/meeting-week1.md` (undecided at the meeting: it may calm a parent's reaction, or feel intrusive). After T-JM-11
- Done when: to be specified with the owner: opt-in for parents, tried in user testing, and removed if parents find it unhelpful or intrusive

### T-JM-48 · Privacy notice and Terms and Conditions

- State: blocked: waits for the Terms and Conditions' wording, and for the owner to check it with the professor or UIC's data protection officer
- Areas: set by T-JM-27's review (the page that shows them); SPEC.md with LOCK-spec
- Spec: T-JM-27; M14 (CP3, 2026-11-29; `docs/proposals/README.md`); the Week 1 meeting (`docs/proposals/meeting-week1.md`). Split from T-JM-27 (owner decision, 2026-11-29)
- Done when: the Terms and Conditions' wording is in the spec through its protocol (`AGENTS.md` §2), and the app shows it where the owner decides; `docs/proposals/consent.md` §8 says `privacy@junmm.me` works (the owner confirmed it on 2026-12-31). Narrowed by the owner, 2027-01-01: T-JM-128 built the Privacy Notice (F31)

### T-JM-81 · Parent links: a blind list for name-and-number requests

- State: dropped: linking by name and student number was removed in T-JM-169 (owner decision, 2027-01-01)
- Areas: backend-data (LOCK-data), backend-api, parent (features, pages), settings (unchanged), SPEC with LOCK-spec
- Spec: `spec/roles/parent.md` §2, `spec/data-model.md` §5 (`parent_links`), `spec/api.md` §5.7, all through the protocol first. After T-JM-76 and T-JM-77. Found in T-JM-76: a name and student number request answers the same whether or not a student matches, but a match then shows in the parent's requests list with the student's name, so the list tells the parent the details belonged to a real student
- Done when:
  - every name and student number request is kept, matched or not, with the name and number the parent typed; the parent's list shows the typed name and "Waiting for the student to confirm" in both cases, with the hint "If it's taking long, ask the student to check their CompUGrade settings. Your request shows there if the details were right."
  - a request the student hasn't allowed after 7 days (matched or not) shows the parent "This request wasn't approved. Check the student's full name and student number with them and send a new request."; the parent can remove a request and send a new one
  - the student still sees a matched request at once, with Allow and Decline
  - matching ignores capitals and extra spaces in the name, and spaces and hyphens in the number
  - a migration makes `parent_links.student_id` optional and adds the typed name and the typed number, with the seeders and factories updated; Pest and Vitest cover each case, including that a matched and an unmatched request look the same to the parent

### T-JM-86 · Professor: the class record, one sheet per term

- State: done in PR #264
- Areas: professor (features, pages); backend-api (`PUT /api/classes/{id}/record`); tooling (`frontend/e2e/`, `frontend/scripts/screenshots.mjs`, the professor's flows); docs/qa/ (its QA tasks); SPEC.md, spec/ (LOCK-spec, applying its approved text)
- Spec: `spec/roles/professor.md` §5, §9, §11, §13 and `spec/api.md` §5.6, as approved on 2026-12-02 in `docs/archive/proposals/class-record-spec.md` (applied in this task's PR, after the build); the owner's college and Master's sheets (kept outside the repository). Replaces the Scores tab of T-JM-67
- Done when:
  - the Class record tab shows a sheet per grading period and a Summary sheet; a term's sheet has the group row, the task row and the Number of items row (above or below, kept in this browser), the raw scores, the computed columns and the footer rows, as spec §5 says
  - the computed columns and footer rows come from `frontend/src/lib/`; tests check a student's row against the undergraduate sheet's computed columns (as T-JM-64's example does), and against the Master's sheet once its template exists
  - tasks are added by typing a title and its number of items, changed in place, and edited or deleted from their menu
  - one Save stores new and changed tasks and scores in one transaction through `PUT /api/classes/{id}/record`, keeping today's checks, history, reason, 409 and "students see it at once"
  - the Class summary and attainment cards are replaced by the footer rows; the student's screens don't change
  - Pest and Vitest cover each; the e2e professor flows and screenshots are updated; its QA tasks are added to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes; the common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-87 · Professor: attendance on the term sheets

- State: done in PR #265
- Areas: professor (features, pages); backend-data (`class_sessions.term`, a migration, seeders and factories; LOCK-data); backend-api (sessions, attendance, the record's save); tooling (`frontend/e2e/`); docs/qa/; SPEC.md, spec/ (LOCK-spec)
- Spec: `spec/roles/professor.md` §5, §10, `spec/api.md` §5.6 and `spec/data-model.md` §5, as approved on 2026-12-02 in `docs/archive/proposals/class-record-spec.md` (applied in this task's PR). After T-JM-86. Replaces the Attendance tab of T-JM-69
- Done when:
  - with attendance on, each term's sheet has its sessions' dates, Absences and Status for the term, and the Summary sheet the whole course's
  - a migration adds `class_sessions.term`, putting existing sessions on the class's first term; seeders and factories match
  - a date typed into the empty date column adds a session on that term; cells take P, L, A and the class's counts; the record's one Save also stores new sessions and marks, in the same transaction
  - the Attendance tab is gone and `?tab=attendance` opens the class record; the student's attendance card doesn't change
  - Pest and Vitest cover each; the e2e attendance flow is updated; its QA tasks are added; the common checks pass

### T-JM-88 · Professor: working faster in the class record

- State: done in PR #266
- Areas: professor (features, pages); tooling (`frontend/e2e/`); docs/qa/; SPEC.md, spec/ (LOCK-spec)
- Spec: `spec/roles/professor.md` §5, §10, §11, as approved on 2026-12-02 in `docs/archive/proposals/class-record-spec.md` (applied in this task's PR). After T-JM-87. The owner's 12 enhancements (2026-12-02)
- Done when:
  - selecting a block, Ctrl+C, Delete, paste, paste by name (with the "Not pasted" list), Ctrl+D and Ctrl+R, undo and redo work as spec §11 says, on scores and marks
  - "Fill empty cells with 0", "+ add next", "+ Today" and "+ Next meeting" work as spec §11 says, with their naming and date rules covered by tests in `frontend/src/features/professor/lib/`
  - a new date column starts with everyone present; groups and the computed columns collapse; rows sort; below-passing grades and Consult or Drop are highlighted with words, not colour alone; closing or reloading with unsaved changes asks first
  - every shortcut has a visible or announced equivalent for touch and screen-reader users
  - Vitest covers each; the e2e flows include a paste by name; its QA tasks are added; the common checks pass

### T-JM-89 · Demo roster: 40 students with Prelim scores, in production and on the test site

- State: done in PR #263
- Areas: backend-data (`DemoRosterSeeder`, `seeders/data/demo-roster.json`; LOCK-data); backend-api (`routes/console.php`: `app:demo-roster`, `qa:roster`; `app/Support/Qa/`); backend-config (`backend/docker/start.sh`); qa (`docs/qa/SETUP.md`); SPEC.md, spec/ (LOCK-spec, applying its approved text)
- Spec: `spec/data-model.md` §5 (Seed data, `users.qa_tester_id`) and `SPEC.md` §2, as approved on 2026-12-02 in `docs/archive/proposals/demo-roster-spec.md` (applied in this task's PR). Before T-JM-86, whose e2e test pastes 40 rows
- Done when:
  - `app:demo-roster` makes the CS301 BSCS-3A class, its rule copy, outcomes, attendance, 40 students, Prelim tasks with scores and sessions, Midterm tasks without scores, and no Finals tasks, as spec §5 says; a second run changes nothing; `--fresh` rebuilds it; nothing happens without Maria's account
  - the roster students can't sign in: a Pest test tries each with a guessed password and the password it was made with
  - the Prelim scores are the same on every run, about a quarter of the class is below passing, and each task has one or two missing scores; a Pest test checks the class's Prelim grades against the college template's computation
  - `docker/start.sh` runs it after `app:seed-if-empty`; a Pest test checks it after an empty seed and after a full one
  - `qa:roster <tester>` adds the tester's 40 students and Prelim scores, refuses with `APP_ENV=production` and without a professor class, and `qa:reset` removes them; `docs/qa/SETUP.md` explains it
  - `DatabaseSeeder` and the e2e tests' data don't change; the common checks pass (`docs/roles/WORKFLOW.md` §5)

### T-JM-90 · Docs and archive after the class-record run

- State: done in PR #267
- Areas: docs/ (outside `docs/defense/` and the contents of `docs/archive/`); `AGENTS.md` §4–§5; `README.md`; `docs/BOARD.md` (the Spec lines that name moved files)
- Spec: none, and no behaviour change. Owner request, 2026-12-02. The last task of `docs/archive/CLASS_RECORD_WORKFLOW.md` (§7), after T-JM-88's spec edits. Takes over T-JM-85's `AGENTS.md` §4 test counts
- Done when:
  - in a move-only commit, the run's finished documents go to `docs/archive/`: `docs/class-record/WORKFLOW.md` (as `CLASS_RECORD_WORKFLOW.md`), `docs/roles/WORKFLOW.md` (as `ROLES_WORKFLOW.md`), and `docs/proposals/class-record-spec.md` and `demo-roster-spec.md` (into `docs/archive/proposals/`); folders left empty go
  - in a separate commit, every link to a moved file outside `docs/archive/` points to its new place, and `docs/proposals/README.md` says each proposal was applied and by which task
  - in a separate commit, the docs that describe what the run changed say what the app does now: `AGENTS.md` §4 (test counts from a run, with the date, and the `docs/` folders), `docs/BEHAVIOUR_CHECKLIST.md`'s professor section, `docs/qa/` where `qa:roster` is missing, and any guide a search finds naming the Scores or Attendance tab, the per-criterion grid, the Class summary card or the seed data; passages whose change is unclear are listed, not guessed
  - `SPEC.md`, `spec/`, `docs/defense/` and the contents of `docs/archive/` don't change; lint, format check and tests pass

### T-JM-95 · Professor: the class record keeps unsaved changes

- State: done in PR #276
- Areas: professor (features, pages); app (`frontend/src/app/App.jsx`, `main.jsx`: the router); the tests that render the class record; `AGENTS.md` §4 (the Router row); SPEC.md, spec/ (LOCK-spec, applying its approved text)
- Spec: `spec/roles/professor.md` §11 (Undo and redo, Unsaved changes), as approved by the owner on 2026-12-03 (applied in this task's PR). Found while planning the class record redesign. The owner chose a data router for `useBlocker` (2026-12-03). Before T-JM-96
- Done when:
  - switching between the class's Students, Class record and Class settings tabs keeps every unsaved change
  - with unsaved changes, leaving the class's page inside the app (a link, the sidebar, Back) shows "Leave without saving?"; Stay keeps everything, Leave goes; changing `?tab=` or `?term=` doesn't ask
  - the app uses a data router (`createBrowserRouter` with the existing route elements), and every route and guard behaves as before
  - Ctrl+Z and Ctrl+Y in the reason field and the task form act on that field only and don't change the record
  - Vitest covers each; an e2e test leaves with unsaved changes; the common checks pass

### T-JM-96 · Professor: the class record redesign

- State: done in PRs #279 to #282
- Areas: professor (features, pages); layout (`frontend/src/components/layout/PageShell.jsx`: the full-screen mode); `frontend/src/components/ui/` (dropdown-menu, context-menu and kbd, through the shadcn CLI); services (`frontend/src/services/classes.js`); backend-api (`PUT /api/classes/{id}/record`: `SaveClassRecordRequest`, `ClassRecordController` and their Pest tests); tooling (`frontend/e2e/`, `frontend/scripts/screenshots.mjs`); docs/qa/ (`TASKS.md`, `COVERAGE.md`); `docs/BEHAVIOUR_CHECKLIST.md` (P10–P23); SPEC.md, spec/ (LOCK-spec, applying its approved text). No LOCK-data: no stored data changes
- Spec: `spec/roles/professor.md` §5, §10, §11, `spec/api.md` §5.6, `spec/data-model.md` §5 (What stays in the browser) and `SPEC.md` §2 and §11, as approved and confirmed by the owner on 2026-12-03 in `docs/archive/proposals/class-record-redesign.md` (S1–S12, one bundle; applied in this task's PR, after the build). The owner's decisions of 2026-12-03: one task in stacked PRs merged together; full screen by default, kept in this browser, with the class's parts in a compact menu; sheet tabs at the bottom; no grid library; Edit details and the deletes wait for Save; a paste into hidden columns is refused and says why. After T-JM-95 and T-JM-97
- Done when:
  - the Class record tab opens in full screen (no sidebar, header, footer, back link, class heading or class tabs; the class's parts in a compact menu named by its code and section), left with its button or Esc and kept in this browser; out of it the record fills the window; only the sheet scrolls, with its header rows and names frozen
  - the toolbar is one row (Save with the reason, Discard, Undo, Redo, the cell tools, Keyboard shortcuts with Ctrl+/, View with the Number of items choice, Full screen); the cell bar names and edits the chosen cell; the status bar holds the sheet tabs, the messages and Count, Sum and Average
  - cells are chosen first and edited second, with every key in the proposal's §2.3, as a W3C grid with roving tabindex; only the edited cell is a text box; rows keep one height (32px, 44px on touch)
  - on touch screens a tap chooses a cell without the keyboard, the cell bar edits it, and marks have P, L, A and Clear
  - headers are plain text with a ▾ menu and right-click; the + column adds a task or a session; colours, banding, tints, the focus cross and the corner marks follow the proposal's §2.6, every text pair at 4.5:1 or more
  - paste, paste by name and fill skip the + columns, refuse to reach collapsed columns with the message that says why, and say what didn't fit; sorting is one-off; the selection is kept by student and column per sheet; the Summary sheet sorts and highlights; no Attainment row without outcomes
  - Edit details, Delete task and Delete session wait for Save, show as pending, and undo and redo cover them; `PUT /api/classes/{id}/record` takes descriptions, `deletedTasks` and `deletedSessions` in its one transaction, with Pest tests; `vendor/bin/pint --test` passes
  - one undo step per entered cell; Drop passes contrast
  - every promise of spec §11 and T-JM-95 still holds (paste by name, Ctrl+C, Ctrl+D, Ctrl+R, Delete, undo, Fill empty cells with 0, + Today and + Next meeting, everyone present, collapsing, below passing with words, the beforeunload question, kept across tabs, "Leave without saving?", undo keys outside the sheet)
  - Vitest covers each; the e2e professor flows are rewritten for the grid and add full screen, the pending deletes and a phone-sized run; the screenshots shoot the record in and out of full screen; QA-16, QA-20, QA-23 to QA-28 are rewritten and two tasks added after QA-26, renumbering the rest (`docs/qa/WRITING_TASKS.md`); `COVERAGE.md` and the checklist's P10–P23 match; every touched screen is checked at 375, 768, 1024 and 1440; the common checks pass

### T-JM-97 · Tokens for the class record redesign

- State: done in PR #278
- Areas: `frontend/src/index.css` (a rule file, `docs/TEAM_WORKFLOW.md` §5)
- Spec: none, and no behaviour change. The tokens and utility in `docs/archive/proposals/class-record-redesign.md` §4, approved by the owner on 2026-12-03; merged before T-JM-96
- Done when:
  - `--record-band`, `--record-attendance`, `--record-muted-foreground` (with their `@theme inline` names), `--shadow-record-cross`, `--shadow-record-selected`, `--spacing-record-row` (44px under the touch condition) and the `record-band` utility are added inside their groups, with a comment each; nothing existing is reordered or reformatted
  - the proposal's contrast table is checked again with the values as written
  - lint, format check, build and tests pass

### T-JM-99 · Professor: copy and paste in the class record on Safari

- State: todo
- Areas: professor (`frontend/src/features/professor/components/RecordGrid.jsx`, `ClassRecord.jsx` and their tests, only if a fix is needed); `docs/BEHAVIOUR_CHECKLIST.md` (P22)
- Spec: none, unless the check finds a behaviour that differs from `spec/roles/professor.md` §11. Owner request, 2026-12-03. Found in T-JM-96 (risk R1): the class record's grid copies and pastes through the browser's copy and paste events while a cell, not a text box, has the focus. Checked with real keys in Chromium and Firefox; Playwright's Windows build of WebKit pastes into the grid but doesn't copy out of it, which may be that build's clipboard rather than Safari's. Needs a Mac (and, if one is at hand, an iPhone or iPad)
- Done when:
  - on Safari on a Mac, with the demo class (`php artisan app:demo-roster`): ⌘C on a selected block pastes into Numbers or Google Sheets as rows and columns; ⌘V of a block from a spreadsheet fills the grid; a block pasted onto a name pastes by name; Copy and Paste in a cell's menu do the same
  - on Safari on an iPhone or iPad, if one is available: the cell bar's field takes a pasted score, and Copy from the cell tools copies a block
  - anything that fails is fixed (keeping Chromium and Firefox working), with a test where one can catch it; the result, browser versions included, goes in the PR and in the checklist's P22
  - lint, format check, build and tests pass

### T-JM-112 · Spec text: remove the administrator role

- State: done in PR #294
- Areas: SPEC.md, spec/ (LOCK-spec); docs/proposals/
- Spec: `docs/proposals/remove-admin-role.md` (owner approved, 2026-12-23); steps in `docs/proposals/remove-admin-role-plan.md`, Task 1. The first of T-JM-112 to T-JM-118, stacked and merged in order
- Done when:
  - `docs/proposals/remove-admin-role-spec.md` holds the exact before and after of every change, and the owner has approved and confirmed it (`AGENTS.md` §2)
  - it is applied, `spec/roles/admin.md` is deleted, and `SPEC.md` §11 has a dated line for each change
  - no spec file mentions the administrator, school approval or link variants, apart from the changelog

### T-JM-113 · Joining a class merges the student's own tasks

- State: done in PR #295
- Areas: subjects; services (`enrolments.js`); shared (`frontend/src/lib/subjects.js`); backend-api (join); tooling (`frontend/e2e/`)
- Spec: `docs/proposals/remove-admin-role.md` §4; steps in `docs/proposals/remove-admin-role-plan.md`, Task 2. After T-JM-112
- Done when:
  - joining with a class code finds the student's own subject in that semester by the same code (the link is required) or the same title (suggested only)
  - tasks with the same term, criterion, maximum and title merge: the student's score moves to the professor's task as their own score, with no duplicate left
  - the preview shows what merges; for each task with no match the student pairs it, keeps it as a custom task or removes it
  - nothing is saved if the class's tasks changed since the preview, and the professor never sees the student's scores
  - every touched screen is checked at 375, 768, 1024 and 1440; lint, format check, build, tests, `vendor/bin/pint --test`, `vendor/bin/pest` and the end-to-end tests pass

### T-JM-114 · Server commands for account recovery

- State: done in PR #296
- Areas: backend-api (`routes/console.php`, `app/Support/`); a migration (LOCK-data); docs/DEVELOPER_GUIDE.md
- Spec: `docs/proposals/remove-admin-role.md`; steps in `docs/proposals/remove-admin-role-plan.md`, Task 3. After T-JM-113
- Done when:
  - `account:deactivate`, `account:reactivate`, `account:temporary-password` and `subject:rename` work, ask before they change anything, and write to the activity log; no password is ever printed or logged
  - the developer guide says how the owner runs them against production from their computer, since Render's free plan has no shell
  - `vendor/bin/pint --test` and `vendor/bin/pest` pass

### T-JM-115 · Parent links need only the student's agreement

- State: done in PR #297
- Areas: parent; settings; backend-api (parent links, registration); tooling (`frontend/e2e/`)
- Spec: `docs/proposals/remove-admin-role.md`; steps in `docs/proposals/remove-admin-role-plan.md`, Task 4. After T-JM-114
- Done when:
  - every parent can use a link code, guardian details, or name and student number; the random assignment is gone
  - a right code links at once; the other two link when the student chooses Allow; no one else approves
  - the reply to a name-and-number request still doesn't say whether a student was found (the parent's list still can: T-JM-81)
  - every touched screen is checked at 375, 768, 1024 and 1440; lint, format check, build, tests, `vendor/bin/pint --test`, `vendor/bin/pest` and the end-to-end tests pass

### T-JM-116 · Remove the administrator's screens

- State: done in PR #298
- Areas: admin (deleted); auth; subjects; settings; layout; `frontend/src/app/`; services; backend-api (registration, adding a subject); tooling (`frontend/e2e/`, `frontend/scripts/`)
- Spec: `docs/proposals/remove-admin-role.md`; steps in `docs/proposals/remove-admin-role-plan.md`, Task 5. After T-JM-115. Merged together with T-JM-117. It also removes the administrator's "links one request" test that T-JM-98 names
- Done when:
  - the administrator workspace, its services and its tests are gone, and `/admin` shows the not-found page
  - a professor who registers can use the app straight away
  - adding a subject asks nobody to verify it, and "Not verified" reads "Your own subject"
  - every touched screen is checked at 375, 768, 1024 and 1440; lint, format check, build, tests, `vendor/bin/pint --test`, `vendor/bin/pest` and the end-to-end tests pass

### T-JM-117 · Remove the administrator from the API and the data

- State: done in PR #299
- Areas: backend-api; a migration and the seeders (LOCK-data); qa; parent and settings (the old statuses); docs/qa/; `render.qa.yaml`
- Spec: `docs/proposals/remove-admin-role.md`; steps in `docs/proposals/remove-admin-role-plan.md`, Task 6. After T-JM-116, merged right after it
- Done when:
  - the migration deletes administrator accounts, activates waiting professors, rejects waiting parent links with a note, closes open verification requests, and keeps the activity log; it is tested on SQLite and MySQL
  - it stops before changing anything if an administrator created a class
  - no route, policy, seeder or QA task needs an administrator
  - the owner has made a TiDB copy (`docs/BACKUP_PLAN.md` §3) before this is merged
  - lint, format check, build, tests, `vendor/bin/pint --test`, `vendor/bin/pest` and the end-to-end tests pass

### T-JM-118 · Documents after the administrator role

- State: done in PR #300
- Areas: docs/; `AGENTS.md`; `README.md`; `CHANGELOG.md`; `frontend/src/features/changelog/releases.js`; docs/defense/
- Spec: `docs/proposals/remove-admin-role-plan.md`, Task 7. After T-JM-117
- Done when:
  - no current document describes the administrator role; dated records stay as they are
  - the changelog has its version, the screenshots are new, and the defense guide is updated through its skill, after asking the owner about the TiDB backup
  - lint, format check, build and tests pass

### T-JM-119 · Spec text: the end of the semester

- State: done in PR #301
- Areas: SPEC.md, spec/ (LOCK-spec); docs/proposals/
- Spec: `docs/proposals/semester-end-review.md` (owner approved, 2026-12-23); steps in `docs/proposals/semester-end-review-plan.md`, Task 1. After T-JM-118. The first of T-JM-119 to T-JM-124, stacked and merged in order
- Done when:
  - `docs/proposals/semester-end-review-spec.md` holds the exact before and after of every change, and the owner has approved and confirmed it (`AGENTS.md` §2)
  - it is applied, with a dated line for each change in `SPEC.md` §11

### T-JM-120 · Professor: release, finalize and reopen a class's grades

- State: done in PR #302
- Areas: professor; services (`classes.js`); grade-rules (the locked rule); backend-api; a migration (LOCK-data)
- Spec: `docs/proposals/semester-end-review.md` §3; steps in `docs/proposals/semester-end-review-plan.md`, Task 2. After T-JM-119
- Done when:
  - a class goes from entering scores to under review to finalized, moved only by its professor, from a Final grades tab that warns about missing scores
  - while under review the professor can still edit; once finalized, the API refuses every change to the class, its tasks, scores, attendance, roster and rule, and the class record is read-only
  - the professor can reopen a finalized class with a reason, and every move is kept
  - every touched screen is checked at 375, 768, 1024 and 1440; lint, format check, build, tests, `vendor/bin/pint --test`, `vendor/bin/pest` and the end-to-end tests pass

### T-JM-121 · Student: final grades by status, and past semesters

- State: done in PR #303
- Areas: dashboard; subjects; subject-detail; term-records; sandbox; history; layout (Sidebar); parent; shared (`frontend/src/lib/`); services; backend-api
- Spec: `docs/proposals/semester-end-review.md` §4 and §5; steps in `docs/proposals/semester-end-review-plan.md`, Task 3. After T-JM-120
- Done when:
  - from release onward the expected grade, the target and the sandbox are gone for that subject, on every screen, and the official grade reads as under review or final
  - tasks are in two groups, "Official grade" and "Not in the official grade", told apart by words as well as colour
  - My Subjects opens past semesters; a professor's class there is read-only for the student, and the student's own subjects stay editable
  - the parent's portal says whether a grade is under review or final
  - every touched screen is checked at 375, 768, 1024 and 1440; lint, format check, build, tests, `vendor/bin/pint --test`, `vendor/bin/pest` and the end-to-end tests pass

### T-JM-122 · Student: the grade review panel

- State: done in PR #304
- Areas: subject-detail; subjects; shared (`frontend/src/lib/grades.js`, a new `review.js`)
- Spec: `docs/proposals/semester-end-review.md` §6; steps in `docs/proposals/semester-end-review-plan.md`, Task 4. After T-JM-121
- Done when:
  - while under review, Subject Detail explains the gap between the official grade and the grade with the student's own scores, in parts that always add up to it
  - it lists the tasks to check, largest effect on the final grade first, and what changed since release
  - the maths is pure and tested, for rules with zero for empty tasks, rounding and conversion tables
  - every touched screen is checked at 375, 768, 1024 and 1440; lint, format check, build and tests pass

### T-JM-123 · Questions about a score, with evidence

- State: done in PR #305
- Areas: term-records; subjects; professor; services; backend-api; migrations (LOCK-data)
- Spec: `docs/proposals/semester-end-review.md` §7 to §9; steps in `docs/proposals/semester-end-review-plan.md`, Task 5. After T-JM-122
- Done when:
  - a student can ask about a professor's task from its More menu until the grades are finalized, with details, their own score if they choose, and up to 3 photos or PDFs
  - only that class's professor sees it; they acknowledge it and can reply, and the student sees its status
  - a class can't be released or finalized while a question isn't acknowledged
  - evidence is deleted one year after the class is finalized, or two years after it was sent if the class never is
  - a question with three files of about 1 MB is sent and opened on the live site, with the demo accounts, right after the merge (owner decision, 2026-12-24)
  - every touched screen is checked at 375, 768, 1024 and 1440; lint, format check, build, tests, `vendor/bin/pint --test`, `vendor/bin/pest` and the end-to-end tests pass

### T-JM-124 · Tests, QA tasks and documents for the end of the semester

- State: done in PR #306
- Areas: tooling (`frontend/e2e/`, `frontend/scripts/`); qa; docs/; `AGENTS.md` §4; `CHANGELOG.md`; docs/defense/
- Spec: `docs/proposals/semester-end-review-plan.md`, Task 6. After T-JM-123
- Done when:
  - one end-to-end test runs the whole story, from a question with a photo to a reopened class
  - the QA tasks cover it for the student and the professor; the privacy review covers evidence files
  - the changelog, the screenshots and the defense guide are up to date
  - lint, format check, build, tests, `vendor/bin/pint --test`, `vendor/bin/pest` and the end-to-end tests pass

### T-JM-126 · A parent account kept only on the device

- State: proposed
- Areas: parent; auth; backend-api
- Spec: Owner idea, 2026-12-23 (`docs/proposals/remove-admin-role.md`): a parent follows a student without registering. To be specified with the owner before work starts
- Done when: to be specified with the owner: how the device is recognised, how the student ends the link, and what happens when the device is lost

### T-JM-128 · Consent for students under 18

- State: done in PR #393
- Areas: auth; settings; app (two routes in `App.jsx`, `RequireRole.jsx`); help; shared (`frontend/src/services/auth.js`, the fake API in `frontend/src/test/`); backend-api; backend-data (migrations, seeders, factories, LOCK-data); backend-config (`AppServiceProvider.php`, `backend/routes/console.php`); docs/qa/; docs/BEHAVIOUR_CHECKLIST.md; docs/proposals/; tooling (`frontend/e2e/`); SPEC.md, spec/ (LOCK-spec)
- Spec: owner approved, 2026-12-30 (`docs/proposals/consent.md`, on the task's branch): F1, F14 and a new F31, `spec/privacy-notice.md`, `spec/api.md` §2, §3 and §5.1, `spec/data-model.md` §5 and `SPEC.md` §6, through the protocol. After T-JM-192, before T-JM-196. The Terms and Conditions stay in T-JM-48, the school's own consent is T-JM-206
- Done when:
  - everyone agrees to the Privacy Notice when registering, in a box not ticked in advance; accounts made before are asked once, and demo and QA accounts count as agreed
  - a student says "18 or older" or "under 18"; under 18, a parent or guardian agrees from a link sent to their email, and until then the account opens only the waiting screen
  - the parent can refuse, or take the agreement back later, from the same link; the account then closes and is deleted as `SPEC.md` §6 says
  - the link is kept only as a hash and no server or log sees it; the emails have limits, per account and per address
  - Pest, component and end-to-end tests cover it; checked at 375, 768, 1024 and 1440
  - before it goes live: the owner fills in the notice's name and email, and checks the points marked † with the data protection officer

### T-JM-206 · A school collects its students' consent

- State: proposed
- Areas: to be set with its spec (likely auth, backend-api, backend-data with LOCK-data; SPEC.md with LOCK-spec)
- Spec: owner decision, 2026-12-30: a second way for students under 18, after T-JM-128, where a parent or guardian agrees by email. It needs a school that takes part, so also after T-JM-35 (how a client school is set up)
- Done when: to be specified with the owner: a school gets the parents' or guardians' consent itself, on paper for example, and gives its students a code to register with; what the school signs and keeps, who can make and stop a code, and what happens when a parent takes the consent back

### T-JM-161 · Students accept an invitation to a class, and leaving one keeps its records

- State: done in PR #347
- Areas: professor; subjects; backend-api; backend-data (LOCK-data); SPEC.md, spec/ (LOCK-spec)
- Spec: Owner decision, 2026-12-25 (T-JM-44's follow-up). The details are in the owner's private report, not here. `SPEC.md` §6; F4, F5 and F27 (`spec/features.md`); `spec/roles/professor.md` §3 and §15; `spec/api.md` §5.1 and §5.6; `spec/data-model.md` §5. All through the protocol. Do this one first
- Done when:
  - adding a student by email sends an invitation. The student accepts or declines it; until they accept, they aren't in the class, no parent sees it, and the professor sees only the email they typed
  - the professor gets the same answer for every email
  - a student can leave a professor's class until its grades are finalized or its semester has passed. The professor keeps the official scores, their history, the questions and the attendance, and joining again brings them back
  - a student the professor removed can't come back with the same code unless the professor allows it
  - a deactivated student can't be invited, their linked parents don't see their grades until the account is active again, and a deactivated professor's class can't be joined
  - Pest and component tests cover each; the screens were checked at 375, 768, 1024 and 1440

### T-JM-163 · Official scores always fit their task's maximum

- State: done in PR #343
- Areas: backend-api (`SaveClassRecordRequest`, `SaveOfficialScoresRequest`, their controllers, `backend/app/Support/OfficialScores.php`, `JoinController`, `RosterController`)
- Spec: Owner approved, 2026-12-25 (T-JM-44's follow-up). The details are in the owner's private report, not here. `spec/api.md` §5.6; `spec/roles/professor.md` §5. No spec change expected
- Done when:
  - every save of scores or tasks checks the maximum again inside its transaction, so two saves at the same moment can't leave a score above it
  - a task or a cell listed twice in one save is refused with a message, and the score history always shows the changes in order
  - a save based on an older version of a score is always refused, whatever date it sends
  - a student can't end up with two subjects with the same code in one semester when two requests arrive together
  - wrong types in a class-record save answer 422, not 500; Pest tests cover each

### T-JM-164 · Terms a class doesn't show don't count in the final grade

- State: done in PR #348
- Areas: professor; term-records (`frontend/src/lib/grades.js`); subjects; parent; backend-api; SPEC.md, spec/ (LOCK-spec)
- Spec: Owner decision, 2026-12-25. `spec/roles/professor.md` §8; `spec/grading-rules.md`. Through the protocol. Found in T-JM-44's follow-up; a professor can meet it in normal use. Nothing is deleted: switching the periods back shows the terms again
- Done when:
  - after a class changes to one period for the whole course, the final grade uses only the terms the class shows, the same for students, parents and professors
  - before the change is saved, the warning says how many tasks with scores it hides, that they won't count, and that switching back shows them again
  - the Final grades tab reminds the professor of hidden tasks before the grades are released
  - a new task can only be added to a term the class shows; tests cover each

### T-JM-165 · A professor never learns a student's own scores

- State: done in PR #349
- Areas: backend-api (`UpdateClassTaskRequest`, `SaveClassRecordRequest`, `RosterEntryResource`); professor; SPEC.md, spec/ (LOCK-spec)
- Spec: Owner approved, 2026-12-25 (T-JM-44's follow-up). The details are in the owner's private report, not here. `SPEC.md` §6; `spec/roles/professor.md` §5, whose maximum check changes through the protocol
- Done when:
  - nothing the API sends a professor depends on a student's own scores, except a score the student included in a question
  - when a professor lowers a task's maximum below a student's own score, the student is told and the professor isn't
  - Pest tests cover the class record, the task edit and the roster

### T-JM-169 · Parent requests reach the right student and reveal less

- State: done in PR #353
- Areas: parent; settings; backend-api; backend-data (LOCK-data); SPEC.md, spec/ (LOCK-spec)
- Spec: Owner decisions, 2026-12-25 (T-JM-44, RT-4, RT-5 and RT-10, and its follow-up). `spec/roles/parent.md` §2; `spec/api.md` §5.7; `spec/data-model.md` §5. The spec text is approved. The details are in the owner's private report, not here
- Done when:
  - a parent links with a link code or the guardian details; "Name and student number" is removed, and its existing links and waiting requests still work
  - after a student declines, that parent can only link with a link code
  - until the student agrees, the parent's list shows only the student number the parent typed; Pest and component tests cover each

### T-JM-171 · Students and parents see a professor's email and whether they're verified

- State: done in PR #354
- Areas: professor; subjects; parent; backend-data (LOCK-data); backend-api; settings; auth; backend-config; `render.yaml`, `render.qa.yaml`; SPEC.md, spec/ (LOCK-spec)
- Spec: Owner decision, 2026-12-25 (T-JM-44's follow-up). The details are in the owner's private report, not here. `SPEC.md` §6; F1; `spec/data-model.md` §5; `spec/roles/professor.md` and `parent.md` where a professor's name shows. Through the protocol. Verifying needs neither an administrator role nor a server command (owner decision, 2026-12-25); a professor code does it, and the professor's email always shows (owner decision, 2026-12-25)
- Done when:
  - students and linked parents see the professor's email beside their name, verified or not
  - the owner sets a professor code in Render's settings. A professor who types it, when registering or in Settings, is verified at once; tries are limited, and the change is written to `audit_logs`
  - changing the code in Render stops the old one and leaves verified professors as they are; with no code set, the app doesn't offer the field
  - until then the professor can use everything, and students and linked parents see "Not verified" beside their name on the invitation, the class preview, the subject and its grades (exact wording with the spec text)
  - a professor who changes their name has to be verified again
  - the seeded professor is verified; the steps are written down; Pest and component tests cover them

### T-JM-173 · Verified professors vouch for a colleague

- State: proposed
- Areas: to be set with its spec (likely professor, backend-api, backend-data with LOCK-data; SPEC.md with LOCK-spec)
- Spec: for later consideration (owner, 2026-12-25). Another way to verify a professor, after T-JM-171's professor code
- Done when: to be specified with the owner: who can vouch, how it is taken back, and what the record shows

### T-JM-174 · Professors confirm a school email

- State: proposed
- Areas: to be set with its spec (likely auth, settings, backend-api, backend-config, backend-data with LOCK-data; SPEC.md with LOCK-spec)
- Spec: for later consideration (owner, 2026-12-25). Another way to verify a professor, after T-JM-171. The app can't send email yet, and the school's students must not share the professors' email domain
- Done when: to be specified with the owner: the email service, the school domains, and what happens to professors verified by code

### T-JM-175 · Follow-ups of the class membership and invitation changes

- State: done in PR #355
- Areas: backend-api (`ClassMembership`, `UpdateClassTaskRequest`, `SaveClassRecordRequest`); professor (the former students' list, the invite form); subjects (`InvitationCard.jsx`); SPEC.md, spec/ (LOCK-spec)
- Spec: Owner approved, 2026-12-26. `spec/roles/professor.md` §3 and §5; F4; `spec/api.md` §3 and §5.6; `spec/data-model.md` §5. After T-JM-171; no migration
- Done when:
  - a task's maximum can go below the official score of a student who left or was removed; that score counts in no grade, and is cleared, with the old one in its history, if they join again
  - "Removed on" stays after Allow to rejoin
  - the invite form says to check each email with the student first, and declining says what is true for every student
  - `spec/api.md` lists the daily limit on wrong professor codes when registering
  - Pest and component tests cover them

### T-JM-177 · Confirm emails, with a code while registering

- State: done in PR #368
- Areas: auth; settings; subjects; simple-view; professor; parent; layout and shared (the "Confirm your email" notice); backend-api; backend-config (`composer.json`, `composer.lock`, `config/`, `AppServiceProvider.php`, `.env.example`); backend-data (a migration and the seeders, LOCK-data); `render.yaml`, `render.qa.yaml`; docs/qa/SETUP.md; AGENTS.md §4 and §5; SPEC.md, spec/ (LOCK-spec)
- Spec: owner approved the design, 2026-12-30. F1, F4, F14, F29; `SPEC.md` §6; `spec/api.md`; `spec/data-model.md` §5; `spec/roles/professor.md` and `parent.md`, through the protocol. New dependency: `resend/resend-php` (approved the same day). It prepares T-JM-174; a forgotten password by email is T-JM-125, right after
- Done when:
  - registering starts with the email and a 6-digit code sent to it; the code can be skipped, and confirmed later
  - until an account's email is confirmed, only what connects it to other people waits: joining a class and class invitations, a parent link code and allowing a parent (students); a new class, inviting, a new class code and the professor code (professors); linking to a student (parents). The API refuses them too
  - an account with a wrong address can correct it by confirming the right one
  - demo and QA accounts count as confirmed; existing classes, links and grades stay as they are
  - without an email key (local computers, CI) nothing changes
  - the setup steps are written down; Pest and component tests cover it; the screens are checked at 375, 768, 1024 and 1440

### T-JM-182 · Emails for the demo and QA accounts go to one real inbox

- State: done in PR #369
- Areas: backend-config (`AppServiceProvider.php`, `config/`, `.env.example`); backend-api (`backend/app/Support/`); `render.yaml`, `render.qa.yaml`; docs/qa/SETUP.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner approved the design, 2026-12-30, for both sites. `SPEC.md` §6, through the protocol. After T-JM-177, before T-JM-125's code: later features that send emails use it without code of their own
- Done when:
  - with `TEST_MAIL_TO` set, an email to a demo account, or on the test site to an `@qa.test` account, goes to that inbox instead, and its subject starts with the account's email
  - without it, those emails aren't sent; every other email goes to its own address
  - in production, demo accounts' emails have a daily limit of their own
  - these accounts still count as confirmed
  - the setup steps are written down; Pest tests cover each case

### T-JM-194 · Parents read grades correctly

- State: done in PR #374
- Areas: parent; help; tooling (`frontend/e2e/`); docs/qa/; docs/BEHAVIOUR_CHECKLIST.md; docs/proposals/; SPEC.md, spec/ (LOCK-spec)
- Spec: owner approved, 2026-12-30 (`docs/proposals/parent-workflow.md` §4, on the task's branch). `spec/roles/parent.md` §3 and §4, through the protocol. No API or database change
- Done when:
  - until the professor releases the grades, a parent sees "Grade so far", and "Final grade" from the release
  - a task with no score says that it counts as 0 where the class counts empty tasks as zero
  - each subject on a student's card opens that subject, and "New scores" lists the official scores first entered in the last 14 days, at most five
  - Help, the QA tasks and the Behaviour Checklist match; component tests cover it; checked at 375, 768, 1024 and 1440

### T-JM-195 · A parent links from one link or QR code

- State: done in PR #390
- Areas: parent; settings; auth; app (the route in `App.jsx`); subjects; dashboard; simple-view; help; `frontend/package.json` (LOCK-deps); tooling (`frontend/e2e/`); docs/qa/; AGENTS.md §4; SPEC.md, spec/ (LOCK-spec)
- Spec: owner approved, 2026-12-30 (`docs/proposals/parent-workflow.md` §5), with the new dependency `qrcode.react`. `spec/roles/parent.md` §2 and §6, F1, F4, F14 and F29, through the protocol. After T-JM-194. No API or database change
- Done when:
  - a student makes a link, shown with a QR code and the code to type; it works once, for 48 hours, as the code does now
  - opening it takes a parent to registration or Log In, then to "Link a student" with the code filled in; no server or log sees the code
  - a parent's request that waits for the student shows above their subjects, in both views, until it is answered
  - the QR package loads only once a link is made; component and end-to-end tests cover it; checked at 375, 768, 1024 and 1440

### T-JM-196 · A weekly email to parents about new scores

- State: done in PR #394
- Areas: parent; settings; auth; app (the route in `App.jsx`); help; backend-api; backend-data (a migration, LOCK-data); backend-config (`backend/docker/start.sh`, `backend/routes/console.php`); docs/qa/; SPEC.md, spec/ (LOCK-spec)
- Spec: owner approved, 2026-12-30 (`docs/proposals/parent-workflow.md` §6). `spec/roles/parent.md` §7 and a new §8, F1, F14, `spec/api.md` §3 and §5.7, `spec/data-model.md` §5 and `SPEC.md` §6 and §8, through the protocol. After T-JM-195, and after T-JM-192, which takes away the notification switches that do nothing: this gives parents one that works
- Done when:
  - the student chooses, while making a link or allowing a request, whether the parent gets the email; nothing is chosen in advance, and links made before start with it off
  - the parent then gets it without doing anything, at most once a week, only when there are new scores, with no name, subject or grade in it
  - the student stops it in Settings, and the parent in Settings or from the email without signing in
  - at most 50 are sent a day, so codes and password links still go out; nothing is sent without an email key
  - Pest and component tests cover each, and one real email is checked on the test site

### T-JM-198 · The class record's chosen cell shows its border

- State: done in PR #378
- Areas: professor (`frontend/src/features/professor/components/RecordGrid.jsx`); tooling (`frontend/e2e/professor.spec.js`)
- Spec: none: `spec/roles/professor.md` §11 already says the chosen cell has a thick border. Found on 2026-12-30: the cell's `outline-none` cancels it. Step 1 of `docs/proposals/class-record-upgrade-plan.md` (owner approved, 2026-12-30)
- Done when: the chosen cell has a 2px border in the primary colour, and an end-to-end test checks it

### T-JM-199 · Task names don't repeat in a term

- State: done in PR #382
- Areas: professor; backend-api (the record's and the class's task requests, `backend/app/Support/`); SPEC.md, spec/ (LOCK-spec)
- Spec: owner decision, 2026-12-30. `docs/proposals/class-record-upgrade.md` §7. Part A of `docs/proposals/class-record-upgrade-spec.md` goes through the protocol first (LOCK-spec). Today the **+** column looks only at its own group, so CO1 can get a second TLA.5
- Done when:
  - the **+** column goes past every number the term uses, in every group
  - a new or renamed task can't take a used name in its term, in the browser and on all three API routes; names that already repeat still save
  - Vitest and Pest read one list of examples, and an end-to-end test covers a refused name

### T-JM-207 · Deleting a task from its right-click menu crashes the class record

- State: done in PR #383
- Areas: professor (`ClassRecord.jsx` and its test)
- Spec: none. Owner decision, 2026-12-30: its own branch, before T-JM-200, whose branch has the same fix
- Done when: a task or session deleted from its heading's right-click menu, then saved, leaves the class record open and working, with a test

### T-JM-208 · A score typed in the class record is kept when another cell is pressed

- State: done in PR #384
- Areas: professor (`ClassRecord.jsx`, `RecordGrid.jsx`, `RecordCellBar.jsx` and the test)
- Spec: none, `spec/roles/professor.md` §11 already says so ("clicking another cell keeps what was typed"). Owner decision, 2026-12-31: its own branch from `main`, then merged into T-JM-200, 201 and 202, whose branches change the same files
- Done when: a score, mark, title, number of items or date typed in a cell or in the field above the sheet is kept when another cell or a + is pressed, or the field is left, and Esc still drops it, with tests

### T-JM-200 · The class record draws only what's in view, with a plainer look

- State: done in PR #395
- Areas: professor; tooling (`frontend/scripts/`, `frontend/e2e/`); `frontend/src/index.css` (tokens); docs/LOAD_PERFORMANCE.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decision, 2026-12-30: our own grid, no grid library. `docs/proposals/class-record-upgrade.md` §3 and §4. Part B of `docs/proposals/class-record-upgrade-spec.md` goes through the protocol first (LOCK-spec). After T-JM-199
- Done when:
  - with 60 students and 60 tasks, and the processor slowed 4 times, half of the arrow and typing keys take at most 50 ms and half of the Enter keys at most 100 ms
  - scores typed 20 ms apart always land in the right cells
  - everything the record does today still works, the Summary sheet has the same look, and a screen reader hears the sheet's full size

### T-JM-201 · One bar over the class record, which can be hidden

- State: done in PR #396
- Areas: professor; tooling (`frontend/e2e/`); SPEC.md, spec/ (LOCK-spec)
- Spec: owner decision, 2026-12-30. `docs/proposals/class-record-upgrade.md` §5. Part C of `docs/proposals/class-record-upgrade-spec.md` goes through the protocol first (LOCK-spec). After T-JM-200
- Done when: the toolbar and the cell bar are one row; one button at one spot hides and shows it, as does Ctrl+Shift+F; Save shows whenever something is unsaved; checked at 375, 768, 1024 and 1440

### T-JM-202 · Fill corner, cut and Find a student in the class record

- State: done in PR #397
- Areas: professor; tooling (`frontend/e2e/`); SPEC.md, spec/ (LOCK-spec)
- Spec: owner approved, 2026-12-30. `docs/proposals/class-record-upgrade.md` §6.1 to §6.4. Part D of `docs/proposals/class-record-upgrade-spec.md` goes through the protocol first (LOCK-spec). After T-JM-201
- Done when: dragging the fill corner repeats the scores down or right; Ctrl+X cuts; Ctrl+F finds a student whose row isn't drawn; dragging past the sheet's edge scrolls it

### T-JM-203 · Column widths in the class record

- State: done in PR #398
- Areas: professor; tooling (`frontend/e2e/`); SPEC.md, spec/ (LOCK-spec)
- Spec: owner approved, 2026-12-30, and may be dropped. `docs/proposals/class-record-upgrade.md` §6.5. Part E of `docs/proposals/class-record-upgrade-spec.md` goes through the protocol first (LOCK-spec). After T-JM-202
- Done when: a task's column and the name column can be made wider or narrower, by dragging and from the menu, and the widths stay in the browser

### T-JM-212 · Alt+Down opens a heading's menu in the class record

- State: done in PR #399
- Areas: professor; tooling (`frontend/e2e/`); SPEC.md, spec/ (LOCK-spec)
- Spec: owner decision, 2026-12-31. The key was meant to do this since T-JM-96, but the arrow keys took it first. `spec/roles/professor.md` §11 (Menus) names it once the owner has approved the text. After T-JM-203, whose branch it starts from
- Done when: Alt+Down on a heading with a menu opens it, on any other cell it moves down as before, and the keyboard shortcuts list it, with tests

### T-JM-213 · One Playwright package for the tests and the screenshots

- State: done in PR #385
- Areas: tooling (`frontend/scripts/screenshots.mjs`); `frontend/package.json`, `frontend/package-lock.json` (LOCK-deps)
- Spec: none, no user-facing change. Owner decision, 2026-12-31. `playwright` 1.66.1 and `@playwright/test` 1.65.0 each want their own browser, so `npm run screenshots` can't start where only the tests' is installed
- Done when: the screenshots script uses `@playwright/test`, `playwright` is no longer in `package.json`, and both the script and the end-to-end tests start with the one browser

### T-JM-204 · Docs and QA tasks after the class record upgrade

- State: done in PR #403
- Areas: docs/ (`BEHAVIOUR_CHECKLIST.md`, `qa/`, `defense/`, `proposals/README.md`)
- Spec: none. `docs/proposals/class-record-upgrade-plan.md`, Task 7. After T-JM-202, and after T-JM-203 if it is built
- Done when: every step that names the class record's toolbar, cell bar or View menu says where that is now, and the QA files pass their own tests

### T-JM-209 · Grades finalized every term: the database and the API

- State: done in PR #400
- Areas: backend-data (migrations, `SchoolClass.php`, `GradeStatusChange.php`, `ScoreQuestion.php`, `Enrolment.php`, a new `ClassTermGrade.php`; LOCK-data); backend-api; `backend/app/Support/GradeStatus.php` and `StudentEdits.php`; docs/proposals/; SPEC.md, spec/ (LOCK-spec)
- Spec: owner approved, 2026-12-31. `docs/proposals/term-finalizing.md` §2, §6, §7 and §9; steps in `docs/proposals/term-finalizing-plan.md`, Tasks 1 to 4 (all come in with this task). `spec/data-model.md` §5 and `spec/api.md` go through the protocol first (LOCK-spec). The first of T-JM-209 to T-JM-211, stacked and merged in order. After T-JM-188, 189, 190, 191, 192, 193, 195, 200, 201, 202, 207 and 208. It also waits for T-JM-128 and T-JM-196, unless the school's answer comes later than those merges: then this goes first and uses the locks first (owner decision, 2026-12-31)
- Done when:
  - each term of a class has its own status, and the API releases, finalizes and reopens one term without moving the others
  - the API refuses every change to a finalized term's tasks, scores, sessions and marks, from the professor and the student, and accepts the same change in an open term
  - the rule and the grading periods can't change once a term is finalized
  - classes released or finalized before keep their status and dates in every term, and no screen changes
  - Pest covers each; lint, format check, build, tests, `vendor/bin/pint --test`, `vendor/bin/pest` and the end-to-end tests pass

### T-JM-210 · Grades finalized every term: the student's and the parent's screens

- State: done in PR #401
- Areas: dashboard; subjects; subject-detail; term-records; sandbox; history; Simple view (`frontend/src/features/simple-view/`, `frontend/src/pages/student/simple/`); parent; shared (`frontend/src/lib/`, `useLatestTerm.js`, `TermNavigation.jsx`, the fake API in `frontend/src/test/`); backend-data (a migration, LOCK-data); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner approved, 2026-12-31. `docs/proposals/term-finalizing.md` §4, §5 and §9; steps in `docs/proposals/term-finalizing-plan.md`, Tasks 5 to 8. `spec/features.md`, `spec/grading-rules.md` §4 and `spec/roles/parent.md` go through the protocol first (LOCK-spec). After T-JM-209
- Done when:
  - a released or finalized term counts official scores only, on every screen; the other terms work as before
  - Subject Detail shows each term's status, and the grade review compares that term's grades
  - the sandbox closes one term at a time, and the course goal counts a released term as done
  - the parent sees "Under review" or "Finalized" on each term's grade
  - a class with one period reads as before; every touched screen is checked at 375, 768, 1024 and 1440; lint, format check, build, tests, `vendor/bin/pint --test`, `vendor/bin/pest` and the end-to-end tests pass

### T-JM-211 · Grades finalized every term: the professor's screens

- State: done in PR #402
- Areas: professor; services (`classes.js`, `apiErrors.js`); shared (`frontend/src/lib/questions.js`); help; the changelog (`CHANGELOG.md`, README.md, `frontend/src/features/changelog/`, the version in `frontend/package.json`); backend-api (the old routes go); `backend/app/Support/GradeStatus.php` and `Qa/Checkpoints.php`; docs/qa/; docs/BEHAVIOUR_CHECKLIST.md; AGENTS.md (test counts); tooling (`frontend/e2e/`); SPEC.md, spec/ (LOCK-spec)
- Spec: owner approved, 2026-12-31. `docs/proposals/term-finalizing.md` §3 and §10; steps in `docs/proposals/term-finalizing-plan.md`, Tasks 9 to 11. `spec/roles/professor.md` and `spec/features.md` F30 go through the protocol first (LOCK-spec). After T-JM-210, whose API is live first: merging this turns the feature on. T-1 with T-2 comes after it
- Done when:
  - a professor releases, finalizes and reopens each term from the Final grades tab, and the final grade is final once every term is
  - a finalized term's sheet in the class record is read-only and the others aren't; a save refused for a finalized term loses nothing that was typed
  - QA-55 to QA-57, Help, the changelog and the end-to-end tests follow
  - a class with one period reads as before; every touched screen is checked at 375, 768, 1024 and 1440; lint, format check, build, tests, `vendor/bin/pint --test`, `vendor/bin/pest` and the end-to-end tests pass

### T-JM-219 · Small fixes on the professor's class page

- State: done in PR #411
- Areas: professor (`frontend/src/pages/professor/ProfessorClassDetail.jsx`, `frontend/src/features/professor/components/QuestionsCard.jsx` and their tests); docs/BEHAVIOUR_CHECKLIST.md; `spec/roles/professor.md` (LOCK-spec)
- Spec: owner decision, 2027-01-01. Found in T-JM-202 and T-JM-211. `spec/roles/professor.md` §11's sentence about Enter in a new task's Number of items cell is corrected through the protocol; the app's Enter doesn't change
- Done when:
  - the class page's open tab can be read while the mouse is over it (today white text on a light background), with WCAG AA contrast
  - in a class with one grading period, a question about a task in a term the class doesn't show names that task's own term, not "Whole course"
  - §11 says what Enter does in a new task's Number of items cell when nothing was typed in it; tests cover the label

### T-JM-224 · Make a grading rule from a class record file

- State: done in PR #422
- Areas: grade-rules; shared (a new `frontend/src/lib/spreadsheet/`, test files in `frontend/src/test/files/`); `frontend/src/features/help/questions.js`; tooling (`frontend/e2e/professor.spec.js`); AGENTS.md §5; docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decisions, 2026-12-31 and 2027-01-02. `spec/roles/professor.md` §4 and §12, F10, F20, `spec/grading-rules.md` §4, SPEC.md §2; the wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 4. After T-JM-222. No dependency: the browser opens the file with our own code. Never a real student's data in the repository
- Done when:
  - a professor chooses a file on Grade Rules, and the rule editor opens with its criteria, weights, base, rounding and tables, not saved, saying whether it gives the same grades as the file
  - both made-up layouts give the right rule from Excel and from Google Sheets, and every unreadable file has its message
  - of 200 random other layouts, each is read right or says what it isn't sure of; none is read wrong in silence
  - the owner tried it with their own files
  - tests cover each case; checked at 375, 768, 1024 and 1440 and by keyboard; lint, format check, build, tests and the end-to-end tests pass

### T-JM-230 · Show where things are in a class record file

- State: done in PR #423
- Areas: grade-rules; a new `frontend/src/features/class-file/`; tooling (`frontend/e2e/professor.spec.js`); AGENTS.md §5; docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decision, 2027-01-02: a professor's file may have any layout. `spec/roles/professor.md` §12; the wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 5. After T-JM-224, before T-JM-225
- Done when:
  - when the app can't tell where the names, scores, highest scores or grade are, it shows the sheet and asks, one thing at a time, and the rule or import goes on from the answers
  - the professor can open it at any time before the last step, and what they show wins
  - tests cover each case; checked at 375, 768, 1024 and 1440 and by keyboard; lint, format check, build, tests and the end-to-end tests pass

### T-JM-225 · Import tasks and scores from a class record file

- State: done in PR #424
- Areas: professor; `frontend/src/features/help/questions.js`; tooling (`frontend/e2e/professor.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; docs/LOAD_PERFORMANCE.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decisions, 2026-12-31 and 2027-01-02. `spec/roles/professor.md` §11, §12, SPEC.md §2; the wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 6. After T-JM-223 and T-JM-230. The API doesn't change
- Done when:
  - a file's tasks and scores arrive in the class record as unsaved changes, in one Undo step, after a preview and a check of the file's own grades
  - every difference from the class waits in a queue that says how many are left, with nothing chosen in advance
  - every score in the test files lands on its own student and task, also with the students reordered and a column added in the middle; a finalized term takes nothing
  - tests cover each case; checked at 375, 768, 1024 and 1440, by keyboard and with a screen reader; lint, format check, build, tests and the end-to-end tests pass

### T-JM-226 · Make the class's rule during an import

- State: done in PR #425
- Areas: professor; grade-rules; tooling (`frontend/e2e/professor.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decision, 2027-01-02. `spec/roles/professor.md` §12; the wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 7. After T-JM-225
- Done when:
  - when the class's rule doesn't fit the file, the professor makes one from it, chooses to use it, and the import goes on without choosing the file again
  - a class with a finalized term says why it can't; the file is never stored, and another account never sees it
  - tests cover each case; checked at 375, 768, 1024 and 1440; lint, format check, build, tests and the end-to-end tests pass

### T-JM-227 · Download the class record as an Excel file

- State: done in PR #426
- Areas: professor; shared (`frontend/src/lib/spreadsheet/`); `frontend/src/features/help/questions.js`; tooling (`frontend/e2e/professor.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decisions, 2026-12-31 and 2027-01-02. `spec/roles/professor.md` §11, §12, F20, SPEC.md §2; the wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 8. After T-3 and T-JM-225
- Done when:
  - a professor downloads one term or the whole class, and the grades in the file are formulas that give the app's grades for every kind of rule
  - the owner opened the files in Excel and Google Sheets before the merge: no repair message, and a changed score changes the grade
  - importing the file back changes nothing
  - tests cover each case; checked at 375, 768, 1024 and 1440; lint, format check, build, tests and the end-to-end tests pass

### T-JM-228 · Import attendance from a class record file

- State: done in PR #427
- Areas: professor; `frontend/src/features/help/questions.js`; tooling (`frontend/e2e/professor.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decisions, 2026-12-31 and 2027-01-02. `spec/roles/professor.md` §10, §12, F20, SPEC.md §2; the wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 9. After T-JM-225 and T-JM-227. The API doesn't change
- Done when:
  - the dates and marks of a file arrive with its scores, an empty cell counts as Present on a date with marks, and a mark that differs from the saved one waits in the queue
  - each student's absences equal the file's own
  - tests cover each case; checked at 375, 768, 1024 and 1440; lint, format check, build, tests and the end-to-end tests pass

## accessibility

Built in the React app; it doesn't wait for the back end (`docs/archive/ACCESSIBILITY_PLAN.md`). The
owner makes its decisions during implementation.

### T-JM-12 · Accessibility audit

- State: done in PR #144
- Areas: docs/
- Spec: docs/archive/ACCESSIBILITY_PLAN.md §4
- Done when: a WCAG 2.2 AA review of all 14 screens is written up in `docs/`, with a proposed fix for each finding. It also checks whether focus moves to the new page and the scroll position resets after navigating (the declarative router has no `ScrollRestoration`), and whether form fields set `autocomplete` (`email`, `current-password`, `new-password`; WCAG 2.2 SC 1.3.5)

### T-JM-13 · Accessibility and reading preferences (F21)

- State: done in PR #219
- Areas: settings, frontend/src/index.css (rule file), frontend/index.html (coordinate with T-16); frontend/src/app/main.jsx, layout and sandbox (owner decisions, 2026-12-01: applying the saved choice before the first screen, and the Easier reading cut-off fixes); backend-data and backend-api (`profiles.display_preferences`, LOCK-data)
- Spec: docs/archive/ACCESSIBILITY_PLAN.md; F21 in `spec/features.md` through the protocol. The options include dark mode (the Week 1 meeting; CP3, 2026-11-29), which adds a second theme (`AGENTS.md` §7)
- Done when: to be specified with the owner, one option at a time

### T-JM-22 · A title for every page

- State: todo
- Areas: frontend/src/pages/; coordinate with T-16 (the page title is branding, AGENTS.md §3)
- Spec: WCAG 2.2 SC 2.4.2 Page Titled (Level A); React's `<title>` docs (react.dev/reference/react-dom/components/title). Every screen today is titled "CompuGrade"
- Done when: each page renders its own `<title>` (for example "Grade Rules · CompuGrade"), with only one `<title>` rendered at once, in a pattern agreed with the owner and T-16; a test checks the titles

### T-JM-30 · A visible focus ring everywhere

- State: done in PRs #167 and #168
- Areas: shared (frontend/src/index.css, rule file; `frontend/src/components/GradeGauge.jsx`, owner decision, 2026-11-30), frontend/src/components/ui/, history (frontend/src/components/history-chart/), grade-rules
- Spec: docs/ACCESSIBILITY_AUDIT.md AX1, AX2, AX3, AX11 (T-JM-12); WCAG 2.2 SC 1.4.11, 2.4.7, 4.1.2. Owner request, 2026-11-29. The ring colour is `--primary` (`#406093`; owner decision, CP3, 2026-11-29). The token change goes in its own small PR first
- Done when: the `--ring` and `--sidebar-ring` tokens are `--primary` (`#406093`), opaque, with at least 3:1 against the card, the page background and the sidebar (6.34:1, 5.89:1 and 5.74:1), and the shadcn components use them at full strength; a focused input keeps a visible border; tab panels (`TabsContent`) show the ring when focused; the history charts have no silent tab stop (the accessibility layer off with `role="img"` on the wrapper, or kept with a visible ring if the arrow keys show the tooltip); the rule pie chart has no tab stop (`rootTabIndex={-1}`); every screen checked by keyboard at 375, 768, 1024 and 1440

### T-JM-31 · Focus and scroll after changing page

- State: done in PR #174
- Areas: frontend/src/app/ (App.jsx is a rule file), frontend/src/pages/, layout
- Spec: docs/ACCESSIBILITY_AUDIT.md AX5 (T-JM-12); WCAG 2.2 SC 2.4.3. Owner request, 2026-11-29. The audit's AX4 (page titles) is T-JM-22
- Done when: after a route change the page scrolls to the top, unless `?task=` asks for a task, and focus moves to the page's `h1` (`tabIndex={-1}`) so a screen reader reads it out; one small component in `frontend/src/app/` does it; a test covers the scroll, the `?task=` case and the focus; every screen checked at 375, 768, 1024 and 1440

### T-JM-32 · Form purposes and linked score errors

- State: done in PR #169
- Areas: settings, term-records, sandbox
- Spec: docs/ACCESSIBILITY_AUDIT.md AX6, AX15 (T-JM-12); WCAG 2.2 SC 1.3.5, 1.3.1. Owner request, 2026-11-29
- Done when: Settings' Account fields set `autocomplete="name"`, `"email"` and `"username"` (Student ID, program and year level stay as they are); a wrong score box in Current Term Records and in the sandbox points to its message with `aria-describedby`, as Add subject does; tests cover both

### T-JM-33 · Layout fixes: reflow, sticky header and touch targets

- State: done in PRs #170 and #171
- Areas: term-records, layout, auth, grade-rules, settings, shared (frontend/src/index.css, rule file, for a header-height token)
- Spec: docs/ACCESSIBILITY_AUDIT.md AX7, AX9, AX10 (T-JM-12); WCAG 2.2 SC 1.4.10, 2.4.11, 2.5.8; `AGENTS.md` §7 (44px targets). Owner request, 2026-11-29
- Done when: Subject Detail doesn't scroll sideways at 320 pixels (the breakdown button's label wraps); a focused item is never scrolled under the sticky header on phones (`scroll-padding-top` from a header-height token); "Show password", "Add a criterion", a criterion's percentage box and the Notifications switches reach 44 pixels on phone and tablet with the `tap:` sizes; every screen touched checked at 320, 375, 768, 1024 and 1440

### T-JM-34 · Headings and small text

- State: done in PR #172
- Areas: layout, settings, sandbox, subjects, term-records, auth; also dashboard, subject-detail, history and shared (`frontend/src/components/GradeGauge.jsx`), for the separators and AX12's "Prelim expected" and "target reached" (owner decision, 2026-11-30)
- Spec: docs/ACCESSIBILITY_AUDIT.md AX8, AX12, AX13, AX14 (T-JM-12); WCAG 2.2 SC 1.3.1, 1.4.3; `AGENTS.md` §7 (the `caption` role). Owner request, 2026-11-29
- Done when: each signed-in page has one `h1`, its own title (the header's greeting becomes a `p` with the same look); Settings' row titles are `h3`; the sandbox's step numbers aren't read into their headings; the decorative "•" and "·" separators are `aria-hidden`; the text the audit lists in AX12 uses `type-small` instead of `caption`; the Account Actions description meets 4.5:1; every screen touched checked at 375, 768, 1024 and 1440

### T-JM-82 · 44px touch targets in Settings' tabs and the rule editor's tags

- State: done in PR #329
- Areas: settings (the section tabs in `frontend/src/pages/settings/GlobalSettings.jsx`); grade-rules (the tag checkboxes in the rule editor)
- Spec: `AGENTS.md` §7 (touch targets at least 44px on phone and tablet); WCAG 2.2 SC 2.5.8. Found in the role workflow's browser checks (T-JM-62, T-JM-63; 2026-12-02): Settings' line tabs are 39px tall on phones, and the tag checkboxes' touch area is 40 by 32 below 1024px. No spec change. Measured again on 2027-01-02 (T-JM-238): the redesign made the tabs 44 pixels tall, and the tags' labels, which are their targets, already were
- Done when: Settings' section tabs and the rule editor's tag checkboxes (with their labels as the target) are at least 44 pixels tall on phone and tablet with the `tap:` sizes, as the professor's class page tabs already are; their look on desktop is unchanged; every screen touched checked at 375, 768, 1024 and 1440 with Easier reading off and on

### T-JM-238 · A new accessibility audit of today's screens

- State: done in PR #430
- Areas: docs/ACCESSIBILITY_AUDIT.md
- Spec: none. CC013.23 deliverables, FE 8 and T 5 (Week 9). `docs/proposals/role-guide.md` §4, C1. Read-only: a problem found becomes a task of its own, with T-JM-22 (page titles) and T-JM-82 (touch targets)
- Done when: every screen of each role, Simple view included, was checked against WCAG 2.2 AA at 375, 768, 1024 and 1440 pixels and by keyboard; each finding has its criterion, screen, evidence and severity; the findings of 2026-11-28 say what fixed them

### T-JM-239 · The class record at 200% zoom and on a phone

- State: todo
- Areas: professor (`RecordHeadings.jsx`, `SummarySheet.jsx`, `RecordGrid.jsx`, `ClassRecord.jsx` and their tests in `frontend/src/features/professor/`); tooling (`frontend/e2e/professor.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: docs/ACCESSIBILITY_AUDIT.md AX16 (High), AX22 (T-JM-238); WCAG 2.2 SC 1.4.4, 2.4.11. Owner request, 2027-01-02. `spec/roles/professor.md` §11 says the header rows stay in view and only the sheet scrolls, so the new rule for a short sheet goes through the protocol first (LOCK-spec). With three rows of groups (CS301) the frozen rows fill the sheet: no student shows at 200% zoom on a 1366 by 650 window, or beside the chosen cell on a phone out of full screen
- Done when: in CS301 at 200% zoom on a 1366 by 650 window, and at 375 by 700 out of full screen, at least two students show under the headings and the chosen cell is never covered; at 400% every student can still be scrolled to; the Summary sheet does the same; a sheet tall enough for its headings looks and scrolls as today; the sheet tells a screen reader that F6 leaves it (`aria-describedby`); an end-to-end test covers the 200% case; checked at 375, 768, 1024 and 1440, in and out of full screen

### T-JM-240 · Focus stays after an action

- State: todo
- Areas: grade-rules (`RuleCard.jsx`, `frontend/src/pages/student/GradeRules.jsx`, `RuleDetailPage.jsx`); professor (`JoinCodeCard.jsx`, `frontend/src/pages/professor/ProfessorClassDetail.jsx`); settings (`ParentLinkCode.jsx`, `SecuritySection.jsx`); their tests; tooling (`frontend/e2e/`)
- Spec: docs/ACCESSIBILITY_AUDIT.md AX17 (T-JM-238); WCAG 2.2 SC 2.4.3. Owner request, 2027-01-02. No spec change. Focus drops to the page body after Duplicate, New code, Create a link, Settings' Password and Login Activity, and opening the Class record tab. Duplicate also shows "This rule isn't available" for a moment, because the copy's page looks for it in the old list of rules (`RuleDetailPage.jsx:103`). Base UI's Button has `focusableWhenDisabled`
- Done when: after New code and Create a link, focus is still on the button; Password and Login Activity move it to the heading of what opened; opening the class record moves it to the sheet; Duplicate never shows "This rule isn't available" for the copy, and focus goes to the copy's heading; a button that is saving still can't be pressed twice; tests cover each one

### T-JM-241 · Focus and current items in Windows high contrast

- State: todo
- Areas: shared (`frontend/src/index.css`, rule file); layout (`Sidebar.jsx`); grade-rules (the Bar, Pie or Table choice and the rule's bar)
- Spec: docs/ACCESSIBILITY_AUDIT.md AX18 (T-JM-238); WCAG 2.2 SC 2.4.7. Owner request, 2027-01-02. No spec change. The focus ring is a shadow, which high contrast removes. The audit tried one rule on six screens and every stop then showed focus: inside `@media (forced-colors: active)`, a 2-pixel `Highlight` outline on `:focus-visible`. Swapping `outline-none` for `outline-hidden` doesn't fix it
- Done when: in forced colours every control of every role's main screens shows a clear outline when focused; the sidebar's current page and the chosen Bar, Pie or Table can be told apart without colour; a rule's bar keeps its colours; nothing changes in normal colours; checked in Chromium's forced colours at 375 and 1440, and once by hand in a Windows contrast theme

### T-JM-242 · Names, headings, one colour and two messages

- State: todo
- Areas: layout (`Sidebar.jsx`); subject-detail (`SubjectDetail.jsx`, `useSubjectDetail.js`, `CelebrationDialog.jsx`); subjects (`EnrolledSubjectsTable.jsx`); auth (`LoginRegister.jsx`); professor (`OfficialGrades.jsx`, `RecordHeadings.jsx`, `frontend/src/pages/professor/ProfessorClassDetail.jsx`); settings (`useStatusWrites.js`); their tests; SPEC.md, spec/ (LOCK-spec)
- Spec: docs/ACCESSIBILITY_AUDIT.md AX19, AX20, AX21, AX23 (T-JM-238); WCAG 2.2 SC 1.4.3, 4.1.2, 2.2.1. Owner request, 2027-01-02. `spec/grading-rules.md` §4 says the celebration runs for 6 seconds, so keeping its message open goes through the protocol first (LOCK-spec). After T-JM-239, which also changes `RecordHeadings.jsx`
- Done when: the "Final" label of a failing grade on the roster meets 4.5:1; the sidebar is a landmark with its name, and the logo and Subject Detail's grades have names a screen reader reads; the sign-in, register and reset screens under 768 pixels and the class record in full screen have one level-one heading; no table heading is empty; the celebration's message and Settings' status messages stay until the user closes them or does something else; the look doesn't change apart from the one colour; axe finds none of these any more at 375, 768, 1024 and 1440

## shared

### T-14 · Gauge enhancements

- State: proposed
- Areas: shared (frontend/src/components/GradeGauge.jsx), subject-detail, sandbox
- Spec: F17; SPEC.md §2 (details to be decided)
- Done when: to be specified with the owner

### T-15 · Supportive mascot in empty states and predictions

- State: proposed
- Areas: shared, sandbox
- Spec: F19 [PLANNED]; SPEC.md §7
- Done when: to be specified in SPEC.md

### T-16 · Branding: logo, product name, favicon and page title

- State: todo
- Areas: shared (frontend/src/components/BrandMark.jsx), layout, auth, frontend/src/index.css brand classes, frontend/index.html, frontend/public/
- Spec: SPEC.md §2 (Branding); AUDIT §9
- Done when: the branding notes in docs/AUDIT.md §9 are resolved. Touches several areas: coordinate before claiming

### T-21 · Error-handling review

- State: done in PR #124
- Areas: shared (frontend/src/services/, frontend/src/hooks/, frontend/src/lib/), all screens
- Spec: owner request, 2026-11-13. The clean-up kept error handling as it was (feature freeze)
- Done when: a read-only review in `docs/` lists every place an error can happen (reading, parsing and saving `localStorage`, bad or old stored data, failed saves, invalid input that slips through, exceptions while rendering), what the student sees today, and a proposed fix for each. The fixes become separate tasks, each approved by the owner, because they change behaviour

### T-24 · Recover from unreadable stored data

- State: dropped: it only fixes `localStorage`; the back end starts with fresh data and there are no real users (owner decision, 2026-11-28)
- Areas: shared (frontend/src/services/db.js), auth
- Spec: docs/archive/ERROR_HANDLING_REVIEW.md E1, E2, E3 (T-21); AUDIT §12. Changes what the student sees (F1, F15 in `SPEC.md`) and stored data (a backup key), so it needs LOCK-data and `SPEC.md` §5 through its protocol
- Done when: stored data that can't be used is copied to a backup key and the student sees a recovery screen with "Start again with fresh data" (after a confirmation) instead of the login page; upgraded data is still returned when its write-back fails; blocked storage gets its own message on the login page. Wording agreed with the owner

### T-25 · App-wide error boundary

- State: done in PR #162
- Areas: frontend/src/app/ (in no area today; `App.jsx` is a rule file, TEAM_WORKFLOW.md §5), shared (a new component)
- Spec: docs/archive/ERROR_HANDLING_REVIEW.md E6 (T-21); AUDIT §12. Its wording goes in `SPEC.md` through its protocol
- Done when: an exception while a screen renders shows "Something went wrong" and "This screen ran into a problem. Reload the page, or go back to the Dashboard.", with the buttons "Reload" and "Go to the Dashboard" (wording approved at CP3, 2026-11-29), instead of a blank page, and the error is logged to the console

### T-28 · Plain-language save errors

- State: dropped: the API's error messages (`spec/api.md` §4, T-JM-6) replace the save errors it fixes (owner decision, CP3, 2026-11-29)
- Areas: shared (the helper) first, then layout, sandbox, subject-detail, term-records, subjects, grade-rules
- Spec: docs/archive/ERROR_HANDLING_REVIEW.md E11–E14 (T-21); AUDIT §12. Wording goes in `SPEC.md` through its protocol. It touches six areas: one small shared PR for the helper, then one PR per area
- Done when: one helper in `frontend/src/services/` turns a save error into plain words and logs the details, and every save message uses it; Remove subject shows its error in the dialog; the sandbox and the Subject Detail target say so when the data can't be read; Current Term Records no longer says "sandbox changes"

### T-29 · Other tabs stay in sync

- State: dropped: it only fixes `localStorage`; the back end starts with fresh data and there are no real users (owner decision, 2026-11-28)
- Areas: shared (frontend/src/hooks/useDb.js)
- Spec: docs/archive/ERROR_HANDLING_REVIEW.md E10 (T-21); AUDIT §12
- Done when: `useDb` also re-reads on the browser's `storage` event for `compugrade_db`, with a test

### T-JM-18 · Lazy-load the pages

- State: done in PR #173
- Areas: frontend/src/app/ (in no area today; `App.jsx` is a rule file, TEAM_WORKFLOW.md §5)
- Spec: React's `lazy` docs (react.dev/reference/react/lazy). After T-JM-14 and T-25. The build today is one 1.1 MB JavaScript file (331 kB gzipped), and the login page downloads Recharts and every screen
- Done when: each page in `App.jsx` loads with `React.lazy` (named exports kept through `.then((m) => ({ default: m.X }))`) behind a `<Suspense>` fallback; a chunk that fails to load (for example after a new deploy) reaches T-25's error boundary with "Reload"; the login page no longer downloads Recharts; the build has no chunk over 500 kB; the size before and after is in the PR

### T-JM-19 · Smaller fonts that show text while loading

- State: done in PR #175
- Areas: frontend/src/assets/, frontend/src/index.css (rule file)
- Spec: AGENTS.md §7 (Khand and General Sans only). After T-JM-14. Khand is a 347 kB TTF and General Sans Regular a 46 kB OTF; no `@font-face` sets `font-display`
- Done when: every font file is WOFF2 (from the font's own source where it ships one, or converted where its licence allows; the conversion tool is not added to `frontend/package.json`); every `@font-face` sets `font-display: swap`; the fonts look the same at all four widths; the sizes before and after are in the PR

### T-JM-50 · Load the history chart after the page's text

- State: done in PR #180
- Areas: history (frontend/src/features/history/, frontend/src/components/history-chart/), docs/
- Spec: docs/LOAD_PERFORMANCE.md §4 (T-JM-25): the Dashboard's and Subject Detail's text waits for Recharts. Owner request, 2026-11-30
- Done when: the Dashboard's and Subject Detail's text no longer waits for Recharts: the history plots load on their own, with a placeholder of the same height so nothing moves; tests pass; Lighthouse shows a lower phone LCP with CLS still under 0.1; every screen touched checked at 375, 768, 1024 and 1440

### T-JM-20 · Empty states on every screen

- State: done in PRs #178, #179, #181 to #189
- Areas: shared (one pattern) first, then each screen's area, one PR per area
- Spec: SPEC.md §7 (UX principles); NN/g "Empty states in complex applications". Wording goes in `SPEC.md` through its protocol. Becomes urgent with the back end: a newly registered API account starts with no data on every screen
- Done when: every list and screen is checked for three cases (never had data, no results, failed to load), against the full NN/g article; each one says what's happening and offers the next step, using shadcn's `Empty`; a new account with no data is usable on every screen; the findings and the wording are agreed with the owner before the per-area PRs

### T-JM-21 · A "Not found" page

- State: done in PR #190
- Areas: frontend/src/app/ (`App.jsx` is a rule file), frontend/src/pages/
- Spec: docs/archive/LARAVEL_PLAN.md §7 (the 404 case). Its wording goes in `SPEC.md` through its protocol. Today unknown URLs quietly redirect to `/` (`App.jsx`, the `path="*"` route)
- Done when: an unknown URL shows a "Not found" page with a way back (the Dashboard when signed in, the login page otherwise), and the same page is used when the API answers 404 for a record

### T-JM-36 · Chat for every role

- State: todo
- Areas: set by its spec (a new feature folder, backend-api, backend-data)
- Spec: M5 (CP3, 2026-11-29; `docs/proposals/README.md`); `docs/proposals/meeting-week1.md`. Not in `SPEC.md` yet: its spec comes first, through the protocol. After the role workspaces it connects (T-JM-9 to T-JM-11) and the privacy review (T-JM-27)
- Done when: students, professors and parents can message each other as the approved spec describes, including a professor's comments and follow-ups on a grade; who may message whom follows `SPEC.md` §6

### T-JM-37 · Complaints and tickets for disputed scores

- State: todo
- Areas: set by its spec (a new feature folder, layout, backend-api, backend-data)
- Spec: M5, M1, P5 (CP3, 2026-11-29; `docs/proposals/README.md`). Not in `SPEC.md` yet: its spec comes first, through the protocol. After T-JM-9. Photos go in the database like the profile photo; if tickets need larger or many files, they go to S3-compatible object storage through Laravel's `s3` disk (a new package and account, the owner's approval; not Google Drive, owner decision, CP3, 2026-11-29)
- Done when: (narrowed by the owner, 2027-01-01: only what questions about a score, F28 and T-JM-123, don't already cover, to be agreed in its spec) a student can raise a ticket on a score whose official value differs from their own entry, optionally with a photo from their device (resized and capped like the profile photo, D3) and pointing to the score's change history (P5); the class's professor answers it; tickets are reached from the sidebar; as the approved spec describes

### T-JM-38 · Report a problem

- State: todo
- Areas: set by its spec (layout, backend-api, backend-data)
- Spec: M5 (CP3, 2026-11-29; `docs/proposals/README.md`). Not in `SPEC.md` yet: its spec comes first, through the protocol
- Done when: any signed-in user can send a problem report (what happened, and on which page) to the CompUGrade team (the project owner and the developers; owner decision, 2026-12-23, since the administrator role goes) from a "Report a problem" button; its spec says how the team reads the reports, for example with a server command, as `qa:report` does; QA bug reports move to it (T-JM-47)

### T-JM-40 · First-time tutorial and Help button

- State: proposed
- Areas: shared, layout
- Spec: M9 (CP3, 2026-11-29; `docs/proposals/README.md`)
- Done when: to be specified with the owner: a new user gets a short guided tour with Continue and Skip, anyone can skip it, and a Help button opens it again at any time

### T-JM-41 · An interface for each school level

- State: proposed
- Areas: set by its spec
- Spec: M12 (CP3, 2026-11-29; `docs/proposals/README.md`); `SPEC.md` §1 (secondary audiences). After T-JM-35
- Done when: to be specified with the owner after T-JM-35's research: a simpler, more visual interface for younger students, and the current one for college

### T-JM-42 · Installable app with offline use (PWA)

- State: proposed
- Areas: tooling (`frontend/vite.config.js`), shared (`frontend/src/services/`), `frontend/public/`
- Spec: M16, M1 (CP3, 2026-11-29; `docs/proposals/README.md`). After T-JM-6. A PWA plugin is a new dependency (the owner's approval, LOCK-deps); saves made offline need rules for conflicts (`spec/api.md`, 409); grades kept on a shared device are a question for T-JM-27
- Done when: to be specified with the owner: the app can be installed, opens offline with the data it last loaded, and sends the saves made offline when the connection is back; keeping evidence photos on the device (M1) can come with it

### T-JM-43 · Research: related systems for migration and integration

- State: proposed
- Areas: docs/proposals/
- Spec: M16 (CP3, 2026-11-29; `docs/proposals/README.md`); `SPEC.md` §8 (integrations). Research only
- Done when: a write-up in `docs/proposals/` compares Google Classroom, Blackboard, Google Chat, Microsoft Teams and the other systems schools use: what each does that CompUGrade overlaps, how their users can move to CompUGrade without trouble (familiar names and steps, importing their data), and which offer an integration (an API, import and export formats), with a recommendation for each

### T-JM-94 · Share the class record's pass summary with the sign-in hero

- State: done in PR #274 (with T-12, owner decision, 2026-12-03)
- Areas: shared (a new file in `frontend/src/lib/` and its test); professor (`frontend/src/features/professor/lib/record.js` and its test); auth (`frontend/src/features/auth/lib/tryIt.js` and its test)
- Spec: owner decision, 2026-12-03 (follow-up to T-12). The try-it hero's professor side (F1) repeats `getPassSummary` from the class record (`spec/roles/professor.md` §5), because one feature can't import another (`AGENTS.md` §5). A refactor: no behaviour or spec change
- Done when: the count of who passed and failed a term, and the pass rate, live in one function in `frontend/src/lib/` with its tests; the class record's footer rows and the try-it hero's footer rows both call it; `getProfessorFooter` is gone; the class record's and the hero's tests pass unchanged

### T-JM-127 · Stay inside the request limit when saving many times in a row

- State: done in PR #311
- Areas: shared (`frontend/src/services/`, `frontend/src/hooks/`); professor (the Final grades tab); backend-api only if the limit itself changes
- Spec: `spec/api.md` §3 (60 requests a minute per user) and §6 (reads are shared and reused); a change to either goes through the protocol first. Owner request, 2026-12-24. After T-JM-124, which found it: every save makes each open screen read all its data again. On the Final grades tab, acknowledging one question costs 7 requests (the save and 6 reads), so about 9 in a minute reach the limit. The next reads are then refused, and the page keeps its old data without saying so
- Done when:
  - a professor can acknowledge 20 questions within a minute without a refused request
  - after any save, every open screen that shows the changed data still updates, as it does now
  - when a screen can't refresh, it keeps its data, says it may be out of date and offers Try again
  - tests cover the number of requests a save makes, the screens it updates and the failed refresh

### T-JM-144 · Saving from two tabs at once

- State: done in PR #327
- Areas: backend-api; professor (the questions card); subjects (the grade review); shared (`frontend/src/services/auth.js`, `frontend/src/lib/review.js`)
- Spec: owner request, 2026-12-24, after the code review of PRs #294 to #307. `docs/proposals/two-tab-fixes-spec.md` changes 1 to 3 (`spec/api.md` §5.6, §5.10, §6), through the protocol. Into `main`, after PR #311
- Done when:
  - every save is checked against the records as they are at that moment, so a finalized class can't change from an old tab, and a refused save says why instead of answering 500
  - a second reply to a question is refused and shows the first one; a student typing their own score no longer stops the professor's save
  - a tab follows when another tab signs in with another account
  - the grade review says so when the student entered no scores of their own

### T-JM-146 · Attendance changed in two tabs warns before it's replaced

- State: done in PR #415
- Areas: backend-api (`backend/app/Http/Controllers/Professor/AttendanceController.php`, the class record's save); professor (the class record's attendance); the files the change needs in `frontend/src/services/`, `frontend/src/test/`, `frontend/src/pages/student/simple/`, `frontend/src/features/simple-view/` and `frontend/e2e/`; docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec) (owner, 2027-01-01)
- Spec: owner request, 2026-12-24. `spec/roles/professor.md` §5 ("Someone else changed it") and §10, `spec/api.md` (`PUT /api/class-sessions/{id}/marks` and `PUT /api/classes/{id}/record`); each change through the protocol first (LOCK-spec). After T-JM-144, which left it: a mark saved from one tab silently replaces the one just saved from another, because marks are sent without what they were when the page loaded. Scores already warn. Marks have `updated_at`, so no migration is expected
- Done when:
  - saving a mark that was changed or cleared elsewhere since the page loaded saves nothing, marks that cell and shows the newer mark, as the class record does for scores; the other cells keep what was typed
  - saving again after looking at it works, and a mark nobody else changed saves as it does now
  - tests cover a changed, a cleared and a newly added mark, from the class record and from the endpoint

### T-JM-147 · Linking a subject to a class with one grading period: the student picks where tasks go

- State: done in PR #414
- Areas: subjects (the join form's link preview, in both views); backend-api (`backend/app/Support/ClassLinker.php`, `backend/app/Http/Requests/Enrolment/JoinClassRequest.php`, the class settings' save); subject-detail; professor (Class settings); the files the change needs in `frontend/src/services/`, `frontend/src/test/`, `frontend/src/pages/student/simple/`, `frontend/src/features/simple-view/` and `frontend/e2e/`; docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec) (owner, 2027-01-01)
- Spec: owner decision, 2026-12-24 (the student picks, and it must be easy to understand). `spec/roles/professor.md` §6 and §8, F4 (`spec/features.md`) and `spec/api.md` §5.3; the wording and each change through the protocol first (LOCK-spec). Found by the code review: a class with one period shows only "Whole course", but a student linking their own subject can keep Midterm and Finals tasks. Those show nowhere, and since T-JM-164 they count nowhere. A change to one period keeps T-JM-164's warning and isn't blocked (owner decision, 2027-01-01). The text was approved twice on 2027-01-01. Proposed, for approval: "This class has one grading period. Where should this task go?", with "Move it to Whole course", "It's the same as my professor's …" and "Remove it", each saying in one line what happens to the score
- Done when:
  - before linking, each unmatched task whose term the class doesn't use asks where it goes; nothing is chosen for the student, and linking waits until every one is answered
  - each choice says in plain words what happens to the task and its score, in Standard and in Simple view, at 375, 768, 1024 and 1440
  - no linked task is left in a term the class doesn't show; the API refuses it too
  - a subject already linked this way asks the same question the next time the student opens it (owner decision, 2026-12-24)
  - tests cover a class with one period, one with three, and each choice

### T-JM-149 · A class's own term names in the missing tasks and the link preview

- State: done in PR #413
- Areas: professor (`frontend/src/features/professor/lib/roster.js`, the class's Missing tasks card and roster); subjects (`frontend/src/features/subjects/components/LinkPreview.jsx`); backend-api (the class preview for a join code, if it has to send the class's grading periods); the files the change needs in `frontend/src/services/`, `frontend/src/test/`, `frontend/src/pages/student/simple/`, `frontend/src/features/simple-view/` and `frontend/e2e/`; docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec) (owner, 2027-01-01)
- Spec: owner request, 2026-12-24. `spec/roles/professor.md` §8 (a class's grading periods). Found while fixing T-JM-148: for a class with Term 1 to Term 3, or one period, these two places still say "Prelim", "Midterm" or "Finals". Only the wording is wrong. The missing tasks already name the class's terms since T-JM-164, so the link preview is what's left (2027-01-01). A new field in the API's answer goes in `spec/api.md` first, through the protocol (LOCK-spec). T-JM-147 changes the link preview too, so do them one after the other
- Done when:
  - the professor's missing tasks, by task and by student, name the term as the class does ("Term 1", "Whole course")
  - the link preview names the professor's tasks by the class's terms, and the student's own tasks by their own subject's terms
  - classes with Prelim, Midterm and Finals look as they do now
  - tests cover a class with three terms and one with one period

### T-JM-166 · Logging out and switching accounts always do what the screen says

- State: done in PR #350
- Areas: shared (`frontend/src/services/auth.js`, `apiCache.js`); layout; settings; backend-api (one check of the account a tab shows); SPEC.md, spec/ (LOCK-spec, if the kept answers' wording changes)
- Spec: Owner approved, 2026-12-25 (T-JM-44's follow-up). The details are in the owner's private report, not here. `spec/api.md` §1 and §6; `spec/data-model.md` §5 (the two describe the kept answers differently, so the owner picks one)
- Done when:
  - when logging out fails, the user is told they may still be signed in and can try again; while it runs, their data is no longer on screen
  - an answer that arrives late never replaces a newer sign-in
  - a tab that shows one account can't save into another one
  - answers kept in the tab go away when the spec says so; tests cover each

### T-JM-170 · Smaller privacy fixes: messages, exports and copied cells

- State: done in PR #344
- Areas: professor (`ClassRecord.jsx`'s copy); backend-config (`backend/bootstrap/app.php`); backend-api (`AccountController`, names in registration and profile); backend-data (`Subject`)
- Spec: Owner approved, 2026-12-25 (T-JM-44's follow-up). The details are in the owner's private report, not here. `spec/api.md` §2 and §5.2; `spec/roles/professor.md` §11. No spec change expected
- Done when:
  - every 404 under /api reads the same, whether the record is missing or hidden
  - the account export holds only what the app shows its owner
  - names can't hold tabs or line breaks, and cells copied from the class record paste into a spreadsheet as plain text
  - a class keeps the subject name its professor typed, accents included; tests cover each

### T-JM-221 · The owner's checks and steps after the January tasks

- State: todo
- Areas: none. For the owner: an agent doesn't claim this task, but may help with a step when asked, and ticks a box only when the owner says it is done
- Spec: none. Owner request, 2027-01-01: one place to come back to. T-JM-215 to T-JM-219 and the tasks merged with them are live (PRs #407 to #417)
- Done when: every box is ticked
  - [ ] **QA tasks.** In an up-to-date `main`, in `backend/`: `php artisan qa:tasks-load --env=qa`, then `php artisan qa:report --env=qa`. Loading again is safe
  - [ ] **December's testers.** From the report, choose where each one starts again: `php artisan qa:reset <lastname> --from=QA-n --env=qa`. It deletes and rebuilds that tester's test data. Run `qa:roster` again afterwards if a task needs the demo roster (`docs/qa/README.md`)
  - [ ] **Look at the live site:** Recent Updates, the bell, the menu beside the name, and the saved course goal
  - [ ] **Look at the January changes:** the hints when a student links into a class with one grading period (T-JM-147), and the warning when attendance was changed in another tab (T-JM-146)
  - [ ] **The class record** on a phone, and in Safari
  - [ ] **One real weekly email to a parent,** on the test site: a Second Semester class, a linked student who agreed, and a new official score; leave the site for about 20 minutes, then open it. A parent gets at most one every 7 days
  - [ ] **The Privacy Notice:** the school's okay to be named in it, and the data protection officer's answers to the † points in `docs/proposals/consent.md`
  - [ ] **The term-finalizing decisions:** read `decisions-for-owner.md` in the `term-finalizing` worktree, then say whether that worktree can be removed
  - [ ] **The database backup:** the steps in `docs/BACKUP_PLAN.md`. Needed before the defense guide is updated
  - [ ] **Docker:** start it once and tell the agent, so the approved clean-up of `term-tidb` can be done. The other containers stay

### T-JM-222 · A grade of exactly a half rounds up

- State: done in PR #419
- Areas: shared (`frontend/src/lib/ruleSettings.js` and its tests); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decision, 2027-01-02. `spec/grading-rules.md` §4 already says half up; its new wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 1. Found while testing the Excel export: under a rule that rounds, about one student in 300 gets one point less than the rule says, because the computer holds 83.5 as 83.49999999999999. Grades aren't stored, so the fix also changes the ones shown today, finalized ones too
- Done when:
  - 4/20 and 19/20 under TLA 30%, Exam 70% and base 40 give 84, for the student, the professor and the parent
  - 2,000 made-up students match exact fractions, and no unrounded grade changes by more than 0.000000001
  - lint, format check, build, tests and the end-to-end tests pass

### T-JM-246 · Two tests the screens are missing: the new subject in the list and a session that ends

- State: todo
- Areas: subjects and shared, their tests only (`frontend/src/pages/student/StudentDashboard.test.jsx`, `frontend/src/pages/student/simple/SimpleSubjects.test.jsx`, `frontend/src/services/auth.test.js`); docs/defense/ (`role-guide.md`, `testing.md`); AGENTS.md (the Vitest count in §4). No app code
- Spec: none. Owner request, 2027-01-02. Found in T-JM-243 and T-JM-245. Deleting `notifyDataChanged()` in `addSubject` (`frontend/src/services/enrolments.js`) fails only the browser test. Deleting `forgetCache()` under `"signedOut"` (`frontend/src/services/auth.js`) fails nothing: Log out forgets earlier, under `"signingOut"`, so only a session that ends by itself depends on that line
- Done when:
  - a test adds a subject through the form, in Standard and in Simple view, and the list shows it without a reload; it fails when that `notifyDataChanged()` is deleted
  - a test keeps an answer, lets another request get a 401, and the answer is gone; it fails when that `forgetCache()` is deleted
  - each test was seen to fail with its line deleted, and the line was put back
  - the guide's two "Change this line" answers, "What would you test next?" and the known gap in `testing.md` say what the tests now notice, and its checker finds nothing; lint, format check, build and tests pass

### T-JM-248 · Two old comments and the year on the sign-in page

- State: todo
- Areas: auth (`frontend/src/pages/auth/LoginRegister.jsx` and its test); settings (`frontend/src/services/profile.js`, a comment); shared (`frontend/src/app/RequireRole.jsx`, a comment); docs/defense/ (only line links that move)
- Spec: none. Owner request, 2027-01-02. Found in T-JM-245. `RequireRole.jsx` still says a pending professor sees only that they're waiting for approval, which went with the administrator role; `profile.js` says only students can delete their account, and parents can too (`backend/routes/api.php`); the sign-in page has "© 2026 CompUGrade" typed in. Not at the same time as T-JM-242, which also changes `LoginRegister.jsx`
- Done when: both comments say what the code does; the sign-in page shows the current year, taken from the date, with a test; nothing else on the page changes, checked at 375, 768, 1024 and 1440; lint, format check, build and tests pass

## tooling

### T-17 · Line endings: .gitattributes

- State: done in PR #123
- Areas: tooling
- Spec: TEAM_WORKFLOW.md §9, decision 8 (after T-18)
- Done when: `.gitattributes` with `* text=auto eol=lf` is committed, followed by a separate `git add --renormalize .` commit. Do it when no other branch is open, because the renormalize commit touches many files

### T-18 · CI on pull requests

- State: done in PR #121
- Areas: tooling
- Spec: TEAM_WORKFLOW.md §9, decision 7 (first task after the team docs)
- Done when: a GitHub Actions workflow runs lint, format check, build and tests on every PR

### T-19 · Lint rules backing the AI context pack

- State: proposed
- Areas: tooling
- Spec: docs/ai-context/README.md §4
- Done when: the draft rules are tried on the code, false positives fixed or exempted, and the rules turned on as errors

### T-31 · Note on testing security features over HTTP

- State: done in PR #140
- Areas: docs/DEVELOPER_GUIDE.md
- Spec: docs/archive/ERROR_HANDLING_REVIEW.md E20 (T-21); AUDIT §12. Docs only
- Done when: `docs/DEVELOPER_GUIDE.md` §6 says the password and verification features need HTTPS or `localhost`, so they don't work when the dev server is opened by its network address on a phone

### T-JM-14 · Move the React app into frontend/

- State: done in PR #134
- Areas: everything (the whole React app moves), tooling, .claude/, AGENTS.md §4–5, docs/TEAM_WORKFLOW.md §4, README.md, docs/DEVELOPER_GUIDE.md
- Spec: docs/archive/LARAVEL_PLAN.md §1.3, §5 step 1. First of the back-end tasks
- Done when: the React app (`src/`, `public/`, `index.html`, `package.json`, `package-lock.json`, the Vite, ESLint, Prettier and `components.json` configs, `scripts/`) is in `frontend/` in one moves-only commit; a second commit fixes the paths in CI, `.claude/`, `AGENTS.md` §4–5, `docs/TEAM_WORKFLOW.md` §4, the README and `docs/DEVELOPER_GUIDE.md`, and adds Axios to `AGENTS.md` §4's approved list; docs, the spec, `AGENTS.md`, `CLAUDE.md`, `.claude/` and `.github/` stay at the root; lint, format check, build, tests and screenshots run from `frontend/`. Do it when no other task branch is open, because the move touches every file

### T-JM-15 · Code Defense Guide

- State: done in PR #135
- Areas: docs/defense/, .claude/skills/defense-update/
- Spec: owner decision, 2026-11-27 (the CC013.23 Code Defense standard; docs/archive/LARAVEL_PLAN.md §8). No spec change. After T-JM-14
- Done when: `docs/defense/` has a README (a status table and who owns what), `architecture.md` (the three tiers mapped to real files), `features/<feature>.md` (one per feature folder, plus the grade maths in `frontend/src/lib/`), `glossary.md`, `ai-log.md` and `rehearsal/<prelim|midterm|final>.md`. Each chapter records "Last checked against: <sha>" and "Covers: <paths>", and follows the template: what it does, where the code is, an end-to-end trace of one action, decisions and why, likely questions with bullet-point answers, security and QA notes, AI provenance, and a self-check. Every claim links to the file it describes. A Claude Code skill in `.claude/skills/defense-update/` updates the guide when a major feature is merged or a defense is 1–2 weeks away

### T-JM-23 · End-to-end tests with Playwright

- State: done in PRs #212 and #213
- Areas: tooling (a Playwright test folder, `.github/`)
- Spec: CC013.23 (Playwright E2E, CO2); docs/BEHAVIOUR_CHECKLIST.md. Playwright is already approved (AGENTS.md §4)
- Done when: Playwright tests cover the main flows against the local API (register, sign in, add a subject, enter a score, see the grade change, sign out), run in CI next to the other checks, and cover the checklist items that can be automated

### T-JM-24 · Performance budget in CI

- State: done in PR #211
- Areas: tooling (`frontend/scripts/`, `.github/`)
- Spec: web.dev Core Web Vitals (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1); the numbers from T-JM-25
- Done when: CI fails when the main JavaScript chunk or the total font size grows past a budget the owner sets from T-JM-25's numbers, using a script with no new dependency; Lighthouse CI is added only if the owner approves it as a dependency

### T-JM-25 · Measure load performance

- State: done in PR #176
- Areas: docs/
- Spec: web.dev Core Web Vitals. Read-only. The figures so far come only from `npm run build`; no load time has been measured
- Done when: LCP, INP and CLS are measured with Lighthouse in Chrome DevTools (no new dependency) on `npm run preview` at 375 and 1440 wide, for the login page, the Dashboard and Subject Detail, before and after T-JM-18 and T-JM-19, and written up in `docs/` with the budget to propose for T-JM-24

### T-JM-44 · Security audit and penetration test

- State: done in PR #362
- Areas: docs/
- Spec: owner request (CP3, 2026-11-29; `docs/proposals/README.md`); OWASP Top 10:2025 and ASVS; `spec/api.md` §7. Run only when the owner asks: at big milestones (for example after T-JM-4 and after T-JM-6) and before deployment (T-JM-8). Never automatically, and never against a site without the owner's go-ahead
- Done when: a report in `docs/` checks the API and the React app against the OWASP Top 10 and `spec/api.md` §7, with a penetration test on a local or test deployment (never production data), and lists each finding with its severity and a proposed fix; the fixes become tasks

### T-JM-46 · QA task list

- State: done in PR #228
- Areas: docs/qa/
- Spec: M18, changed by the owner on 2026-11-30 (`docs/proposals/README.md`). After T-JM-45. Testers ask for tasks in the app (T-JM-51); the Google Chat delivery is dropped
- Done when: `docs/qa/` lists the test tasks, numbered `QA-<n>` in the order of a real term (sign up, add subjects, Prelims, official scores, Midterm, Finals, the end of the term, history), so each builds on the data the earlier ones made; each task has: a goal specific enough to tell when it is done (what to reach, with which data), naming no screen, button or menu; steps for a tester who is stuck, saying what to do in order but never where to click or how to work the site; the roles it uses, all of them the tester's own accounts (working with another tester is optional and never needed); the checkpoint it starts from (T-JM-45); and the expected result, for the reviewer only. A tester may skip any task. T-JM-51 loads this list

### T-JM-47 · QA bug reports

- State: todo
- Areas: tooling (`.github/ISSUE_TEMPLATE/`)
- Spec: M18 (CP3, 2026-11-29; `docs/proposals/README.md`)
- Done when: a GitHub issue form for QA bug reports (the task, the steps, what happened, what was expected, a screenshot, the tester's account), linked from the QA task list and the QA task panel (T-JM-51); it moves to "Report a problem" (T-JM-38) once that exists

### T-JM-51 · QA task panel and feedback

- State: done in PR #229
- Areas: set by its spec (layout, backend-api, backend-data)
- Spec: M18, changed by the owner on 2026-11-30 (`docs/proposals/README.md`): testers ask for their next task in the app instead of getting a daily message. Not in `SPEC.md` yet: its spec comes first, through the protocol. After T-JM-45 and T-JM-46
- Done when: on the test site only (the API refuses every QA route and the panel is left out when `APP_ENV=production`), a signed-in QA account sees a QA task panel with its tester's current task: the goal and the roles it uses, and a "Show steps" control that reveals the steps and records that they were used; the panel gives no help with the interface itself (no links to screens, highlights or guided tours); "Next task" gives the next task in order, "Done" needs typed feedback first (what was hard, confusing or missing), and "Skip" asks for a reason; progress belongs to the tester, so the same task shows whichever of their role accounts is signed in; progress, step use and feedback are kept in TiDB tables loaded from `docs/qa/` (T-JM-46), never on the host's disk, so a redeploy loses nothing; the expected results never reach the browser; the owner can read every tester's progress and feedback (an Artisan command or a read-only screen, decided in its spec); Pest tests cover each

### T-JM-58 · QA tasks day by day, with a writing guide

- State: done in PR #238
- Areas: docs/qa/; backend-api (`backend/app/Support/Qa/`, `backend/routes/console.php`, the QA routes); backend-data (a migration for `qa_tasks`, LOCK-data); layout (`frontend/src/features/qa/`); SPEC.md, spec/ (LOCK-spec)
- Spec: M18 (`docs/proposals/README.md`); F25 and `spec/api.md` §5.9 as built in T-JM-51. Owner decision, 2026-12-01: about 30 tasks that simulate day-to-day use through a real term, some repeated with new data on later days, covering every feature, workflow and control of the built screens; a template and rules for writing tasks. Changes F25 and stored data, so its spec comes first, through the protocol. After T-JM-45, T-JM-46 and T-JM-51
- Done when: `docs/qa/TASKS.md` has about 30 tasks in the order of a real term of about four weeks, including short check-ins repeated on later days with new data (a quiz on one day, an activity on another, an exam later) and the everyday chores of a term (correcting a mistyped score, changing a target, editing a rule a subject uses, adding a forgotten subject, removing a dropped one, checking what needs attention), still naming no screen, button or menu; some tasks are done in parts by different roles, each part saying which of the tester's own accounts to continue with (for example: as your professor, correct a score; then as your student, find the change), and the panel shows which account the current part needs, while the same task stays open whichever account is signed in; tasks whose roles a tester doesn't test yet wait until those roles are added; a coverage list in `docs/qa/` maps every built feature (F1 to F25), workflow and control to the tasks that exercise it, for the reviewer only, with none left out; a task can say it opens only on a later day than the tester finished the previous one (in Manila time), and the panel then says when it opens; `qa:reset` restores the checkpoint each task starts from; `docs/qa/WRITING_TASKS.md` gives a template and the rules for writing a task (no interface help, one change to the tester's data per task, 5 to 15 minutes, made-up data, expected results worked out from `spec/grading-rules.md`, when a task waits a day, which checkpoint to name, how to add tasks when a role's workspace is built); a test fails when `TASKS.md` breaks the rules it can check (words such as click, button, menu, tab or page in a goal or step, a missing expected result, tasks out of order, an unknown role or checkpoint); Pest and Vitest tests cover the new behaviour

### T-JM-59 · Update dev dependencies for the 2026-12-01 npm advisories

- State: done in PR #232
- Areas: tooling (`frontend/package.json`, `frontend/package-lock.json`, LOCK-deps)
- Spec: CI's `npm audit --audit-level=high` fails on `main` since advisories published on 2026-12-01: GHSA-ghv9-86vm-4v8m (`cross-spawn`, critical) and GHSA-g3hv-75wg-m249 (`minimatch`, moderate), both reached through ESLint and the shadcn CLI, which are development tools only. Owner decision, 2026-12-01. No spec change and no new dependency
- Done when: `npm audit --audit-level=high` passes in `frontend/` with only already-approved packages updated (`npm audit fix`, no `--force` unless the owner agrees), and lint, format check, build, the bundle check, the tests and the end-to-end tests still pass

### T-JM-60 · Docs brought up to date with the back end

- State: done in PR #234 (the docs/defense/ refresh waits until T-JM-9 to T-JM-11 are built, owner decision 2026-12-01; LARAVEL_PLAN.md, ACCESSIBILITY_PLAN.md and ERROR_HANDLING_REVIEW.md move to docs/archive/ once T-JM-61 and the code comments stop linking to them)
- Areas: README.md, backend/README.md, AGENTS.md §4 and §5, CHANGELOG.md, docs/ (not docs/archive/ except the moves below, not docs/qa/), docs/defense/ (through the `defense-update` skill)
- Spec: the document audit of 2026-12-01 (owner request, before the role workspaces). No spec change
- Done when: `README.md` describes the app as it is (React app, Laravel API, MySQL or TiDB, Vercel and Render, the QA test site), with no browser-database setup left; `backend/README.md` replaces Laravel's boilerplate with how to set up, run and test the API (or points to `docs/DEVELOPER_GUIDE.md` §2); `AGENTS.md` §4's test counts and §5's file tree match the repository (`features/qa`, the services, `backend/app/Support`, `docs/qa/`, `qa-site/`, `render.qa.yaml`); `docs/TEAM_WORKFLOW.md` §4 names no deleted file; `docs/BEHAVIOUR_CHECKLIST.md` matches today's messages and covers joining by code, verification requests, parents and guardians, official score changes, Display and the QA panel, without the browser-storage checks; `docs/LOAD_PERFORMANCE.md` says how runs sign in now; `CHANGELOG.md` covers the back end, the deployment and the features since the clean-up; `docs/ai-context/CONTEXT_PACK.md` describes the API, `useApiData` and `useApiAction`; `docs/defense/` is refreshed with the `defense-update` skill; `docs/BACKUP_PLAN.md` records whether the first copy and the restore test (§3, §5) were done; finished documents move to `docs/archive/` with the links to them updated: `docs/archive/LARAVEL_PLAN.md`, `docs/ROADMAP.md`, `docs/ERROR_HANDLING_REVIEW.md`, `docs/archive/ACCESSIBILITY_PLAN.md`, and the drafts in `docs/proposals/` already written into the spec (`docs/proposals/README.md` and `privacy-review.md` stay); a check finds no path in these documents that doesn't exist

### T-JM-61 · Spec catch-up after the back end

- State: done in PR #236
- Areas: SPEC.md, spec/ (LOCK-spec)
- Spec: the document audit of 2026-12-01 (owner request). Privacy review PR6: the parents' A/B test stays, with a variant given at random to every parent on every site, the test site and production, until the owner ends the test (owner decision, 2026-12-01). Every edit goes through the protocol in `AGENTS.md` §2
- Done when: `SPEC.md` says F1 to F25 where it lists the features; §2 says the app is deployed and which "after the clean-up" items are done; §6 describes roles and access as the API enforces them today (rules belong to their creator; templates are duplicated), without the browser-era list (a) to (g) or a `[PLANNED]` heading over what is built; §9's done items are marked or removed; F24 no longer calls the 404 page `[PLANNED]`; `spec/api.md`'s title says what is built; `spec/data-model.md` drops or shortens the replaced browser database and says the seeders are PHP files written from the old `db.json`; `spec/roles/parent.md` §2 records PR6 as decided; the role specs say where each role lands after signing in, the administrator's and parent's sidebars, and their empty and "couldn't load" states (F23), or list them as open questions; each change has its `SPEC.md` §11 line. Registration assigning the variant is code, done in T-JM-11

### T-JM-57 · End-to-end tests for the four new screens

- State: done in PR #226
- Areas: tooling (`frontend/e2e/`); any fix the real API shows is needed goes in the area of the screen it touches
- Spec: F3, F4, F7 and F14 as built in T-JM-52 to T-JM-55 (PRs #220 to #223), which were checked only with mocked API answers. Owner decision, 2026-12-01. After T-JM-56
- Done when: Playwright tests run against the local API cover joining a professor's class by its code (with and without a link to a same-code subject), accepting and declining a proposed link, the official score-change history on Subject Detail, and Parents and guardians in Settings (guardian details, a link code, and Allow, Decline and Remove on a parent's request); test data is set up without changing the seeders; `npx playwright test` and `npm run screenshots` pass; any front-end bug they find is fixed and listed in the PR

### T-JM-83 · Steady timing in the sandbox and Subject Detail tests

- State: done in PR #417
- Areas: sandbox (`frontend/src/features/sandbox/components/TargetGradeSandbox.test.jsx`); subject-detail (`frontend/src/pages/student/SubjectDetail.test.jsx`); `frontend/src/pages/student/TargetGradeSandboxPage.test.jsx`; `frontend/src/features/subjects/components/ClassInvitations.test.jsx`; `frontend/src/test/browser.js` (owner, 2027-01-01: how long the browser-style tests wait for a page). Tests only: the app doesn't change
- Spec: none. Found in the role workflow (2026-12-02): the sandbox's two "saving through the API" tests wait on the real clock for its 600 ms pause before saving (`SAVE_AFTER_MS`, about 700 ms each, against 15 to 84 ms for the file's other tests) and give up after 3 seconds, so they sometimes fail when the CPU is busy; Subject Detail's "is not range-checked when read" reads the target box with the default 1-second wait
- Done when: the two saving tests fake only `setTimeout` and `clearTimeout` (`vi.useFakeTimers({ toFake: [...] })`), advance 600 ms instead of waiting, check that nothing is sent at 599 ms and that the save is sent at 600 ms, and go back to real timers after each test; the Subject Detail test waits for the page to load before reading the target; each of these tests takes well under 100 ms; the full `npm test` passes three runs in a row while the dev servers run. Also (owner, 2027-01-01) two tests that sometimes fail on a busy computer wait for what they check: "counts a score typed just before it opened" (`TargetGradeSandboxPage.test.jsx`) and the focus check after Review (`ClassInvitations.test.jsx`)

### T-JM-84 · qa:reset removes the accounts a later task registers

- State: proposed
- Areas: qa (`backend/app/Support/Qa/Checkpoints.php`, `backend/tests/Feature/Qa/QaResetTest.php`, `docs/qa/README.md`)
- Spec: `SPEC.md` §2 (`qa:reset` restores the checkpoint a task starts from); `docs/qa/README.md` ("Each checkpoint … holds every change before it"). Found in T-JM-78 (2026-12-02): restoring a checkpoint before QA-16 or QA-34 keeps the tester's professor or parent account, so that task's "register" part can't be done again. After T-JM-78. If `SPEC.md` §2 needs a word changed, through the protocol first
- Done when: restoring a checkpoint before the one that needs the professor (`professor-class`) deletes the tester's professor account with what it owns (its classes first, as `start` does), and one before `parent-link` deletes the tester's parent account; later checkpoints keep them; `docs/qa/README.md` says so; `QaResetTest` covers each role and the whole term

### T-JM-85 · Docs and comments after the role workflow

- State: done in PR #416
- Areas: `AGENTS.md` §4; tooling (`frontend/playwright.config.js`); backend-data (`backend/app/Models/SchoolClass.php`, a docblock only)
- Spec: none, and no behaviour change. Found in the role workflow (2026-12-02). After the role workflow's pull requests (T-JM-58 to T-JM-80) are merged
- Done when: `AGENTS.md` §4's test counts match a run on `main` (end-to-end, Vitest and Pest, with the date); `playwright.config.js`'s comment says the tests make their starting records with tinker and drive each role's flows through the app, instead of "the records the app can't make yet"; the docblock "The class's tasks and its students' custom tasks." sits on `SchoolClass::tasks()`, not on `sessions()`

### T-JM-91 · Code Defense Guide: refresh with diagrams and study aids

- State: done in PR #269
- Areas: docs/defense/, .claude/skills/defense-update/
- Spec: owner decisions, 2026-12-03 (visual aids for the guide: Mermaid for most diagrams, draw.io for the showpieces; the Markdown stays the source). Takes over the `docs/defense/` refresh that T-JM-60 left for after T-JM-9 to T-JM-11, now that the role workflow is done. No spec change, no new dependency
- Done when:
  - every chapter matches the code on `main` (the Laravel API, the role workspaces, class records), with its "Last checked against" updated; a feature folder without a chapter gets one
  - the back end is split as the owner chose (2026-12-03): a new `backend.md` for what every request shares (routes, Sanctum, middleware, Form Requests, policies, Resources, migrations); each feature chapter's trace runs from React to MySQL; new `professor.md`, `admin.md`, `parent.md` and `qa.md`
  - the three rehearsal files match the code on `main` (owner, 2026-12-03); their date lines stay empty
  - each chapter's trace has a Mermaid sequence diagram; `architecture.md` has a Mermaid diagram of the database tables, taken from the migrations; the grade maths has flowcharts for the 3-state score pick and the sandbox solver, and a worked example from one rule and set of scores to the final grade
  - the architecture overview and the role-and-route map are draw.io diagrams, saved as `.drawio.svg` in `docs/defense/diagrams/`
  - each chapter's likely questions are collapsible `<details>` blocks, for self-quizzing
  - every diagram is checked against the files it shows; the skill's chapter template asks for the diagrams, the worked example and the self-quiz, so Triggers A and B keep them current

### T-JM-92 · Code Defense study deck and PDF study pack

- State: done in PR #270
- Areas: docs/defense/ (`README.md`, `export/`), .claude/skills/defense-update/
- Spec: owner decisions, 2026-12-03 (both a deck and a PDF, made from the guide; the PDF is committed so teammates can download it). No spec change. After T-JM-91
- Done when:
  - one deck and one PDF per defense (prelim, midterm, final; owner, 2026-12-03): each covers the whole guide plus that defense's rehearsal file
  - each deck is made from the guide with the account's Slides artifact type (the diagrams, the traces, the worked grade maths, question slides), downloadable as `.pptx`; `docs/defense/README.md` links to them
  - each PDF study pack is made from the guide's Markdown and the exported diagrams (contents page, chapters, diagrams, worked examples, self-quiz), committed as `docs/defense/export/<prelim|midterm|final>.pdf`
  - the script that builds the PDF lives in `.claude/skills/defense-update/` and runs on Python and the draw.io desktop app's command-line export; any Python package or `npx @mermaid-js/mermaid-cli` (if draw.io can't export Mermaid from its command line) is named and approved by the owner first; no diagram is sent to an online rendering service
  - neither output is edited by hand: the skill's Trigger B makes both fresh before each defense, and its instructions say how

### T-JM-98 · End-to-end tests on a fresh database locally

- State: done in PR #410
- Areas: tooling (`frontend/playwright.config.js`, `frontend/e2e/`); `AGENTS.md` §4 (the Test row); README.md, the sentence on how these tests run (owner, 2027-01-01)
- Spec: none, and no behaviour change. Owner request, 2026-12-03. Found in T-JM-96: run locally, the end-to-end tests use the developer's own database (MySQL `webdev2`), and every run leaves its students and classes in it. After about a dozen runs the leftovers filled a list's first page, and a test that looked there failed (that test went with the administrator role, T-JM-116). CI isn't affected: it starts each run on a fresh SQLite database
- Done when:
  - run locally, `npx playwright test` starts the API on a database of its own, made fresh with the seed data before each run, as CI does (`DB_CONNECTION=sqlite`, a separate file, `migrate:fresh --seed`), and never reads or writes the developer's database; an API already running on port 8000 isn't reused for it
  - the e2e suite passes twice in a row locally, and in CI; `AGENTS.md` §4's Test row says where the local runs keep their data

### T-JM-150 · QA tasks for Simple view, My Goal and Help

- State: done in PR #331
- Areas: docs/qa/; backend-api (`backend/app/Support/Qa/`); tooling (`backend/tests/Feature/Qa/`)
- Spec: F29 and F30; M18 (`docs/proposals/README.md`); `docs/qa/WRITING_TASKS.md`. Owner request, 2026-12-25, after the redesign's launch. No spec change and no app behaviour change. Written on branch `Manla_docs-qa-redesign` (pushed), waiting for its pull request
- Done when:
  - `docs/qa/TASKS.md` has QA-58 to QA-66 after QA-57, with no task renumbered: Simple view turned on, a subject, its scores and a goal in it, back to Standard, Help for each role, the professor's and parent's screens on a phone, and registering with Simple
  - `qa:reset` restores the three new checkpoints they start from, each with a test
  - `docs/qa/COVERAGE.md` covers F29 and F30, and the older tasks' expected results match the redesigned app
  - after the merge, the owner loads the list on the test site (`qa:tasks-load`, 62 tasks)

### T-JM-160 · Update axios for GHSA-26pv-57r2-4g6r

- State: done in PR #341
- Areas: tooling (`frontend/package.json`, `frontend/package-lock.json`, LOCK-deps)
- Spec: T-JM-44, RT-12 (owner approved, 2026-12-25). An approved package updated; no new dependency and no spec change
- Done when: `npm audit` reports nothing in `frontend/`, and lint, format check, build, the bundle check, the tests and the end-to-end tests pass

### T-JM-172 · The site deploys only after CI passes

- State: done in PR #345
- Areas: `render.yaml`, `render.qa.yaml`; docs (`docs/DEVELOPER_GUIDE.md` or `docs/qa/SETUP.md`); GitHub branch settings (the owner)
- Spec: Owner approved, 2026-12-25 (T-JM-44's follow-up). The details are in the owner's private report, not here. No spec change
- Done when:
  - Render deploys `main` only after its checks pass, on production and the test site
  - `main` requires the CI checks before a merge (set by the owner in GitHub), and the steps are written down
  - Dependabot also checks the Docker image

### T-JM-205 · Two quick merges don't skip the API's deploy

- State: done in PR #379
- Areas: tooling (`.github/workflows/ci.yml`); docs/qa/SETUP.md §10
- Spec: owner request, 2026-12-30. No spec change. After T-JM-172. PR #371 (docs only) was merged 27 seconds after PR #370 (back end). CI cancels the older run on the same branch, so #370's checks never passed and Render didn't deploy it; #371 changed nothing in `backend/`, so Render didn't deploy that either. The front end was live for about 45 minutes with an API that didn't know its new requests, until a Manual Deploy
- Done when:
  - every push to `main` gets a CI run that finishes, however close together the merges are; a new push to a pull request still cancels its older run
  - it is checked in Render's documentation, or by trying it, that the API ends on the newest back-end change even when an older commit's checks finish last; what is found is written down
  - `docs/qa/SETUP.md` §10 says how to see that a deploy was skipped, and what to do then
  - after the merge, the next two quick merges are looked at once: both CI runs finish, and both APIs run the newest back-end change

### T-JM-180 · Only High and Critical advisories block a merge

- State: done in PR #366
- Areas: tooling (`.github/workflows/ci.yml`); AGENTS.md §4 (the CI row)
- Spec: owner request, 2026-12-30. The front end's audit already works this way (`npm audit --audit-level=high`); the back end's `composer audit` fails on any advisory. No spec change
- Done when:
  - the back-end audit fails CI for a High or Critical advisory, and for one with no severity given
  - Medium and Low advisories don't fail it, and still show in the job's log
  - AGENTS.md §4 describes the new command

### T-JM-181 · Update Vite, and measure everything the first page loads

- State: done in PR #367
- Areas: tooling (`frontend/package.json`, `frontend/package-lock.json`, LOCK-deps; `frontend/vite.config.js`; `frontend/scripts/check-bundle-size.mjs`); docs (`docs/LOAD_PERFORMANCE.md` §5)
- Spec: owner approved, 2026-12-30, with the 680 kB limit. Vite 8.4 packs the first page's files into one, which fails the size check (Dependabot's PR #361); the check saw only 238 kB of the 639 kB the first page loaded. An approved package updated; no new dependency and no spec change
- Done when:
  - the app builds with Vite 8.4, and React and the other main libraries are in a file of their own
  - the size check adds up every JavaScript file `index.html` loads and fails above 680 kB; the limits for the entry script (350 kB), any one file (500 kB) and the fonts (200 kB) stay
  - `docs/LOAD_PERFORMANCE.md` §5 has the new limit and today's sizes
  - lint, format check, build, the size check, the tests and the end-to-end tests pass

### T-JM-184 · QA tasks for confirming emails

- State: done in PR #371
- Areas: docs/qa/
- Spec: owner approved the tasks, 2026-12-30. F1 and `SPEC.md` §6 (T-JM-177); `docs/qa/WRITING_TASKS.md`, with an exception to its rule 4: a task about confirming an email uses the tester's own, on a spare account it deletes. No spec change and no app behaviour change
- Done when:
  - `docs/qa/TASKS.md` has QA-67 to QA-70 after QA-66, with no task renumbered: confirming while registering, confirming later, correcting a wrong email, and what waits for a new professor and parent
  - QA-52 and QA-66 don't ask for a code at their made-up emails, and QA-1, QA-16, QA-39, QA-52 and QA-66 expect what registering shows now
  - `docs/qa/COVERAGE.md` covers it, and the QA tests pass
  - after the merge, the owner loads the list on the test site (`qa:tasks-load`, 66 tasks)

### T-JM-185 · Steady focus check in the class invitations test

- State: done in PR #381
- Areas: subjects (`frontend/src/features/subjects/components/ClassInvitations.test.jsx`). Test only: the app doesn't change
- Spec: none; owner request, 2026-12-30. "says who invited the student to which class, and joins after a review" sometimes fails when the CPU is busy: it reads which element has the focus before it waits for "You joined Data Structures." to appear
- Done when: the test waits for the message first and then for the focus on it; no other test reads the focus before a wait; the full `npm test` passes three runs in a row

### T-JM-215 · What's new and QA tasks for Recent Updates and the course goal

- State: done in PR #407
- Areas: the changelog (`CHANGELOG.md`, README.md, `frontend/src/features/changelog/`, the version in `frontend/package.json` and `frontend/package-lock.json`, LOCK-deps); docs/qa/; `backend/app/Support/Qa/Checkpoints.php` and `backend/tests/Feature/Qa/QaResetTest.php`, for the new tasks' checkpoints (owner, 2027-01-01)
- Spec: none, and no app behaviour change (F26, F2a, F9, F13; `docs/qa/WRITING_TASKS.md`). Owner request, 2027-01-01. T-1 with T-2 (PR #404) and T-JM-214 (PR #405) are live, but neither list mentions them
- Done when:
  - `CHANGELOG.md`, README.md and the What's new page have a new version with Recent Updates, the bell, the menu beside the name, and the saved course goal with the targets that follow it; the page says it in words for users
  - `docs/qa/TASKS.md` has new tasks after QA-72, with no task renumbered: a new score and a final term in the bell and on the Dashboard, a target that follows the goal when a term becomes final, and the question about a target the student typed
  - the older tasks that show the Dashboard, the sandbox or a term's grades (such as QA-13, QA-18, QA-44 and QA-55) expect what these screens show now; `docs/qa/COVERAGE.md` covers F2a, F9 and F13, and the QA tests pass
  - after the merge, the owner loads the list on the test site (`qa:tasks-load`)

### T-JM-217 · More time to spare in the fast typing end-to-end test

- State: done in PR #409
- Areas: tooling (`frontend/e2e/professor.spec.js`). Test only: the app doesn't change
- Spec: none. Owner request, 2027-01-01. Found in T-JM-214: "scores typed fast down a column land in the right cells" (a class of 60) takes about 25 seconds of its 30-second limit on a quiet computer, and went past it once while other tests ran
- Done when:
  - the test still types 100 scores with 20 ms between keys and checks every cell, and has clear room to spare: it takes about half its limit, by checking the cells faster, or it gets a longer limit of its own
  - it passes three runs in a row, also while another test run keeps the computer busy, and CI passes

### T-JM-220 · The CI end-to-end job no longer prepares a database nobody uses

- State: done in PR #418
- Areas: tooling (`.github/workflows/ci.yml`, the `e2e` job only)
- Spec: none, and no behaviour change. Owner request, 2027-01-01. Found in T-JM-98: each end-to-end run now makes its own database and API (`frontend/e2e/ownApi.js`), so the job's comment (port 8000) is wrong and its seeded `database.sqlite` is never read
- Done when: the job's comment says what Playwright starts and where; the step before the tests only makes `backend/.env` with its key, with no database; the end-to-end tests pass with that `.env`, and CI passes on the pull request

### T-JM-229 · Docs and QA tasks after the import and export

- State: done in PR #428
- Areas: docs/ (`BEHAVIOUR_CHECKLIST.md`, `qa/`, `proposals/` (this work's documents and `README.md`), `ai-context/`); CHANGELOG.md, README.md, `frontend/src/features/changelog/` and the version in `frontend/package.json` and its lock file; `backend/app/Support/Qa/Checkpoints.php` and `backend/tests/Feature/Qa/` (the new tasks' checkpoints)
- Spec: none. `docs/proposals/class-record-import-export-plan.md`, Task 10. After T-JM-228. The defense guide isn't in it: it is updated once everything is merged
- Done when: the checklist has every new flow, the QA testers have tasks with made-up files for each, What's new has the version, and the QA files pass their own tests

### T-JM-231 · The Code Defense Guide by role

- State: done in PR #431
- Areas: docs/defense/ (`role-guide.md`, `README.md`, `ai-log.md`); docs/proposals/role-guide.md
- Spec: none. Owner decision, 2026-12-31: one document, in three parts (Prelim, Midterm, Final), each with a section for PM, BE, FE and T. `docs/proposals/role-guide.md` §4, A1
- Done when:
  - the guide has what each defense needs by role, with questions, a demo script and what is still missing
  - its counts, and what it says about grades, sign-in and security, match `main`; finalizing per term, consent and the emails to parents are in it
  - the three demo scripts were run again on `main`; every link works and every diagram draws

### T-JM-232 · The team guides match the code again

- State: done in PR #437
- Areas: AGENTS.md §4 and §5; README.md; backend/README.md; docs/ (`DEVELOPER_GUIDE.md`, `AGENT_GUIDE.md`, `AI_WORKFLOW.md`, `TEAM_WORKFLOW.md` §4, `ai-context/`, `RED_TEAM_REVIEW.md`, `BACKUP_PLAN.md`, `LOAD_PERFORMANCE.md`, `AUDIT.md`, `project_details.md`)
- Spec: none. `docs/proposals/role-guide.md` §4, B1 to B8 and C2 to C5. Facts only: no rule changes
- Done when: every command, path, folder list, address and test count in these files matches `main`; the older reviews say at the top or beside the line what has changed since; every link works

### T-JM-234 · Defense chapters 1: what every request shares

- State: done in PR #432
- Areas: docs/defense/ (`architecture.md`, `backend.md`, `features/auth.md`, `features/parent.md`, `features/settings.md`, `README.md`, `ai-log.md`; `features/admin.md` is deleted)
- Spec: none. `docs/proposals/role-guide.md` §4, A2 to A7. Owner decision, 2027-01-02: this goes ahead before the database backup of T-JM-221. After T-JM-231
- Done when: the five chapters describe the code on `main`, with every line link read against its claim; the administrator's chapter is gone; the link checker finds nothing in them and every diagram draws

### T-JM-235 · Defense chapters 2: the features

- State: done in PR #433
- Areas: docs/defense/features/ (`professor.md`, `subjects.md`, `grade-maths.md`, `grade-rules.md`, `term-records.md`, `sandbox.md`, `qa.md`, `history.md`, and the new `class-files.md` and `student-extras.md`); docs/defense/ (`glossary.md`, `README.md`, `ai-log.md`)
- Spec: none. `docs/proposals/role-guide.md` §4, A8 to A17. After T-JM-234
- Done when: the ten chapters and the glossary describe the code on `main`, with every line link read against its claim; no feature folder or controller is without a chapter; the worked grade example was run again; the link checker finds nothing and every diagram draws

### T-JM-236 · Defense study pack from the role guide

- State: done in PR #434
- Areas: docs/defense/ (`role-guide.md`, `README.md`, `ai-log.md`, `diagrams/`, `export/`; `rehearsal/` is deleted); .claude/skills/defense-update/
- Spec: none. `docs/proposals/role-guide.md` §4, A18 to A22. After T-JM-235, before Audit 1 (Week 5)
- Done when: what the rehearsal files had and the role guide lacked is in the role guide; the skill and its scripts use the role guide; the overview pictures show today's roles and routes; the three PDFs and the three slide decks are made again from the guide

### T-JM-237 · Finished plans move to the archive

- State: done in PR #435
- Areas: docs/proposals/, docs/archive/proposals/; the links to the files that move (among them comments in three front-end tests)
- Spec: none. `docs/proposals/role-guide.md` §4, C6 and C7. A commit that moves files changes nothing else (`AGENTS.md` §8)
- Done when: `docs/proposals/` holds only open work, its README lists every draft with where it is now, and no link or comment names an old place

### T-JM-100 · API collection for contract testing (Bruno)

- State: todo
- Areas: a new `bruno/` folder at the repository root; `AGENTS.md` §4 (the Test row) and §5 (the folder)
- Spec: CC013.23 deliverables, BE 7 and T 1 ("verify all endpoints via Postman / Bruno contract testing"). Owner request, 2026-12-09. Bruno keeps its collection as plain-text files in git; Postman instead if the owner prefers. Bruno is a desktop tool, not a project dependency. No spec change, no behaviour change
- Done when:
  - the collection has a request for every endpoint in `spec/api.md` §5, grouped as §5 groups them, each with checks on its status code and the shape of its answer, including the 401, 403, 404 and 422 cases `spec/api.md` §2 and §4 list
  - it signs in the way the React app does (the CSRF cookie, then `POST /api/login`) with the seed accounts; if the tool can't carry the session cookie, the task stops and asks the owner
  - one environment for the local API (`http://127.0.0.1:8000`) and one for the QA test site; no password or key is saved in the collection (they come from a git-ignored local file)
  - the whole collection passes against a fresh `php artisan migrate:fresh --seed`; how to run it is written down next to it

### T-JM-103 · Team Test Plan

- State: todo
- Areas: a new `docs/TEST_PLAN.md`
- Spec: CC013.23 deliverables, T 1 ("draft the Team Test Plan") and T 2 (defects logged as GitHub Issues). Owner request, 2026-12-09. Describes the testing that exists; no code change
- Done when: `docs/TEST_PLAN.md` gives the scope and the test levels (Vitest, Pest, Playwright, the API collection of T-JM-100, the QA test site in `docs/qa/`, manual checks in `docs/BEHAVIOUR_CHECKLIST.md`), the environments (local, CI, QA site, production), entry and exit rules for a release, how a defect is logged (a GitHub Issue with steps, expected and actual result, severity; then a board task), who does what by role, and the course weeks each part is due

### T-JM-104 · Personas and user-journey test scripts

- State: todo
- Areas: a new `docs/PERSONAS.md`
- Spec: CC013.23 deliverables, PM 3 ("target industrial sector user personas and core user-journey test scripts"). Owner request, 2026-12-09. Built from `SPEC.md`, `spec/roles/` and `docs/project_details.md`; no code change
- Done when: one persona per role (student, professor, parent), each with goals, frustrations and the screens they use; one numbered journey script per persona's main job (for example a student checks what they need on the final), with steps, expected results and a pass/fail column, usable for the usability session (T-JM-106) and UAT (T-JM-109)

### T-JM-106 · Campus usability test: kit, session and results

- State: todo
- Areas: a new `docs/usability/`
- Spec: CC013.23 deliverables, PM 6, T 6 and FE 9 (task-based usability testing with 3–5 non-IT campus users, with empirical metrics, for AT2). Owner request, 2026-12-09. After T-JM-104. Testers use made-up data on the QA test site, never their real grades. Fixes found become tasks of their own
- Done when: the kit has a plan, the tasks testers do (from T-JM-104's journeys), a consent note, and a results sheet with task success, time on task, errors and a System Usability Scale score; the session is held with 3–5 non-IT users and written up with the numbers, quotes and the problems found by severity; each problem is a GitHub Issue and a proposed board task

### T-JM-107 · Midterm AT2 audit report

- State: todo
- Areas: a new `docs/AT2_AUDIT_REPORT.md`
- Spec: CC013.23 deliverables, PM 7 ("Midterm AT2 Audit Report (WCAG 2.2, OWASP, Query Performance, Usability Metrics)"). Owner request, 2026-12-09. After T-JM-106 and T-JM-238. Read-only: the query measurements are taken with a script that isn't committed
- Done when: one report with four parts: WCAG 2.2 (`docs/ACCESSIBILITY_AUDIT.md`, the audit of T-JM-238 and the PRs that fixed it, what is still open), OWASP (`docs/RED_TEAM_REVIEW.md`), query performance (the main endpoints' query counts and times on the seed data, any N+1 found, the indexes that serve them) and usability (T-JM-106's numbers); each part ends with what is still to do

### T-JM-108 · AI prompt verification log

- State: todo
- Areas: a new `docs/AI_PROMPT_LOG.md`; `docs/defense/ai-log.md` (a link to it only)
- Spec: CC013.23 deliverables, PM 10 ("AI Prompt Verification Log"). Owner request, 2026-12-09. `docs/defense/ai-log.md` counts AI-assisted commits but doesn't record prompts or how their output was checked. If the course gives a format, it is used instead of the one below
- Done when: a table with one row per AI-assisted piece of work (by PR from now on, back-filled for the merged PRs by task): date, member, tool and model, what was asked, where the output went (PR or commit), how it was verified (tests, review, manual check) and what was changed after checking; how to add a row is written at the top

### T-JM-109 · Production smoke test and cross-team UAT

- State: todo
- Areas: a new `docs/qa/SMOKE_TEST.md`; tooling (a new `.github/ISSUE_TEMPLATE/uat.yml`)
- Spec: CC013.23 deliverables, T 10, PM 9 and FE 10 (production smoke testing, cross-team UAT through GitHub Issues, final regression). Owner request, 2026-12-09. Weeks 15–16
- Done when: a short smoke checklist (each role signs in, its main screen loads, one save works, sign out), run on production after each deploy and dated; a UAT issue form other teams fill in (steps, expected, actual, screen width, browser); every UAT issue is answered and either fixed through a task or closed with a reason; the final regression run (CI green on `main`, the e2e suite and the smoke checklist) is recorded with its date

### T-JM-110 · Final README and AT3 presentation deck

- State: todo
- Areas: `README.md`; a new `docs/at3/`
- Spec: CC013.23 deliverables, PM 10 ("final technical README.md … and AT3 Presentation Deck"). Owner request, 2026-12-09. Near the end of the term, after the other checklist tasks
- Done when: the README names each member's lead role and GitHub username (the signed role charter), links the live site, the QA site and the social media page, and covers setup, architecture, testing and CI, deployment and AI use (linking T-JM-108); the AT3 deck covers the problem, personas, a demo path, the architecture, security and accessibility work, testing and CI, deployment and lessons learned, and is saved or linked in `docs/at3/`

### T-JM-111 · Social media product showcase

- State: todo
- Areas: none in the repository except the link in `README.md` (T-JM-110)
- Spec: CC013.23 deliverables, PM 9 ("publish the Social Media Product Showcase (3 required posts + 60–90s functionality demo video)"). Owner request, 2026-12-09. Weeks 15–16. The demo uses the seed accounts, never real students' data
- Done when: the team's page has three posts and a 60–90 second demo video of the main features, the page's link is on the role charter sheet and in the README

### T-JM-243 · Role guide: the prelim in depth

- State: done in PR #438
- Areas: docs/defense/ (`role-guide.md`, `README.md`, `ai-log.md`, `glossary.md`; new `database.md` and `testing.md`; the links back to the role guide at the top of every chapter); .claude/skills/defense-update/
- Spec: none. Owner request, 2027-01-02: a page per role isn't enough to defend the code line by line. Still one document, by term and role (owner decision, 2026-12-31)
- Done when:
  - each role's prelim section has three walkthroughs of our real code, explained line by line (the PM has one from each of the other three roles), 12 to 15 questions, "change this line" drills, and the list of its prelim files: what each does, what uses it, and what breaks without it
  - `database.md` explains the tables and the migrations; `testing.md` explains the Pest, Vitest and Playwright tests
  - every section links to its role's contents, to the next part and back; each chapter links back to the role guide
  - the checker also proves that every code excerpt is still in its file and that every link to a heading works, and it finds nothing

### T-JM-244 · Role guide: the midterm in depth

- State: done in PR #439
- Areas: the same as T-JM-243, without the two new chapters
- Spec: none. Owner request, 2027-01-02. After T-JM-243, on top of its branch
- Done when: each role's midterm section has what T-JM-243 gives the prelim (walkthroughs, questions, drills, files, links); what is refused or measured in it was tried on a test database; the checker finds nothing

### T-JM-245 · Role guide: the final in depth, and the study pack

- State: done in PR #440
- Areas: the same as T-JM-243, without the two new chapters; docs/defense/export/
- Spec: none. Owner request, 2027-01-02. After T-JM-244, on top of its branch
- Done when: each role's final section has what T-JM-243 gives the prelim; every source file of the app is in exactly one role's list, and the checker can name any that isn't; the three PDFs and the three slide decks are made again from the guide

## redesign

The redesign and Simple view: design in `docs/proposals/ui-redesign.md`, steps in
`docs/proposals/ui-redesign-plan.md` (owner approved, 2026-12-24). T-JM-130 to T-JM-143 go into the
redesign branch `Manla_feat-ui-redesign`, stacked and merged in order.

### T-JM-129 · Spec text: the redesign, Simple view and the Help page

- State: done in PR #310
- Areas: SPEC.md, spec/ (LOCK-spec); docs/proposals/
- Spec: `docs/proposals/ui-redesign.md`; steps in `docs/proposals/ui-redesign-plan.md`, Task 1. After PR #309. Into `main`
- Done when:
  - `docs/proposals/ui-redesign-spec.md` holds the exact before and after of every change, and the owner has approved and confirmed it (`AGENTS.md` §2)
  - it is applied, with its line in `SPEC.md` §11

### T-JM-130 · The redesign's tokens, sidebar, header and shared parts

- State: done in PR #312
- Areas: shared (`index.css`, `components/`, `components/ui/`); layout; subjects (a new RemoveSubjectDialog)
- Spec: `docs/proposals/ui-redesign.md`; steps in `docs/proposals/ui-redesign-plan.md`, Task 2. After T-JM-129 and T-JM-127. The first into the redesign branch
- Done when:
  - the tokens are the design's §3.1, and a test measures every text pair at 4.5:1 or more
  - the sidebar, header, footer, cards, tables, badges and gauge have the new look, with every feature of the frame still there
  - every touched screen is checked at 375, 768, 1024 and 1440, and at 320 with Easier reading on; every check passes

### T-JM-131 · Redesign the Dashboard and My Subjects

- State: done in PR #313
- Areas: dashboard; subjects; history
- Spec: `docs/proposals/ui-redesign.md`; steps in `docs/proposals/ui-redesign-plan.md`, Task 3. After T-JM-130
- Done when:
  - everything in the design's §4 row for it is still there, each covered by a test that passed on the old screen
  - every touched screen is checked at 375, 768, 1024 and 1440, and at 320 with Easier reading on; every check passes

### T-JM-132 · Redesign Subject Detail

- State: done in PR #314
- Areas: subject-detail; term-records; subjects; history; shared (`EvidenceFiles`, `ScoreQuestionText`)
- Spec: `docs/proposals/ui-redesign.md`; steps in `docs/proposals/ui-redesign-plan.md`, Task 4. After T-JM-131
- Done when:
  - everything in the design's §4 row for it is still there, each covered by a test that passed on the old screen, in all three grade stages
  - every touched screen is checked at 375, 768, 1024 and 1440, and at 320 with Easier reading on; every check passes

### T-JM-133 · Redesign the sandbox

- State: done in PR #315
- Areas: sandbox; shared (`SandboxSubjectPicker`)
- Spec: `docs/proposals/ui-redesign.md`; steps in `docs/proposals/ui-redesign-plan.md`, Task 5. After T-JM-132
- Done when:
  - everything in the design's §4 row for it is still there, each covered by a test that passed on the old screen
  - every touched screen is checked at 375, 768, 1024 and 1440, and at 320 with Easier reading on; every check passes

### T-JM-134 · Redesign Grade Rules

- State: done in PR #316
- Areas: grade-rules
- Spec: `docs/proposals/ui-redesign.md`; steps in `docs/proposals/ui-redesign-plan.md`, Task 6. After T-JM-133
- Done when:
  - everything in the design's §4 row for it is still there, each covered by a test that passed on the old screen, for the student and the professor
  - every touched screen is checked at 375, 768, 1024 and 1440, and at 320 with Easier reading on; every check passes

### T-JM-135 · Redesign Settings, sign-in and the screens not drawn

- State: done in PR #317
- Areas: settings; auth; changelog; shared (`NotFound`, `ErrorBoundary`)
- Spec: `docs/proposals/ui-redesign.md`; steps in `docs/proposals/ui-redesign-plan.md`, Task 7. After T-JM-134
- Done when:
  - everything in the design's §4 row for it is still there, each covered by a test that passed on the old screen
  - every touched screen is checked at 375, 768, 1024 and 1440, and at 320 with Easier reading on; every check passes

### T-JM-136 · A Help page for every role

- State: done in PR #318
- Areas: layout; settings; a new `features/help/`; app (`App.jsx`, `roles.js`)
- Spec: `docs/proposals/ui-redesign.md`; steps in `docs/proposals/ui-redesign-plan.md`, Task 8. F30 (`spec/features.md`). After T-JM-135. Closes T-3 and AUDIT B2
- Done when:
  - `/help` works as F30 says, for each role, and both Help pop-ups are gone
  - no answer promises something the app doesn't do
  - every touched screen is checked at 375, 768, 1024 and 1440, and at 320 with Easier reading on; every check passes

### T-JM-137 · Redesign the professor workspace

- State: done in PR #319
- Areas: professor
- Spec: `docs/proposals/ui-redesign.md`; steps in `docs/proposals/ui-redesign-plan.md`, Task 9. After T-JM-136
- Done when:
  - everything in the design's §4 row for it is still there, each covered by a test that passed on the old screen
  - the class record changes in colour only, and its own tests are unchanged
  - every touched screen is checked at 375, 768, 1024 and 1440, and at 320 with Easier reading on; every check passes

### T-JM-138 · Redesign the parent portal

- State: done in PR #320
- Areas: parent
- Spec: `docs/proposals/ui-redesign.md`; steps in `docs/proposals/ui-redesign-plan.md`, Task 10. After T-JM-137
- Done when:
  - everything in the design's §4 row for it is still there, each covered by a test that passed on the old screen
  - every touched screen is checked at 375, 768, 1024 and 1440, and at 320 with Easier reading on; every check passes

### T-JM-139 · Simple view: the setting, the menu, Home and My Subjects

- State: done in PR #321
- Areas: a new `features/simple-view/` and `pages/student/simple/`; subjects; settings; layout; shared (`hooks/`, `lib/simpleView.js`); app; backend-api (`UpdateProfileRequest`)
- Spec: `docs/proposals/ui-redesign.md`; steps in `docs/proposals/ui-redesign-plan.md`, Task 11. F29 (`spec/features.md`). After T-JM-138
- Done when:
  - `view: simple` is saved on the account and only a student's screens follow it
  - the menu, Home and My Subjects work as F29 says
  - every touched screen is checked at 375, 768, 1024 and 1440, and at 320 with Easier reading on; every check passes

### T-JM-140 · Simple view: Subject Detail

- State: done in PR #322
- Areas: simple-view; term-records; subject-detail; subjects; shared (`lib/simpleView.js`)
- Spec: `docs/proposals/ui-redesign.md`; steps in `docs/proposals/ui-redesign-plan.md`, Task 12. F29. After T-JM-139 and T-JM-127
- Done when:
  - Subject Detail works as F29 says, in all three grade stages
  - the same record shows the same teacher's grade in both views
  - ten scores saved one after another stay inside 60 requests
  - every touched screen is checked at 375, 768, 1024 and 1440, and at 320 with Easier reading on; every check passes

### T-JM-141 · Simple view: My Goal, Help and the switch

- State: done in PR #323
- Areas: simple-view; sandbox (`lib/sandbox.js`); help; settings; app; tooling (`e2e/`, `scripts/screenshots.mjs`)
- Spec: `docs/proposals/ui-redesign.md`; steps in `docs/proposals/ui-redesign-plan.md`, Task 13. F29. After T-JM-140
- Done when:
  - My Goal works as F29 says, and scoring the numbers it shows always reaches the goal
  - settings made in Standard change nothing in it, and are kept
  - the switch is in Settings, Display, for students
  - every touched screen is checked at 375, 768, 1024 and 1440, and at 320 with Easier reading on; every check passes

### T-JM-142 · Simple view when registering

- State: done in PR #324
- Areas: auth; backend-api (`RegisterRequest`, `AuthController`)
- Spec: `docs/proposals/ui-redesign.md`; steps in `docs/proposals/ui-redesign-plan.md`, Task 14. F29 and `spec/api.md` §5.1. After T-JM-141
- Done when:
  - a new student can choose Standard or Simple, and the first screen is already in that view
  - every touched screen is checked at 375, 768, 1024 and 1440, and at 320 with Easier reading on; every check passes

### T-JM-143 · Launch the redesign

- State: done in PRs #325 and #329
- Areas: docs/; CHANGELOG.md; changelog; AGENTS.md; SPEC.md, spec/ (LOCK-spec)
- Spec: `docs/proposals/ui-redesign.md`; steps in `docs/proposals/ui-redesign-plan.md`, Task 15. After T-JM-142. Into the redesign branch, then that branch into `main` as one merge commit
- Done when:
  - the behaviour checklist covers the new screens and has been walked through for each role
  - `SPEC.md` marks F29 and F30 `[BUILT]` through its protocol
  - the owner has tried each role, and the redesign is live

### T-JM-145 · Follow-up fixes from the owner's review

- State: done in PR #328
- Areas: shared (`frontend/src/services/`, `frontend/src/components/DraftInput.jsx`, `frontend/src/lib/format.js`); layout; subjects; term-records; settings; professor (Class settings); CHANGELOG.md, changelog; docs/; SPEC.md, spec/ (LOCK-spec)
- Spec: owner request, 2026-12-24. `docs/proposals/two-tab-fixes-spec.md` changes 4 and 5 (`spec/api.md` §6, F8), through the protocol. After T-JM-143 and T-JM-144. Into the redesign branch, after PR #325
- Done when:
  - a page reloaded in the middle of a save shows the saved value within a few seconds
  - a score that isn't allowed saves nothing (25 out of 20 no longer saves the 2)
  - the add form says "New subject", Settings has no "simulated" or "prototype" wording, Class settings says "Class record tab", and the header greets a professor by first name
  - Simple view's review says so when the student entered no scores of their own
  - `docs/proposals/ui-redesign-built-spec.md` is applied

### T-JM-148 · Fixes from the code review before the launch

- State: done in PR #330
- Areas: term-records; subject-detail; simple-view (`frontend/src/features/simple-view/`, `frontend/src/pages/student/simple/`); shared (`frontend/src/hooks/useLatestTerm.js`); CHANGELOG.md, changelog; AGENTS.md (the test count); docs/BEHAVIOUR_CHECKLIST.md
- Spec: owner request, 2026-12-24, after the code review of `Manla_fix-redesign-follow-ups`. F8, F29 and `spec/roles/professor.md` §8; no spec text changes. After T-JM-145. Into the redesign branch, before the launch (PR #329)
- Done when:
  - a score that couldn't be saved keeps its number, message and Try again while other scores are typed or another term is opened, and "Score saved!" shows only for a saved score
  - in My Goal, goals chosen for two terms are each saved to their own term, and the page stays on the term it opened with
  - Subject Detail shows the grades, tasks and target of a class with Term 1 to Term 3 or one period
  - joining a class from another semester in Simple view opens that semester

---

## Locks

Take a lock exactly like a claim, change its State to
`held by <github-username> for <task> since <YYYY-MM-DD>`, and set it back to `free` once that PR
is merged. See TEAM_WORKFLOW.md §5.

### LOCK-data · Stored data shape

- State: free
- Files: backend/database/migrations/, backend/database/seeders/

### LOCK-deps · Dependencies

- State: free
- Files: frontend/package.json, frontend/package-lock.json

### LOCK-spec · SPEC.md, spec/

- State: free
- Files: SPEC.md, spec/ (changes go through the protocol in AGENTS.md §2)
