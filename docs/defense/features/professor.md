# Professor workspace (`features/professor/`)

- Last checked against: `e4aa8de`
- Covers: `frontend/src/features/professor/`, `frontend/src/pages/professor/`, `frontend/src/services/classes.js`, `backend/app/Http/Controllers/Professor/`, `backend/app/Http/Requests/Professor/`, `backend/app/Policies/SchoolClassPolicy.php`, `backend/app/Policies/TaskPolicy.php`, `backend/app/Support/OfficialScores.php`, `backend/app/Http/Resources/RosterEntryResource.php`, `backend/app/Http/Resources/ProfessorClassResource.php`
- Owner: see [README](../README.md#who-owns-what)

## 1. What it does

- **Classes** (`/professor/classes`): the professor's classes for a semester, and **New class**
  (subject, section, semester, units, one of their own rules).
- **A class** (`/professor/classes/:id`), one tab per part:
  - **Students**: the **join code** (copy, new code, turn off), add a student by email, the roster
    with official grades, missing tasks, remove.
  - **Class record**: a sheet per grading period laid out like the professor's own Excel grading
    sheets: tasks as columns, students as rows, the raw **official scores**, then the computed
    columns, attendance, and a Summary sheet with term grades, final grade and course outcomes.
  - **Class settings**: details, grading periods, course outcomes, attendance settings, delete.
- Rules are shared with students: `/professor/rules` ([grade-rules.md](grade-rules.md)).
- A professor can use none of this until an administrator approves the account ([auth.md](auth.md)).

## 2. Where the code is

| File | Role |
| --- | --- |
| [ProfessorClasses.jsx](../../../frontend/src/pages/professor/ProfessorClasses.jsx), [ProfessorClassDetail.jsx](../../../frontend/src/pages/professor/ProfessorClassDetail.jsx) | The two pages |
| [ClassRecord.jsx](../../../frontend/src/features/professor/components/ClassRecord.jsx), [RecordSheet.jsx](../../../frontend/src/features/professor/components/RecordSheet.jsx), [SummarySheet.jsx](../../../frontend/src/features/professor/components/SummarySheet.jsx) | The class record: edits, save, the sheets |
| [record.js](../../../frontend/src/features/professor/lib/record.js), [recordAttendance.js](../../../frontend/src/features/professor/lib/recordAttendance.js), [recordShortcuts.js](../../../frontend/src/features/professor/lib/recordShortcuts.js) | Pure logic: columns, edits, checks, what one save sends; attendance; paste and fill |
| [roster.js](../../../frontend/src/features/professor/lib/roster.js), [outcomes.js](../../../frontend/src/features/professor/lib/outcomes.js), [classes.js](../../../frontend/src/features/professor/lib/classes.js) | Roster grades and missing tasks; course outcomes; the class form's checks |
| [ClassStudents.jsx](../../../frontend/src/features/professor/components/ClassStudents.jsx), [JoinCodeCard.jsx](../../../frontend/src/features/professor/components/JoinCodeCard.jsx), [RosterList.jsx](../../../frontend/src/features/professor/components/RosterList.jsx) | The Students tab |
| [ClassForm.jsx](../../../frontend/src/features/professor/components/ClassForm.jsx), [ClassSettingsCard.jsx](../../../frontend/src/features/professor/components/ClassSettingsCard.jsx), [ClassGradingSettings.jsx](../../../frontend/src/features/professor/components/ClassGradingSettings.jsx), [AttendanceSettingsCard.jsx](../../../frontend/src/features/professor/components/AttendanceSettingsCard.jsx) | Class details and settings |
| [classes.js](../../../frontend/src/services/classes.js) (services) | Every call for classes, rosters, tasks, the record, attendance |
| [Professor/](../../../backend/app/Http/Controllers/Professor/) | `ClassController`, `RosterController`, `ClassTaskController`, `OfficialScoreController`, `ClassRecordController`, `AttendanceController` |
| [OfficialScores.php](../../../backend/app/Support/OfficialScores.php) | Writing official scores: locks, conflicts, the change history |
| [SchoolClassPolicy.php](../../../backend/app/Policies/SchoolClassPolicy.php), [RosterEntryResource.php](../../../backend/app/Http/Resources/RosterEntryResource.php) | Who may change a class; what a professor sees of a student |

Tests: [record.test.js](../../../frontend/src/features/professor/lib/record.test.js),
[recordAttendance.test.js](../../../frontend/src/features/professor/lib/recordAttendance.test.js),
[ClassRecord.test.jsx](../../../frontend/src/features/professor/components/ClassRecord.test.jsx),
[ProfessorClassDetail.test.jsx](../../../frontend/src/pages/professor/ProfessorClassDetail.test.jsx),
[ClassRecordTest.php](../../../backend/tests/Feature/Api/ClassRecordTest.php),
[ProfessorScoresTest.php](../../../backend/tests/Feature/Api/ProfessorScoresTest.php),
[ProfessorRosterTest.php](../../../backend/tests/Feature/Api/ProfessorRosterTest.php),
[AttendanceTest.php](../../../backend/tests/Feature/Api/AttendanceTest.php).

## 3. Trace: saving the class record

```mermaid
sequenceDiagram
    autonumber
    actor P as Professor
    participant CR as ClassRecord.jsx
    participant RJ as lib/record.js
    participant L as Laravel
    participant OS as OfficialScores
    participant DB as MySQL
    P->>CR: types scores, adds a task column, Save
    CR->>RJ: getRecordErrors(): items above 0, scores 0 to items
    alt errors
        CR-->>P: "Fix the highlighted cells"
    end
    CR->>RJ: getRecordPayload(): only what changed, each with the updatedAt it was loaded with
    CR->>L: PUT /api/classes/{id}/record (role:professor)
    L->>L: SaveClassRecordRequest: the class's professor (SchoolClassPolicy update), the fields
    L->>DB: BEGIN, lock the stored tasks and scores (lockForUpdate)
    alt any changed since it was loaded
        L-->>CR: 409 with each newer task and score (nothing written)
        CR-->>P: shows the newer values, keeps the other edits
    else
        L->>DB: new tasks, changed tasks
        L->>OS: write() each score: a change to a saved score adds a score_changes row with the reason
        L->>DB: new sessions and attendance marks, COMMIT
        L-->>CR: 200 the saved tasks, scores, sessions, marks
    end
```

1. [ClassRecord.jsx:420-452](../../../frontend/src/features/professor/components/ClassRecord.jsx#L420-L452)
   `handleSave`: stop if the browser's checks found errors, otherwise send one payload through
   `useApiAction` ([classes.js:95-96](../../../frontend/src/services/classes.js#L95-L96)).
2. [record.js:494-525](../../../frontend/src/features/professor/lib/record.js#L494-L525)
   `getRecordPayload`: only the changed tasks and cells, each with the `updatedAt` it was loaded with.
3. [SaveClassRecordRequest.php:45-47](../../../backend/app/Http/Requests/Professor/SaveClassRecordRequest.php#L45-L47):
   only the class's own professor ([SchoolClassPolicy.php:29-45](../../../backend/app/Policies/SchoolClassPolicy.php#L29-L45)).
4. [ClassRecordController.php:60-93](../../../backend/app/Http/Controllers/Professor/ClassRecordController.php#L60-L93):
   in one transaction, lock the stored rows and compare their `updated_at`; any newer one → **409**
   with the current values, and nothing is written.
5. [ClassRecordController.php:95-129](../../../backend/app/Http/Controllers/Professor/ClassRecordController.php#L95-L129):
   create the new tasks (numbered in their criterion), update the changed ones, write each score
   ([OfficialScores.php:58-83](../../../backend/app/Support/OfficialScores.php#L58-L83)), then the attendance.
6. A changed saved score adds a `score_changes` row with the old score, the new one, who and why
   (lines 70-79); a first score isn't a change. The student sees it on Subject Detail
   ([subjects.md](subjects.md)).
7. On 409 the record shows the newer values and keeps the professor's other edits
   ([ClassRecord.jsx:454-475](../../../frontend/src/features/professor/components/ClassRecord.jsx#L454-L475)).

## 4. Decisions and why

- **One save for the whole sheet, in one transaction** ([ClassRecordController.php:15-21](../../../backend/app/Http/Controllers/Professor/ClassRecordController.php#L15-L21)).
  - Why: like a spreadsheet, the professor types many cells and saves once; half a save would
    leave a sheet that matches neither version.
- **Optimistic locking per cell, with row locks** ([OfficialScores.php:34-50](../../../backend/app/Support/OfficialScores.php#L34-L50)).
  - Why: two tabs or a co-teacher must never overwrite each other's scores silently; `lockForUpdate`
    stops two saves interleaving inside the transaction.
- **Every change to a saved official score is recorded with a reason**
  ([OfficialScores.php:70-79](../../../backend/app/Support/OfficialScores.php#L70-L79)).
  - Why: a grade change must be traceable; the student sees the history.
- **A professor never sees a student's own scores, custom tasks, targets or plans**
  ([RosterEntryResource.php:10-17](../../../backend/app/Http/Resources/RosterEntryResource.php#L10-L17)).
  - Why: those are the student's private planning (`SPEC.md` §6).
- **The computed columns use the same grade engine** ([grades.js:117-166](../../../frontend/src/lib/grades.js#L117-L166)).
  - Why: the professor's sheet and the student's Subject Detail can never disagree.
- **The sheet looks like the professor's own Excel sheets** (owner decision, T-JM-86).
  - Why: professors already know how to read and fill it.
- **View choices are kept in this browser only** ([useStoredChoice.js:1-3](../../../frontend/src/features/professor/hooks/useStoredChoice.js#L1-L3)).
- **Attendance never changes a grade** ([attendance.js:1-4](../../../frontend/src/lib/attendance.js#L1-L4)).

## 5. Likely questions

<details>
<summary><b>"What happens if two people save the same class record?"</b></summary>

- Each cell is sent with the `updatedAt` it was loaded with
- The API locks the rows and compares; if any changed, it answers 409 with the newer values and
  writes nothing ([ClassRecordController.php:90-93](../../../backend/app/Http/Controllers/Professor/ClassRecordController.php#L90-L93))
- The sheet shows the newer values and keeps the other edits
</details>

<details>
<summary><b>"Can a professor write scores in another professor's class?"</b></summary>

- No: `SchoolClassPolicy::update` allows only the class's professor; another professor gets 404
  ([SchoolClassPolicy.php:29-45](../../../backend/app/Policies/SchoolClassPolicy.php#L29-L45))
</details>

<details>
<summary><b>"How does a student join a professor's class?"</b></summary>

- With the class's join code (`POST /api/enrolments/join`), or the professor adds them by email
- A new code makes the old one stop working; "turn off" lets nobody join ([JoinCodeCard.jsx](../../../frontend/src/features/professor/components/JoinCodeCard.jsx))
</details>

<details>
<summary><b>"What is a score change and when is one made?"</b></summary>

- A row in `score_changes`: old score, new score, who, when, the reason
- Only when a **saved** official score changes; entering the first score isn't a change
  ([OfficialScores.php:70-71](../../../backend/app/Support/OfficialScores.php#L70-L71))
</details>

<details>
<summary><b>"How are the computed columns worked out?"</b></summary>

- In the browser, by `lib/grades.js`: each task's percentage with the rule's linear base, each
  criterion's grade, the term grade ([record.js:348-366](../../../frontend/src/features/professor/lib/record.js#L348-L366))
- They are never stored: they always follow the scores and the rule
</details>

<details>
<summary><b>"How does attendance work?"</b></summary>

- A session per meeting date, a mark per student: present, late or absent
- Absences = absent × weight + late × weight; above the thresholds the status is Consult or Drop
  ([attendance.js:16-35](../../../frontend/src/lib/attendance.js#L16-L35))
</details>

## 6. Security and QA notes

- **Only approved professors**: every route is in `role:professor` ([api.php:124-145](../../../backend/routes/api.php#L124-L145)),
  behind the account check that blocks pending accounts.
- **Only their own classes**: the policies answer 404 for another professor's class, task or session.
- **A student can never write an official score**, even in their own class ([EnrolmentPolicy.php:19](../../../backend/app/Policies/EnrolmentPolicy.php#L19)).
- **The browser's checks are repeated by the API** (items above 0, scores 0 to items, titles).
- **Tests:** `ClassRecordTest.php` (save, 409, score changes, attendance in the same save),
  `ProfessorScoresTest.php`, `ProfessorRosterTest.php`, `AttendanceTest.php`; `record.test.js` and
  `ClassRecord.test.jsx` for the sheet.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `features/professor/components/ClassRecord.jsx`, `RecordSheet.jsx` | 4 each | all | Jun Mari Manla, 2026-12-02 |
| `features/professor/lib/record.js` | 4 | 4 | Jun Mari Manla, 2026-12-02 |
| `features/professor/lib/recordAttendance.js` | 1 | 1 | Jun Mari Manla, 2026-12-02 |
| `pages/professor/ProfessorClassDetail.jsx` | 9 | 9 | Jun Mari Manla, 2026-12-02 |
| `backend/.../Professor/ClassRecordController.php` | 3 | 3 | Jun Mari Manla, 2026-12-02 |
| `backend/.../Professor/ClassController.php`, `RosterController.php` | 4, 1 | all | Jun Mari Manla, 2026-12-02 |
| `backend/app/Support/OfficialScores.php` | 2 | 2 | Jun Mari Manla, 2026-12-02 |

The professor workspace was written with Claude Code in the role workflow (T-JM-62 to T-JM-70) and
the class-record run (T-JM-86 to T-JM-90).

## 8. Self-check

- [ ] Give the class-record save trace, including the 409.
- [ ] Explain `lockForUpdate` and why it is inside the transaction.
- [ ] Say when a `score_changes` row is made, and who sees it.
- [ ] Say what a professor can and can't see of a student's record, and which file decides.
- [ ] Explain how a computed column is worked out and why it isn't stored.
- [ ] Explain the attendance status with the default weights (1 per absence, 0.5 per late).
