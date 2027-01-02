# UI Redesign and Simple View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every screen the new look without losing a feature, and give students a Simple view they can turn on themselves.

**Architecture:** The new look comes mostly from tokens in `frontend/src/index.css`; each screen's layout follows, one area at a time. Simple view is a second set of student pages at the same addresses, over the same hooks, dialogs and `frontend/src/lib/` maths, chosen by a display preference on the account. Everything collects on one redesign branch and launches in a single merge.

**Tech Stack:** React 19 + Vite, Tailwind CSS v4, shadcn/ui on Base UI, Vitest, Playwright Test; Laravel 12, Pest 3. No new dependency and no migration.

**Spec:** [`ui-redesign.md`](ui-redesign.md), "the design" below. Read it with this plan.

## Global Constraints

**Branches**

- Before Task 1, this document's branch is merged.
- Task 1 goes to `main`. After it, make `Manla_feat-ui-redesign` from `main`: the **redesign branch**.
- Tasks 2 to 14 each branch from the redesign branch, and their pull requests go **into the redesign branch**, never `main`. A person opens every pull request.
- Before each task, merge `origin/main` into the redesign branch.
- Board IDs: Task *n* is T-JM-(128 + *n*), so T-JM-129 to T-JM-143.
- The board is on the `board` branch (`docs/TEAM_WORKFLOW.md` §3). Claim a task there before it starts, and set it to `done in PR #n` there once its pull request is merged. `docs/BOARD.md` is never added to any other branch.
- T-JM-127 (stay inside the request limit) is done on `main` before Task 12.

**Every task**

- Each task's requirements include the design's §3.2, §4 and §9.
- Tokens only: no hex and no arbitrary values in components. Khand and General Sans only.
- Text is 14px at least; 12px only for chart axes, badges and eyebrow labels. Touch targets are 44px at least, and 48px in Simple view.
- Text contrast is 4.5 at least. A colour never carries a meaning alone.
- Grade maths stays in `frontend/src/lib/`, pure and tested. Pages and components never redo it.
- Moving code out of a file is a commit of its own that changes nothing else, with the tests passing before and after.
- **"Run every check"** means: in `frontend/`, `npm run lint`, `npm run format:check`, `npm run build`, `node scripts/check-bundle-size.mjs`, `npm test` and `npx playwright test`; and for a back-end change, in `backend/`, `vendor/bin/pint --test` and `vendor/bin/pest`. Then look at each touched screen at 375, 768, 1024 and 1440, and at 320 with Easier reading on.

**Redrawing a screen (Tasks 3 to 10)**

- The drawing is the screen's file in the Figma Make source, `src/v2/pages/`. Take the arrangement from it, never its sizes, colours, sample data or wording. The app's current wording stays.
- Figma text sizes become the app's roles:

| Figma variable | Role |
| --- | --- |
| `--fs-7` to `--fs-13` | `type-small`; `type-caption` for a badge, an eyebrow label or a chart axis |
| `--fs-16`, `--fs-17` | `type-body` |
| `--fs-18` to `--fs-20` | `type-card-title` |
| `--fs-22` to `--fs-25` | `type-section-title` |
| `--fs-27`, `--fs-31` | `type-page-title` |

- **The keep-list comes first.** For each item in the screen's row of the design's §4 that no test covers, write a test and see it **pass on the old screen**. Then redraw, and see it still pass. An existing test changes only where a control moved, and the pull request lists each such change.

## Review Focus

1. A subject the student added themselves has no teacher's grade: Simple view shows the grade with their own scores, not "No scores yet" (Task 11).
2. A professor signs in on a browser where a student used Simple view: Standard screens, normal sizes (Task 11).
3. A young student types a score and taps **Save my score**, or taps a menu link instead: the score is saved exactly once (Task 12).
4. The class has one grading period, or Term 1 to 3, or the address has a term it doesn't use: Simple view shows a real term (Task 12).
5. The rule passes at 60, rounds, or converts scores: the number My Goal shows still reaches the goal (Task 13).
6. A student types ten scores in a minute: every one is saved and the page stays up to date (T-JM-127, Task 12).

---

### Task 1: Spec text (T-JM-129)

**Branch:** `Manla_docs-spec-ui-redesign`, into `main`. Takes LOCK-spec.

**Files:**
- Create: `docs/proposals/ui-redesign-spec.md` (exact before and after)
- Modify, after approval: the files in the design's §7, and `SPEC.md` §11

