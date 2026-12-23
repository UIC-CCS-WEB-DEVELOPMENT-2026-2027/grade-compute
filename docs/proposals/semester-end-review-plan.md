# End of the Semester and Grade Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give a professor's class a clear end (entering scores, under review, finalized), help students check their grades before they are locked, and let them ask about a score with evidence.

**Architecture:** The class stores its grade status, and one support class makes every move between statuses. One middleware refuses every write to a finalized class. The browser turns the status into a stage, and every screen that shows a grade asks that one function what to show. The review's numbers are pure functions in `frontend/src/lib/`.

**Tech Stack:** Laravel 12, Pest 3; React 19 + Vite, shadcn/ui on Base UI, Vitest, Playwright Test. No new dependency.

**Spec:** [`semester-end-review.md`](semester-end-review.md)

## Global Constraints

- Starts after T-JM-118. One board task, one branch, one pull request, stacked and merged in order.
- Spec text goes through `AGENTS.md` §2 first (Task 1). Migrations and checks as in [`remove-admin-role-plan.md`](remove-admin-role-plan.md), Global Constraints.
- A professor never sees a student's own score, except the one the student included in a question. Every new professor endpoint has a test for this.
- Grade maths lives in `frontend/src/lib/`, pure and tested. Components never redo it.
- Colour is never the only signal: each score row also has a word.
- Wording stays supportive: "Check these before your grade is final", never "error" or "mistake".
- Exact messages:
  - finalized, to the professor: `The grades of this class are finalized. Reopen them to make changes.`
  - finalized, to the student: `The grades of this subject are finalized, so it can't be changed.`
  - past semester, to the student: `This semester has ended, so this subject can't be changed.`

## Review Focus

1. The professor saves the class record in one tab while finalizing in another: the save is refused whole, and what was typed stays on screen (Task 2).
2. A rule is shared: editing or deleting it must not move a finalized class's grades (Task 2).
3. A class with no official scores at all goes under review: the student sees "No official grade yet" and no gap, not `NaN` or a drop to 0 (Task 4).
4. A rule that counts empty tasks as zero, or that rounds or converts: the gap's parts still add up to the gap (Task 4).
5. An iPhone photo (HEIC), a renamed `.exe` or a broken PDF as evidence: refused with a clear message, and the typed question stays (Task 5).

---

### Task 1: Spec text (T-JM-119)

**Branch:** `Manla_docs-spec-semester-end`. Takes LOCK-spec.

**Files:**
- Create: `docs/proposals/semester-end-review-spec.md` (exact before and after)
- Modify, after approval: the files in the design doc §10, and `SPEC.md` §11

- [ ] **Step 1:** Write the draft from the design doc §3 to §9 and the interfaces below. New features take the next free numbers in `spec/features.md`.
- [ ] **Step 2:** Show it as one bundle; apply it only after the two approvals, as in the first plan's Task 1. Commit `docs(spec): describe the end of the semester and the grade review`.

### Task 2: A class's grade status and its lock (T-JM-120)

**Branch:** `Manla_feat-class-grade-status`. Takes LOCK-data.

**Files:**
- Create: `backend/database/migrations/*_add_grade_status_to_school_classes_table.php`, `*_create_grade_status_changes_table.php`, `backend/app/Models/GradeStatusChange.php`, `backend/app/Support/GradeStatus.php`, `backend/app/Http/Middleware/EnsureGradesAreOpen.php`, `backend/app/Http/Controllers/Professor/GradeStatusController.php`, `backend/app/Http/Requests/Professor/{ReleaseGradesRequest,ReopenGradesRequest}.php`, `backend/tests/Feature/Api/GradeStatusTest.php`
- Modify: `backend/routes/api.php`, `backend/bootstrap/app.php`, `backend/app/Models/SchoolClass.php`, `backend/app/Http/Controllers/{JoinController,RuleController}.php`, `backend/app/Http/Controllers/Professor/{ClassRecordController,OfficialScoreController}.php`, `backend/app/Http/Resources/{ProfessorClassResource,RuleResource}.php`
- Create: `frontend/src/features/professor/components/{FinalGradesTab,ReleaseGradesDialog,FinalizeGradesDialog,ReopenGradesDialog}.jsx`, `FinalGradesTab.test.jsx`
- Modify: `frontend/src/pages/professor/ProfessorClassDetail.jsx`, `frontend/src/features/professor/components/{ClassRecord,RecordToolbar,RosterList,JoinCodeCard,AddStudentForm,ClassSettingsCard,AttendanceSettingsCard,ClassGradingSettings}.jsx`, `frontend/src/pages/student/RuleDetailPage.jsx`, `frontend/src/services/classes.js`

