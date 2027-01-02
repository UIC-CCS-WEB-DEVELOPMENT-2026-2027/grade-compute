# Parents Read Grades Correctly (T-JM-194) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A parent reads a running grade as "Grade so far", sees when an empty task counts as zero, opens a subject from the student's card, and sees the newest scores there.

**Architecture:** The rules go in `features/parent/lib/portal.js` as pure functions over what the API already returns. The two parent pages and one new component show them. No API, database or package change.

**Tech Stack:** React 19, Tailwind CSS v4, shadcn/ui, Vitest with React Testing Library, Playwright Test.

**Spec:** [`parent-workflow.md`](parent-workflow.md) §4 and §9.1. T-JM-195 and T-JM-196 get their own plans when they start.

## Global Constraints

- Exact words: "Grade so far", "Final grade", "From the scores posted so far. It can still change.", "No score yet. It counts as 0 until there is one.", "New scores".
- New scores: first entered in the last 14 days, current semester, newest first, at most 5; not shown when empty.
- Official scores only. Nothing the student entered shows.
- `AGENTS.md` §6 and §7: Prettier, tokens only, 14px text or larger, 44px targets on touch, one exported component per file.
- Paths below are inside `frontend/` unless they start with `docs/` or `spec/`.
- Never use the owner's `webdev2` database: this worktree gets its own SQLite file.
- Every commit ends with the session's `Co-Authored-By` line.

## Review Focus

1. A score of 0 is a score: New scores shows "0 / 20" (Task 1).
2. A cleared score, or one in a term the class no longer shows (T-JM-164), isn't listed (Task 1).
3. A reopened class is under review again, so its grade stays "Final grade" (Task 1).
4. A subject whose rule can't be read has no "Grade so far", keeps the other subjects' scores listed, and still opens (Tasks 1 and 3).
5. A subject with no score says "Grade so far" with "—" and "No grades yet", never 0 (Task 2).

---

### Task 1: The rules in `portal.js`

**Files:** Modify `src/features/parent/lib/portal.js`; test `src/features/parent/lib/portal.test.js`

**Interfaces — produces:**
- `getOfficialSubjects(enrolments)` rows gain `gradeLabel: "Grade so far" | "Final grade"`
- `getSubjectTerm(enrolment, term)` gains `finalLabel` (the same two values) and `emptyCountsAsZero: boolean`
- `getNewScores(enrolments, now = new Date())` returns `{ taskId, enrolmentId, code, title, score, maxScore, scoredAt, term }[]`

- [ ] **Step 1: Set up.** `npm ci` in `frontend/`; `npx vitest run src/features/parent src/pages/parent` passes before any change.
- [ ] **Step 2: Write the failing tests**, on the file's `ENROLMENT`:

```js
const withStatus = (gradeStatus) => ({ ...ENROLMENT, class: { ...ENROLMENT.class, gradeStatus } });

it.each([
    [undefined, "Grade so far"],
    ["entering", "Grade so far"],
    ["under_review", "Final grade"], // also a reopened class
    ["finalized", "Final grade"],
])("calls the grade of a class that is %s “%s”", (status, label) => {
    expect(getOfficialSubjects([withStatus(status)])[0].gradeLabel).toBe(label);
    expect(getSubjectTerm(withStatus(status), "prelim").finalLabel).toBe(label);
});

it("says whether an empty task counts as zero", () => {
    const zero = { ...ENROLMENT, rule: { ...ENROLMENT.rule, settings: { emptyTasks: "zero" } } };
    expect(getSubjectTerm(ENROLMENT, "midterm").emptyCountsAsZero).toBe(false);
    expect(getSubjectTerm(zero, "midterm").emptyCountsAsZero).toBe(true);
});
```

`getNewScores`, with `now` = `2026-11-11T04:00:00Z` and tasks that have `officialScoredAt`:

| Test | Asserts |
| --- | --- |
| newest first, with everything a row needs | two scores in order, one row checked with `toEqual` |
| keeps exactly 14 days, drops a second more | `2026-10-28T04:00:00Z` is in, `2026-10-28T03:59:59Z` is out |
| at most five, across subjects | six scores in two enrolments give the newest five |
| a score of 0 is listed | `score: 0` |
| a cleared score isn't | `officialScore: null` with a date gives `[]` |
| a term the class doesn't show isn't | `gradingPeriods: "whole-course"` with a score in `finals` gives `[]` |
| a rule that can't be read is skipped | `ruleProblem: true` beside a good subject gives only the good one's |

- [ ] **Step 3: Run them.** `npx vitest run src/features/parent/lib` fails on `gradeLabel` and `getNewScores`.
- [ ] **Step 4: Implement.** `getNewScores` walks `getClassTerms` and `getRuleLeaves`, as `getSubjectTerm` does, so it lists only what the subject's page shows. Scores of the same time are ordered by the higher task id.
- [ ] **Step 5: Run them again:** all pass. **Commit** `feat(parent): work out a parent's grade labels and new scores (T-JM-194)`.

### Task 2: The student's subjects and one subject's page

