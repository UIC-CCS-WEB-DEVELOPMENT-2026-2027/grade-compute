# Files in and out of the class record, and the student's CSV: implementation plan

**Finished: approved by the owner and built on 2027-01-02, in one run, in the order below.** The boxes were
not ticked one by one. Left for the owner: opening the exported files in Excel and Google Sheets before
T-JM-227 is merged, their own files in the app, the whole-class save on the QA site after T-JM-223 is
merged, a real iPhone and Mac, loading the QA tasks, and the defense guide.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A professor can make a rule from their own class record file, import the file, and download one
that works in Excel and Google Sheets. A student can save their grades as a spreadsheet.

**Architecture:** Small pure functions in `frontend/src/lib/spreadsheet/` read and write `.xlsx` files with
what browsers already have. An import becomes one new set of the class record's unsaved changes, so Save, its
checks, Undo and the "changed since you opened it" warning work as they do today.

**Tech Stack:** React 19, shadcn/ui on Base UI, Vitest, Playwright Test; Laravel 13, Pest. No new
dependency and no migration.

**Spec:** [`class-record-import-export.md`](class-record-import-export.md) (the design) and
[`class-record-import-export-spec.md`](class-record-import-export-spec.md) (the exact spec text, parts A to
H).

## The tasks, in order

| # | Task | What the user gets | Spec part | Locks | Changes the API? |
| --- | --- | --- | --- | --- | --- |
| 1 | T-JM-222 | An exact 83.5 shows as 84, not 83 | A | LOCK-spec | No |
| 2 | T-3 | A student downloads their grades as a CSV | B | LOCK-spec | No |
| 3 | T-JM-223 | A whole class saves within 5 seconds | none | none | **Yes: its code only** |
| 4 | T-JM-224 | A professor makes a rule from their file | C | LOCK-spec | No |
| 5 | T-JM-230 | The app reads other layouts: the professor shows it where things are | H | LOCK-spec | No |
| 6 | T-JM-225 | A professor imports tasks and scores | D | LOCK-spec | No |
| 7 | T-JM-226 | A rule made in the middle of an import | E | LOCK-spec | No |
| 8 | T-JM-227 | Download as Excel, with working formulas | F | LOCK-spec | No |
| 9 | T-JM-228 | Import attendance | G | LOCK-spec | No |
| 10 | T-JM-229 | Docs and QA tasks | none | none | No |

- **Only Task 3 changes the API,** and not what it accepts or returns. It is merged on its own, with no
  other API change waiting.
- **What can move:** Tasks 1, 2 and 3 don't depend on each other's code. Task 1 goes first so no file ever
  holds a wrongly rounded grade. Tasks 5 to 9 need Task 4.
- **The order differs in one place from the one of 2027-01-02:** the rule from a file (Task 4) comes before
  the import (Task 6). Both need the code that reads a file, and the rule is the smaller place to build it.
- **The biggest pull request is Task 6.** If it grows past what can be reviewed in one sitting, the grade
  check becomes its own task. The conflict queue can't be split off, because an import without it would have
  to choose for the professor.

## Global constraints

- One board task, one branch, one pull request per task, in this order. A person opens and merges every
  pull request.
- Each part of the spec text goes in with its own task, after the owner's second approval, while holding
  LOCK-spec. No spec text, no merge.
- **Never a real student's data.** The owner's own grading sheets stay out of the repository, and nobody
  prints or copies names or scores from them. Test files are made up, in both layouts and in others.
- Files are untrusted: the size limits are checked while unzipping, a DOCTYPE is refused, and everything is
  shown as text. Nothing from a file goes to `localStorage`, `sessionStorage` or the API before Save.
- The file code loads only when it is used (`lazy()` or `import()`), so the first page stays inside
  `scripts/check-bundle-size.mjs`.
- No change to how a grade is computed or rounded, except Task 1. Components never redo the maths.
- Everything the record does today still works. An existing test changes only where the spec text does.
- shadcn/ui parts, tokens, and the type roles only. No text under 14px. Touch targets are 44px below `lg`
  and on touch screens.
- Before each commit, in `frontend/`: `npm run lint`, `npm run format:check`, `npm run build`,
  `node scripts/check-bundle-size.mjs`, `npm test`. With a change in `backend/`, also
  `vendor/bin/pint --test` and `vendor/bin/pest` there.
- End-to-end tests use the throwaway SQLite database they make themselves, never the owner's MySQL data.

## Review focus

What a user is likely to hit, each with its test in the task named:

1. A file whose students are in another order, with a new column in the middle: every score lands on its own
   student and task (Task 6).
2. A file where every name has a middle initial: one "Do the same" settles them all (Task 6).
3. A term finalized in another tab during the import: nothing is saved, and the other terms still can be
   (Task 6).
4. Ctrl+Z after an import takes all of it back at once (Task 6).
5. An exported file, imported again, changes nothing (Task 8).
6. An exact half rounds up in the app and in the file (Tasks 1 and 8).

## Files

Under `frontend/src/` unless they start with `backend/` or `frontend/`.

