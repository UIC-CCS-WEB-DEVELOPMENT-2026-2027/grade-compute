# Subjects (`features/subjects/`)

- Last checked against: `e4aa8de`
- Covers: `frontend/src/features/subjects/`, `frontend/src/pages/student/StudentDashboard.jsx`, `frontend/src/pages/student/SubjectMenu.jsx`, `frontend/src/pages/student/SubjectDetail.jsx`, `frontend/src/services/enrolments.js`, `backend/app/Http/Controllers/EnrolmentController.php`, `backend/app/Http/Controllers/JoinController.php`, `backend/app/Http/Controllers/VerificationRequestController.php`, `backend/app/Http/Requests/Enrolment/`, `backend/app/Support/StudentSubjects.php`, `backend/app/Support/ClassLinker.php`
- Owner: see [README](../README.md#who-owns-what)

## 1. What it does

- **Dashboard** (`/student/dashboard`): the student's subjects this semester with their official and
  expected grades, the grade history, and quick links.
- **My Subjects** (`/student/subject`): the same table, **Add subject**, **Join a class** with a
  professor's code, and the requests waiting for the school to verify a subject.
- **Subject Detail** (`/student/subject/:id`): one subject per term: the grade gauges, the target,
  the term's records ([term-records.md](term-records.md)), the history, official score changes,
  the student's attendance, and a celebration when a grade reaches the target.
- A subject the student adds is a **student-made class**, `pending` until an administrator links
  it to a real professor's class ([admin.md](admin.md)); joining with a code links it straight away.

## 2. Where the code is

| File | Role |
| --- | --- |
| [StudentDashboard.jsx](../../../frontend/src/pages/student/StudentDashboard.jsx), [SubjectMenu.jsx](../../../frontend/src/pages/student/SubjectMenu.jsx), [SubjectDetail.jsx](../../../frontend/src/pages/student/SubjectDetail.jsx) | The three pages |
| [EnrolledSubjectsTable.jsx](../../../frontend/src/features/subjects/components/EnrolledSubjectsTable.jsx) | The subjects table and its Add / Remove actions |
| [AddSubjectForm.jsx](../../../frontend/src/features/subjects/components/AddSubjectForm.jsx), [JoinClassForm.jsx](../../../frontend/src/features/subjects/components/JoinClassForm.jsx) | Add a subject; join with a code |
| [VerificationRequests.jsx](../../../frontend/src/features/subjects/components/VerificationRequests.jsx) | Requests waiting for the school, and proposed links to accept or decline |
| [useSubjectDetail.js](../../../frontend/src/features/subjects/hooks/useSubjectDetail.js), [CelebrationDialog.jsx](../../../frontend/src/features/subjects/components/CelebrationDialog.jsx) | Subject Detail's data, term, target and celebration |
| [ScoreChangeHistory.jsx](../../../frontend/src/features/subjects/components/ScoreChangeHistory.jsx), [AttendanceCard.jsx](../../../frontend/src/features/subjects/components/AttendanceCard.jsx) | Official score changes; the student's own attendance |
| [enrolments.js](../../../frontend/src/services/enrolments.js) | Every call for enrolments |
| [subjects.js](../../../frontend/src/lib/subjects.js) | The table's rows: grades, status, scale ([grade-maths.md](grade-maths.md)) |
| [EnrolmentController.php](../../../backend/app/Http/Controllers/EnrolmentController.php), [StudentSubjects.php](../../../backend/app/Support/StudentSubjects.php) | List, show, add, change the target, remove |
| [JoinController.php](../../../backend/app/Http/Controllers/JoinController.php), [ClassLinker.php](../../../backend/app/Support/ClassLinker.php) | Join with a code; link a student-made subject to a professor's class |

Tests: [EnrolledSubjectsTable.test.jsx](../../../frontend/src/features/subjects/components/EnrolledSubjectsTable.test.jsx),
[JoinClassForm.test.jsx](../../../frontend/src/features/subjects/components/JoinClassForm.test.jsx),
[VerificationRequests.test.jsx](../../../frontend/src/features/subjects/components/VerificationRequests.test.jsx),
[subjects.test.js](../../../frontend/src/lib/subjects.test.js),
[enrolments.test.js](../../../frontend/src/services/enrolments.test.js),
[EnrolmentTest.php](../../../backend/tests/Feature/Api/EnrolmentTest.php),
[JoinTest.php](../../../backend/tests/Feature/Api/JoinTest.php).

## 3. Trace: adding a subject

```mermaid
sequenceDiagram
    autonumber
    actor S as Student
    participant F as AddSubjectForm.jsx
    participant E as services/enrolments.js
    participant R as StoreEnrolmentRequest
    participant C as EnrolmentController
    participant SS as StudentSubjects::add
    participant DB as MySQL
    S->>F: code, name, professor, section, rule, Save
    F->>F: every field filled? (else focus the first empty one)
    F->>E: addSubject(values)
    E->>R: POST /api/enrolments
    R->>R: trim, code in capitals, lengths, rule usable, code not taken this semester
    R->>C: store()
    C->>SS: add(student, data)
    SS->>DB: one transaction: subject (reused if it exists), class (pending), verification request, enrolment (target 90)
    C-->>E: 201 the enrolment
    E->>E: notifyDataChanged()
    E-->>F: the new subject, and the table reads again
```

1. [AddSubjectForm.jsx:78-110](../../../frontend/src/features/subjects/components/AddSubjectForm.jsx#L78-L110):
   ignore a second click, check that nothing is empty, then `submit.run(...)` through `useApiAction`.
2. [enrolments.js:18-19](../../../frontend/src/services/enrolments.js#L18-L19) posts to
   [api.php:95](../../../backend/routes/api.php#L95) (students only).
3. [StoreEnrolmentRequest.php:73-98](../../../backend/app/Http/Requests/Enrolment/StoreEnrolmentRequest.php#L73-L98):
   tidies the text before validating, then checks the rule is one the student may use and that
   they don't already have this code this semester.
4. [EnrolmentController.php:54-59](../../../backend/app/Http/Controllers/EnrolmentController.php#L54-L59)
   hands over to [StudentSubjects.php:28-57](../../../backend/app/Support/StudentSubjects.php#L28-L57):
   everything is made in **one transaction**, so a failure leaves nothing half-made.
5. The answer is the full enrolment record; `notifyDataChanged()` makes the table and the sidebar
   read again.

**Joining with a code** ([JoinClassForm.jsx](../../../frontend/src/features/subjects/components/JoinClassForm.jsx)):
`GET /api/classes/join/{code}` previews the class ([JoinController.php:31](../../../backend/app/Http/Controllers/JoinController.php#L31),
5 tries a minute); `POST /api/enrolments/join` joins it
([JoinController.php:54](../../../backend/app/Http/Controllers/JoinController.php#L54)). If the
student already added the same subject themselves, [ClassLinker.php:12-29](../../../backend/app/Support/ClassLinker.php#L12-L29)
moves their tasks and scores into the professor's class as custom tasks, in one transaction.

**Subject Detail** reads one enrolment ([useSubjectDetail.js:33-35](../../../frontend/src/features/subjects/hooks/useSubjectDetail.js#L33-L35));
someone else's id is a 404 from the policy ([EnrolmentController.php:44-49](../../../backend/app/Http/Controllers/EnrolmentController.php#L44-L49)).

## 4. Decisions and why

- **Add subject is one transaction** ([StudentSubjects.php:32](../../../backend/app/Support/StudentSubjects.php#L32)).
  - Why: a class without its enrolment, or an enrolment without its request, would break the screens.
- **The API, not the form, decides if the code is taken** ([StoreEnrolmentRequest.php:67-87](../../../backend/app/Http/Requests/Enrolment/StoreEnrolmentRequest.php#L67-L87)).
  - Why: only the API sees every subject; a retake in another semester is allowed.
- **A subject with the same code and name is reused** ([StudentSubjects.php:33](../../../backend/app/Support/StudentSubjects.php#L33)).
  - Why: the administrator can match students to the same subject.
- **Linking keeps everything the student typed** ([ClassLinker.php:12-29](../../../backend/app/Support/ClassLinker.php#L12-L29)).
  - Why: a student must never lose their own scores because they joined a class.
- **Removing a subject removes a student-made class nobody else uses**
  ([EnrolmentController.php:71-88](../../../backend/app/Http/Controllers/EnrolmentController.php#L71-L88)).
- **The celebration fires only when a grade has just reached the target**, not when the page opens
  ([useSubjectDetail.js:47-64](../../../frontend/src/features/subjects/hooks/useSubjectDetail.js#L47-L64),
  [celebration.js:18-29](../../../frontend/src/lib/celebration.js#L18-L29)).
- **The selected term is in the URL** (`?term=midterm`), so the sandbox can link back to the same term
  ([useSubjectDetail.js:1-10](../../../frontend/src/features/subjects/hooks/useSubjectDetail.js#L1-L10)).

## 5. Likely questions

<details>
<summary><b>"What is the difference between the official and the expected grade on the table?"</b></summary>

- Official: the professor's scores only. Expected: official first, then the student's own scores
- Both are the final grade so far ([subjects.js:17-46](../../../frontend/src/lib/subjects.js#L17-L46))
</details>

<details>
<summary><b>"Who verifies a new subject?"</b></summary>

- An administrator, on the Requests page: they propose a link to a professor's class or reject it
  ([admin.md](admin.md))
- The student accepts or declines a proposed link ([VerificationRequests.jsx](../../../frontend/src/features/subjects/components/VerificationRequests.jsx))
</details>

<details>
<summary><b>"What if the id in the URL isn't the student's?"</b></summary>

- The API answers 404, as if it didn't exist ([EnrolmentPolicy.php:31-34](../../../backend/app/Policies/EnrolmentPolicy.php#L31-L34))
- The page shows "not found" instead of someone else's grades
</details>

<details>
<summary><b>"What happens to the student's scores when they join a professor's class?"</b></summary>

- They move with their tasks, as custom tasks under the same criterion ids
- Tasks under a criterion the professor's rule lacks stay saved but don't count
- Draft scores are dropped, because they belonged to the old tasks
  ([ClassLinker.php:12-29](../../../backend/app/Support/ClassLinker.php#L12-L29))
</details>

<details>
<summary><b>"How does the celebration avoid firing when you just open the page?"</b></summary>

- It compares with the achievement the student last saw for this subject and term
- When the page has only just opened there is no "last seen", so nothing fires
  ([celebration.js:18-22](../../../frontend/src/lib/celebration.js#L18-L22))
</details>

## 6. Security and QA notes

- **Students only**: every route here is in the `role:student` group ([api.php:93-111](../../../backend/routes/api.php#L93-L111)).
- **Join codes are rate-limited** (5 tries a minute), so codes can't be guessed quickly
  ([api.php:98](../../../backend/routes/api.php#L98)).
- **Validation lengths match the columns** (20, 100, 100, 30), so the database never cuts text.
- **Tests:** `EnrolmentTest.php` (add, list, remove, someone else's enrolment), `JoinTest.php`
  (preview, join, link), and the component tests above.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `pages/student/SubjectDetail.jsx` | 64 | 40 | Jun Mari Manla, 2026-10-06 (Lian Dumangas 14, LerasanReyian 2) |
| `pages/student/StudentDashboard.jsx` | 46 | 18 | Jun Mari Manla, 2026-10-06 (Kit Jasper M. Caballero 12, Lian Dumangas 5, Marco Liu 1, LerasanReyian 1) |
| `pages/student/SubjectMenu.jsx` | 31 | 16 | Jun Mari Manla, 2026-10-06 (Lian Dumangas 3, Kit Jasper M. Caballero 3) |
| `features/subjects/components/EnrolledSubjectsTable.jsx` | 20 | 17 | Jun Mari Manla, 2026-10-25 |
| `features/subjects/components/AddSubjectForm.jsx` | 16 | 11 | Lian Dumangas, 2026-10-25 (then Jun Mari Manla, 14) |
| `features/subjects/hooks/useSubjectDetail.js` | 5 | 5 | Jun Mari Manla, 2026-11-13 |
| `JoinClassForm.jsx` | 1 | 1 | Jun Mari Manla, 2026-12-01 |
| `backend/.../EnrolmentController.php`, `JoinController.php` | 3, 2 | all | Jun Mari Manla, 2026-11-30 |
| `backend/.../StudentSubjects.php`, `ClassLinker.php` | 2 each | all | Jun Mari Manla, 2026-11-30 and 2026-12-01 |

## 8. Self-check

- [ ] Give the add-subject trace from Save to the database, without notes.
- [ ] Say what one transaction protects in `StudentSubjects::add`.
- [ ] Explain what happens to a student's own tasks when they join a professor's class.
- [ ] Say why the code-taken check is in the API and not only the form.
- [ ] Explain when the celebration fires and when it doesn't.