- [ ] **Step 1:** With the owner's yes, add T-JM-129 to T-JM-143 to `docs/BOARD.md` on the `board` branch, one block for each task here, `todo`, with its files as Areas.
- [ ] **Step 2:** Write the draft from the design's §4.2, §5 and §7, over the spec as it is on `main` after PR #307. New features are F29 (Simple view) and F30 (Help page), `[PLANNED]`.
- [ ] **Step 3:** Show it as one bundle. Apply it only after the two approvals in `AGENTS.md` §2. Commit `docs(spec): describe the redesign, Simple view and the Help page`.

### Task 2: Tokens and the frame (T-JM-130)

**Branch:** `Manla_style-redesign-tokens`

**Files:**
- Create: `frontend/src/test/tokens.test.js`, `frontend/src/components/layout/StudentMenu.jsx`, `frontend/src/features/subjects/components/RemoveSubjectDialog.jsx`
- Modify: `frontend/src/index.css`, `frontend/src/components/layout/{Sidebar,RoleMenu,Header,PageFooter,PageHeading,PageShell}.jsx`, `frontend/src/components/{GradeGauge,GradeStatusBadge,TermNavigation,EmptyState}.jsx`, `frontend/src/components/ui/{card,button,badge,table,input,tabs}.jsx`

**Interfaces:**
- Produces: `<StudentMenu />`, the student's part of the sidebar; `Sidebar` keeps the frame, Settings, Help and Logout
- Produces: `<RemoveSubjectDialog subject={{ enrolmentId, subjectCode, subjectName } | null} open onOpenChange onRemoved />`. It calls `removeEnrolment` and keeps itself open with the API's message on a failure. `onRemoved(enrolmentId)` runs after a success

- [ ] **Step 1:** Move the student's menu and the remove dialog out of `Sidebar.jsx` (799 lines). Run `npm test -- Sidebar`. Expected: PASS, tests unchanged. Commit `refactor(layout): split the student's menu from the sidebar`.
- [ ] **Step 2: Write the failing token test.** It reads `index.css`, resolves `var()` and lays a see-through colour over the one below it:
  - `it("uses the redesign's colours")`: each value in the design's §3.1
  - `it.each(TEXT_PAIRS)("%s on %s is at least 4.5:1")`: `foreground`, `primary`, `muted-foreground`, `success` and `destructive` on `background`, `card` and `secondary`; `foreground`, `primary` and `muted-foreground` on `sidebar`; `primary` on `sidebar-accent`; `primary-foreground` on `primary`; `destructive` on `warning-soft`; `highlight-text` on `highlight-soft`; `warning-foreground` on `warning`; each `criteria-n-on` on `criteria-n`; `foreground` and `record-muted-foreground` on `record-attendance`, with and without `record-band`
  - `it("keeps control outlines at 3:1")`: `input` on `background`, `card` and `secondary`
- [ ] **Step 3:** Run `npm test -- tokens`. Expected: FAIL on the colours. Set the tokens. `--radius: 0.625rem`; `--radius-xl`, `-2xl` and `-3xl` are `--radius` plus 6, 10 and 18px; `--sidebar-width: 16.5rem`. The see-through class record tints and shadows take the new primary. Run again. Expected: PASS. If a pair fails, darken the text token; never lower the limit.
- [ ] **Step 4:** Redraw the sidebar, header, footer and shared parts from the Figma's `src/v2/Shell.tsx`. The bell stays, with no dot. The icon-only sidebar, its pop-out, Ctrl/⌘+B, the phone menu, and the loading, error and empty lines stay.
- [ ] **Step 5:** Run every check on **all** screens, since tokens reach each one. Commit `style(layout): the redesign's colours and frame`.

### Task 3: Dashboard and My Subjects (T-JM-131)

**Branch:** `Manla_style-redesign-subjects`. Drawings: `DashboardV2.tsx`, `MySubjectsV2.tsx`, their Standard parts.

**Files:** Modify `frontend/src/pages/student/{StudentDashboard,SubjectMenu}.jsx`, `frontend/src/features/subjects/components/{EnrolledSubjectsTable,AddSubjectForm,JoinClassForm,LinkPreview,OwnSubjectQuestion}.jsx`, `frontend/src/features/history/components/{AllSubjectsHistory,AllSubjectsPlot,HistoryCard}.jsx`, `frontend/src/components/history-chart/*.jsx`, and the tests beside them.