**Interfaces:**
- Produces, PHP:
  - `SchoolClass::GRADE_STATUSES = ['entering', 'under_review', 'finalized']`, `$class->isFinalized(): bool`
  - `GradeStatus::release(SchoolClass, User, ?string $reviewUntil): void`, `::finalize(SchoolClass, User): void`, `::reopen(SchoolClass, User, string $reason): void`. Each locks the class row, writes one `grade_status_changes` row and answers 409 `This class's grades have already moved on.` from any other status
  - `GradeStatus::blockers(SchoolClass): array<string,string>`: empty until Task 5
  - `GradeStatus::ensureOpen(SchoolClass): void`: reads the class with `sharedLock()`, 403 when finalized; for use inside a transaction
  - middleware alias `grades.open`: finds the class from the route's `class`, `task` or `session`. It refuses only that class's own professor, so anyone else still gets the policy's 404
- Produces, API: `GET /api/classes/{class}/grades` gives `{status, releasedAt, reviewUntil, finalizedAt, missingScores: [{taskId, title, term, count}], history: [{from, to, reason, changedBy, changedAt}]}`; `POST …/grades/release {reviewUntil?}`, `POST …/grades/finalize`, `POST …/grades/reopen {reason}` answer the same shape
- Produces: `gradeStatus` on the professor's class; `isLocked` on a rule used by a finalized class
- Produces, JS: `ClassRecord` takes `readOnly`; `fetchGradeStatus`, `releaseGrades`, `finalizeGrades`, `reopenGrades`

- [ ] **Step 1: Write the failing status tests**
  - each allowed move, with its times and its history row; each other move is 409 and writes nothing
  - reopening needs a reason (1 to 200 characters), clears `finalized_at` and keeps `released_at`
  - `reviewUntil` before today in Manila is 422 `Choose today or a later date.`
  - another professor is 404; a student is 403
  - `missingScores` counts the enrolled students with no official score per task, and never custom tasks
- [ ] **Step 2: Write the failing lock test**, one data set over every professor write: `PATCH` and `DELETE /classes/{class}`, both `join-code` routes, `POST` and `DELETE` students, `POST /classes/{class}/tasks`, `PATCH` and `DELETE /tasks/{task}`, `PUT official-scores`, `PUT record`, `POST sessions`, `DELETE /class-sessions/{session}`, `PUT marks`. Finalized: 403 with the message, and nothing changed. Under review: allowed. Then:
  - `it('covers every professor write route')` reads the router and fails if a `POST`, `PUT`, `PATCH` or `DELETE` route under `role:professor` on a class, task or session has no `grades.open`, apart from the three `grades/*` moves
  - joining a finalized class is 403 `The grades of this class are finalized, so it can't be joined.`
  - `PUT` and `DELETE` on a rule a finalized class uses is 422 `A finalized class uses this rule. Duplicate it to make changes.`; duplicating it is 201
- [ ] **Step 3:** Run `vendor/bin/pest tests/Feature/Api/GradeStatusTest.php`. Expected: FAIL. Implement; `ClassRecordController` and `OfficialScoreController` also call `ensureOpen` first inside their transactions. Run again. Expected: PASS.
- [ ] **Step 4: Write the failing browser tests**, then implement. A fourth tab, **Final grades** (`?tab=grades`), shows the status, its dates, the missing scores and the one next action. Release warns `4 students have no score for Finals Exam. Release anyway?` and offers **Review until**. Finalize says `This locks the final grades of CS301 BSCS-3A. Students see them as final.` Reopen needs its reason. With `readOnly`, `ClassRecord.commit()`, `startEdit()` and paste do nothing, the edit items leave the menus, Save goes, and copying still works. A 403 on Save keeps the unsaved cells. The settings, roster and join code cards show their values without their forms.
- [ ] **Step 5:** Run every check, look at the tab and the record at the four widths, commit `feat(professor): release, finalize and reopen a class's grades`.

### Task 3: What the student and the parent see (T-JM-121)

**Branch:** `Manla_feat-grades-by-status`

