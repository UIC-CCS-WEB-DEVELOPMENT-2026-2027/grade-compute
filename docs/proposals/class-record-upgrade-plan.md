# Class record upgrade: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A class record that keeps up with fast typing, shows more students, has the basics professors
know from Excel and Google Sheets, and never repeats a task name in a term.

**Architecture:** Our own grid stays. It draws only the rows and columns in view, each row redraws only
when what it shows changes, and pure functions in `lib/` decide what is drawn, filled, found and named.
The task-name rule is checked in the browser for speed and on the server for truth, from one shared list
of examples.

**Tech Stack:** React 19, Tailwind CSS v4, shadcn/ui on Base UI, Vitest, Playwright Test; Laravel 13,
Pest. No new dependency.

**Spec:** [`class-record-upgrade.md`](class-record-upgrade.md) (the design, approved 2026-12-30) and
[`class-record-upgrade-spec.md`](class-record-upgrade-spec.md) (the exact spec text, parts A to E).

## Global constraints

- One board task, one branch, one pull request per task below, in this order. A person opens and merges
  every pull request.
- Each part of the spec text goes in with its own task, after the owner's second approval, while holding
  LOCK-spec. No spec text, no merge.
- No change to how a grade is computed, rounded or saved, and no migration.
- Everything the record does today still works. An existing test changes only where the spec text does.
- Colours are tokens in `frontend/src/index.css`. No text under 14px, no hard-coded colours, no arbitrary
  values.
- Touch targets are 44px below `lg` and on touch screens. Every screen works at 375, 768, 1024 and 1440.
- Before each commit, in `frontend/`: `npm run lint`, `npm run format:check`, `npm run build`,
  `node scripts/check-bundle-size.mjs`, `npm test`. With a change in `backend/`, also
  `vendor/bin/pint --test` and `vendor/bin/pest` there.
- End-to-end tests run on a throwaway SQLite database, set up as `.github/workflows/ci.yml` does, never
  on the owner's local MySQL data.

## Review focus

What the design implies and a professor is likely to hit, each with its test in the task named:

1. A score typed for a student whose row then scrolls out of view is still there, still saved, and still
   in Undo (Task 3).
2. The bar is hidden, a score is refused, and the professor presses Ctrl+S: the message and the Save
   button are both in sight (Task 4).
3. A class with repeated names from before the rule still saves scores (Task 2).
4. Find a student on a name with "ñ" or a two-word surname (Task 5).
5. The fill corner dragged across a collapsed group writes nothing and says why, as pasting does
   (Task 5).

## Files

All under `frontend/src/features/professor/` unless they start with `backend/` or `frontend/`.

| File | Job | Task |
| --- | --- | --- |
| `lib/taskNames.js` (new) | The name rule and the next name | 2 |
| `backend/app/Support/TaskNames.php` (new) | The same rule on the server | 2 |
| `backend/tests/data/task-names.json` (new) | One list of examples both test suites read | 2 |
| `lib/recordWindow.js` (new) | Which rows and columns to draw | 3 |
| `hooks/useRecordWindow.js` (new) | Follows scrolling and size | 3 |
| `hooks/useRecordRows.js` (new) | Each student's entry, grades and row, kept until they change; taken out of `ClassRecord.jsx` | 3 |
| `components/RecordGrid.jsx` | The scroll area, the keys and the pointer | 3 |
| `components/RecordHeadings.jsx`, `RecordRow.jsx`, `RecordFooter.jsx`, `RecordCellEditor.jsx` (new) | One part of the sheet each, taken out of `RecordGrid.jsx` | 3 |
| `components/RecordBar.jsx` (new) | The one-row bar; replaces `RecordToolbar.jsx` and `RecordCellBar.jsx`, which are deleted | 4 |
| `components/RecordCorner.jsx` (new) | The show button and Save over the corner | 4 |
| `lib/recordFind.js`, `components/RecordFind.jsx` (new) | Find a student | 5 |
| `lib/recordDrag.js`, `hooks/useDragScroll.js` (new) | Scrolling while dragging | 5 |
| `lib/recordWidths.js`, `hooks/useColumnWidths.js` (new) | Column widths | 6 |