- [ ] **Step 1:** Keep-list tests, passing on the old screens where missing: the chart's table view opens; a chart point opens its task; the "needs attention" filter shows its count; an own subject has "Your own subject"; a past semester opens and has no Add subject; joining with an own subject of the same code shows the link preview.
- [ ] **Step 2:** Redraw. Leave out the Figma's three tiles (the design's §4.1).
- [ ] **Step 3:** Run every check. Commit `style(subjects): redesign the Dashboard and My Subjects`.

### Task 4: Subject Detail (T-JM-132)

**Branch:** `Manla_style-redesign-subject-detail`. Drawing: `SubjectDetailV2.tsx`, its Standard part. The end-of-semester parts and questions aren't drawn; they take the same cards, badges and spacing.

**Files:** Modify `frontend/src/pages/student/SubjectDetail.jsx`, `frontend/src/features/term-records/components/*.jsx`, `frontend/src/features/subjects/components/{FinalGradeSummary,GradeReviewPanel,ScoreChangeHistory,ScoreChangeItem,AttendanceCard,CelebrationDialog}.jsx`, `frontend/src/features/history/components/SubjectGradeHistory.jsx`, `frontend/src/components/{EvidenceFiles,ScoreQuestionText}.jsx`, and the tests beside them.

- [ ] **Step 1:** Keep-list tests, passing on the old screen where missing: every attendance session is listed with its date and mark; the official breakdown opens; `?task=` highlights its row; the three stages (`entering`, `under_review`, `finalized`) each show what F27's table says; the reopened reason shows; More has "Ask about this score" or "See your question".
- [ ] **Step 2:** Redraw, in all three stages and for an own subject.
- [ ] **Step 3:** Run every check. Commit `style(subject-detail): redesign Subject Detail`.

### Task 5: Sandbox (T-JM-133)

**Branch:** `Manla_style-redesign-sandbox`. Drawing: `SandboxV2.tsx`, its Standard part.

**Files:** Modify `frontend/src/pages/student/TargetGradeSandboxPage.jsx`, `frontend/src/features/sandbox/components/TargetGradeSandbox.jsx`, `frontend/src/components/SandboxSubjectPicker.jsx`, and the tests beside them. Create `frontend/src/features/sandbox/components/{SandboxResult,SandboxCriteriaTable,DraftScores}.jsx`.

- [ ] **Step 1:** Move those three parts out of `TargetGradeSandbox.jsx` (800 lines). Tests unchanged and passing. Commit `refactor(sandbox): split the sandbox into its parts`.
- [ ] **Step 2:** Keep-list tests, passing on the old screen where missing: each of the five results; upcoming tasks and expected % for each criterion; a draft score changes the plan and not the record; a failed save shows Try again; a closed subject shows its message and its link back.
- [ ] **Step 3:** Redraw. Run every check. Commit `style(sandbox): redesign the sandbox`.

### Task 6: Grade Rules (T-JM-134)

**Branch:** `Manla_style-redesign-rules`. Drawings: `GradeRulesV2.tsx`, `RuleV2.tsx`.

**Files:** Modify `frontend/src/pages/student/{GradeRules,RuleDetailPage}.jsx`, `frontend/src/features/grade-rules/components/*.jsx`, and the tests beside them.

- [ ] **Step 1:** Keep-list tests, passing on the old screen where missing: a third level can be added; a pill handle can be dragged and moved by keyboard; each rule setting (conversion, component totals, empty tasks, rounding, passing grade, grade scale, descriptors) is shown and saved; pie, table and formula show the same shares; deleting a rule in use asks for its replacement; a finalized class's rule is locked.
- [ ] **Step 2:** Redraw, for the student and the professor. The Figma's own setting names aren't used.
- [ ] **Step 3:** Run every check. Commit `style(rules): redesign Grade Rules`.

### Task 7: Settings, sign-in and the screens not drawn (T-JM-135)

**Branch:** `Manla_style-redesign-settings`. Drawings: `SettingsV2.tsx`, `LoginV2.tsx`.

**Files:** Modify `frontend/src/pages/settings/GlobalSettings.jsx`, `frontend/src/features/settings/components/*.jsx`, `frontend/src/features/settings/buttonStyles.js`, `frontend/src/pages/auth/LoginRegister.jsx`, `frontend/src/features/auth/components/*.jsx`, `frontend/src/pages/{NotFound,Changelog}.jsx`, `frontend/src/components/ErrorBoundary.jsx`, `frontend/src/features/changelog/components/ReleaseCard.jsx`, and the tests beside them.