**Files:**
- Create: `frontend/src/lib/gradeStatus.js` and its test, `backend/app/Support/StudentEdits.php`, `backend/tests/Feature/Api/PastSemesterTest.php`, `frontend/src/features/subjects/components/FinalGradeSummary.jsx`, `frontend/src/features/term-records/components/TermTaskRow.jsx`
- Modify, back end: `backend/app/Support/Semesters.php`, `backend/app/Http/Controllers/EnrolmentController.php`, `backend/app/Http/Requests/Enrolment/{UpdateScoreRequest,StoreCustomTaskRequest,UpdateTargetRequest,UpdateTermPlanRequest}.php`, `backend/app/Http/Resources/{EnrolmentResource,ParentEnrolmentResource}.php`, `backend/routes/api.php`
- Modify, front end: `frontend/src/lib/{subjects,history}.js`, `frontend/src/pages/student/{StudentDashboard,SubjectMenu,SubjectDetail,TargetGradeSandboxPage}.jsx`, `frontend/src/features/subjects/{hooks/useSubjectDetail.js,components/EnrolledSubjectsTable.jsx}`, `frontend/src/features/term-records/components/CurrentTermRecords.jsx`, `frontend/src/features/history/components/*.jsx`, `frontend/src/components/SandboxSubjectPicker.jsx`, `frontend/src/components/layout/Sidebar.jsx`, `frontend/src/features/parent/components/OfficialSubjectView.jsx`, `frontend/src/services/semesters.js`

**Interfaces:**
- Produces, PHP: `Semesters::isPast(string $semester, string $academicYear, ?Carbon $at = null): bool`; `StudentEdits::reasonClosed(Enrolment): ?string` and `::ensureOpen(Enrolment): void` (403). A student's own subject is never closed
- Produces, API: the enrolment's `class` gains `gradeStatus`, `releasedAt`, `reviewUntil`, `finalizedAt` and `reopened: {at, reason} | null`; the enrolment gains `canEdit`. The parent's gains `gradeStatus` only. `GET /api/enrolments/semesters` gives `[{semester, academicYear, isCurrent}]`: the current one, then the student's others, newest first; its route goes before `/enrolments/{enrolment}`
- Produces, JS: `getGradeStage(enrolment): "entering" | "review" | "final"`; `showsExpected(enrolment): boolean` (`entering` only); `getGradeHistory(record, rule, termKey, { officialOnly = false } = {})`

- [ ] **Step 1: Write the failing back-end tests**
  - `isPast` with the date frozen: first 2026-2027 is past in January 2027 and not in December 2026; the summer comes after the second; next year's isn't past
  - in a past semester's professor's class, a score, a custom task, a target, a term plan and removing the subject are each 403 with the past-semester message; the student's own subject allows all of them
  - a finalized class refuses the same in its own semester, with the finalized message; an under-review one allows them
  - the professor can still enter scores in a past semester's class that isn't finalized
  - a parent's answer has `gradeStatus` and no reopening reason
- [ ] **Step 2:** Run them. Expected: FAIL. Implement. Run again. Expected: PASS.
- [ ] **Step 3: Write the failing browser tests**
  - `getEnrolledSubjects`: from `review` on, `expectedGrade` is null and `status` follows the official grade
  - `getGradeHistory` with `officialOnly` has no point from the student's own score or a custom task
  - Subject Detail, `entering`: as today. `review`: "Final grade, under review", the review date, no expected gauge, no target box, no sandbox link. `final`: "Final grade" with a lock. After a reopening: the date and the reason
  - term records from `review` on: "Official grade" lists every professor's task, `No score` included; "Not in the official grade" lists the student's own scores and tasks. While `entering`, each row says `Official`, `Your score` or `Your own task`
  - the sandbox page of a released subject: "The sandbox is closed for this subject" with a link back; the picker doesn't list it
  - the celebration fires on the official grade only, once released
  - with `canEdit` false, in any stage: no score inputs, Add task, target, term plan or Remove, and one line says why
  - the parent's portal says "Under review" or "Final grade", and never the student's own scores
  - the semester picker lists past semesters and opens them, with no Add subject there
- [ ] **Step 4:** Run them. Expected: FAIL. Implement. `CurrentTermRecords.jsx` is 675 lines, so first move its row to `TermTaskRow.jsx` in a commit of its own that changes nothing else. Run again. Expected: PASS.
- [ ] **Step 5:** Run every check, look at the Dashboard, My Subjects, Subject Detail and the portal in all three states at the four widths, commit `feat(subjects): show final grades by status and past semesters`.

### Task 4: The review panel (T-JM-122)

**Branch:** `Manla_feat-grade-review-panel`

**Files:**
- Create: `frontend/src/lib/review.js` and its test, `frontend/src/features/subjects/components/GradeReviewPanel.jsx` and its test
- Modify: `frontend/src/lib/grades.js` and its test, `frontend/src/pages/student/SubjectDetail.jsx`

