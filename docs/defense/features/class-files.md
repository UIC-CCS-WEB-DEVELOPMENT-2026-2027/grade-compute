# Excel files (`lib/spreadsheet/`, `features/class-file/`)

- Last checked against: `850689d8`
- Covers: `frontend/src/lib/spreadsheet/`, `frontend/src/lib/cellText.js`, `frontend/src/lib/criterionNames.js`, `frontend/src/features/class-file/`, `frontend/src/features/professor/import/`, `frontend/src/features/professor/export/`, `frontend/src/features/professor/hooks/useRecordImport.js`, `frontend/src/features/grade-rules/lib/`, `frontend/src/features/grade-rules/components/RuleFileDialog.jsx`
- Owner: see [README](../README.md#who-owns-what)

**Role guide:** [3.4 Frontend, final](../role-guide.md#34-lead-frontend-developer) ·
[3.5 Testing, final](../role-guide.md#35-lead-test-developer)

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Files](#2-where-the-code-is) · [3 Trace](#3-trace-from-a-file-to-saved-scores) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [6 Security and QA](#6-security-and-qa-notes) ·
[7 AI](#7-ai-provenance) · [8 Self-check](#8-self-check)

The class record itself is in [professor.md](professor.md), the rule editor in
[grade-rules.md](grade-rules.md), and the grade maths in [grade-maths.md](grade-maths.md).

## 1. What it does

A professor can start from the Excel or Google Sheets class record they already have:

- **Make a rule from a file**: the app works out the weights and settings from the file's own
  formulas, and opens the rule editor with a new, unsaved rule.
- **Import tasks, scores and attendance** into a class. The professor checks what was found and
  chooses for every conflict; the result goes into the record as unsaved changes.
- **Show where things are**: for a layout the app can't read, the professor points at the names,
  the scores and the grade.
- **Download as Excel**: the class record as an `.xlsx` file whose grades are formulas.

**No API route is involved.** A file is read and written in the browser and never uploaded; the
API gets only what the professor saves, through the class record's own request.

```mermaid
flowchart TD
    F["The .xlsx file"] --> Z["zip.js, xml.js: open it, with limits"]
    Z --> W["readWorkbook.js: sheets, cells, formulas as text"]
    W --> C["findClassRecord.js: students, tasks, highest scores, grade"]
    C --> R["ruleFromFile.js: a rule, checked with 500 made-up students"]
    C --> M["matchFile.js: the file beside the class, with conflicts"]
    R --> E["The rule editor, not saved"]
    M --> B["buildImport.js: one set of edits"]
    B --> S["The class record, as unsaved changes"]
    S --> P["Save: the record's own request"]
```

## 2. Where the code is

| File | Role |
| --- | --- |
| [zip.js](../../../frontend/src/lib/spreadsheet/zip.js), [xml.js](../../../frontend/src/lib/spreadsheet/xml.js), [readWorkbook.js](../../../frontend/src/lib/spreadsheet/readWorkbook.js) | Open an `.xlsx` (a zip of XML files) and read its sheets |
| [fileProblem.js](../../../frontend/src/lib/spreadsheet/fileProblem.js) | Why a file can't be read, and what the professor is told |
| [findClassRecord.js](../../../frontend/src/lib/spreadsheet/findClassRecord.js), [findStudents.js](../../../frontend/src/lib/spreadsheet/findStudents.js), [findHeadings.js](../../../frontend/src/lib/spreadsheet/findHeadings.js), [findGrade.js](../../../frontend/src/lib/spreadsheet/findGrade.js) | Find the class record in a sheet |
| [parseFormula.js](../../../frontend/src/lib/spreadsheet/parseFormula.js), [formulas.js](../../../frontend/src/lib/spreadsheet/formulas.js), [formulaFunctions.js](../../../frontend/src/lib/spreadsheet/formulaFunctions.js) | The calculator for the file's formulas |
| [writeWorkbook.js](../../../frontend/src/lib/spreadsheet/writeWorkbook.js), [writeZip.js](../../../frontend/src/lib/spreadsheet/writeZip.js) | Write an `.xlsx` |
| [class-file/](../../../frontend/src/features/class-file/) | Choosing a file, what was found in it, and Show where things are |
| [ruleFromFile.js](../../../frontend/src/features/grade-rules/lib/ruleFromFile.js), [criteriaFromFile.js](../../../frontend/src/features/grade-rules/lib/criteriaFromFile.js), [gradeSteps.js](../../../frontend/src/features/grade-rules/lib/gradeSteps.js), [readRules.js](../../../frontend/src/features/grade-rules/lib/readRules.js) | A rule from a file |
| [RuleFileDialog.jsx](../../../frontend/src/features/grade-rules/components/RuleFileDialog.jsx) | Make a rule from a file: the dialog |
| [useClassImport.js](../../../frontend/src/features/professor/import/hooks/useClassImport.js), [ImportDialog.jsx](../../../frontend/src/features/professor/import/components/ImportDialog.jsx) | An import, step by step |
| [matchFile.js](../../../frontend/src/features/professor/import/lib/matchFile.js) and the `match…` files beside it | The file's terms, tasks, students, scores and dates matched with the class |
| [conflicts.js](../../../frontend/src/features/professor/import/lib/conflicts.js), [buildImport.js](../../../frontend/src/features/professor/import/lib/buildImport.js), [checkGrades.js](../../../frontend/src/features/professor/import/lib/checkGrades.js) | The conflicts' order, the edits an import makes, and the grade check |
| [useRecordImport.js](../../../frontend/src/features/professor/hooks/useRecordImport.js) | Loads the import's code only when it is opened |
| [DownloadDialog.jsx](../../../frontend/src/features/professor/export/components/DownloadDialog.jsx), [lib/](../../../frontend/src/features/professor/export/lib/) | Download as Excel: the dialog, the sheets and the grades' formulas |

Tests: [readWorkbook.test.js](../../../frontend/src/lib/spreadsheet/readWorkbook.test.js), [findClassRecord.layouts.test.js](../../../frontend/src/lib/spreadsheet/findClassRecord.layouts.test.js),
[formulas.test.js](../../../frontend/src/lib/spreadsheet/formulas.test.js), [readRules.test.js](../../../frontend/src/features/grade-rules/lib/readRules.test.js),
[matchFile.test.js](../../../frontend/src/features/professor/import/lib/matchFile.test.js),
[ImportDialog.test.jsx](../../../frontend/src/features/professor/import/components/ImportDialog.test.jsx),
[thereAndBack.test.js](../../../frontend/src/features/professor/export/lib/thereAndBack.test.js),
[SheetMapDialog.test.jsx](../../../frontend/src/features/class-file/components/SheetMapDialog.test.jsx), [importRule.test.jsx](../../../frontend/src/pages/professor/importRule.test.jsx),
and more beside the code.

## 3. Trace: from a file to saved scores

```mermaid
sequenceDiagram
    autonumber
    actor P as Professor
    participant R as ClassRecord.jsx
    participant D as ImportDialog.jsx
    participant H as useClassImport.js
    participant L as matchFile.js, buildImport.js
    participant A as API
    P->>R: Import from a file
    R->>R: unsaved changes? save or discard them first
    R->>D: load the import's code and open it
    P->>D: choose the .xlsx
    D->>H: chooseFile()
    H->>H: openFile(): read the workbook in the browser
    H->>L: matchFile(records, class, choices)
    L-->>D: what was found, and the conflicts
    loop each conflict
        P->>D: choose
        D->>H: resolve(), then matchFile() again
    end
    P->>D: Put in the class record
    D->>R: onImport(edits), nothing is saved yet
    P->>R: check, then Save
    R->>A: the class record's own save
```

1. The class record asks about unsaved changes first, then loads the import's code
   ([useRecordImport.js:38-52](../../../frontend/src/features/professor/hooks/useRecordImport.js#L38-L52)).
2. [useClassImport.js:106-118](../../../frontend/src/features/professor/import/hooks/useClassImport.js#L106-L118) `chooseFile` reads the file with
   `openFile` ([openFile.js:6-14](../../../frontend/src/features/class-file/lib/openFile.js#L6-L14)). A file that can't be read gives one of
   the messages in [fileProblem.js:8-15](../../../frontend/src/lib/spreadsheet/fileProblem.js#L8-L15), and nothing changes.
3. [findClassRecord.js:143-157](../../../frontend/src/lib/spreadsheet/findClassRecord.js#L143-L157) finds the students first, then the highest
   scores, the tasks and the grade (section 4 says how).
4. [matchFile.js:94-171](../../../frontend/src/features/professor/import/lib/matchFile.js#L94-L171) matches terms, students, tasks, scores
   and dates with the class. It is a pure function, run again after every choice
   ([useClassImport.js:78-90](../../../frontend/src/features/professor/import/hooks/useClassImport.js#L78-L90)), because one answer decides the next.
5. The conflicts come one at a time: tasks, students, scores, then attendance
   ([conflicts.js:10-35](../../../frontend/src/features/professor/import/lib/conflicts.js#L10-L35)).
6. **Put in the class record** shows only when no conflict is left
   ([ImportDialog.jsx:239-243](../../../frontend/src/features/professor/import/components/ImportDialog.jsx#L239-L243)).
   [buildImport.js:19-83](../../../frontend/src/features/professor/import/lib/buildImport.js#L19-L83) turns the result into one set of edits,
   as if typed.
7. [ClassRecord.jsx:784-799](../../../frontend/src/features/professor/components/ClassRecord.jsx#L784-L799) `handleImport` keeps them as unsaved
   changes, in one step for Undo. Save then sends them with every check the class record already has
   ([professor.md](professor.md) §3).

**A rule from a file** ([ruleFromFile.js:310-327](../../../frontend/src/features/grade-rules/lib/ruleFromFile.js#L310-L327)):

- It puts made-up scores through the file's own formulas and measures what each task is worth
  ([criteriaFromFile.js:14-45](../../../frontend/src/features/grade-rules/lib/criteriaFromFile.js#L14-L45)). The headings give the criteria's names.
- It tries grades to see what the file does after adding up: rounding, a table, a scale or words
  ([gradeSteps.js:1-5](../../../frontend/src/features/grade-rules/lib/gradeSteps.js#L1-L5)).
- Then 500 made-up students are graded by the file and by the rule; a difference over 0.1 is a
  mismatch ([ruleFromFile.js:186-208](../../../frontend/src/features/grade-rules/lib/ruleFromFile.js#L186-L208)). The editor says how many match.
- A file with typed grades, or a formula the calculator doesn't know, falls back to the headings'
  percentages ([ruleFromFile.js:254-257](../../../frontend/src/features/grade-rules/lib/ruleFromFile.js#L254-L257)).

## 4. Decisions and why

- **Read in the browser with our own code, not on the server and not with a library**
  ([class-record-import-export.md](../../archive/proposals/class-record-import-export.md) §3, owner decision, 2027-01-02).
  - Why: students' names and grades don't leave the professor's computer until they save, there is no
    wait for the free server to wake, and there is no new dependency.
  - The cost: we look after the code for the file format ourselves.
- **Find the record by how the sheet is built, before its words**
  ([findClassRecord.js:1-5](../../../frontend/src/lib/spreadsheet/findClassRecord.js#L1-L5)).
  - The students are the rows that repeat the same formulas ([repeatedRows.js:5-30](../../../frontend/src/lib/spreadsheet/repeatedRows.js#L5-L30)),
    the highest scores are what those formulas divide by, and the tasks are the typed columns the
    grade rests on.
  - Why: professors' files have different headings, but a class record is always built this way.
- **It says what it isn't sure of** ([findClassRecord.js:348-359](../../../frontend/src/lib/spreadsheet/findClassRecord.js#L348-L359)), and the
  professor can show it instead. What they show always wins
  ([findClassRecord.js:137-142](../../../frontend/src/lib/spreadsheet/findClassRecord.js#L137-L142)).
- **No conflict has a choice made in advance** ([conflictChoices.js:1-2](../../../frontend/src/features/professor/import/lib/conflictChoices.js#L1-L2)).
  - A close name is only suggested, never matched by itself
    ([closeNames.js:1-3](../../../frontend/src/features/professor/import/lib/closeNames.js#L1-L3)).
- **The import ends as unsaved changes** ([buildImport.js:1-3](../../../frontend/src/features/professor/import/lib/buildImport.js#L1-L3)).
  - Why: saving, the history of changed scores, and the check for someone else's changes already exist
    in the class record, so there is no second way to write scores.
- **The same made-up students every time** ([ruleFromFile.js:22-38](../../../frontend/src/features/grade-rules/lib/ruleFromFile.js#L22-L38)).
  - Why: the same file must give the same answer twice.
- **Downloaded grades are formulas** that give what `lib/grades.js` gives
  ([gradeFormulas.js:1-4](../../../frontend/src/features/professor/export/lib/gradeFormulas.js#L1-L4)).
  - Why: changing a score in the file then changes the grade.
- **The code loads only when it is used** ([useRecordImport.js:1-7](../../../frontend/src/features/professor/hooks/useRecordImport.js#L1-L7),
  [makeRecordFile.js:1-2](../../../frontend/src/features/professor/export/lib/makeRecordFile.js#L1-L2)).
  - Why: students and parents never download the code that reads files.

## 5. Likely questions

<details>
<summary><b>"Where does the uploaded file go?"</b></summary>

- It isn't uploaded: the browser reads it ([openFile.js:1-10](../../../frontend/src/features/class-file/lib/openFile.js#L1-L10))
- It stays in the open page; a reload forgets it, and so does signing out
  ([pendingImport.js:1-3](../../../frontend/src/features/professor/import/lib/pendingImport.js#L1-L3))
- The API receives only the tasks, scores and attendance the professor saves
</details>

<details>
<summary><b>"An .xlsx can be dangerous. What did you do about that?"</b></summary>

- Nothing in it is run: macros and links aren't opened, and formulas are read as text
  ([readWorkbook.js:1-3](../../../frontend/src/lib/spreadsheet/readWorkbook.js#L1-L3))
- A zip bomb is stopped: what comes out is counted as it is unpacked, up to 50 MB
  ([zip.js:84-88](../../../frontend/src/lib/spreadsheet/zip.js#L84-L88))
- A DOCTYPE in the XML is refused, so its entities can't swell ([xml.js:1-4](../../../frontend/src/lib/spreadsheet/xml.js#L1-L4))
- The calculator has limits on how many cells it reads ([formulas.js:21-26](../../../frontend/src/lib/spreadsheet/formulas.js#L21-L26))
</details>

<details>
<summary><b>"Do you use <code>eval</code> for the formulas?"</b></summary>

- No: a formula is turned into a tree ([parseFormula.js:1-11](../../../frontend/src/lib/spreadsheet/parseFormula.js#L1-L11)) and worked out
  with our own list of functions ([formulaFunctions.js:1-9](../../../frontend/src/lib/spreadsheet/formulaFunctions.js#L1-L9))
- A function that isn't in the list stops with an error that names the cell, and the professor types
  the weights instead
</details>

<details>
<summary><b>"How do you know the rule really matches the professor's file?"</b></summary>

- 500 made-up students are graded both ways, and the editor says how many got the same grade
- An import also compares the file's own term grades with the class's rule
  ([checkGrades.js:1-3](../../../frontend/src/features/professor/import/lib/checkGrades.js#L1-L3)). It warns and never saves the file's grades
</details>

<details>
<summary><b>"What happens when the file and the class have different scores?"</b></summary>

- The professor chooses for each one: keep the saved score or use the file's, with the term grade each
  gives ([scoreFacts.js:1-3](../../../frontend/src/features/professor/import/lib/scoreFacts.js#L1-L3))
- An empty cell changes nothing, so an import never clears a score
  ([matchFile.js:139-142](../../../frontend/src/features/professor/import/lib/matchFile.js#L139-L142))
- Nothing is in the class until they press Save
</details>

<details>
<summary><b>"Can a downloaded file be imported again?"</b></summary>

- Yes; a test writes one, reads it back and expects nothing to import
  ([thereAndBack.test.js:1-2](../../../frontend/src/features/professor/export/lib/thereAndBack.test.js#L1-L2))
</details>

## 6. Security and QA notes

- **The limits:** 5 MB for the file, 50 MB unpacked, 400,000 cells
  ([readWorkbook.js:24-28](../../../frontend/src/lib/spreadsheet/readWorkbook.js#L24-L28)) and 2,000 files in the zip ([zip.js:11](../../../frontend/src/lib/spreadsheet/zip.js#L11)).
- **The browser's checks aren't trusted:** an import is saved by the same request as typed scores, so the
  API checks the professor's class, every score against its maximum, and a finalized term again
  ([ClassRecordController.php:143-198](../../../backend/app/Http/Controllers/Professor/ClassRecordController.php#L143-L198)).
- **An import adds at most 100 tasks and 100 dates**, which is what one save takes
  ([buildImport.js:6-9](../../../frontend/src/features/professor/import/lib/buildImport.js#L6-L9)).
- **Formula injection:** a name or title that starts with `=`, `+`, `-` or `@` is written as text, also
  when someone edits its cell ([writeWorkbook.js:41-43](../../../frontend/src/lib/spreadsheet/writeWorkbook.js#L41-L43), [cellText.js:4-9](../../../frontend/src/lib/cellText.js#L4-L9)).
- **The downloaded file has names and grades**, but no emails or student numbers, and the dialog says to
  keep it somewhere safe (spec/roles/professor.md §12).
- **The rule can't change while a term is finalized**, so the import doesn't offer it then
  ([RuleOffer.jsx:8-10](../../../frontend/src/features/professor/import/components/RuleOffer.jsx#L8-L10)).
- **Tests:** many layouts of class records, damaged and oversized files, every conflict, and the
  there-and-back test. QA-77 to QA-82 test it by hand with the files in
  [docs/qa/files/](../../qa/files/); no real student's data is in the repository.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `lib/spreadsheet/readWorkbook.js`, `zip.js`, `writeWorkbook.js` | 1 each | all | Jun Mari Manla, 2027-01-02 |
| `lib/spreadsheet/findClassRecord.js`, `formulas.js` | 4, 3 | all | Jun Mari Manla, 2027-01-02 |
| `features/grade-rules/lib/ruleFromFile.js`, `RuleFileDialog.jsx` | 2, 5 | all | Jun Mari Manla, 2027-01-02 |
| `features/professor/import/components/ImportDialog.jsx`, `useClassImport.js`, `matchFile.js` | 5, 3, 3 | all | Jun Mari Manla, 2027-01-02 |
| `features/professor/export/lib/termSheet.js`, `DownloadDialog.jsx` | 1, 1 | all | Jun Mari Manla, 2027-01-02 |
| `features/class-file/components/SheetMapDialog.jsx`, `sheetQuestions.js` | 1, 1 | all | Jun Mari Manla, 2027-01-02 |

All of it was written with Claude Code (T-JM-222 to T-JM-230). Whoever defends it should open a file,
break it on purpose, and watch what the app says.

## 8. Self-check

- [ ] Say where the file goes, and what the API receives.
- [ ] Explain how the app finds the students without fixed columns or exact words.
- [ ] Explain how the weights are found from formulas nobody wrote for us.
- [ ] Give the trace from choosing a file to saved scores, and say when something is first saved.
- [ ] Name three things that make opening an unknown file safe.
- [ ] Say why the import ends as unsaved changes.

[↑ Back to the top](#excel-files-libspreadsheet-featuresclass-file) · [Role guide: 3.4](../role-guide.md#34-lead-frontend-developer)