- [ ] **Step 1:** Keep-list tests, passing on the old screens where missing: guardian email; Remove on a linked parent; when a new link code stops working; the password asked before deleting an account; the try-it hero edits for student and professor; the demo-account hint; "Choose a new password".
- [ ] **Step 2:** Redraw. Not found, the error screen and What's new keep their content.
- [ ] **Step 3:** Run every check, for each role's Settings. Commit `style(settings): redesign Settings and sign-in`.

### Task 8: Help page (T-JM-136)

**Branch:** `Manla_feat-help-page`. Drawing: `HelpV2.tsx`.

**Files:**
- Create: `frontend/src/pages/Help.jsx`, `frontend/src/pages/Help.test.jsx`, `frontend/src/features/help/questions.js`, `frontend/src/features/help/questions.test.js`
- Modify: `frontend/src/app/{App.jsx,roles.js,roles.test.js}`, `frontend/src/components/layout/Sidebar.jsx`, `frontend/src/pages/settings/GlobalSettings.jsx`, `frontend/src/features/settings/components/SecuritySection.jsx`, `frontend/src/features/settings/hooks/useGlobalSettings.js`

**Interfaces:**
- Produces: `HELP_TOPICS: { student | professor | parent: [{ id, title, description }] }`, `HELP_QUESTIONS: [{ id, role, topic, question, answer }]`, and `findQuestions({ role, topic = null, query = "" }): HELP_QUESTIONS[]`, which ignores case and looks in the question and the answer
- Produces: the route `/help`, any signed-in role

- [ ] **Step 1: Write the failing tests**
  - `findQuestions`: only the role's questions; topic and query together; `"  GRADE "` finds "grade"; no match gives `[]`
  - every topic of every role has at least two questions, and every question's topic exists
  - no answer matches `/csv|export your gradebook|submit(ting)? (your )?(work|assignment)/i`; today's two pop-ups promise those, and the app doesn't do them
  - `canOpen("parent", "/help")` is true, and signing in returns to `/help`
  - the page: a question opens and closes with `aria-expanded`; a search with no match says "No matching questions" with "Show all questions"
  - Settings' Help button goes to `/help` from every section (AUDIT B2); each role's menu has Help
- [ ] **Step 2:** Run `npm test -- Help questions roles`. Expected: FAIL. Implement. Student topics: Subjects and tasks, Grades and targets, Account settings. Professor: Classes and students, Scores and final grades, Account settings. Parent: Linking a student, Reading grades, Account settings. Check each answer against `spec/`. Delete both help pop-ups and `helpDialog`. Run again. Expected: PASS.
- [ ] **Step 3:** Run every check. Commit `feat(help): a Help page for every role`.

### Task 9: Professor workspace (T-JM-137)

**Branch:** `Manla_style-redesign-professor`. Drawings: `ClassesV2.tsx`, `ClassStudentsV2.tsx`, `ClassSettingsV2.tsx`, and `ClassRecordV2.tsx` for its colours only.

**Files:** Modify `frontend/src/pages/professor/*.jsx`, `frontend/src/features/professor/components/*.jsx`, and the tests beside them. In `ClassRecord.jsx`, `Record*.jsx` and `SummarySheet.jsx`, change class names only.

- [ ] **Step 1:** Keep-list tests, passing on the old screens where missing: the Final grades tab in all three stages; the questions list with Acknowledge and a reply; missing tasks; the join code. The class record's own tests stay exactly as they are.
- [ ] **Step 2:** Redraw everything except the class record's structure. The Final grades tab and the questions list aren't drawn; they take the same cards, badges and spacing. Look at the record with `php artisan app:demo-roster`, full screen and windowed.
- [ ] **Step 3:** Run every check. Commit `style(professor): redesign the professor workspace`.

### Task 10: Parent portal (T-JM-138)

**Branch:** `Manla_style-redesign-parent`. Drawings: `ParentStudentsV2.tsx`, `ParentStudentV2.tsx`.

**Files:** Modify `frontend/src/pages/parent/*.jsx`, `frontend/src/features/parent/components/*.jsx`, and the tests beside them.

- [ ] **Step 1:** Keep-list tests, passing on the old screens where missing: all three ways to link; a waiting and a declined request; Remove; the "Under review" and "Final" badges; the student's own scores never appear.
- [ ] **Step 2:** Redraw. Run every check. Commit `style(parent): redesign the parent portal`.

### Task 11: Simple view: the setting, the menu, Home and My Subjects (T-JM-139)

**Branch:** `Manla_feat-simple-view-home`. Drawings: the Junior parts of `DashboardV2.tsx` and `MySubjectsV2.tsx`.