| File | Job | Task |
| --- | --- | --- |
| `lib/ruleSettings.js` | Cleans a grade before it is rounded or compared | 1 |
| `lib/dom/downloadFile.js` (new) | Saves a file from the browser; the account data and evidence downloads use it too | 2 |
| `features/settings/lib/gradesCsv.js` (new) | Enrolments to CSV rows and text | 2 |
| `backend/app/Support/OfficialScores.php`, `ClassRecordController.php` | First scores and marks written many at a time | 3 |
| `frontend/scripts/measure-record-save.mjs` (new) | Times a whole-class save on a given site | 3 |
| `lib/spreadsheet/zip.js`, `readWorkbook.js` (new) | An `.xlsx` file to sheets, cells and merged headings | 4 |
| `lib/spreadsheet/findClassRecord.js`, `labels.js` (new) | Which rows and columns are which, in any layout, and how sure it is | 4 |
| `features/class-file/` (new): `SheetMap.jsx`, `useSheetMap.js` | Show where things are; Grade Rules and the class record both use it | 5 |
| `lib/spreadsheet/formulas.js` (new) | The small calculator | 4, 8 |
| `features/grade-rules/lib/ruleFromFile.js` (new) | A rule from a found class record, and its check | 4 |
| `features/grade-rules/components/RuleFileDialog.jsx`, `RuleFileNote.jsx` (new) | Choosing the file; the line on top of the editor | 4 |
| `features/professor/lib/import/matchFile.js`, `conflicts.js`, `buildImport.js`, `gradeCheck.js` (new) | What was found, what differs, the record's new unsaved changes, the grade check | 6, 9 |
| `features/professor/components/import/` (new): `ImportDialog.jsx`, `ImportPreview.jsx`, `ConflictQueue.jsx`, `ConflictCard.jsx`, `GradeCheckList.jsx` | The import's screens | 6, 9 |
| `features/professor/hooks/useImport.js` (new) | The import's steps and answers | 6 |
| `features/professor/lib/import/pendingImport.js` (new) | Holds the file, in memory only, while a rule is made | 7 |
| `lib/spreadsheet/writeWorkbook.js` (new) | Sheets to an `.xlsx` file | 8 |
| `features/professor/lib/recordWorkbook.js` (new) | A class to sheets with formulas | 8 |
| `features/professor/components/DownloadRecordDialog.jsx` (new) | Which sheets, unsaved changes, the privacy line | 8 |

`lib/spreadsheet/` is shared from the start, because Grade Rules (Task 4) and the class record (Task 6) both
use it. Task 4 adds it to `AGENTS.md` §5.

---

### Task 1: A grade of exactly a half rounds up (T-JM-222, spec part A)

**What it does.** Under a rule that rounds to a whole number, about one student in 300 gets one point less
than the rule says. Example: TLA 30% and Exam 70%, base 40, scores 4/20 and 19/20. The exact grade is 83.5,
so 84. The computer holds 83.49999999999999, so the app shows 83. At the passing line this can turn a pass
into a fail. Grades aren't stored, so the fix also corrects grades shown today, finalized ones too.

**Areas:** shared (`frontend/src/lib/ruleSettings.js` and its tests); `docs/BEHAVIOUR_CHECKLIST.md`;
`SPEC.md`, `spec/`. **Lock:** LOCK-spec.

**Interfaces, produced:** `cleanGrade(grade: number): number`, in `ruleSettings.js`, to 9 decimals. Task 8
uses it. `finishTermGrade` cleans the initial grade before the conversion table and rounding;
`finishFinalGrade` cleans the mean.

- [ ] **Step 1: Write the failing test** in `lib/gradesSettings.test.js`, with the example above and its
  three neighbours:

```js
it.each([
    [1, 6, 54],
    [2, 7, 57],
    [4, 19, 84],
    [11, 6, 63],
])("rounds an exact half up: TLA %i/20 and Exam %i/20 give %i", (tla, exam, expected) => {
    expect(calculateOfficialGrade(entryOf({ tla, exam }), "prelim", RULE_30_70_BASE_40)).toBe(expected);
});
```

- [ ] **Step 2: Run it.** Expected: FAIL, 53, 56, 83 and 62.
- [ ] **Step 3: Implement `cleanGrade`** and use it in the two functions.
- [ ] **Step 4: Run every test.** Expected: PASS. A test that compares an unrounded grade with `toBe` may
  need `toBeCloseTo`. Any other changed result is a stop: report it.
- [ ] **Step 5: More tests:** 2,000 made-up students against exact fractions worked out with `BigInt`, none
  wrong; a final grade whose mean is exactly a half; an exact 75 counts as passing; the sandbox's needed
  score still reaches a whole target.
- [ ] **Step 6:** Apply spec part A, run every check, commit
  `fix(grades): an exact half rounds up (T-JM-222)`.

**Done when:** every example above gives the right grade for the student, the professor and the parent, and
no unrounded grade changes by more than 0.000000001.

**Checks at the four widths:** no layout changes. Look once at the class record, Subject Detail and the
parent's page at 1440 and 375, with a rule that rounds.

---

### Task 2: A student's grades as a CSV (T-3, spec part B)

**What it does.** **Download your grades** in Settings, Account Actions, for students. One row per task, for
every semester.

