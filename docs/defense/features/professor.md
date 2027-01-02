# Professor workspace (`features/professor/`)

- Last checked against: `850689d8`
- Covers: `frontend/src/features/professor/`, `frontend/src/pages/professor/`, `frontend/src/services/classes.js`, `frontend/src/lib/recordWindow.js`, `frontend/src/lib/attendance.js`, `frontend/src/lib/passSummary.js`, `backend/app/Http/Controllers/Professor/`, `backend/app/Http/Requests/Professor/`, `backend/app/Http/Middleware/EnsureGradesAreOpen.php`, `backend/app/Policies/SchoolClassPolicy.php`, `backend/app/Policies/TaskPolicy.php`, `backend/app/Support/OfficialScores.php`, `backend/app/Support/MarkConflicts.php`, `backend/app/Support/GradeStatus.php`, `backend/app/Support/TaskNames.php`, `backend/app/Http/Resources/RosterEntryResource.php`, `backend/app/Http/Resources/ProfessorClassResource.php`
- Owner: see [README](../README.md#who-owns-what)

**Role guide:** [2.3 Backend, midterm](../role-guide.md#23-lead-backend-developer) ·
[2.4 Frontend, midterm](../role-guide.md#24-lead-frontend-developer) ·
[2.5 Testing, midterm](../role-guide.md#25-lead-test-developer)

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Files](#2-where-the-code-is) · [3 Trace](#3-trace-saving-the-class-record) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [6 Security and QA](#6-security-and-qa-notes) ·
[7 AI](#7-ai-provenance) · [8 Self-check](#8-self-check)

Importing and downloading a class record (`features/professor/import/` and `export/`) is in
[class-files.md](class-files.md).

## 1. What it does

- **Classes** (`/professor/classes`): the professor's classes for a semester, and **New class**
  (subject, section, semester, units, one of their own rules).
- **A class** (`/professor/classes/:id`), one tab per part
  ([ProfessorClassDetail.jsx:51-56](../../../frontend/src/pages/professor/ProfessorClassDetail.jsx#L51-L56)):
  - **Students**: the **class code** (copy, new code, turn off), **invitations** by email, the
    roster with official grades, missing tasks, remove, and the students no longer in the class.
  - **Class record**: a spreadsheet per grading period, laid out like the professor's own Excel
    grading sheets: tasks as columns, students as rows, the raw **official scores**, the computed
    columns and attendance, then a Summary sheet.
  - **Class settings**: details, grading periods, course outcomes, attendance, delete.
  - **Final grades**: each term goes from *entering* to *under review* to *finalized*, and can be
    reopened with a reason; the students' questions about scores are answered here.
- Rules are shared with students: `/professor/rules` ([grade-rules.md](grade-rules.md)).
- A professor can use none of this until they verify the account with the school's code
  ([auth.md](auth.md)).

## 2. Where the code is

| File | Role |
| --- | --- |
| [ProfessorClasses.jsx](../../../frontend/src/pages/professor/ProfessorClasses.jsx), [ProfessorClassDetail.jsx](../../../frontend/src/pages/professor/ProfessorClassDetail.jsx) | The two pages |
| [ClassRecord.jsx](../../../frontend/src/features/professor/components/ClassRecord.jsx) | The class record: the edits, undo, the keys, the one save, the 409 |
| [RecordGrid.jsx](../../../frontend/src/features/professor/components/RecordGrid.jsx), [recordGrid.js](../../../frontend/src/features/professor/lib/recordGrid.js), [recordWindow.js](../../../frontend/src/lib/recordWindow.js) | The sheet as a grid; where each key moves; which cells are drawn |
| [RecordBar.jsx](../../../frontend/src/features/professor/components/RecordBar.jsx), [RecordStatusBar.jsx](../../../frontend/src/features/professor/components/RecordStatusBar.jsx), [SummarySheet.jsx](../../../frontend/src/features/professor/components/SummarySheet.jsx) | The bar over it, the sheet tabs under it, the Summary sheet |
| [record.js](../../../frontend/src/features/professor/lib/record.js) | Pure logic: columns, edits, checks, computed values, what one save sends |
| [recordAttendance.js](../../../frontend/src/features/professor/lib/recordAttendance.js), [recordShortcuts.js](../../../frontend/src/features/professor/lib/recordShortcuts.js), [useRecordRows.js](../../../frontend/src/features/professor/hooks/useRecordRows.js) | Attendance; paste, sort and sums; each student's row kept until it changes |
| [FinalGradesTab.jsx](../../../frontend/src/features/professor/components/FinalGradesTab.jsx), [QuestionsCard.jsx](../../../frontend/src/features/professor/components/QuestionsCard.jsx) | The Final grades tab and the students' questions |
| [ClassStudents.jsx](../../../frontend/src/features/professor/components/ClassStudents.jsx), [InviteStudentsCard.jsx](../../../frontend/src/features/professor/components/InviteStudentsCard.jsx), [JoinCodeCard.jsx](../../../frontend/src/features/professor/components/JoinCodeCard.jsx), [FormerStudents.jsx](../../../frontend/src/features/professor/components/FormerStudents.jsx) | The Students tab |
| [ClassSettingsCard.jsx](../../../frontend/src/features/professor/components/ClassSettingsCard.jsx), [ClassGradingSettings.jsx](../../../frontend/src/features/professor/components/ClassGradingSettings.jsx), [AttendanceSettingsCard.jsx](../../../frontend/src/features/professor/components/AttendanceSettingsCard.jsx) | Class settings |
| [classes.js](../../../frontend/src/services/classes.js) (services) | Every call for classes, rosters, the record, attendance and the grade moves |
| [Professor/](../../../backend/app/Http/Controllers/Professor/) | `ClassController`, `RosterController`, `InvitationController`, `ClassTaskController`, `OfficialScoreController`, `ClassRecordController`, `AttendanceController`, `GradeStatusController`, `ClassQuestionController` |
| [GradeStatus.php](../../../backend/app/Support/GradeStatus.php), [EnsureGradesAreOpen.php](../../../backend/app/Http/Middleware/EnsureGradesAreOpen.php) | The three statuses, every move, and the lock on a finalized class or term |
| [OfficialScores.php](../../../backend/app/Support/OfficialScores.php), [MarkConflicts.php](../../../backend/app/Support/MarkConflicts.php), [TaskNames.php](../../../backend/app/Support/TaskNames.php) | Writing scores with their history; marks changed elsewhere; no task name twice in a term |
| [SchoolClassPolicy.php](../../../backend/app/Policies/SchoolClassPolicy.php), [RosterEntryResource.php](../../../backend/app/Http/Resources/RosterEntryResource.php) | Who may change a class; what a professor sees of a student |

Tests: [record.test.js](../../../frontend/src/features/professor/lib/record.test.js), [recordGrid.test.js](../../../frontend/src/features/professor/lib/recordGrid.test.js),
[ClassRecord.test.jsx](../../../frontend/src/features/professor/components/ClassRecord.test.jsx),
[FinalGradesTab.test.jsx](../../../frontend/src/features/professor/components/FinalGradesTab.test.jsx),
[ProfessorClassDetail.test.jsx](../../../frontend/src/pages/professor/ProfessorClassDetail.test.jsx), [ClassRecordTest.php](../../../backend/tests/Feature/Api/ClassRecordTest.php),
[GradeStatusTest.php](../../../backend/tests/Feature/Api/GradeStatusTest.php), [TermGradeStatusTest.php](../../../backend/tests/Feature/Api/TermGradeStatusTest.php), [ProfessorScoresTest.php](../../../backend/tests/Feature/Api/ProfessorScoresTest.php),
[ProfessorRosterTest.php](../../../backend/tests/Feature/Api/ProfessorRosterTest.php), [ClassInvitationsTest.php](../../../backend/tests/Feature/Api/ClassInvitationsTest.php), [LeavingClassTest.php](../../../backend/tests/Feature/Api/LeavingClassTest.php),
[AttendanceTest.php](../../../backend/tests/Feature/Api/AttendanceTest.php), [TwoTabsTest.php](../../../backend/tests/Feature/Api/TwoTabsTest.php).

## 3. Trace: saving the class record

```mermaid
sequenceDiagram
    autonumber
    actor P as Professor
    participant CR as ClassRecord.jsx
    participant RJ as lib/record.js
    participant L as ClassRecordController
    participant OS as OfficialScores
    participant DB as MySQL
    P->>CR: types scores, adds or deletes tasks, marks attendance, Save
    CR->>RJ: getRecordErrors(): names, items above 0, scores 0 to items
    alt errors
        CR-->>P: fix the highlighted cells
    end
    CR->>RJ: getRecordPayload(): only what changed, each with the updatedAt it was loaded with
    CR->>L: PUT /api/classes/{id}/record (role:professor, grades.open)
    L->>L: SaveClassRecordRequest: the class's professor, the fields
    L->>DB: BEGIN, lock the class, refuse a finalized term (403)
    L->>DB: lock the stored tasks, scores and marks (lockForUpdate)
    alt any changed since it was loaded
        L-->>CR: 409 with each newer task, score and mark (nothing written)
        CR-->>P: shows the newer values, keeps the other edits
    else
        L->>L: check the request again, now that everything is held
        L->>DB: deletions first, then new and changed tasks
        L->>OS: writeAll(): first scores together, each change with a score_changes row
        L->>DB: new sessions and marks, COMMIT
        L-->>CR: 200 what was saved
    end
```

1. [ClassRecord.jsx:811-856](../../../frontend/src/features/professor/components/ClassRecord.jsx#L811-L856) `handleSave`: nothing is sent for a
   finalized term, or while the browser's checks found errors; otherwise one payload goes through
   `useApiAction` to `saveRecord` ([classes.js:94-95](../../../frontend/src/services/classes.js#L94-L95)).
2. [record.js:602-643](../../../frontend/src/features/professor/lib/record.js#L602-L643) `getRecordPayload`: only the changed tasks and
   cells, each with the `updatedAt` it was loaded with.
3. [SaveClassRecordRequest.php:69-74](../../../backend/app/Http/Requests/Professor/SaveClassRecordRequest.php#L69-L74): only the class's own professor
   ([SchoolClassPolicy.php:27-43](../../../backend/app/Policies/SchoolClassPolicy.php#L27-L43)).
4. [GradeStatus.php:159-168](../../../backend/app/Support/GradeStatus.php#L159-L168) `whileOpen` starts the transaction, locks the class's row
   and refuses a finalized class or term.
5. [ClassRecordController.php:105-142](../../../backend/app/Http/Controllers/Professor/ClassRecordController.php#L105-L142) locks the stored tasks, scores
   and marks and compares them with what the page had; any newer one → **409** with the values as they
   are now, and nothing is written.
6. [ClassRecordController.php:143-198](../../../backend/app/Http/Controllers/Professor/ClassRecordController.php#L143-L198) checks the request again, then
   writes: deletions, new tasks (numbered in their criterion), changed tasks, scores, sessions and
   marks.
7. [OfficialScores.php:101-134](../../../backend/app/Support/OfficialScores.php#L101-L134) `writeAll`: first scores have no history, so they are
   written up to 500 at a time. A **change** to a saved score goes through `write`
   ([OfficialScores.php:71-99](../../../backend/app/Support/OfficialScores.php#L71-L99)), which adds a `score_changes` row: old, new, who, why.
   The student sees it on Subject Detail ([subjects.md](subjects.md)).
8. On 409 the record shows the newer values and keeps the professor's other edits
   ([ClassRecord.jsx:867-910](../../../frontend/src/features/professor/components/ClassRecord.jsx#L867-L910)).

### A term's grades: release, finalize, reopen

```mermaid
stateDiagram-v2
    [*] --> entering
    entering --> under_review: release (an optional review date)
    under_review --> finalized: finalize
    finalized --> under_review: reopen (a reason the students see)
```

- Each **term** moves on its own; the class's status sums up its terms
  ([GradeStatus.php:76-94](../../../backend/app/Support/GradeStatus.php#L76-L94)).
- One function makes every move ([GradeStatus.php:264-295](../../../backend/app/Support/GradeStatus.php#L264-L295)): it locks the class, refuses a
  term that another tab has moved already (409), and adds one history row.
- A term moves forward only once the professor has acknowledged every question about it
  ([GradeStatus.php:246-254](../../../backend/app/Support/GradeStatus.php#L246-L254)).
- There is no way back from *under review* to *entering*.
- What the student then sees is in [subjects.md](subjects.md) and [gradeStatus.js:1-59](../../../frontend/src/lib/gradeStatus.js#L1-L59).

## 4. Decisions and why

- **One save for the whole sheet, all or nothing**
  ([ClassRecordController.php:17-26](../../../backend/app/Http/Controllers/Professor/ClassRecordController.php#L17-L26)).
- **Optimistic locking per cell, with row locks inside the transaction**
  ([OfficialScores.php:30-63](../../../backend/app/Support/OfficialScores.php#L30-L63)).
  - Why: a cell saved in another tab since the page loaded stops the save instead of being
    overwritten. The student's own score is in the same row, but it never stops the professor's save.
- **The class's row is locked first, in every write** ([GradeStatus.php:151-168](../../../backend/app/Support/GradeStatus.php#L151-L168)).
  - Why: changes to one class are made one after the other, so it can't be finalized in between.
- **`FOR UPDATE`, never `FOR SHARE`** ([GradeStatus.php:19-22](../../../backend/app/Support/GradeStatus.php#L19-L22)).
  - Why: TiDB, the hosted database, refuses shared locks.
- **First scores are written in groups** ([OfficialScores.php:101-107](../../../backend/app/Support/OfficialScores.php#L101-L107)).
  - Why: a whole class is a few queries, not one for each score.
- **Only the cells in view are drawn** ([RecordGrid.jsx:10-17](../../../frontend/src/features/professor/components/RecordGrid.jsx#L10-L17),
  [recordWindow.js:1-15](../../../frontend/src/lib/recordWindow.js#L1-L15)).
  - Why: a large class stays fast. Typing one student's score works out only that student's row
    ([useRecordRows.js:1-4](../../../frontend/src/features/professor/hooks/useRecordRows.js#L1-L4)).
- **The selection is kept by student and column, not by position**
  ([recordGrid.js:1-5](../../../frontend/src/features/professor/lib/recordGrid.js#L1-L5)).
  - Why: a sort, a collapse or another sheet never moves it onto other cells.
- **A professor never sees a student's own scores, custom tasks, targets or plans, or that there is
  one** ([RosterEntryResource.php:10-16](../../../backend/app/Http/Resources/RosterEntryResource.php#L10-L16)).
- **Every invited email gets the same answer** ([InvitationController.php:17-21](../../../backend/app/Http/Controllers/Professor/InvitationController.php#L17-L21)).
  - Why: so a professor can't find out who has an account, or who declined.
- **Removing a student ends the enrolment and keeps its records**
  ([RosterController.php:42-61](../../../backend/app/Http/Controllers/Professor/RosterController.php#L42-L61)).
- **A rule, the grading periods and the class itself are locked once a term is finalized**
  ([ClassController.php:177-209](../../../backend/app/Http/Controllers/Professor/ClassController.php#L177-L209)).
  - Why: the finalized grade depends on them.
- **The computed columns use the app's one grade engine**
  ([record.js:440-457](../../../frontend/src/features/professor/lib/record.js#L440-L457)), and are never stored.
- **View choices are kept in this browser only**
  ([useStoredChoice.js:1-3](../../../frontend/src/features/professor/hooks/useStoredChoice.js#L1-L3)).
- **Attendance never changes a grade** ([attendance.js:1-4](../../../frontend/src/lib/attendance.js#L1-L4)).

## 5. Likely questions

<details>
<summary><b>"What happens if two people save the same class record?"</b></summary>

- Each cell is sent with the `updatedAt` it was loaded with
- The API locks the rows and compares; if any changed, it answers 409 with the newer values and
  writes nothing ([ClassRecordController.php:139-142](../../../backend/app/Http/Controllers/Professor/ClassRecordController.php#L139-L142))
- The sheet shows the newer values and keeps the other edits
</details>

<details>
<summary><b>"Can a professor write scores in another professor's class?"</b></summary>

- No: `SchoolClassPolicy::update` allows only the class's professor; another professor gets 404
  ([SchoolClassPolicy.php:27-43](../../../backend/app/Policies/SchoolClassPolicy.php#L27-L43))
</details>

<details>
<summary><b>"How does a student get into a professor's class?"</b></summary>

- With the class code, or by accepting an invitation sent to their email. The professor can't put
  anyone in the class themselves
- A new code makes the old one stop working; turned off, nobody can join until a new one is made
  ([ClassController.php:159-175](../../../backend/app/Http/Controllers/Professor/ClassController.php#L159-L175))
</details>

<details>
<summary><b>"What is a score change and when is one made?"</b></summary>

- A row in `score_changes`: old score, new score, who, when, the reason
- Only when a **saved** official score changes; entering the first score isn't a change
  ([OfficialScores.php:85-95](../../../backend/app/Support/OfficialScores.php#L85-L95))
</details>

<details>
<summary><b>"What exactly does finalizing lock?"</b></summary>

- The term's tasks, scores and attendance, for the professor and the student
- The class's rule and grading periods, the rule itself in every class that uses it, and deleting the
  class
- When every term is finalized, the whole class: every professor write answers 403
  ([GradeStatus.php:118-135](../../../backend/app/Support/GradeStatus.php#L118-L135))
</details>

<details>
<summary><b>"How are the computed columns worked out?"</b></summary>

- In the browser, by `lib/grades.js`: each task's percentage, each criterion's grade, the term grade
  ([record.js:440-457](../../../frontend/src/features/professor/lib/record.js#L440-L457))
- What is typed counts at once; they are never stored, so they always follow the scores and the rule
</details>

<details>
<summary><b>"How does attendance work?"</b></summary>

- A session per meeting date, a mark per student: present, late or absent
- Absences = absent × weight + late × weight; above the thresholds the status is Consult or Drop
  ([attendance.js:16-35](../../../frontend/src/lib/attendance.js#L16-L35))
</details>

<details>
<summary><b>"Can this grid be used without a mouse?"</b></summary>

- Yes: it follows the W3C ARIA grid pattern, with one cell in the Tab order and the arrow keys moving
  between cells ([RecordGrid.jsx:1-13](../../../frontend/src/features/professor/components/RecordGrid.jsx#L1-L13))
- Screen readers hear each cell's place in the whole sheet, also of the rows that aren't drawn
</details>

## 6. Security and QA notes

- **Verified professors only**: every route is in `role:professor` ([api.php:177-223](../../../backend/routes/api.php#L177-L223)),
  behind the check that blocks an account that isn't usable yet.
- **Only their own classes**: the policies answer 404 for another professor's class, task or session.
- **A student can never write an official score**, even in their own class
  ([EnrolmentPolicy.php:19-45](../../../backend/app/Policies/EnrolmentPolicy.php#L19-L45)).
- **The finalized lock is checked twice**: by the `grades.open` middleware and again inside the
  transaction ([GradeStatus.php:159-168](../../../backend/app/Support/GradeStatus.php#L159-L168)).
- **Limits**: 100 emails a request, 10 requests a minute and 500 invitations a day
  ([InvitationController.php:99-114](../../../backend/app/Http/Controllers/Professor/InvitationController.php#L99-L114),
  [AppServiceProvider.php:138-140](../../../backend/app/Providers/AppServiceProvider.php#L138-L140)).
- **Tests:** `ClassRecordTest.php` (one save, 409, history, deletions, attendance),
  `GradeStatusTest.php` and `TermGradeStatusTest.php` (every move, every refused write),
  `TwoTabsTest.php` (changes at the same moment), `ClassInvitationsTest.php`, `LeavingClassTest.php`;
  `record.test.js`, `recordGrid.test.js` and `ClassRecord.test.jsx` for the sheet.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `features/professor/components/ClassRecord.jsx` | 35 | 35 | Jun Mari Manla, 2026-12-02 |
| `RecordGrid.jsx`, `lib/recordGrid.js`, `frontend/src/lib/recordWindow.js` | 17, 6, 3 | all | Jun Mari Manla, 2026-12-03 and 2026-12-30 |
| `features/professor/lib/record.js`, `recordAttendance.js`, `recordShortcuts.js` | 15, 5, 5 | all | Jun Mari Manla, 2026-12-02 |
| `FinalGradesTab.jsx`, `QuestionsCard.jsx` | 12, 8 | all | Jun Mari Manla, 2026-12-23 and 2026-12-24 |
| `pages/professor/ProfessorClassDetail.jsx`, `ProfessorClasses.jsx` | 21, 5 | all | Jun Mari Manla, 2026-12-02 |
| `backend/.../ClassRecordController.php`, `ClassController.php`, `RosterController.php` | 10, 9, 6 | all | Jun Mari Manla, 2026-12-02 |
| `backend/.../GradeStatusController.php`, `Support/GradeStatus.php` | 5, 10 | all | Jun Mari Manla, 2026-12-23 |
| `backend/.../InvitationController.php`, `ClassQuestionController.php` | 2, 4 | all | Jun Mari Manla, 2026-12-25 and 2026-12-24 |
| `backend/app/Support/OfficialScores.php` | 7 | all | Jun Mari Manla, 2026-12-02 |

The whole professor workspace was written with Claude Code.

## 8. Self-check

- [ ] Give the class-record save trace, including the 403 and the 409.
- [ ] Explain `lockForUpdate`, and why the class's row is locked first.
- [ ] Say when a `score_changes` row is made, and who sees it.
- [ ] Draw the three statuses and say what each move needs.
- [ ] Say what a professor can and can't see of a student's record, and which file decides.
- [ ] Explain why only part of the sheet is drawn, and what keeps the keys working.
- [ ] Explain how a computed column is worked out and why it isn't stored.
- [ ] Explain the attendance status with the default weights (1 per absence, 0.5 per late).

[↑ Back to the top](#professor-workspace-featuresprofessor) · [Role guide: 2.3](../role-guide.md#23-lead-backend-developer)