**Files:**
- Move: `frontend/src/features/settings/hooks/useDisplayPreferences.js` and its test to `frontend/src/hooks/`
- Create: `frontend/src/hooks/{useSimpleView,useTeacherWord}.js`, `frontend/src/app/StudentView.jsx`, `frontend/src/lib/simpleView.js`, `frontend/src/components/layout/SimpleMenu.jsx`, `frontend/src/features/simple-view/lib/simpleText.js`, `frontend/src/features/simple-view/components/{SimpleSubjectCard,NextStepCard,SimpleAddSubject,SimpleAddByHand}.jsx`, `frontend/src/features/subjects/hooks/useAddSubjectForm.js`, `frontend/src/pages/student/simple/{SimpleHome,SimpleSubjects}.jsx`, and tests beside each
- Modify: `frontend/src/index.css`, `frontend/src/app/{App,main}.jsx`, `frontend/src/components/layout/Sidebar.jsx`, `frontend/src/features/subjects/components/{AddSubjectForm,JoinClassForm,LinkPreview,OwnSubjectQuestion}.jsx`, `frontend/src/features/subjects/lib/linkPreview.js`, `backend/app/Http/Requests/Profile/UpdateProfileRequest.php`, `backend/tests/Feature/Api/ProfileTest.php`, `AGENTS.md` §5

**Interfaces:**
- Consumes: `RemoveSubjectDialog` (Task 2)
- Produces, PHP: `DISPLAY_PREFERENCES = ['reading' => ['easier'], 'view' => ['simple']]`
- Produces, hooks: `useSimpleView(): boolean`, true when the preference is `simple` and the user is a student, or isn't known yet while the session loads. `data-view="simple"` is on `<html>` exactly when it is true. `useTeacherWord(): "teacher" | "professor"`
- Produces: `<StudentView standard={<X />} simple={<SimpleX />} />`
- Produces, `lib/simpleView.js`:
  - `getShownGrade(enrolment, termKey = null): { grade: number | null, source: "teacher" | "mine" | null }`. The official grade if there is one, otherwise the expected one, never the expected one once released. `null` for `termKey` means the final grade so far
  - `getShownStatus(enrolment, termKey = null): { key: "passing" | "below" | "none", schoolLabel: string | null }`, for the grade shown; `schoolLabel` is the rule's descriptor
  - `getNextStep(enrolments): { kind: "addSubject" | "checkGrade" | "needsHelp" | "addScore" | "done" | "planGoal", enrolmentId: number | null, subjectName: string | null }`, the first that fits in the design's §5.4
- Produces, `simpleText.js`: `STATUS_WORDS = { passing: "Doing well", below: "Needs help", none: "No scores yet" }`, `GRADE_WORDS = { teacher: "Teacher's grade", mine: "Grade with my scores" }`
- Produces: `useAddSubjectForm({ enrolments, initialSection, templatesOnly = false, onAdded })`, holding `AddSubjectForm`'s fields, checks and sending. With `templatesOnly` the rules are those with `isTemplate`, starting on the last one used, otherwise on none

- [ ] **Step 1:** Two commits that change no behaviour, tests unchanged: move `useDisplayPreferences.js`; take `useAddSubjectForm` out of `AddSubjectForm.jsx`.
- [ ] **Step 2: Write the failing setting tests**
  - Pest: `view: simple` is saved beside `reading: easier` and removes neither; `view: null` clears only it; `view: "tiny"` is 422 `This display setting isn't available.`
  - `useSimpleView`: true for a student; false for a professor and a parent with the same saved copy, and `<html>` has no `data-view`; false once signed out; a student on a new browser starts in Standard and is in Simple, at the same address, once the profile has loaded
- [ ] **Step 3:** Run them. Expected: FAIL. Implement. Under `:root[data-view="simple"]`, unlayered: `--spacing-control`, `-sm` and `-touch` 3rem, `-lg` 3.5rem, `--sidebar-width` 20rem, `--text-small-size` 1rem, `--text-caption-size` 0.875rem. `type-small` and `type-caption` read the last two, with today's sizes as defaults, so shared dialogs and Settings grow too. Run again. Expected: PASS.
- [ ] **Step 4: Write the failing `simpleView` tests**
  - an own subject with one score of the student's: `source: "mine"`, its grade, and a real status
  - an official 72.4 with an expected 80 and a pass of 75: `teacher`, 72.4, `below`
  - under review with no official score: `{ grade: null, source: null }`, although the student has scores
  - no score of either kind: `none`
  - descriptors: `schoolLabel` is "Connecting" at 78 with the DepEd template; null without descriptors
  - `getNextStep`: one test for each kind, and one for each pair of neighbours in the order, showing which wins; `needsHelp` picks the lowest grade and never a closed subject