**Interfaces:**
- Produces: `calculateComparedFinalGrade(record, rule, { preferOwn, ownScores, customTasks })` in `grades.js`. Empty tasks count as zero, when the rule says so, only with `ownScores: false`
- Produces: `getGradeGap(enrolment): { own, official, differences, missing, ownTasks } | null` and `getReviewItems(enrolment): [{ taskId, termKey, title, kind: "missing" | "different", ownScore, officialScore, maxScore, effect }]`
- The parts, in this order: G0 is `{ preferOwn: true, ownScores: true, customTasks: true }`; G1 the same without `preferOwn`; G2 also without `ownScores`; G3 also without `customTasks`. `own` = G0, `differences` = G1 − G0, `missing` = G2 − G1, `ownTasks` = G3 − G2, `official` = G3

- [ ] **Step 1: Write the failing maths tests**
  - G1 equals `calculateUnofficialFinalGrade` and G3 equals `calculateOfficialFinalGrade`, for every enrolment in the seed data
  - `own + differences + missing + ownTasks` is `official` to 9 decimals, for the default rule, one with `emptyTasks: "zero"`, one that rounds and one with a conversion table
  - no official grade, or no scores at all, gives null
  - `getReviewItems` leaves out equal scores, custom tasks and tasks the student never scored; `effect` is how far the official final grade moves if this task's official score were the student's; the order is the largest effect first, then `missing` before `different`
- [ ] **Step 2:** Run `npm test -- review grades`. Expected: FAIL. Implement by turning `pickScore`'s boolean into these options; every existing test in `grades.test.js` stays as it is. Run again. Expected: PASS.
- [ ] **Step 3: Write the failing panel tests**, then implement: shown in `review`, open; kept in `final` as a record, collapsed under "Your grade review", so the finalized page leads with one grade; absent in `entering` and on own subjects. It has the three parts, each left out at 0.0; "Check these before your grade is final" with a **See** link per item that uses the page's `?task=` highlight; changes since `releasedAt` from the score changes the page already reads; `Your official grade matches your own scores. Nothing to check.` when nothing differs; `No official grade yet.` when there is none.
- [ ] **Step 4:** Run every check, look at it at the four widths, commit `feat(subjects): help students check a grade under review`.

### Task 5: Questions about a score (T-JM-123)

**Branch:** `Manla_feat-score-questions`. Takes LOCK-data.

**Files:**
- Create: `backend/database/migrations/*_create_score_questions_table.php`, `*_create_score_question_files_table.php`, `backend/app/Models/{ScoreQuestion,ScoreQuestionFile}.php` and factories, `backend/app/Policies/{ScoreQuestionPolicy,ScoreQuestionFilePolicy}.php`, `backend/app/Http/Controllers/{ScoreQuestionController,ScoreQuestionFileController}.php`, `backend/app/Http/Controllers/Professor/ClassQuestionController.php`, `backend/app/Http/Requests/Enrolment/StoreScoreQuestionRequest.php`, `backend/app/Http/Requests/Professor/ReplyToQuestionRequest.php`, `backend/tests/Feature/Api/ScoreQuestionsTest.php`
- Modify: `backend/routes/api.php`, `backend/app/Providers/AppServiceProvider.php` (rate limit), `backend/app/Support/GradeStatus.php`, `backend/app/Http/Controllers/AccountController.php` (the export), `backend/tests/Feature/{Models/PruningTest,Policies/PolicyMatrixTest}.php`
- Create: `frontend/src/services/questions.js`, `frontend/src/features/subjects/lib/shrinkEvidence.js` and its test, `frontend/src/features/subjects/components/{AskAboutScoreDialog,QuestionDialog}.jsx`, `frontend/src/features/professor/components/QuestionsCard.jsx`, tests beside them
- Modify: `frontend/src/features/term-records/components/TermTaskRow.jsx`, `frontend/src/features/professor/components/{FinalGradesTab,ClassRecord,RecordGrid}.jsx`, `frontend/src/pages/professor/ProfessorClassDetail.jsx`

**Interfaces:**
- Produces, student: `GET /api/enrolments/{enrolment}/questions`; `POST /api/enrolments/{enrolment}/tasks/{task}/questions {details, includeScore, files: [{name, dataUrl}]}` (10 a minute)
- Produces, professor: `GET /api/classes/{class}/questions`; `POST /api/score-questions/{question}/acknowledge`; `POST /api/score-questions/{question}/reply {reply}`
- Produces, both: `GET /api/score-question-files/{file}` gives `{ name, dataUrl }`, as profile photos do. Lists give each file's `id`, `name`, `type` and `size` only
- A question: `{id, taskId, enrolmentId, studentName (professor only), details, includedScore, status, reply, repliedAt, createdAt, files}`. `status`, first that fits: `answered` (has a reply), `closed` (the class is finalized), `seen` (acknowledged), `sent`
- `GradeStatus::blockers()` gives `questions: "Acknowledge 2 questions from your students first."` ("1 question" for one); release and finalize answer it as 422. `GET …/grades` gains `unacknowledgedQuestions` and `unansweredQuestions`