**Files:** Modify `src/features/parent/components/OfficialSubjectView.jsx`, `src/pages/parent/ParentStudent.jsx`; test `src/pages/parent/ParentStudent.test.jsx`

**Interfaces — consumes:** `gradeLabel`, `finalLabel`, `emptyCountsAsZero`. `GradeTile` gains `note` (text or null).

- [ ] **Step 1: Write the failing tests:**
  - `?subject=7` while entering: "Grade so far" and "From the scores posted so far. It can still change." show; "Final grade" doesn't
  - the same page under review: "Final grade" shows; "Grade so far" and the note don't
  - the list row says "Grade so far" while entering and "Final grade" when finalized; the row of the rule that can't be read says neither
  - no score at all: "Grade so far", "—" and "No grades yet" show
  - Midterm with `settings: { emptyTasks: "zero" }`: "No score yet. It counts as 0 until there is one."; without it, exactly "No score yet"
- [ ] **Step 2: Run** `npx vitest run src/pages/parent/ParentStudent.test.jsx`: the new tests fail.
- [ ] **Step 3: Implement.** The overall tile takes `label={view.finalLabel}` and the note while its stage is "entering". The list shows `gradeLabel` in `type-small text-muted-foreground` under the number.
- [ ] **Step 4: Run it again:** all pass. **Commit** `feat(parent): say "Grade so far" until the grades are released (T-JM-194)`.

### Task 3: The card

**Files:** Create `src/features/parent/components/NewScores.jsx`; modify `src/features/parent/components/LinkedStudentCard.jsx`; test `src/pages/parent/ParentStudents.test.jsx`

**Interfaces — consumes:** `getNewScores`, `gradeLabel`. **Produces:** `NewScores({ studentId, scores })`, null when `scores` is empty.

- [ ] **Step 1: Write the failing tests**, in the card of Student 5:
  - QA203's row is a link to `/parent/students/105?subject=7`, and says "Grade so far"
  - with Quiz 1 scored on `2026-11-10T02:00:00Z`: a "New scores" heading, and a link to `/parent/students/105?subject=7&term=prelim` with "QA203 · Quiz 1", "18 / 20" and "Nov 10, 2026"
  - with a score older than 14 days: no "New scores"
  - a subject whose rule can't be read is still a link
- [ ] **Step 2: Run** `npx vitest run src/pages/parent/ParentStudents.test.jsx`: they fail.
- [ ] **Step 3: Implement.** Each row is a router `Link` at least 44px tall on touch (`tap:min-h-11`), with a visible focus state and an arrow, like the student's name. Dates use `formatDate`. "New scores" is an `h3` with `type-card-title`.
- [ ] **Step 4: Run it again:** all pass. **Commit** `feat(parent): open a subject and see new scores from the card (T-JM-194)`.

### Task 4: Help, the guides and the browser check

**Files:** Modify `src/features/help/questions.js`, `e2e/parent.spec.js`, `docs/qa/TASKS.md` (QA-49), `docs/BEHAVIOUR_CHECKLIST.md` (R1, R5, R6)

- [ ] **Step 1: Help.** Add to the parent's Reading grades, before "labels": id `so-far`, "What does “Grade so far” mean?", "It's the grade from the scores posted up to now. It can still go up or down. It becomes “Final grade” once the professor releases it."
- [ ] **Step 2: End-to-end.** In the linked-parent test: the card shows "Grade so far" and, under "New scores", "Prelim Exam"; pressing E2E501's row on the card opens "42 / 50".
- [ ] **Step 3: The guides.** QA-49's expected result says "Grade so far 89%" in place of "final grade 89%" and "Final grade 89%", and mentions New scores. R1, R5 and R6 say "Grade so far".
- [ ] **Step 4: Run it for real.** `composer install`, a `backend/.env` on its own SQLite file, `php artisan migrate --seed`, then `npx playwright test e2e/parent.spec.js`. Look at the three parent screens at 375, 768, 1024 and 1440, and at 320 with Easier reading on: nothing scrolls sideways or is cut off.
- [ ] **Step 5: Every check.** In `frontend/`: `npm run lint`, `npm run format:check`, `npm run build`, `node scripts/check-bundle-size.mjs`, `npm test`. In `backend/`: `vendor/bin/pest tests/Feature/Qa/TaskListTest.php`. All pass.
- [ ] **Step 6: Commit** Help and the end-to-end test as `feat(help): …`, and the guides as `docs(qa): …`, each with (T-JM-194).

### Task 5: The spec

**Files:** `spec/roles/parent.md` §3 and §4, `SPEC.md` §11. Needs the owner's second yes, and LOCK-spec.

- [ ] **Step 1:** Take LOCK-spec on `board` once it is free, then merge `origin/main`.
- [ ] **Step 2:** Write §9.1 of the design word for word with the file-edit tool, with T-JM-194 where the text says what was built, and one dated line in `SPEC.md` §11.
- [ ] **Step 3:** Compare each changed line with the screens. **Commit** `docs(spec): how a parent reads a running grade (T-JM-194)`, with the design and this plan.
- [ ] **Step 4:** Push the branch. The owner opens the pull request.