- [ ] **Step 5:** Run them. Expected: FAIL. Implement over `calculateOfficialGrade`, `calculateUnofficialGrade`, their final versions, `getGradeStatus` and `gradeStatus.js`. Run again. Expected: PASS.
- [ ] **Step 6: Write the failing page tests**, then implement
  - the menu has exactly Home, My Subjects, My Goal, Settings, Help, Log out. My Goal goes to `/student/goal` (Task 13)
  - Home: "Hi, Ysa!", one next-step card, one card for each subject with its grade, its grade's name, its status in words and **Open**; loading, "couldn't load" and no-subject states
  - My Subjects: More on a card has Remove, with the confirmation, and not on a closed subject; "See older subjects" lists past semesters
  - **Add a subject**: "What is your class code?", **Find my class**, **Join**; with an own subject of the same code, the link preview appears; messages say "teacher"
  - **I don't have a code**: only templates are listed; with none used before, nothing is chosen and sending says "Please choose a grading rule."; "Not sure? Ask your teacher for a class code."
  - in Standard, the same components still say "professor"
- [ ] **Step 7:** Run every check, setting the value with `PATCH /api/profile`, also with Easier reading on. Commit `feat(simple-view): Home and My Subjects in Simple view`.

### Task 12: Simple view: Subject Detail (T-JM-140)

**Branch:** `Manla_feat-simple-view-subject`. Drawing: the Junior part of `SubjectDetailV2.tsx`.

**Files:**
- Create: `frontend/src/features/term-records/hooks/useScoreSaver.js`, `frontend/src/features/term-records/components/AddTaskForm.jsx`, `frontend/src/features/simple-view/components/{SimpleScoreRow,SimpleGrade,SimpleGradeReview,SimpleMore}.jsx`, `frontend/src/pages/student/simple/SimpleSubjectDetail.jsx`, and tests beside each
- Modify: `frontend/src/features/term-records/components/{CurrentTermRecords,AskAboutScoreDialog,QuestionDialog}.jsx`, `frontend/src/features/subjects/hooks/useSubjectDetail.js`, `frontend/src/features/subjects/components/{AttendanceCard,ScoreChangeHistory,ScoreChangeItem}.jsx`, `frontend/src/lib/simpleView.js`, `frontend/src/features/simple-view/lib/simpleText.js`, `frontend/src/app/App.jsx`

**Interfaces:**
- Consumes: `StudentView`, `useTeacherWord`, `getShownGrade`, `getShownStatus` (Task 11)
- Produces: `useScoreSaver({ enrolment, termKey, onEnrolmentChange, onRefused }): { saveError, invalidScoreId, savingScores, unsavedScore, checkScore(criterionId, taskId, text): boolean, saveTaskScore(criterionId, taskId, text): Promise<boolean>, retry(): Promise<boolean>, clearError() }`. The promise is true only when the API saved it
- Produces: `<AddTaskForm enrolment termKey criteria onAdded={(criterionId, task) => …} onRefused onCancel />`
- Produces: `getLatestTermKey(enrolment, terms): string`, the last of the class's terms with a score of either kind, otherwise the first; `useSubjectDetail(subjectId, { openLatest = false } = {})`, used only when the address has no `?term=`
- Produces, `simpleText.js`: `QUESTION_WORDS`, `STUDENT_STATUS` with "Seen by your teacher"