---

### Task 1: The chosen cell's border (T-JM-198)

**Files:** Modify `components/RecordGrid.jsx:208`. Test `frontend/e2e/professor.spec.js`. Unit tests can't
see it: jsdom doesn't apply Tailwind's styles.

- [ ] **Step 1: Write the failing test.** In "the class record takes a typed task and a pasted block…",
  after `await anaCell.click();`:

```js
await expect(anaCell).toHaveCSS("outline-style", "solid");
await expect(anaCell).toHaveCSS("outline-width", "2px");
```

- [ ] **Step 2: Run it.** `npx playwright test professor.spec.js -g "typed task"`. Expected: FAIL,
  outline-style is `none`.
- [ ] **Step 3: Fix it.** The cell's `outline-none` also cancels the style of `outline-2`. Add
  `outline-solid` to the chosen cell's classes.
- [ ] **Step 4: Run it again.** Expected: PASS.
- [ ] **Step 5: Commit.** `fix(professor): show the chosen cell's border in the class record (T-JM-198)`

---

### Task 2: Task names don't repeat in a term (T-JM-199, spec part A)

**Files:** Create `lib/taskNames.js` and its test, `backend/app/Support/TaskNames.php`,
`backend/tests/data/task-names.json`, `backend/tests/Feature/TaskNamesTest.php`. Modify `lib/record.js`,
`lib/recordShortcuts.js` (`nextTaskTitle` moves out), `components/ClassRecord.jsx`,
`backend/app/Http/Requests/Professor/SaveClassRecordRequest.php`, `StoreClassTaskRequest.php`,
`UpdateClassTaskRequest.php`, `ClassTaskController.php`. `frontend/e2e/professor.spec.js`.

**Interfaces, produced:**

- `titleKey(title: string): string`
- `nextTaskTitle(titles: string[], criterionName: string, { alike?: string[], taken?: string[] }): string`
  The number is one past the highest the term uses with the same words before it, so a gap left by a
  deleted task isn't filled.
- `getRepeatedTitles(recordTasks): { [ref]: string }`, the message for each new or renamed task whose
  final name another task of its term has. Of two tasks just given one
  name, both are marked, so the heading just typed always is.
- `TaskNames::key(string $title): string` and
  `TaskNames::message(string $title): string`, "Another task this term is already named :title."

- [ ] **Step 1: Write `task-names.json`**: `same`: `[["TLA.1","tla 1"],["TLA.1","TLA1"],["AT-2","AT.2"],
  ["  Quiz   3","quiz 3"]]`; `different`: `[["Quiz 1.1","Quiz 11"],["TLA.1","TLA.10"],["TLA.1","AT.1"]]`.
- [ ] **Step 2: Write the failing unit tests.** Every pair above, and:

```js
expect(nextTaskTitle(["TLA.1", "TLA.4"], "TLA", { taken: ["TLA.1", "TLA.4", "TLA.5", "TLA.8", "AT.20"] })).toBe("TLA.9");
expect(nextTaskTitle([], "TLA", { alike: ["TLA.1", "TLA.2"], taken: ["TLA.1", "TLA.2"] })).toBe("TLA.3");
expect(nextTaskTitle([], "AT", {})).toBe("AT 1");
expect(nextTaskTitle(["Prelim Exam"], "Exam", { taken: ["Prelim Exam"] })).toBe("Prelim Exam 2");
```

  For `getRepeatedTitles`: a rename to a used name is marked with the other task's own spelling; two tasks
  swapping names, a name freed by a task deleted in the same save, the same name in another term, and two
  old repeats nobody renamed are not marked.
- [ ] **Step 3: Run them.** `npx vitest run src/features/professor/lib/taskNames.test.js`. Expected: FAIL,
  module not found.
- [ ] **Step 4: Implement `taskNames.js`.** `getRecordErrors` in `record.js` adds the message as the
  task's `title` error. `ClassRecord` shows it at once; the other title messages still wait for Save.