**Areas:** settings; shared (`frontend/src/lib/`); professor
(`frontend/src/features/professor/lib/record.js`, one import); help
(`frontend/src/features/help/questions.js`); tooling (`frontend/e2e/account.spec.js`);
`docs/BEHAVIOUR_CHECKLIST.md`; `SPEC.md`, `spec/`. **Lock:** LOCK-spec.

**Interfaces, produced:**

- `downloadFile(content: BlobPart, name: string, type: string): void`, in `lib/dom/downloadFile.js`
- `getGradeRows(semesters: { semester, academicYear, enrolments }[]): string[][]`
- `toCsv(rows: string[][]): string`, with the byte order mark, `\r\n` line ends, quotes where needed and the
  apostrophe rule (`NOT_TEXT`, which moves from the class record to `lib/` because two features now use it)

- [ ] **Step 1: Write the failing unit tests.** Rows: a released term's expected grade is its official one;
  the student's own task says "You"; a term the class doesn't show is left out; a subject with no tasks has
  one row; a rule that can't be read gives scores and empty grades; the current semester is first, then the newest. CSV: it
  starts with the mark; `Niño`; a quote, a comma and a line break inside a cell; `=1+1`, `@x`, `-x` and `+x`
  get an apostrophe; `+63` and `-5` don't.
- [ ] **Step 2: Run, implement, run.** Expected: FAIL, then PASS.
- [ ] **Step 3: The row in `AccountActionsSection.jsx`,** shown only when it gets `onDownloadGrades`, so the
  consent screen doesn't have it. It reads `fetchStudentSemesters`, then each semester's enrolments.
  Component tests: a student has it; a professor, a parent and the consent screen don't; the two messages;
  one failed semester saves nothing.
- [ ] **Step 4: The Help question,** "Can I save my grades as a spreadsheet?", for students.
- [ ] **Step 5: End to end.** Ysa downloads the file; it has IT101's AT 1 with 18 of 20.
- [ ] **Step 6:** Apply spec part B, run every check, commit.
- [ ] **Step 7: The owner opens the file in Excel** and checks a name with ñ.

**Done when:** a student can download the file in both views, it opens in Excel and Google Sheets with every
name right, and no text runs as a formula. T-3 is then done.

**Checks at the four widths:** the new row in Settings. At 375 the text wraps and the button keeps its width
beside it, as "Download account data" does, and is 44px high. At 768, 1024 and 1440 the buttons line up. Once
in Simple view.

---

### Task 3: A whole class saves quickly (T-JM-223)

**What it does.** One save of a full class (60 students, 48 tasks, 42 dates) makes about 8,100 database
queries, one or two for each score and mark. That takes 2.3 seconds on a developer's computer with SQLite.
The hosted database is a network trip away for each query, and the app stops waiting after 20 seconds. This
task measures first, and changes code only if the measurement calls for it.

**Areas:** backend-api (`ClassRecordController.php`, `backend/app/Support/OfficialScores.php`, their tests);
tooling (`frontend/scripts/`); `docs/LOAD_PERFORMANCE.md`. **Lock:** none. **Changes the API's code**, not
what it accepts or returns, so there is no spec text.

- [ ] **Step 1: The owner prepares the QA site:** `php artisan qa:roster <lastname> --env=qa`, for a class of
  40 students.
- [ ] **Step 2: Write `measure-record-save.mjs`.** It takes the site's address, an email and a password from
  environment variables, never from the code. It signs in, adds 48 tasks with 1,920 scores and 28 dates with
  1,120 marks in one save, times it, deletes what it added, and refuses to run against production.
- [ ] **Step 3: Measure on the QA site,** three times, once the host is awake. Write the numbers in
  `docs/LOAD_PERFORMANCE.md`. **If each is under 5 seconds, stop here:** the task is done with the script and
  the numbers.
- [ ] **Step 4: Write the failing Pest test:** a save of 40 students, 16 new tasks with every score, and 14
  new sessions with every mark makes at most 100 queries (`DB::listen`). Expected: FAIL, over 1,000.