- [ ] **Step 1:** Take `useScoreSaver` and `AddTaskForm` out of `CurrentTermRecords.jsx` (714 lines), one commit each. `npm test -- CurrentTermRecords ScoreQuestions SubjectDetail`: PASS, tests unchanged.
- [ ] **Step 2: Write the failing tests**
  - `getLatestTermKey`: midterm with one own score wins over a full prelim; no scores gives the first term; a one-period class gives its only term; Term 1 to 3 works; `?term=finals` on a one-period class shows its only term
  - typing 18 and pressing **Save my score** sends one `PUT` and says "Score saved!"; typing and then opening a menu link also sends one; pressing it with nothing typed sends none
  - 25 out of 20 is refused as it is typed, with "Enter a score between 0 and 20."; a 422 puts the old score back; no connection keeps the typed one with **Try again**, and never says "Score saved!"
  - a teacher's score has a lock and "From your teacher", and no box
  - the gauge shows the teacher's grade with the goal's marker; "Grade with my scores" shows when it differs, takes the gauge when there is no teacher's grade, and is absent when equal
  - no weight, percentage of the term, chart or draft appears
  - **Ask my teacher** on a teacher's task only; the question's status in words
  - under review: "Your final grade is ready to check", "Check before" with its date, and "Your teacher has 15. You wrote 18." or "Your teacher has no score. You wrote 18."; finalized: "Final grade", a lock, no box and no **Plan my goal**; reopened: the date and the reason; a past semester says why it is closed
  - More holds attendance (absent when the class doesn't take it), changed scores, adding an own task (absent when closed) and, under review, where the points come from
  - the same record shows the same teacher's grade in both views, in every stage
  - attendance and changed scores are read only once More is open, so a save with More closed asks for neither
  - ten scores saved one after another stay inside 60 requests, the reads after each save included
- [ ] **Step 3:** Run them. Expected: FAIL. Implement. `SimpleScoreRow` uses `DraftInput`, and its button blurs the box, so typing, Enter, leaving and the button all save through one path. Run again. Expected: PASS.
- [ ] **Step 4:** Run every check in all three stages. Commit `feat(simple-view): Subject Detail in Simple view`.

### Task 13: Simple view: My Goal, Help and the switch (T-JM-141)

**Branch:** `Manla_feat-simple-view-goal`. Drawing: the Junior part of `SandboxV2.tsx`.

**Files:**
- Create: `frontend/src/pages/student/simple/{SimpleGoalPick,SimpleGoal}.jsx`, `frontend/src/pages/SimpleHelp.jsx`, `frontend/src/features/simple-view/components/GoalAnswer.jsx`, `frontend/e2e/simpleView.spec.js`, and tests beside each
- Modify: `frontend/src/lib/{sandbox,simpleView}.js`, `frontend/src/features/help/questions.js`, `frontend/src/app/App.jsx`, `frontend/src/features/settings/{components/DisplaySection.jsx,hooks/useGlobalSettings.js}`, `frontend/src/pages/settings/GlobalSettings.jsx`, `frontend/scripts/screenshots.mjs`

**Interfaces:**
- Consumes: `getLatestTermKey` (Task 12), `findQuestions`' data file (Task 8)
- Produces, `sandbox.js`: `withoutPlanSettings(record, termKey)`, the record without that term's `criteria`, `draftScores`, `upcomingAT`, `upcomingTLA` and `expectedExamScore`, keeping both targets. It never changes its argument
- Produces, `simpleView.js`:
  - `getGoalChoices(passingGrade): number[]`: the passing grade, 80, 85 and 90, sorted, without repeats or anything below passing
  - `getGoalAnswer(enrolment, termKey, goal): { kind, needed, taskCount, best, grade, guessed: [{ name }], tasks: [{ taskId, title, needed, maxScore }] }`. `kind`: `needed` (90 or less), `big` (above 90), `reached`, `tooFar`, `complete`, `noPlan`. `needed` rounds up, at most 100; a task's `needed` rounds up, at most its maximum; `best` rounds down
- Produces: `SIMPLE_QUESTIONS: [{ id, question, answer }]`; `toggleSimpleView()` in `useGlobalSettings`

- [ ] **Step 1: Write the failing maths tests**
  - drafts, upcoming counts and expected percentages from Standard change nothing in `getGoalAnswer`, and are still in the record afterwards
  - the sandbox's own target is neither read nor changed
  - a criterion with no task is in `guessed` by name and counts in `taskCount`
  - for the default rule, one passing at 60, one that rounds, one with a linear base of 40 and one with a conversion table: give every open task its own `needed`, and `calculateUnofficialGrade` is at or above the goal
  - each `kind`, with 90 and 90.01 on the two sides of `needed` and `big`
  - `getGoalChoices(75)` is `[75, 80, 85, 90]`; `(80)` is `[80, 85, 90]`; `(60)` is `[60, 80, 85, 90]`; `(95)` is `[95]`
- [ ] **Step 2:** Run `npm test -- sandbox simpleView`. Expected: FAIL. Implement over `getSandboxPlan(withoutPlanSettings(…), rule, termKey, goal)`. Run again. Expected: PASS.
- [ ] **Step 3: Write the failing page tests**, then implement
  - `/student/goal` lists only subjects where `canPlan` is true, and says so when there are none; in Standard it goes to `/student/subject`
  - choosing 85 sends `PATCH …/terms/prelim { desiredFinalGrade: 85 }` and nothing else, and shows the answer; the current goal is marked as chosen, and one outside the choices is in **Another number**
  - **Another number** refuses an empty box, 101 and letters with "Enter a target grade from 0 to 100."
  - each kind's sentence from the design's §5.4; "This counts 1 Exam your teacher hasn't added yet."; the open tasks' own numbers
  - a failed save keeps the answer, with "Your goal wasn't saved." and **Try again**
  - term tabs show when the class has more than one term; a closed subject shows why, with a link back
- [ ] **Step 4:** Six questions in `SIMPLE_QUESTIONS`, on: the teacher's grade, the grade with my scores, adding a score, my goal, a wrong score, and going back to Standard. Tests: `/help` shows them in Simple view and the full page in Standard.
- [ ] **Step 5:** The switch, tests first: for students only, "Simple view", "Bigger text and simpler screens, one thing at a time."; it saves `{ view: "simple" }` or `{ view: null }`, changes the menu at once and stays on Settings; a failed save turns it back with the API's message; Easier reading keeps its value.
- [ ] **Step 6:** One end-to-end test: turn Simple view on, add a subject by hand, add a task, save a score, set a goal, reload, turn it off, and find the target and the score in Standard. In `screenshots.mjs`, shoot the Simple screens by answering `GET /api/profile` with `view: simple`, so the seed data stays as it is.
- [ ] **Step 7:** Run every check. Commit `feat(simple-view): My Goal, Help and the switch`.

### Task 14: Simple view when registering (T-JM-142)

**Branch:** `Manla_feat-simple-view-register`

**Files:** Modify `backend/app/Http/Requests/Auth/RegisterRequest.php`, `backend/app/Http/Requests/Profile/UpdateProfileRequest.php`, `backend/app/Http/Controllers/Auth/AuthController.php`, `backend/tests/Feature/Api/AuthTest.php`, `frontend/src/services/auth.js`, `frontend/src/features/auth/hooks/useAuthForm.js`, `frontend/src/pages/auth/LoginRegister.jsx`, and their tests.

**Interfaces:**
- Produces, PHP: `UpdateProfileRequest::displayPreferenceRules(): array` and `::displayPreferenceMessages(): array`, used by both requests
- Produces, JS: `register({ …, displayPreferences })`, left out of the request when undefined

- [ ] **Step 1: Write the failing tests**
  - Pest: registering with `displayPreferences: {view: simple}` saves it on the new profile; without it the column is null; a wrong value is 422 and makes no account
  - the form: "How should your screens look?" with **Standard** chosen, **Simple**, and "You can change this anytime in Settings.", only while Student is chosen; choosing Simple and then Professor sends no `displayPreferences`; after registering with Simple, the first screen is Simple Home, with no Standard Dashboard before it
- [ ] **Step 2:** Run them. Expected: FAIL. Implement; the form applies the choice with `setDisplayPreferences` before it opens the landing page. Run again. Expected: PASS.
- [ ] **Step 3:** Run every check. Commit `feat(auth): choose Simple view when registering`.

### Task 15: Launch (T-JM-143)

**Branch:** `Manla_docs-launch-redesign`, into the redesign branch; then the redesign branch into `main`.

**Files:** `docs/BEHAVIOUR_CHECKLIST.md`, `CHANGELOG.md`, `frontend/src/features/changelog/releases.js`, `AGENTS.md` §4 and §5, `docs/proposals/README.md`; `SPEC.md` and `spec/` through the protocol (LOCK-spec)

- [ ] **Step 1:** Add a Simple view section and the Help page to the behaviour checklist. Update the changelog, What's new, test counts and folder list.
- [ ] **Step 2:** Propose F29 and F30 as `[BUILT]`, and every spec line the redesign changed, through the two approvals.
- [ ] **Step 3:** Go through the design's §4 table once more against the whole app, one row at a time, then the whole behaviour checklist for each role. Write each failure down as a task on the redesign branch; the launch waits for them.
- [ ] **Step 4:** The owner tries every role on a local build of the redesign branch. Two or three younger students try Simple view: find a grade, save a score, set a goal, join a class. What they get stuck on is fixed before Simple view is announced.
- [ ] **Step 5:** Merge `origin/main` in, run every check, and push. The owner opens the pull request from the redesign branch to `main` and merges it with a merge commit.
- [ ] **Step 6:** On the live site, sign in as each demo role, open each menu item, and turn Simple view on and off. If something serious fails, revert the merge commit.
- [ ] **Step 7:** Propose the follow-up tasks to the owner: the defense guide, and the QA tasks with Simple view.