- [ ] **Step 5: Run them.** Expected: PASS.
- [ ] **Step 6: Write the failing Pest tests.** Each of the three routes answers 422 on `title`
  (`tasks.0.title` for the record) with the message; swap and delete-then-reuse answer 200; a class with
  two old "TLA.1" still saves a score, and still saves a new maximum for one of them.
- [ ] **Step 7: Run them.** `vendor/bin/pest tests/Feature/TaskNamesTest.php`. Expected: FAIL, 200 or 201
  instead of 422.
- [ ] **Step 8: Implement the server's check** in each request's `after()`, on the tasks as the save
  leaves them. The record already repeats `after()` inside the class's lock (`checkAgain`); the two
  single-task routes do the same inside `GradeStatus::whileOpen`.
- [ ] **Step 9: Run them.** Expected: PASS.
- [ ] **Step 10: End to end.** A test types a used name, sees the message in the status bar and Save
  refused, renames it and saves.
- [ ] **Step 11: Apply spec part A** (after the second approval), run every check, and commit the server,
  the browser and the spec separately.

---

### Task 3: The new grid and its look (T-JM-200, spec part B)

**Files:** as in the table above, with a test beside each new `lib/` file. Modify `ClassRecord.jsx`,
`SummarySheet.jsx`, `lib/recordStyles.js`, `frontend/src/index.css`, `frontend/scripts/` (the speed
script), `docs/LOAD_PERFORMANCE.md`.

**Interfaces, produced:**

- `getWindow({ scrollTop, scrollLeft, height, width, rowHeight, headingsHeight, rowCount, columnStarts }): { firstRow, lastRow, firstColumn, lastColumn }`.
  With no width (as in jsdom) it returns everything, so the unit tests see the whole sheet.