- [ ] **Step 5: Write first scores and marks many at a time,** with `upsert` in groups of 500. Both tables
  have the unique index it needs (`task_id` with `enrolment_id`, and `class_session_id` with
  `enrolment_id`), and it sets the timestamps
  ([Laravel docs](https://github.com/laravel/docs/blob/13.x/eloquent.md)). A change to a saved score stays
  one at a time, because each writes its history.
- [ ] **Step 6: Run every Pest test.** Expected: PASS with no other test changed: the conflicts, the history,
  the times, a student's own score in the same row, and what is returned are all as before. Add one: a save
  refused halfway writes nothing.
- [ ] **Step 7:** Run every check and commit. After the merge, measure on the QA site again and add the
  numbers.

**Done when:** a save of that size takes under 5 seconds on the QA site, or was already that fast, and the
numbers are written down.

**Checks at the four widths:** none, no screen changes.

---

### Task 4: Make a rule from a file (T-JM-224, spec part C)

**What it does.** **Make a rule from a file** on the professor's Grade Rules page opens the rule editor with a
new, unsaved rule worked out from the file, and says whether it gives the same grades. This is also where the
code that reads files is built.

**Areas:** grade-rules; shared (a new `frontend/src/lib/spreadsheet/`, test files in
`frontend/src/test/files/`); help (`questions.js`); tooling (`frontend/e2e/professor.spec.js`); `AGENTS.md`
§5 (the new folder); `docs/BEHAVIOUR_CHECKLIST.md`; `SPEC.md`, `spec/`. **Lock:** LOCK-spec.

**Interfaces, produced:**

- `readWorkbook(bytes: Uint8Array): Promise<{ sheets: Sheet[], savedAt: string | null }>`, where a `Sheet` is
  `{ name, cells: Map<"row:column", { value, formula, isDate, isError }>, merges }`. It throws a
  `FileProblem` whose `code` is `old`, `locked`, `damaged` or `big`.
- `findClassRecord(workbook, sheet, answers?): { parts, missing }`, one part for each term on the sheet:
  `{ term, tasks, dates, students, nameless, unused, withoutItems, grade, unsure }`. A task is
  `{ column, title, groups, items }`. `unsure` lists what the professor should be asked, and `answers` is what
  they showed in Task 5
- `evaluateCell(sheet, row, column, values: Map): number | string`, which throws `UnknownFormula`
  `{ cell, name }`
- `ruleFromFile(sheet, found): { tree, settings, notes, check: { same, example }, problem }`
- `useRuleEditor` also takes `start: { tree, details, note } | null`, for a new rule that isn't empty

- [ ] **Step 1: Make the test files.** Both layouts, rebuilt by hand with made-up students and headings, saved
  once by Excel and once by Google Sheets. Also: an old `.xls`, one with a password, one cut in half, one with
  a DOCTYPE, and a zip that swells past 50 MB.
- [ ] **Step 2: Write the failing tests for `readWorkbook`:** each good file gives the right cells, merges,
  dates and saved results; each bad one gives its `code`, and the swelling one stops before it fills the
  memory.
- [ ] **Step 3: Run, implement, run.** Expected: FAIL, then PASS. `DecompressionStream("deflate-raw")`, one
  pass over the XML, no `DOMParser` on a whole sheet.
- [ ] **Step 4: Write the failing tests for `findClassRecord`:** both layouts; number of items above and
  below; names that are formulas to another sheet; a heading "Date"; a real date in the items row; an exam
  headed "Score"; rows with scores and no name; unused columns; a Summary sheet isn't a class record.
- [ ] **Step 5: Run, implement, run.** Expected: FAIL, then PASS.
- [ ] **Step 5b: Other layouts** (the design's §14). A test makes 200 layouts at random, with made-up
  students: labels from a list and labels nobody knows; highest scores above, below or missing; names in one or
  two columns, or by formula from another sheet; "Male" and "Female" lines; number columns before the names;
  one sheet with three terms side by side; means or totals; a lookup table; no formulas at all. Every one is
  either read right or says what it isn't sure of. **None is read wrong without saying so.** DepEd's public
  templates are tried too, from outside the repository.
- [ ] **Step 6: Write the failing tests for the calculator and the rule:** the college file gives each CO TLA
  7% and AT 16.33% and Exam 30%, base 40, empty as 0, no rounding; the Master's gives 30%, 10% each and 15%
  each, rounding, its scale and "Passed" from 85; a changed weight, a dropped lowest score and an unknown
  function are each reported; totals, a lookup table, intermediate rounding, percentages in the headings with no
  formulas, and a final grade that isn't the average are each found or said; a 116-character heading is shortened and marked; two sheets that differ ask
  which one.
- [ ] **Step 7: Run, implement, run.** Expected: FAIL, then PASS.
- [ ] **Step 8: The dialog, the editor's line and the offer of a rule that already fits.** Component tests for
  each message in spec part C.
- [ ] **Step 9: End to end.** Maria makes a rule from the college test file, sees that it matches, names it
  and saves it. This is the code's first run in a real browser, so run it once in WebKit too, with a project
  added to the Playwright config for that run only, as a stand-in for Safari.
- [ ] **Step 10: The owner tries it with their own two files,** on their own computer, and says whether the
  rule is right.
- [ ] **Step 11:** Apply spec part C, run every check, commit the reader, the rule and the screens apart.

**Done when:** each made-up file gives its right rule, a rule that doesn't match says so with an example,
nothing is saved until the professor presses Save, and the owner's two files work.

**Checks at the four widths:** the two buttons on Grade Rules (at 375 they stack, both 44px high); the file
dialog and its messages (at 375 the dialog fills the width with no sideways scroll); the editor's line with a
long file name, and the "Not in your file" marks beside the settings. The whole flow once by keyboard, with a
screen reader hearing the result.

---

### Task 5: Show where things are (T-JM-230, spec part H)

**What it does.** For a layout the app can't read by itself, or reads wrongly, the professor sees their sheet
and shows where the names, the scores, the highest scores and the grade are. Then the rule (Task 4) and the
import (Task 6) go on as usual, so any file with students in rows and scores in columns can be used.

**Areas:** grade-rules; a new `frontend/src/features/class-file/`; tooling
(`frontend/e2e/professor.spec.js`); `AGENTS.md` §5 (the new folder); `docs/BEHAVIOUR_CHECKLIST.md`;
`SPEC.md`, `spec/`. **Lock:** LOCK-spec.

**Interfaces, produced:** `<SheetMap workbook found onDone onCancel />`, and the answers:
`{ [sheet]: { nameColumns, firstRow, lastRow, itemsRow: number | null, taskColumns, gradeColumn: number | null } }`,
which `findClassRecord` takes.

- [ ] **Step 1: Write the failing tests:** each question starts from what was found; an answer changes what the
  next one shows; no row of highest scores; "Use 100 for every task"; the same answers for the other sheets; a
  sheet with nothing found.
- [ ] **Step 2: Run, implement, run.** Expected: FAIL, then PASS. Only the rows and columns in view are drawn.
- [ ] **Step 3: End to end.** A file with unknown labels and no formulas opens this screen by itself, and a rule
  comes out of it.
- [ ] **Step 4:** Apply spec part H, run every check, commit.

**Done when:** each of Task 4's random layouts that isn't read by itself can be finished here, and what the
professor shows always wins over what the app found.

**Checks at the four widths:** the sheet with its marks, each question and its buttons. At 375 the question
stays in view while the sheet scrolls under it, and cells are at least 44px to touch. The whole flow by
keyboard, with each marked row and column named for a screen reader.

---

### Task 6: Import tasks and scores (T-JM-225, spec part D)

**What it does.** **Import from a file** in the class record: a preview of everything found, a queue for what
differs, the file's own grades checked, and then unsaved changes in the record, ready to look at and save.

**Areas:** professor; help (`questions.js`); tooling (`frontend/e2e/professor.spec.js`);
`docs/BEHAVIOUR_CHECKLIST.md`; `docs/LOAD_PERFORMANCE.md`; `SPEC.md`, `spec/`. **Lock:** LOCK-spec.

**Interfaces, produced:**

- `matchFile({ workbook, schoolClass, roster, former, savedCells, closedTerms, choices }): Match`. It reuses
  `titleKey`, `nextTaskTitle`, `normalizeName` and `getRuleLeaves`.
- `getConflicts(match, answers): Conflict[]`, each `{ id, kind, about, choices, alike }`. The ones left are
  those with no answer, and `alike` groups what "Do the same" lists.
- `buildImport(match, answers, savedCells): { edits, counts }`, made in one pass, because `editScore` copies
  everything each time
- `checkGrades(match, edits, rule): { terms: [{ term, same, compared, different }], onlyEmpty }`
- In `ClassRecord.jsx`, `handleImport(edits)` calls `keep`, not `commit`. `commit` refuses when the sheet on
  screen is finalized, and an import can be for other terms.

- [ ] **Step 1: Write the failing tests for matching:** students in another order; a new column in the
  middle; AT1 and AT2 under four COs become AT1 to AT8; a second import with an AT3 added under CO 1 puts
  every score in the same tasks as before and names the new one AT9; a repeated name after a task was deleted
  in the class is a conflict; a close name, an accent and two equal names are conflicts; not joined; no longer
  in this class; a finalized term; a term under review; more than 100 new tasks.
- [ ] **Step 2: Run, implement, run.** Expected: FAIL, then PASS.
- [ ] **Step 3: Write the failing tests for conflicts and the result:** nothing is chosen at first; answering
  a student brings up their scores; "Decide later" and "Back"; "Do the same" changes only the ones it listed;
  an empty cell never clears a score; the same score is skipped; 12 out of 10, 7.5 and #REF! ask; the number
  left is always right; tasks with no scores are left out until ticked.
- [ ] **Step 4: Run, implement, run.** Expected: FAIL, then PASS.
- [ ] **Step 5: The grade check,** with tests: all match; one weight wrong lists everyone; only empty scores
  says it once; no grade column.
- [ ] **Step 6: The screens,** with component tests: unsaved changes ask first; each step; the focus moves to
  each new conflict and its number is read out; leaving asks.
- [ ] **Step 7: Into the record,** with tests: one Ctrl+Z takes it all back; a finalized sheet on screen
  doesn't stop an import into an open term; a term finalized meanwhile leaves the record's message and
  **Discard Prelim changes**; a score changed elsewhere gives today's warning.
- [ ] **Step 8: End to end.** Import the college test file into a class of 40, resolve two conflicts, save,
  and a student sees the scores. Import it again: nothing to import.
- [ ] **Step 9: Measure:** the college-sized file is ready to check within 2 seconds with the processor slowed
  4 times.
- [ ] **Step 10: The owner imports one of their own files** into a class with made-up students, on their own
  computer.
- [ ] **Step 11:** Apply spec part D, run every check, commit the matching, the screens and the record apart.

**Done when:** everything in spec part D works, no score can reach the record while a conflict is left, and
every score in the test files lands on its own student and task.

**Checks at the four widths:** the preview with long lists and long names; the queue (at 375 the two choices
stack, the buttons are 44px high and the number left stays in view; from 768 they sit side by side); the grade
check's list; the record afterwards. No sideways scroll, and the dialog's own content scrolls, not the page.
The whole queue by keyboard only, and once with a screen reader.

---

### Task 7: Make a rule during an import (T-JM-226, spec part E)

**What it does.** When the class's rule has no place for the file's tasks, the preview offers **Make a rule
from this file**. After saving it, the professor is asked whether this class should use it, and the import
goes on with the same file.

**Areas:** professor; grade-rules; tooling (`frontend/e2e/professor.spec.js`);
`docs/BEHAVIOUR_CHECKLIST.md`; `SPEC.md`, `spec/`. **Lock:** LOCK-spec.

**Interfaces, produced:** `pendingImport.js`: `holdImport({ classId, file, workbook })`, `takeImport(classId)`
and `forgetImport()`. It holds one import, in memory only, and forgets it on sign-out.

- [ ] **Step 1: Write the failing tests:** the button shows only when a group has no place; with a finalized
  term it shows the reason instead; coming back with the rule saved, chosen or not saved; "Keep the class's
  rule"; the warning for a class with official scores; another account never sees the file; a reload forgets
  it.
- [ ] **Step 2: Run, implement, run.** Expected: FAIL, then PASS. The class's rule changes through the
  request Class settings already uses.
- [ ] **Step 3: End to end.** A new class with the wrong rule, the Master's test file, a rule made from it,
  used, and the scores imported, choosing the file once.
- [ ] **Step 4:** Apply spec part E, run every check, commit.

**Done when:** a professor with only a file and an empty class has the right rule, tasks and scores without
choosing the file twice.

**Checks at the four widths:** the preview with the offer and with the finalized reason; the question about
using the rule; the editor's way back. At 375 nothing is cut off.

---

### Task 8: Download as Excel (T-JM-227, spec part F)

**What it does.** **Download as Excel** in the **⋯** menu saves the class record as a file whose grades are
formulas.

**Areas:** professor; shared (`frontend/src/lib/spreadsheet/`); help (`questions.js`); tooling
(`frontend/e2e/professor.spec.js`); `docs/BEHAVIOUR_CHECKLIST.md`; `SPEC.md`, `spec/`. **Lock:** LOCK-spec.

**Interfaces:** consumes `getSheetColumns`, `getComputedValues`, `getSummaryRow`, `getOutcomeFooters`,
`cleanGrade`, `downloadFile`. Produces `writeWorkbook(sheets, { savedAt }): Promise<Uint8Array>` and
`buildRecordWorkbook({ schoolClass, rule, roster, sessions, terms, itemsRow }): Sheet[]`.

**What was proven in the test, to follow:** a weight cell above each criterion's grade; a term's grade is the
weighted sum of the criteria that have a grade, divided by their weights; only `IF`, `ISNUMBER`, `N`, `COUNT`,
`COUNTIF`, `SUM`, `SUMPRODUCT`, `AVERAGE`, `ROUND` and `LOOKUP`; tables on their own sheet; the app's grade
stored in each formula cell. Where a formula compares a grade with a line, it rounds it to 9 decimals first,
as `cleanGrade` does.

- [ ] **Step 1: The calculator learns the other functions** of that list, with tests. Then a rule can also be
  made from our own file.
- [ ] **Step 2: Write the failing tests for the sheets.** For each kind of rule (none, linear base, table,
  component totals, empty as 0, rounding, scale, descriptors) and 200 made-up students, every formula worked
  out by our calculator gives the grade the app shows. Also: passed, failed and rate; the attainment rows,
  which the first test didn't have; number of items above and below; one period; a term with no tasks; a
  student with no scores; a title and a name that start with "=".
- [ ] **Step 3: Run, implement, run.** Expected: FAIL, then PASS.
- [ ] **Step 4: There and back:** read the written file with `readWorkbook`, and import it into the same class:
  nothing to import, no conflict.
- [ ] **Step 5: The dialog,** with component tests: this term or all; unsaved changes; the privacy line; a
  finalized class.
- [ ] **Step 6: End to end.** Maria downloads her class; the file's name and sheets are right.
- [ ] **Step 7: The owner opens three files** in Excel and Google Sheets (college, Master's, DepEd-like): no
  repair message, and a changed score changes the grade, the counts and the Summary. **No merge before this.**
- [ ] **Step 8:** Apply spec part F, run every check, commit.

**Done when:** the file opens in both, its grades are the app's for every kind of rule, and importing it back
changes nothing.

**Checks at the four widths:** the **⋯** menu with its new item; the dialog, with and without unsaved changes
(at 375 its buttons stack). On a phone, the file downloads and can be shared.

---

### Task 9: Import attendance (T-JM-228, spec part G)

**What it does.** The same import also brings in the dates and marks, for a class that takes attendance.

**Areas:** professor; help (`questions.js`); tooling (`frontend/e2e/professor.spec.js`);
`docs/BEHAVIOUR_CHECKLIST.md`; `SPEC.md`, `spec/`. **Lock:** LOCK-spec.

**Interfaces:** adds the kinds `date`, `value` and `mark` to `getConflicts`, and `newSessions` and `marks` to
what `buildImport` returns. `getAttendancePayload` already sends each mark's `was`, so the API doesn't change.

- [ ] **Step 1: Write the failing tests:** 1, 0.5, 0, P, L and A; the class's own counts; an empty cell is
  Present on a date with a mark and skipped on one without; "Date" is skipped; "12/2" as text asks; a 2 asks
  once for the whole file; a date in another term is left out; a mark that differs from the saved one; an
  empty cell against a saved Absent; attendance off; a finalized term; more than 100 new dates.
- [ ] **Step 2: Run, implement, run.** Expected: FAIL, then PASS.
- [ ] **Step 3: The preview's line and the queue's new kinds,** with component tests.
- [ ] **Step 4: End to end.** Import the college test file with its dates, save, and the student sees their
  absences. A mark changed in another tab first stops the save, as today.
- [ ] **Step 5: There and back,** with attendance: nothing to import.
- [ ] **Step 6:** Apply spec part G, run every check, commit.

**Done when:** the absences in the class record equal the file's own for every student in the test files.

**Checks at the four widths:** the preview with attendance; the date, value and mark conflicts (at 375 the
date field and the four choices stack).

---

### Task 10: Docs and QA tasks (T-JM-229)

**What it does.** The docs say what the app now does, and the QA testers get tasks for it.

**Areas:** docs/ (`BEHAVIOUR_CHECKLIST.md`, `qa/`, `defense/`, `proposals/README.md`, `ai-context/`);
`CHANGELOG.md` and the What's new page's data. **Lock:** none.

- [ ] The checklist has every flow above, and its rows were walked once.
- [ ] QA tasks, with made-up files the testers can download: a student's CSV; a rule from a file; an import
  with conflicts; a rule made during an import; an export changed in Excel and brought back; attendance.
  They pass the QA files' own tests. The owner loads them on the QA site.
- [ ] The changelog and What's new have a version for this work.
- [ ] The defense guide, through its own skill. Ask the owner about the database backup first.
- [ ] This design, plan and spec text are marked finished in `docs/proposals/README.md`.

**Done when:** each box is ticked and the QA files' tests pass.

**Checks at the four widths:** What's new, if its page changed.

---

## Board blocks

Added to the board on 2027-01-02, which is now the place to read them. T-3 keeps its place under "layout" and its number: its block is
changed, and it becomes the student's CSV.

### T-3, the block after the change (under "layout")

```
### T-3 · A student downloads their grades as a CSV

- State: todo
- Areas: settings; shared (`frontend/src/lib/`); professor (`frontend/src/features/professor/lib/record.js`, one import); `frontend/src/features/help/questions.js`; tooling (`frontend/e2e/account.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: SPEC.md §2, AUDIT B13 (the CSV the old Help promised). Owner decision, 2027-01-02: for a student's own grades, in Settings, Account Actions; professors get Excel (T-JM-227). F14, F30, `spec/api.md` §6; the wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 2. After T-JM-222
- Done when:
  - a student can download one row per task for every semester, in Standard and Simple view; a professor, a parent and the consent screen don't have it
  - names with ñ open right in Excel, and no text runs as a formula
  - tests cover the rows and the file; checked at 375, 768, 1024 and 1440; lint, format check, build, tests and the end-to-end tests pass
```

### Under "shared"

```
### T-JM-222 · A grade of exactly a half rounds up

- State: todo
- Areas: shared (`frontend/src/lib/ruleSettings.js` and its tests); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decision, 2027-01-02. `spec/grading-rules.md` §4 already says half up; its new wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 1. Found while testing the Excel export: under a rule that rounds, about one student in 300 gets one point less than the rule says, because the computer holds 83.5 as 83.49999999999999. Grades aren't stored, so the fix also changes the ones shown today, finalized ones too
- Done when:
  - 4/20 and 19/20 under TLA 30%, Exam 70% and base 40 give 84, for the student, the professor and the parent
  - 2,000 made-up students match exact fractions, and no unrounded grade changes by more than 0.000000001
  - lint, format check, build, tests and the end-to-end tests pass
```

### Under "backend"

```
### T-JM-223 · A whole class saves quickly

- State: todo
- Areas: backend-api (`ClassRecordController.php`, `backend/app/Support/OfficialScores.php` and their tests); tooling (a new `frontend/scripts/measure-record-save.mjs`); docs/LOAD_PERFORMANCE.md
- Spec: none: what the API accepts and returns doesn't change. Owner decision, 2027-01-02. `docs/proposals/class-record-import-export-plan.md`, Task 3. Merged with no other API change waiting. A save of 60 students, 48 tasks and 42 dates makes about 8,100 queries, and the app stops waiting after 20 seconds. Needs the owner to run `qa:roster` on the QA site first
- Done when:
  - a save of 40 students, 48 tasks and 28 dates is measured on the QA site, and the numbers are in docs/LOAD_PERFORMANCE.md
  - if one took 5 seconds or more: first scores and marks are written many at a time, 40 students with 16 tasks and 14 dates take at most 100 queries, and the new time is under 5 seconds; if not, no code changes
  - `vendor/bin/pint --test` and `vendor/bin/pest` pass, with no existing test changed
```

### Under "roles"

```
### T-JM-224 · Make a grading rule from a class record file

- State: todo
- Areas: grade-rules; shared (a new `frontend/src/lib/spreadsheet/`, test files in `frontend/src/test/files/`); `frontend/src/features/help/questions.js`; tooling (`frontend/e2e/professor.spec.js`); AGENTS.md §5; docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decisions, 2026-12-31 and 2027-01-02. `spec/roles/professor.md` §4 and §12, F10, F20, `spec/grading-rules.md` §4, SPEC.md §2; the wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 4. After T-JM-222. No dependency: the browser opens the file with our own code. Never a real student's data in the repository
- Done when:
  - a professor chooses a file on Grade Rules, and the rule editor opens with its criteria, weights, base, rounding and tables, not saved, saying whether it gives the same grades as the file
  - both made-up layouts give the right rule from Excel and from Google Sheets, and every unreadable file has its message
  - of 200 random other layouts, each is read right or says what it isn't sure of; none is read wrong in silence
  - the owner tried it with their own files
  - tests cover each case; checked at 375, 768, 1024 and 1440 and by keyboard; lint, format check, build, tests and the end-to-end tests pass

### T-JM-230 · Show where things are in a class record file

- State: todo
- Areas: grade-rules; a new `frontend/src/features/class-file/`; tooling (`frontend/e2e/professor.spec.js`); AGENTS.md §5; docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decision, 2027-01-02: a professor's file may have any layout. `spec/roles/professor.md` §12; the wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 5. After T-JM-224, before T-JM-225
- Done when:
  - when the app can't tell where the names, scores, highest scores or grade are, it shows the sheet and asks, one thing at a time, and the rule or import goes on from the answers
  - the professor can open it at any time before the last step, and what they show wins
  - tests cover each case; checked at 375, 768, 1024 and 1440 and by keyboard; lint, format check, build, tests and the end-to-end tests pass

### T-JM-225 · Import tasks and scores from a class record file

- State: todo
- Areas: professor; `frontend/src/features/help/questions.js`; tooling (`frontend/e2e/professor.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; docs/LOAD_PERFORMANCE.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decisions, 2026-12-31 and 2027-01-02. `spec/roles/professor.md` §11, §12, SPEC.md §2; the wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 6. After T-JM-223 and T-JM-230. The API doesn't change
- Done when:
  - a file's tasks and scores arrive in the class record as unsaved changes, in one Undo step, after a preview and a check of the file's own grades
  - every difference from the class waits in a queue that says how many are left, with nothing chosen in advance
  - every score in the test files lands on its own student and task, also with the students reordered and a column added in the middle; a finalized term takes nothing
  - tests cover each case; checked at 375, 768, 1024 and 1440, by keyboard and with a screen reader; lint, format check, build, tests and the end-to-end tests pass

### T-JM-226 · Make the class's rule during an import

- State: todo
- Areas: professor; grade-rules; tooling (`frontend/e2e/professor.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decision, 2027-01-02. `spec/roles/professor.md` §12; the wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 7. After T-JM-225
- Done when:
  - when the class's rule doesn't fit the file, the professor makes one from it, chooses to use it, and the import goes on without choosing the file again
  - a class with a finalized term says why it can't; the file is never stored, and another account never sees it
  - tests cover each case; checked at 375, 768, 1024 and 1440; lint, format check, build, tests and the end-to-end tests pass

### T-JM-227 · Download the class record as an Excel file

- State: todo
- Areas: professor; shared (`frontend/src/lib/spreadsheet/`); `frontend/src/features/help/questions.js`; tooling (`frontend/e2e/professor.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decisions, 2026-12-31 and 2027-01-02. `spec/roles/professor.md` §11, §12, F20, SPEC.md §2; the wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 8. After T-3 and T-JM-225
- Done when:
  - a professor downloads one term or the whole class, and the grades in the file are formulas that give the app's grades for every kind of rule
  - the owner opened the files in Excel and Google Sheets before the merge: no repair message, and a changed score changes the grade
  - importing the file back changes nothing
  - tests cover each case; checked at 375, 768, 1024 and 1440; lint, format check, build, tests and the end-to-end tests pass

### T-JM-228 · Import attendance from a class record file

- State: todo
- Areas: professor; `frontend/src/features/help/questions.js`; tooling (`frontend/e2e/professor.spec.js`); docs/BEHAVIOUR_CHECKLIST.md; SPEC.md, spec/ (LOCK-spec)
- Spec: owner decisions, 2026-12-31 and 2027-01-02. `spec/roles/professor.md` §10, §12, F20, SPEC.md §2; the wording goes through the protocol first (LOCK-spec). `docs/proposals/class-record-import-export-plan.md`, Task 9. After T-JM-225 and T-JM-227. The API doesn't change
- Done when:
  - the dates and marks of a file arrive with its scores, an empty cell counts as Present on a date with marks, and a mark that differs from the saved one waits in the queue
  - each student's absences equal the file's own
  - tests cover each case; checked at 375, 768, 1024 and 1440; lint, format check, build, tests and the end-to-end tests pass
```

### Under "tooling"

```
### T-JM-229 · Docs and QA tasks after the import and export

- State: todo
- Areas: docs/ (`BEHAVIOUR_CHECKLIST.md`, `qa/`, `defense/`, `proposals/README.md`, `ai-context/`); CHANGELOG.md and `frontend/src/features/changelog/`
- Spec: none. `docs/proposals/class-record-import-export-plan.md`, Task 10. After T-JM-228
- Done when: the checklist has every new flow, the QA testers have tasks with made-up files for each, What's new has the version, and the QA files pass their own tests
```