- [ ] **Step 1: Write the failing tests**
  - a student asks in `entering` and in `under_review`, also in a past semester; `finalized` is 403; a custom task, an own subject and another class's task are 404
  - a second question on the same task is 409 `You already have a question about this score.` until the first is answered
  - `includeScore: false`: the student's score is nowhere in the professor's answers; `true`: a later edit doesn't change the copy
  - files: a fourth, one over 1 MB, a type other than JPEG, PNG or PDF, and bytes that don't match the type are 422 `Use a JPG, PNG or PDF of up to 1 MB.`, and no question is saved
  - only the student who asked and the class's professor can read a file; another student in the class, a parent and another professor get 404
  - acknowledging twice keeps the first time; replying acknowledges; a reply needs 1 to 1000 characters
  - release and finalize are 422 with one unacknowledged question and work after it; a reopened class can take new questions
  - `model:prune`: files go one year after `finalized_at`, or two years after they were sent in a class that isn't finalized; questions stay
  - the account export has the student's questions and the files' names
- [ ] **Step 2:** Run it. Expected: FAIL. Implement: `score_question_files.content` is `mediumText`, one file per row; prune with `MassPrunable`. Run again. Expected: PASS.
- [ ] **Step 3: Write the failing browser tests**, then implement
  - a professor's task has a **More** menu (accessible name `More for Quiz 1`) with `Ask about this score`, or `See your question` once there is one; custom tasks and own subjects have no menu
  - the dialog: details, `Include my score (18/20)` on by default and absent with no score, up to 3 files, and `Check that the photo shows only your own work. Cover other students' names or scores.`
  - `shrinkEvidence(file)` makes a photo's longest side 1600 px and lowers the JPEG quality from 0.85 in steps of 0.1, no lower than 0.45, until it is at most 500 KB; a PDF passes unchanged up to 1 MB; an unreadable file gives `{ ok: false, reason: "unreadable" }`
  - an unreadable photo says `This photo can't be opened. Save it as a JPG or PNG and try again.`
  - a failed send keeps the details and the files
  - the task's row shows the status in words: `Sent`, `Seen by your professor`, `Answered`, `Closed when grades were finalized`
  - `FinalizeGradesDialog` adds `2 questions have no reply yet. They will be closed.` when some are acknowledged but unanswered
  - the professor's card lists unacknowledged questions first, with **Acknowledge**, a reply box and the evidence in a viewer; the tab shows the count; the cell in the class record is marked, with words in its tooltip
- [ ] **Step 4:** Run every check, look at the dialog, the menu and the card at the four widths, commit `feat(questions): let students ask about a score with evidence`.
- [ ] **Step 5:** On the QA site, send a question with three files of about 1 MB and open each. This is the check that the hosted TiDB plan takes rows of that size, before it reaches production.

### Task 6: Tests, QA and documents (T-JM-124)

**Branch:** `Manla_docs-semester-end`

**Files:** `frontend/e2e/semesterEnd.spec.js`, `frontend/e2e/testData.js`, `frontend/scripts/screenshots.mjs`, `docs/qa/TASKS.md`, `backend/app/Support/Qa/Checkpoints.php`, `CHANGELOG.md`, `frontend/src/features/changelog/releases.js`, `docs/BEHAVIOUR_CHECKLIST.md`, `docs/proposals/{README,privacy-review}.md`, `AGENTS.md` §4, `docs/defense/` (through its skill)

- [ ] **Step 1:** One end-to-end test through the whole story: the student asks with a photo; release is refused until the professor acknowledges; the student sees the review; the professor corrects the score and finalizes; both sides are locked; reopening shows its reason.
- [ ] **Step 2:** Add QA tasks for the student and the professor as `docs/qa/WRITING_TASKS.md` describes, with their checkpoints at the end of the term.
- [ ] **Step 3:** Add evidence files to the privacy review: what they can show, who sees them, when they go.
- [ ] **Step 4:** Screenshots, changelog, test counts and the defense guide, as in the first plan's Task 7. Commit `docs: describe the end of the semester`.