- `getSegments(first: number, last: number, total: number, extra: number): ({ index } | { from, to })[]`,
  what is drawn and the gaps between, always with `extra` (the chosen cell's place, or -1).
- `useRecordWindow(areaRef, { rowCount, columnStarts, headings }): window`
- `useRecordRows({ roster, recordTasks, edits, savedCells, rule, sheet }): rows`

- [ ] **Step 1: Write the failing tests for `recordWindow.js`:** the top, the middle and the end of 60
  rows; a chosen row far above the window is its own segment; the segments and gaps always add up to
  `total`; no width gives everything.
- [ ] **Step 2: Run, implement, run.** Expected: FAIL, then PASS.
- [ ] **Step 3: Split `RecordGrid.jsx`** into the parts above with no change in behaviour. Run the
  record's 149 tests. Expected: PASS. Commit on its own, so the next diff can be read.
- [ ] **Step 4: Move the row caching out of `ClassRecord.jsx`** into `useRecordRows`. A test counts calls:
  typing one student's score works out only that student's grades again.
- [ ] **Step 5: Draw only the window.** `aria-rowcount`, `aria-colcount`, `aria-rowindex` and
  `aria-colindex` give the full sheet. The heading, the name column and the chosen cell are always drawn.
- [ ] **Step 6: The look** (design §4), with tokens. The date headings of a finalized class have no menu.
  A deleted task's heading still says "(deleted when you save)" to screen readers, and "Official grades
  only." is still said above the footer.
- [ ] **Step 7: End-to-end tests**, in a class of 60 students: five scores typed down a column at 20 ms
  between keys land in the right cells, 20 times over, with no crash; a score typed, then scrolled out of
  view, saves; End, then Ctrl+Home, then typing goes to the first score.
- [ ] **Step 8: The speed script.** 60 students, 60 tasks, processor slowed 4 times. Expected: half of the
  arrow and typing keys within 50 ms and of the Enter keys within 100 ms. Write the results in
  `docs/LOAD_PERFORMANCE.md`.
- [ ] **Step 9: Check by hand** at the four widths, with a keyboard only and with a screen reader; apply
  spec part B; run every check; commit.

---

### Task 4: The one-row bar (T-JM-201, spec part C)

**Files:** Create `components/RecordBar.jsx`, `RecordCorner.jsx` and their tests. Modify
`ClassRecord.jsx`, `RecordStatusBar.jsx`, `RecordShortcutsHelp.jsx`, `RecordHeadings.jsx`,
`SummarySheet.jsx`. Delete `RecordToolbar.jsx`, `RecordCellBar.jsx`.

**Interfaces, produced:** `useStoredChoice("compugrade-record-bar", ["shown", "hidden"])` in
`ClassRecord.jsx`; `toggleBar({ byKey?: boolean })`, which leaves focus on the button after a key press and
in the chosen cell after a click.

- [ ] **Step 1: Write the failing component tests:** ⌃ hides the bar and ⌄ shows it; the choice survives a
  new render; Ctrl+Shift+F does both, and Ctrl+S saves with the bar hidden; Save is in the corner only with
  something unsaved; F6 skips what is hidden; the reason field shows only while a saved score is changed.
- [ ] **Step 2: Run, implement, run.** Expected: FAIL, then PASS. The buttons and the cell's place and
  field are separate memoized parts, so a key redraws only the second.
- [ ] **Step 3: End-to-end tests:** the button's centre is the same point before and after a click at
  1440; at 375 the typing line stays and nothing scrolls sideways; at 768 there is no ⌃; on the Summary
  sheet the name's sorting menu opens while Save shows; with the bar hidden, a refused score's message and
  Save are both visible.
- [ ] **Step 4:** Apply spec part C, check the four widths, run every check, commit.

---

### Task 5: Fill corner, cut, find a student, scrolling while dragging (T-JM-202, spec part D)

**Interfaces, produced:**

- `fillTo(layout, selection, to: { row, column }, read): { selection, changes }` in `lib/recordGrid.js`,
  down or right by whichever is further, repeating the selection's values
- `findStudents(rows: { id, name }[], text: string): id[]`, in the order shown
- `dragScrollSpeed(distance: number): number`, pixels per frame, 0 inside the sheet

- [ ] **Step 1: Write the failing unit tests.** Filling 17 down three rows gives 17, 17, 17, and the block
  17, 18 down four gives 17, 18, 17, 18; filling skips **+** columns and stops at a collapsed group with
  pasting's message; "nino" finds "Niño, Ana" and "dela" finds "Dela Cruz, Juan"; no text finds nobody.
- [ ] **Step 2: Run, implement, run.** Expected: FAIL, then PASS.
- [ ] **Step 3: Component tests:** Ctrl+X copies and clears as one undo step; Ctrl+F opens Find, Enter goes
  on, "2 of 3" and "No student matches." show, and Esc leaves that student's cell chosen in the same
  column; the fill corner isn't drawn for a computed cell, on a touch screen or in a finalized class.
- [ ] **Step 4: End-to-end tests:** the fill corner dragged down three rows; a drag past the bottom edge
  scrolls and selects; Find reaches a student whose row wasn't drawn.
- [ ] **Step 5:** Apply spec part D, add the keys to `RecordShortcutsHelp.jsx`, run every check, commit.

---

### Task 6: Column widths (T-JM-203, spec part E; can be dropped)

**Interfaces, produced:** `clampWidth(px: number, kind: string): number`;
`useColumnWidths(classId): [widths, setWidth(key, px | null)]`, kept in `localStorage` by class and column.

- [ ] **Step 1: Failing unit tests** for the smallest and largest width, and for a stored width whose task
  is gone being ignored.
- [ ] **Step 2: Run, implement, run.** Expected: FAIL, then PASS.
- [ ] **Step 3: End-to-end test:** dragging an edge, double-clicking it, **Fit to name**, **Reset width**
  and a reload.
- [ ] **Step 4:** Apply spec part E, run every check, commit.

---

### Task 7: The documents that show the record (T-JM-204)

**Files:** `docs/BEHAVIOUR_CHECKLIST.md`, `docs/qa/TASKS.md` and `COVERAGE.md` (steps that name moved
buttons), `docs/defense/` through its own skill, `docs/proposals/README.md` (these three documents), new
screenshots.

- [ ] Each step that names the toolbar, the cell bar, **View** or **Cell tools** says where that is now.
- [ ] The QA task files still pass their own tests (`vendor/bin/pest --filter=Qa`).

It comes after Task 5, or after Task 6 if that is built. T-JM-99 (Safari) follows it.
