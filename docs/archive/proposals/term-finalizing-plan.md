# Finalizing Grades Every Term Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A professor releases, finalizes and reopens each term on its own, and the final grade becomes final once every term is.

**Architecture:** A new table holds one status per class and term. `GradeStatus` makes every move inside today's lock on the class's row, and keeps the class's four columns as a summary of its terms. In the browser, `lib/gradeStatus.js` answers for a term, and `lib/grades.js` counts official scores only in a released term, so every screen follows one rule.

**Tech Stack:** Laravel 13, Pest 4; React 19 + Vite, shadcn/ui on Base UI, Vitest, Playwright Test. No new dependency.

**Spec:** [`term-finalizing.md`](term-finalizing.md) (approved by the owner, 2026-12-31, as is this plan)

## Global Constraints

- **Built before the merges** (owner, 2026-12-31): the owner merges every branch at once when all sessions are done. `Manla_feat-term-status-api` starts from a local merge of T-JM-192 (with 195), T-JM-191 (with 188, 189, 193, 190) and T-JM-202 (with 207, 208, 200, 201). T-JM-128 and T-JM-196 are left out, so the school's answer can't hold this up. Merge the other branches' new commits in before each pull request's first task, and try a merge with T-JM-196's branch at the end.
- LOCK-data is shared with T-JM-128 and T-JM-196. LOCK-spec isn't held: no spec file changes until the owner has approved the text twice and the lock is free. Skip the "apply the spec text" steps until then.
- **Check each name below against the code first.** If one moved, follow the code and note it in your report.
- Three board tasks (T-JM-209, T-JM-210, T-JM-211), three branches, three pull requests, merged in order. Built with superpowers:subagent-driven-development (owner, 2026-12-31). The owner opens and merges every pull request.
- Every lock is `FOR UPDATE` on the class's row first. Never a shared lock, never a lock on `class_term_grades` alone: TiDB refuses the first, and the second adds a new lock order.
- Migrations only add. Use only `enum`, `timestamp`, `date`, `foreignId` and `unique`.
- Your own worktree and SQLite database, never MySQL's `webdev2`. API on port 8013 and Vite on 5213; check that both are free. Full tests and end-to-end tests only while no other session is testing.
- Grade maths stays in `frontend/src/lib/`, pure and tested. Components never redo it.
- Before each commit: lint, `format:check`, build and tests in `frontend/`; `pint --test` and `pest` in `backend/`. Any screen touched is checked at 375, 768, 1024 and 1440.
- A class with one period never shows a term's name and keeps every one of today's sentences.
- New sentences, exact, once Task 1 is approved (`<term>` is the class's own name for it):

| Where | Text |
| --- | --- |
| Professor's write, 403 | `<term> is finalized. Reopen it to make changes.` / `Prelim and Midterm are finalized. Reopen them to make changes.` |
| Student's write, 403 | `<term> is finalized, so it can't be changed.` |
| Choosing another rule, 422 | `<term> is finalized, so this class's rule can't be changed. Reopen it first.` |
| Grading periods, 422 | `<term> is finalized, so the grading periods can't be changed. Reopen it first.` |
| Attendance settings, 422 | `<term> is finalized, so the attendance settings can't be changed. Reopen it first.` |
| Deleting the class, 422 | `<term> is finalized, so this class can't be deleted. Reopen it first.` |
| Releasing an empty term | `<term> has no official scores, so it won't count in the final grade. Release anyway?` |
| Finalizing the last term | `Every term is then final, so the final grade is too.` |
| Release dialog, more than one period | `Your students will see their official <term> grade instead of their expected one, and their sandbox for <term> closes. You can still change scores, but you can't go back to entering scores.` |
| Finalize dialog, more than one period | `This locks the <term> grades of <code> <section>. Students see them as final.` |
| Reopening | `The whole class sees the reason, so don't name a student.` |
| Class record, save refused | `<term> is finalized, so nothing was saved. Discard its changes or reopen it, then save again.` |
| Closed sandbox term | `The sandbox is closed for <term>` |
| Course plan, a released term with no grade | `No official grade` |
| A move for a term the class doesn't show, 422 | `Choose one of the class's terms.` |

With two or more finalized terms, each sentence takes the plural of the first row. The labels are in the
design's §3 and §4 (`Final grade so far`, `It's final once every term is.`).

## Review Focus

1. A professor's page left open since before the deploy presses today's Release after one term has moved: 409, and no term moves (Task 4).
2. An answer without `termGrades` (kept by the browser, or from the API a few minutes behind): every term takes the class's status, with no crash (Task 5).
3. A rule that counts empty tasks as zero: in a released term a missing official score counts as 0 in the expected grade too; in an open term it still doesn't (Task 5).
4. A student who joined after Prelim was finalized, with no Prelim score: "No official grade yet", an average of the other terms, and no `NaN` (Tasks 5 and 6).
5. The grading periods change while terms are under review: the class's summary follows the terms it shows now, and switching back brings each term's status back (Task 2).

---

## Before the branches

### Task 1: The spec text, as one bundle

Can be done now: it is a draft and changes no spec file.

**Files:**
- Create: `docs/proposals/term-finalizing-spec.md`

- [ ] **Step 1:** Write the exact before and after for every file in the design's §11, in three parts (one per pull request), with the sentences above and one `SPEC.md` §11 line per part. Take "before" from `main` after the merges for `features.md` F7, F9, F27, F29 and `parent.md`; until then mark those passages "check after the merge".
- [ ] **Step 2:** Show it to the owner. First approval, then the confirming question of `AGENTS.md` §2, then the second.
- [ ] **Step 3:** Commit: `docs(proposals): spec text for finalizing every term`.

Each branch below applies its own part with the Edit tool while it holds LOCK-spec.

---

## Pull request 1: database and API

**Branch:** `Manla_feat-term-status-api`. Takes LOCK-data and LOCK-spec. Nothing on screen changes.

### Task 2: The table, the copy and the moves

**Files:**
- Create: `backend/database/migrations/<date>_create_class_term_grades_table.php`, `<date>_add_term_to_grade_status_changes_table.php`, `<date>_copy_grade_statuses_to_terms.php`
- Create: `backend/app/Models/ClassTermGrade.php`
- Modify: `backend/app/Models/SchoolClass.php`, `GradeStatusChange.php`, `backend/app/Support/GradeStatus.php`, `backend/app/Http/Controllers/Professor/ClassController.php`
- Test: `backend/tests/Feature/Api/TermGradeStatusTest.php`, `backend/tests/Feature/CopyGradeStatusesTest.php`

**Interfaces, produced:**

```php
// SchoolClass
public function termGrades(): HasMany;                 // ClassTermGrade
public function termLabel(string $term): string;       // "Prelim", "Term 1", "Whole course"
public function termGrade(string $term): array;        // [status, released_at, review_until, finalized_at], by the rule below
public function gradeStatusOf(string $term): string;   // termGrade's status
public function finalizedTerms(): array;               // shown terms, in order
public function reopenings(): HasMany;                 // from_status 'finalized', newest first; Task 4 replaces lastReopening() with it

// GradeStatus. $term null means every shown term at once
public static function release(SchoolClass $class, User $professor, ?string $reviewUntil, ?string $term = null): void;
public static function finalize(SchoolClass $class, User $professor, ?string $term = null): void;
public static function reopen(SchoolClass $class, User $professor, string $reason, ?string $term = null): void;
public static function settleTerms(SchoolClass $class): void; // inside the lock: writes termGrade()'s answer to each shown term's row
public static function summarize(SchoolClass $class): void;   // inside the lock: the four columns from the shown terms
public static function missingScores(SchoolClass $class, ?string $term = null): array;
public static function unacknowledgedQuestions(SchoolClass $class, ?string $term = null): int;
public static function unansweredQuestions(SchoolClass $class, ?string $term = null): int;
public static function hasScores(SchoolClass $class, string $term): bool;   // under a criterion of the class's rule
```

**The class decides when its terms don't add up to it.** `termGrade()` reads the term's row only if the
shown terms' rows sum up to the class's `grade_status`; otherwise every term takes the class's status
and dates. Every move first writes that answer to the rows (`settleTerms`), then moves. This is what
keeps a class right when the old version reopens it just after the copy (the design's §9, point 3).

**Terms the class doesn't show:** in a finalized class they are finalized too, so nothing in it can be
changed, as today. Otherwise they take their own row's status. They never count in the summary.

`ClassTermGrade` has no fillable columns, as the status on the class isn't mass assignable today. `GradeStatusChange` gets `term`.

- [ ] **Step 1: Write the failing tests for the moves.** `beforeEach` as in `GradeStatusTest`: a class with Prelim, Midterm and Finals, one task and one student.

```php
it('moves one term and leaves the others', function () {
    GradeStatus::release($this->class, $this->professor, '2026-12-15', 'prelim');
    GradeStatus::finalize($this->class, $this->professor, 'prelim');

    $class = $this->class->fresh();
    expect($class->gradeStatusOf('prelim'))->toBe('finalized')
        ->and($class->gradeStatusOf('midterm'))->toBe('entering')
        ->and($class->finalizedTerms())->toBe(['prelim'])
        ->and($class->grade_status)->toBe('entering')
        ->and($class->finalized_at)->toBeNull()
        ->and($class->gradeStatusChanges->pluck('term')->all())->toBe(['prelim', 'prelim']);
});

it("sums up the class from its terms", function (array $terms, string $class) {
    termsAre($terms);   // helper: writes the rows, then GradeStatus::summarize()
    expect($this->class->fresh()->grade_status)->toBe($class);
})->with([
    [['prelim' => 'finalized', 'midterm' => 'finalized', 'finals' => 'entering'], 'entering'],
    [['prelim' => 'finalized', 'midterm' => 'under_review', 'finals' => 'under_review'], 'under_review'],
    [['prelim' => 'finalized', 'midterm' => 'finalized', 'finals' => 'finalized'], 'finalized'],
]);
```

  Also, one test each:
  - `finalized_at` of a finalized class is its latest term's, and reopening one term clears it and sets `under_review`
  - each move from a wrong status is a 409 `GRADES_MOVED` and writes nothing, per term
  - a question on a Midterm task doesn't stop Prelim, stops Midterm with "Acknowledge 1 question from your students first.", and on a hidden term's task stops nothing
  - without a term, `release` moves all three with **one** history row whose `term` is null, and is a 409 when the terms differ
  - three finalized rows and a class set to `under_review` with the query builder, as the old version's reopen leaves it: every term is `under_review` and `finalizedTerms()` is `[]`; finalizing the class then works and puts the rows right
  - `hasScores` is false for a term without tasks, and for one whose only scores are under a criterion the rule no longer has
  - **Review Focus 5:** with Prelim and Midterm under review and Finals entering, `whole-course` makes the class `under_review`; back to `prelim-midterm-finals` makes it `entering`, with Midterm still `under_review`
  - a three-term class under review with no rows (only its columns say so) is still under review after its periods change
  - in a finalized `whole-course` class, `gradeStatusOf('midterm')` is `finalized`

- [ ] **Step 2: Write the failing tests for the copy**, requiring the file as `RetireAdministratorTest` does. Set the old columns with the query builder first:
  - a finalized three-term class gets three `finalized` rows with its three dates; a one-period class gets only `prelim`; an entering class and a student's own subject get none
  - running it twice changes nothing
  - rows that don't sum up to the class are put right; rows that do keep their `id` and dates, mixed ones too
- [ ] **Step 3:** Run `vendor/bin/pest --filter='TermGradeStatus|CopyGradeStatuses'`. Expected: FAIL (no table `class_term_grades`).
- [ ] **Step 4:** Implement. The copy uses only the query builder and its own list of terms per grading period, never app classes, because it runs against future code. `summarize()` rules: all finalized gives `finalized`; all released gives `under_review`; else `entering`. `released_at` and `review_until` are the latest among the terms and null while `entering`. `ClassController::update` calls `settleTerms` before and `summarize` after `grading_periods` changes. The database runs `READ COMMITTED` (`config/database.php`), so inside the class's lock a plain read of the terms is up to date; read them after the lock, never from a relation loaded before it.
- [ ] **Step 5:** Run the same command, then all of `vendor/bin/pest`. Expected: PASS, with `GradeStatusTest` unchanged: its helper sets only the class's columns, and those decide.
- [ ] **Step 6:** Commit: `feat(api): a grade status for each term`.

### Task 3: Every write checks its terms

**Files:**
- Modify: `GradeStatus.php`, `StudentEdits.php` (`backend/app/Support/`), `EnsureGradesAreOpen.php`
- Modify, professor: `ClassRecordController`, `OfficialScoreController`, `ClassTaskController`, `AttendanceController`, `ClassQuestionController`, `ClassController`, `RuleController`; `ReplyToQuestionRequest`; `RuleResource`
- Modify, student: `ScoreController`, `CustomTaskController`, `TermPlanController`, `ScoreQuestionController`, with `UpdateScoreRequest`, `StoreCustomTaskRequest`, `UpdateTermPlanRequest`, `StoreScoreQuestionRequest`; `ScoreQuestion.php`, `ScoreQuestionResource.php`
- Test: `TermGradeStatusTest.php`, `ScoreQuestionsTest.php`, `PastSemesterTest.php`

**Interfaces, produced:**

```php
// GradeStatus
public static function whileOpen(SchoolClass $class, Closure $write, array $terms = []): mixed;
public static function ensureTermsOpen(SchoolClass $class, array $terms, ?string $message = null): void;
// both: 403 {message, terms: [...finalized ones]}; with every term finalized, today's CLOSED message

// StudentEdits. Without a term, about the whole subject, as today
public static function reasonClosed(Enrolment $enrolment, ?string $term = null): ?string;
public static function ensureOpen(Enrolment $enrolment, ?string $term = null): void;
public static function whileOpen(Enrolment $enrolment, Closure $write, ?string $term = null): mixed;
```

A task's and a session's term never change, so the terms are worked out before the lock and their statuses are read inside it.

- [ ] **Step 1: Write the failing tests.** Two datasets, each write once with a Prelim target and once with a Midterm one, while Prelim is finalized and the rest is open:
  - professor: new, changed and deleted task; official scores; the record; new and deleted session; marks; acknowledge and reply
  - student: a score, an own task, a term's plan, a question

```php
it('refuses a write to a finalized term and changes nothing', function (Closure $write) {
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);
    [$method, $path, $body] = $write->call($this, 'prelim');
    $before = classRows();
    $this->actingAs($this->professor)->{$method.'Json'}('/api'.$path, $body)
        ->assertForbidden()
        ->assertJsonPath('message', 'Prelim is finalized. Reopen it to make changes.')
        ->assertJsonPath('terms', ['prelim']);
    expect(classRows())->toBe($before);
})->with('term writes');

it('saves nothing of a record that mixes a finalized and an open term', …);  // same 403; the Midterm score is still null
```

  Also:
  - in `TermGradeStatusTest`, Task 2's missing direction: a `whole-course` class under review that switches to `prelim-midterm-finals` or `three-terms` has Prelim still under review with its dates, Midterm and Finals entering, and the class entering; Prelim can then be finalized on its own; switching back makes the class under review again
  - the same writes to Midterm succeed
  - a class with Term 1 to Term 3 says "Term 1 is finalized…"; a one-period class keeps `GRADES_CLOSED`
  - with Prelim finalized, these still work: details, outcomes, join code, invitations, removing and allowing back a student, joining, leaving, the course goal (`PATCH /api/enrolments/{id}`)
  - with Prelim finalized, these are a 422 with the constraint's sentence: another rule, other periods, deleting an empty class; and the attendance settings, only once Prelim has a session. Sending the same rule, periods and attendance back with a new section saves
  - editing or deleting the rule is a 422 `RULE_LOCKED` with one finalized term, and the rule's `isLocked` is true
  - a write past the first check while the term is finalized just then is refused (copy `GradeStatusTest`'s `Gate::before` test for one term)
  - a question on a Prelim task is `closed` once Prelim is finalized and `sent` again after reopening; one on a Midterm task stays `sent`
  - in a passed semester, a question on a Midterm task is accepted and one on a finalized Prelim task isn't
  - evidence files stay until one year after the **class** is finalized, though Prelim was finalized earlier (`PruningTest` keeps passing)
  - joining with a linked subject after Prelim is finalized works, and a kept own task lands in Prelim
- [ ] **Step 2:** Run `vendor/bin/pest --filter=TermGradeStatus`. Expected: FAIL, with 200 where 403 is expected.
- [ ] **Step 3:** Implement. The middleware refuses a class route only when every term is finalized, and a task or session route when that record's term is. `ScoreQuestionResource::RELATIONS` gains `task` and `enrolment.schoolClass.termGrades`.
- [ ] **Step 4:** Run all of `vendor/bin/pest`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(api): a finalized term refuses changes, the others stay open`.

### Task 4: The routes and the answers

**Files:**
- Modify: `backend/routes/api.php`, `GradeStatusController.php`, `EnrolmentResource.php`, `ParentEnrolmentResource.php`, `ProfessorClassResource.php`, `AccountController.php` (the export), `Enrolment.php` (`recordRelations()`), `StudentEnrolmentController.php`
- Modify: `spec/data-model.md`, `spec/api.md`, `SPEC.md` §11 (Task 1's first part)
- Test: `TermGradeStatusTest.php`, `AccountTest.php`

**Interfaces, produced (JSON):**

```
POST /api/classes/{class}/grades/{term}/release | finalize | reopen     answers GET …/grades
GET  /api/classes/{class}/grades   today's fields, and
  terms: [{term, status, releasedAt, reviewUntil, finalizedAt, missingScores, hasScores,
           unacknowledgedQuestions, unansweredQuestions}],  history[].term
class.termGrades (student, professor): {prelim: {gradeStatus, releasedAt, reviewUntil, finalizedAt,
           reopened: {at, reason} | null}, …}     shown terms only
class.termGrades (parent):             {prelim: {gradeStatus}, …}
```

A term's `reopened` is the newest reopening of that term or of the whole class (`term` null).

- [ ] **Step 1: Write the failing tests**
  - release, finalize and reopen Midterm through the API, with the dates and the reason under `terms.1` and `history.0.term` `midterm`
  - an unknown term is a 404; Midterm of a one-period class is a 422 `Choose one of the class's terms.`; another professor gets 404
  - **Review Focus 1:** with Prelim finalized, `POST …/grades/release` without a term is a 409 and `GradeStatusChange::count()` doesn't change
  - the student's answer has each shown term's dates and reason; the parent's has `gradeStatus` only, and nowhere the reason
  - `canEdit` is true with Prelim finalized and false with all three
  - `GET /api/enrolments` makes as many queries for five subjects as for one
  - the export has each class's terms
  - `GradeStatusTest`'s exact answer of `GET …/grades` gains the new fields
- [ ] **Step 2:** Run it. Expected: FAIL with 404 on the new routes.
- [ ] **Step 3:** Implement, then apply the first part of the spec text.
- [ ] **Step 4:** Run `vendor/bin/pint --test`, `vendor/bin/pest`, and `npm test` in `frontend/`. Expected: PASS, the front end untouched.
- [ ] **Step 5:** Run the end-to-end tests on your own ports. Expected: PASS unchanged, because today's buttons move every term together.
- [ ] **Step 6:** Commit `feat(api): each term's grade status in the answers` and `docs(spec): …`, push, and stop for the owner's pull request.

---

## Pull request 2: student and parent screens

**Branch:** `Manla_feat-term-status-screens`, on pull request 1. Takes LOCK-data and LOCK-spec.

### Task 5: One rule for what counts

**Files:**
- Create: `backend/database/migrations/<date>_copy_grade_statuses_to_terms_again.php`
- Modify, in `frontend/src/lib/`: `gradeStatus.js`, `grades.js`, `review.js`, `sandbox.js`, `history.js`, `simpleView.js`, and `subjects.js` if its test needs it
- Modify: `frontend/src/test/apiFixtures.js`, `frontend/src/features/sandbox/lib/coursePlanText.js`
- Test: each file's `*.test.js`, `CopyGradeStatusesTest.php`

**Interfaces, produced:**

```js
// gradeStatus.js. Without termKey, about the class, as today
getTermGrade(enrolment, termKey)      // {gradeStatus, releasedAt, reviewUntil, finalizedAt, reopened}; the class's own without termGrades
getGradeStage(enrolment, termKey)     // "entering" | "review" | "final"
showsExpected(enrolment, termKey)
getClosedMessage(enrolment, termKey)
canPlan(enrolment, termKey)           // without termKey: whether any shown term is open
getPlanTerms(enrolment)               // [{key, label}] whose sandbox is open
isAnyTermReleased(enrolment)

// grades.js
calculateUnofficialGrade(record, term, rule)              // same signature; official scores only in a released term
calculateComparedTermGrade(record, term, rule, counts)    // replaces calculateComparedFinalGrade

// review.js: hasOwnScores(enrolment, termKey), getGradeGap(enrolment, termKey), getReviewItems(enrolment, termKey)
// simpleView.js
getPlanTermKey(enrolment, terms)      // last open term with a score, else the first open one, else getLatestTermKey
getNextStep(enrolments, read)         // "checkGrade" also has termKey and termLabel (null with one period)

// apiFixtures.js
withTermGrades(enrolment, {prelim: "finalized", midterm: "under_review"}, extra)   // sets the class's gradeStatus and canEdit too
```

- [ ] **Step 1: Write the failing tests.** One record for `grades`, `review` and `sandbox`: Labs 60%, Exam 40%.

| Term | Labs | Exam | Official | With own scores |
| --- | --- | --- | --- | --- |
| Prelim, finalized | 84/100 official; own task 67/75 | 90/100 | 86.4 | 88 |
| Midterm, under review | 90/100 | 94/100 | 91.6 | 91.6 |
| Finals, entering | Lab 3 40/50 official; Lab 4 own 46/50 | 84/100 | 81.6 | 85.2 |

```js
it("counts official scores only in a released term", () => {
    expect(calculateUnofficialGrade(record, "prelim", rule)).toBeCloseTo(86.4);
    expect(calculateUnofficialGrade(record, "finals", rule)).toBeCloseTo(85.2);
    expect(calculateUnofficialFinalGrade(record, rule)).toBeCloseTo(87.7333, 3);
    expect(calculateOfficialFinalGrade(record, rule)).toBeCloseTo(86.5333, 3);
});
it("takes the class's status without termGrades", () => {          // Review Focus 2
    const older = { ...record, class: { ...record.class, termGrades: undefined } };
    expect(calculateUnofficialFinalGrade(older, rule)).toBeCloseTo(88.2667, 3);
});
```

  Also:
  - **Review Focus 3:** `emptyTasks: "zero"` and a Prelim lab with no official score and an own 90: finalized, it counts as 0; entering, the own 90 counts
  - the review of Prelim: own 88, official 86.4, parts adding up to -1.6, all of it "Your own tasks"; Finals' scores don't change it
  - `getCoursePlan`, goal 88, Finals without scores: `required` 86, Prelim and Midterm `done`; a draft score of 100 in Midterm changes nothing
  - with Midterm finalized and no official score: `required` is 89.6 (2 × 88 − 86.4), and `describeCourseTerm` says "No official grade"
  - with T-JM-193's recalculated targets (owner, 2026-12-31: an open term that can't reach the average needs its most, and the others make up for it), goal 75, Prelim finalized, Midterm still open with Labs 0/100, Finals empty: each term's `required` is `[null, 40, 98.6]`, from Prelim's official 86.4 and not its 88; a released term is never `short`
  - the same with Prelim finalized without a grade and goal 65: `[null, 40, 90]`, because two terms count
  - `getPlanTermKey`: Prelim final and nothing scored since gives `midterm`; Finals with a score gives `finals`; none open gives the latest
  - `getNextStep`: Midterm under review gives `{kind: "checkGrade", termKey: "midterm", termLabel: "Midterm"}`
  - `getEnrolledSubjects`: 87.73 expected, 86.53 official, and the status follows the expected grade until Finals is released
  - `getCoursesHistory` for Prelim has no target and official points only; for Finals both
  - **Review Focus 4:** no Prelim score and Prelim finalized: the averages use the other terms, `getGradeGap` is null, `getReviewItems` is `[]`
  - a one-period class gives the numbers it gives today
- [ ] **Step 2:** Run `npx vitest run src/lib src/features/sandbox/lib`. Expected: FAIL.
- [ ] **Step 3:** Implement. `grades.js` picks its counts with `showsExpected(record, term)`; a record without `class` (a roster entry, a chart step) counts as entering. The second migration is the first one's content again.
- [ ] **Step 4:** Run it again. Expected: PASS. Run `CopyGradeStatusesTest` for both files.
- [ ] **Step 5:** Commit: `feat(grades): a released term counts official scores only`.

### Task 6: Subject Detail, Dashboard and questions

**Files:**
- Modify, in `frontend/src/features/`: `subjects/hooks/useSubjectDetail.js`, `subjects/components/{FinalGradeSummary,GradeReviewPanel}.jsx`, `term-records/components/CurrentTermRecords.jsx`, `history/components/SubjectGradeHistory.jsx`, `subjects/components/NextStep.jsx`
- Create: `frontend/src/features/subjects/components/CourseGradeCard.jsx`
- Modify: `frontend/src/pages/student/SubjectDetail.jsx`, `frontend/src/components/TermNavigation.jsx` (a status word per term)
- Test: `SubjectDetail.test.jsx`, `GradeReviewPanel.test.jsx`, `CurrentTermRecords.test.jsx`

**Interfaces:** `FinalGradeSummary` and `GradeReviewPanel` take `termKey` and `termLabel`. `CourseGradeCard({ enrolment, terms })` shows nothing until a term is released, or with one period. `TermNavigation` takes `stages`, `{prelim: "final"}`, optional.

- [ ] **Step 1: Write the failing tests** with `withTermGrades` and Task 5's record:
  - on Prelim: region "Prelim grade" with 86.4, the lock and "Prelim is finalized, so it can't be changed.", no score box and no Add task
  - on Midterm: region "Midterm grade, under review" and "Check before Dec 18"
  - on Finals: the target, two gauges, score boxes and Add task
  - the course card: "Final grade so far", 86.5, and each term's grade and status; all released: "Final grade, under review"; all final: "Final grade"
  - "Changed since release" lists only the chosen term's changes; the reopening note shows only on its term
  - Ask about this score is missing in Prelim and there in Midterm
  - the celebration fires for Finals' expected grade and never for Prelim's
  - the Dashboard's next step says "Check your Midterm grade in …" and links to `?term=midterm`
  - a one-period class shows exactly what today's tests expect
- [ ] **Step 2:** Run `npx vitest run src/pages/student src/features/subjects src/features/term-records src/features/history`. Expected: FAIL.
- [ ] **Step 3:** Implement; screens pass their `termKey` to Task 5's functions. The next step's words come from Task 1's text.
- [ ] **Step 4:** Run it again. Expected: PASS. Check the four widths.
- [ ] **Step 5:** Commit: `feat(subjects): each term shows its own status`.

### Task 7: Sandbox, My Goal and Simple view

**Files:**
- Modify: `frontend/src/hooks/useLatestTerm.js` (third argument `pick = getLatestTermKey`), `TargetGradeSandboxPage.jsx`, `CoursePlan.jsx`, `frontend/src/pages/student/simple/{SimpleGoal,SimpleGoalPick,SimpleSubjectDetail,SimpleHome}.jsx`, `frontend/src/features/simple-view/components/{NextStepCard,SimpleGradeReview,SimpleMore,SimpleScores,AskTeacher}.jsx`
- Test: `TargetGradeSandboxPage.test.jsx`, `SimpleGoal.test.jsx`, `SimpleSubjectDetail.test.jsx`, `SimpleHome.test.jsx`

- [ ] **Step 1: Write the failing tests**
  - without `?term=`, Prelim final and nothing scored since: the sandbox and My Goal open on Midterm
  - `?term=prelim`: "The sandbox is closed for Prelim", its official grade and a link to Midterm; the term tabs stay
  - every term released: today's "The sandbox is closed for this subject"
  - the subject picker and My Goal's list keep a subject while one term is open
  - Simple view's Subject Detail follows Task 6 in its own words, and Home says "Check your Midterm grade in …"
- [ ] **Step 2:** Run `npx vitest run src/pages/student`. Expected: FAIL.
- [ ] **Step 3:** Implement, passing `getPlanTermKey` to `useLatestTerm` on the two goal pages only.
- [ ] **Step 4:** Run it again. Expected: PASS. Check the four widths.
- [ ] **Step 5:** Commit: `feat(sandbox): it closes one term at a time`.

### Task 8: The parent portal

**Files:**
- Modify: `frontend/src/features/parent/lib/portal.js` (`getSubjectTerm` adds `termStage`), `OfficialSubjectView.jsx`, `GradeStageBadge.jsx` ("Final" becomes "Finalized")
- Modify: `docs/BEHAVIOUR_CHECKLIST.md`; the spec files of Task 1's second part
- Test: `portal.test.js`, `ParentStudent.test.jsx`, `ParentStudents.test.jsx`

- [ ] **Step 1: Write the failing tests:** Prelim's tile has "Finalized", Midterm's "Under review", Finals' none; the course tile is "Grade so far" until all are released, then "Final grade"; no reason, review or question anywhere.
- [ ] **Step 2:** Run `npx vitest run src/features/parent src/pages/parent`. Expected: FAIL.
- [ ] **Step 3:** Implement. Apply the second part of the spec text and update the checklist.
- [ ] **Step 4:** Run every check of the Global Constraints and the end-to-end tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(parent): each term's grade says if it is final` and `docs(spec): …`, push, and stop for the owner's pull request.

---

## Pull request 3: professor screens

**Branch:** `Manla_feat-term-finalizing`, on pull request 2. Takes LOCK-spec. **Merging this turns the feature on**: check first that pull request 2's API is live, so the second copy has run.

### Task 9: The Final grades tab and the settings

**Files:**
- Create: `frontend/src/features/professor/components/TermGradesCard.jsx`
- Modify, there: `FinalGradesTab.jsx`, `{Release,Finalize,Reopen}GradesDialog.jsx`, `UnsavedNote.jsx`, `QuestionsCard.jsx`, `ClassSettingsCard.jsx`, `ClassGradingSettings.jsx`, `AttendanceSettingsCard.jsx`, `DeleteClassCard.jsx`
- Modify: `frontend/src/features/professor/lib/{gradeStatus,record}.js`, `ClassRecord.jsx` (what it reports only), `frontend/src/pages/professor/ProfessorClassDetail.jsx`, `frontend/src/services/classes.js`, `frontend/src/lib/questions.js` (`countAnswer(grades, term, before, after)`)
- Test: `FinalGradesTab.test.jsx`, `ProfessorClassDetail.test.jsx`, `record.test.js`

**Interfaces, produced:**

```js
// services/classes.js, replacing releaseGrades, finalizeGrades and reopenGrades
releaseTerm(classId, term, reviewUntil); finalizeTerm(classId, term); reopenTerm(classId, term, reason)
// professor/lib/gradeStatus.js
getFinalizedTerms(schoolClass)          // [{key, label}]
isTermFinalized(schoolClass, termKey)
describeFinalizedTerms(terms)           // "Prelim is finalized" | "Prelim and Midterm are finalized"
// FinalGradesTab: unsavedCounts, {prelim: 3}, replaces unsavedCount
// professor/lib/record.js, where recordTasks and recordSessions are getRecordTasks' and getRecordSessions' answers
countChangesByTerm(payload, recordTasks, recordSessions)         // {prelim: 2, midterm: 1}
// ClassRecord: onUnsavedChange(counts) gives countChangesByTerm's answer, not a total
```

- [ ] **Step 1: Write the failing tests**
  - a card per term with its status, dates, missing scores and one button: "Release Finals for review", "Finalize Midterm", "Reopen Prelim"
  - each sentence of the constraints' table that belongs to a dialog, in its case and only there
  - the hidden-tasks warning is on the tab, and in the dialog that releases the last term only
  - Midterm's dialogs count Midterm's unsaved changes only
  - Midterm's unread question stops Midterm's button and not Finals'
  - the history names each move's term, and none for an old row
  - a 409 shows "This class's grades have already moved on." and the terms as they are now
  - Class settings with Prelim finalized: the rule and the periods can't be chosen, with the reason beside them; attendance the same once Prelim has a session; section, join code and outcomes still save
  - one period: today's tests pass with today's words
- [ ] **Step 2:** Run `npx vitest run src/features/professor src/pages/professor`. Expected: FAIL.
- [ ] **Step 3:** Implement. **Step 4:** Run it again. Expected: PASS. Check the four widths.
- [ ] **Step 5:** Commit: `feat(professor): release and finalize each term`.

### Task 10: The class record

**Files:**
- Modify: `frontend/src/features/professor/components/ClassRecord.jsx`, the sheet tabs in `RecordStatusBar.jsx`, `frontend/src/pages/professor/ProfessorClassDetail.jsx`
- Modify: `frontend/src/features/professor/lib/record.js`
- Test: `record.test.js`, `ClassRecord.test.jsx`

**Interfaces, produced:**

```js
// lib/record.js, beside Task 9's countChangesByTerm
dropTermEdits(edits, term, recordTasks, recordSessions)          // the edits without that term's tasks, scores, sessions and marks
// ClassRecord: closedTerms, a list of term keys; readOnly stays for a finalized class
```

T-JM-200 to T-JM-208 changed this file: `ClassRecord` loads and `LoadedRecord` does the work; `RecordBar`
replaced the toolbar and the cell bar; `commit(next, from = edits)` takes what an undo goes back to;
`typedEdits()` gives the edits with a value still being typed; `fillToCell` and `clearCells` also write cells.

- [ ] **Step 1: Write the failing tests**
  - a value still being typed in a term finalized meanwhile is kept with that term's changes, and discarded with them
  - `dropTermEdits` on edits with a changed, a new and a deleted task, scores, a new and a deleted session and marks in Prelim and in Midterm: only Midterm's stay, the scores of a new Midterm task too; `nextKey` is kept
  - Prelim closed: typing, pasting, cutting, filling and the + columns do nothing there and say why; copying works; Midterm takes a score and saves
  - its sheet tab is named "Prelim, finalized"
  - a save answered 403 with `terms: ["prelim"]`: nothing is lost, Prelim's tab is marked, the message shows, and **Discard Prelim changes** leaves Midterm's changes, which then save
  - after that, Undo never brings a Prelim change back, and Redo doesn't either
- [ ] **Step 2:** Run `npx vitest run src/features/professor`. Expected: FAIL.
- [ ] **Step 3:** Implement. A sheet is read-only when `readOnly || closedTerms.includes(sheet)`. Discarding applies `dropTermEdits` to the edits and to every step of `past` and `future`, then drops steps equal to their neighbour.
- [ ] **Step 4:** Run it again, and `node scripts/class-record-speed.mjs` before and after. Expected: PASS, and no slower typing.
- [ ] **Step 5:** Commit: `feat(class-record): a finalized term's sheet is read-only`.

### Task 11: QA, end-to-end tests, Help and the last cleanup

**Files:**
- Modify: `backend/app/Support/Qa/Checkpoints.php`, `docs/qa/{TASKS,COVERAGE,README}.md`, `frontend/e2e/semesterEnd.spec.js`
- Modify: `frontend/src/features/help/questions.js`, `CHANGELOG.md`, `README.md`, `releases.js`, `docs/BEHAVIOUR_CHECKLIST.md`, `AGENTS.md` (test counts); the spec files of Task 1's third part
- Modify: `backend/routes/api.php`, `GradeStatusController.php`, `GradeStatus.php`: remove the three routes without a term, and make `$term` required
- Test: `QaResetTest.php`, `TaskListTest.php`, `GradeStatusTest.php`

- [ ] **Step 1: Write the failing test:** `qa:reset` to `under-review` gives Prelim and Midterm finalized, Finals under review since yesterday, and the class `under_review`; to `finalized`, all three finalized.
- [ ] **Step 2:** Run `vendor/bin/pest --filter=QaReset`. Expected: FAIL.
- [ ] **Step 3:** Change the checkpoints. Rewrite QA-55 (make Prelim and Midterm final, put Finals up for checking), QA-56 (finalize Finals) and QA-57 (reopen Finals), following `WRITING_TASKS.md`. Course grades to expect: 86.53, 87.73 and 88. Finals' review: 81.6 official, 85.2 with the student's own scores.
- [ ] **Step 4:** Rewrite the end-to-end test: Prelim is asked about, released, corrected and finalized; the student can still type a Midterm score; Prelim is reopened with a reason. A second test finalizes every term and reads "Final grade".
- [ ] **Step 5:** Remove the old routes. Move `GradeStatusTest`'s whole-class cases to a one-period class.
- [ ] **Step 6:** Update the Help answers about releasing, finalizing, reopening, changing a rule and asking about a score; the changelog; and the third part of the spec text.
- [ ] **Step 7:** Run every check, all end-to-end tests, and both `composer audit` and `npm audit`. Expected: PASS.
- [ ] **Step 8:** Commit in parts (`test(e2e)`, `docs(qa)`, `refactor(api)`, `docs(spec)`), push, and stop for the owner's pull request.

---

## After the merges

- The three pull requests go in together, in order. With the first alone, a one-period class under review that switches to three terms can't be moved until the third is live, because its terms then differ.
- The owner loads the new QA texts on the test site and checks one class there: finalize Prelim, type a Midterm score as the student, reopen Prelim.
- On the owner's word: mark the three board tasks done and free the locks.
- Tell the student session, which can then start T-1 with T-2. `grade_status_changes.term` is there for "Midterm is final"; null means the whole class.
- Built with T-1 and T-2, not here (owner, 2026-12-31): the course goal is saved, and the student is told when a finalized term changes the grades they need. This feature leaves the finalized term and its time in the history for it.
- Never go back to a version before pull request 3 while a class has terms with different statuses.
