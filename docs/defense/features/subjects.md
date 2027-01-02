# Subjects (`features/subjects/`)

- Last checked against: `850689d8`
- Covers: `frontend/src/features/subjects/`, `frontend/src/pages/student/StudentDashboard.jsx`, `frontend/src/pages/student/SubjectMenu.jsx`, `frontend/src/pages/student/SubjectDetail.jsx`, `frontend/src/services/enrolments.js`, `frontend/src/services/semesters.js`, `frontend/src/lib/review.js`, `frontend/src/lib/celebration.js`, `backend/app/Http/Controllers/EnrolmentController.php`, `backend/app/Http/Controllers/JoinController.php`, `backend/app/Http/Controllers/InvitationController.php`, `backend/app/Http/Controllers/ScoreChangeController.php`, `backend/app/Http/Controllers/SemesterController.php`, `backend/app/Http/Requests/Enrolment/`, `backend/app/Support/StudentSubjects.php`, `backend/app/Support/JoinClass.php`, `backend/app/Support/ClassLinker.php`, `backend/app/Support/ClassMembership.php`, `backend/app/Support/TaskMatcher.php`, `backend/app/Support/RuleChange.php`, `backend/app/Support/HiddenTasks.php`, `backend/app/Support/Semesters.php`
- Owner: see [README](../README.md#who-owns-what)

**Role guide:** [1.4 Frontend, prelim](../role-guide.md#14-lead-frontend-developer) ·
[1.3 Backend, prelim](../role-guide.md#13-lead-backend-developer) ·
[1.6 Demo script, prelim](../role-guide.md#16-demo-script)

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Files](#2-where-the-code-is) · [3 Trace](#3-trace-adding-a-subject) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [6 Security and QA](#6-security-and-qa-notes) ·
[7 AI](#7-ai-provenance) · [8 Self-check](#8-self-check)

These are the student's three main pages in Standard view. Simple view's are in
[student-extras.md](student-extras.md).

## 1. What it does

- **Dashboard** (`/student/dashboard`): invitations and parents' requests to answer, **one next
  step**, the grade history, and this semester's subjects with their official and expected grades.
- **My Subjects** (`/student/subject`): the same table for any semester, with **Add subject** and
  **Join with a code**.
- **Subject Detail** (`/student/subject/:id`), one term at a time: the gauges and the target, or
  the released grade and **your grade review**; the term's records
  ([term-records.md](term-records.md)), the history, official score changes, the student's
  attendance, and a celebration when a grade reaches the target.
- A student gets a subject in one of two ways:
  - they **add their own**. Nobody checks or approves it
    ([StudentSubjects.php:14-20](../../../backend/app/Support/StudentSubjects.php#L14-L20))
  - they **join a professor's class**, with its code or by accepting an invitation. If they already
    track that class in a subject of their own, joining links it and its scores move over
- They can also move their own subject to **another rule**, and remove or leave a subject.

## 2. Where the code is

| File | Role |
| --- | --- |
| [StudentDashboard.jsx](../../../frontend/src/pages/student/StudentDashboard.jsx), [SubjectMenu.jsx](../../../frontend/src/pages/student/SubjectMenu.jsx), [SubjectDetail.jsx](../../../frontend/src/pages/student/SubjectDetail.jsx) | The three pages |
| [EnrolledSubjectsTable.jsx](../../../frontend/src/features/subjects/components/EnrolledSubjectsTable.jsx), [NextStep.jsx](../../../frontend/src/features/subjects/components/NextStep.jsx) | The subjects table with Add and Remove; the one next step |
| [AddSubjectForm.jsx](../../../frontend/src/features/subjects/components/AddSubjectForm.jsx), [useAddSubjectForm.js](../../../frontend/src/features/subjects/hooks/useAddSubjectForm.js) | Adding a subject: the form, and its checks and sending |
| [JoinClassForm.jsx](../../../frontend/src/features/subjects/components/JoinClassForm.jsx), [ClassInvitations.jsx](../../../frontend/src/features/subjects/components/ClassInvitations.jsx), [useJoinClass.js](../../../frontend/src/features/subjects/hooks/useJoinClass.js), [linkPreview.js](../../../frontend/src/features/subjects/lib/linkPreview.js) | Joining with a code or an invitation, and linking an own subject |
| [useSubjectDetail.js](../../../frontend/src/features/subjects/hooks/useSubjectDetail.js), [CelebrationDialog.jsx](../../../frontend/src/features/subjects/components/CelebrationDialog.jsx) | Subject Detail's data, term, target and celebration |
| [FinalGradeSummary.jsx](../../../frontend/src/features/subjects/components/FinalGradeSummary.jsx), [GradeReviewPanel.jsx](../../../frontend/src/features/subjects/components/GradeReviewPanel.jsx), [CourseGradeCard.jsx](../../../frontend/src/features/subjects/components/CourseGradeCard.jsx), [review.js](../../../frontend/src/lib/review.js) | A released term's grade, why it differs from the student's own, the course so far |
| [ChangeRuleDialog.jsx](../../../frontend/src/features/subjects/components/ChangeRuleDialog.jsx), [ruleChange.js](../../../frontend/src/features/subjects/lib/ruleChange.js) | Moving an own subject to another rule |
| [HiddenTasksCard.jsx](../../../frontend/src/features/subjects/components/HiddenTasksCard.jsx), [hiddenTasks.js](../../../frontend/src/features/subjects/lib/hiddenTasks.js) | The student's tasks in a term the class doesn't show |
| [ScoreChangeHistory.jsx](../../../frontend/src/features/subjects/components/ScoreChangeHistory.jsx), [AttendanceCard.jsx](../../../frontend/src/features/subjects/components/AttendanceCard.jsx) | Official score changes; the student's own attendance |
| [enrolments.js](../../../frontend/src/services/enrolments.js), [subjects.js](../../../frontend/src/lib/subjects.js) | Every call for enrolments; the table's rows |
| [EnrolmentController.php](../../../backend/app/Http/Controllers/EnrolmentController.php), [StudentSubjects.php](../../../backend/app/Support/StudentSubjects.php) | List, show, add, target, change rule, hidden tasks, remove |
| [JoinController.php](../../../backend/app/Http/Controllers/JoinController.php), [InvitationController.php](../../../backend/app/Http/Controllers/InvitationController.php), [JoinClass.php](../../../backend/app/Support/JoinClass.php) | The two ways into a class, with the same refusals |
| [ClassLinker.php](../../../backend/app/Support/ClassLinker.php), [TaskMatcher.php](../../../backend/app/Support/TaskMatcher.php), [ClassMembership.php](../../../backend/app/Support/ClassMembership.php) | Linking an own subject; which tasks are the same; entering and leaving a class |
| [RuleChange.php](../../../backend/app/Support/RuleChange.php), [HiddenTasks.php](../../../backend/app/Support/HiddenTasks.php), [Semesters.php](../../../backend/app/Support/Semesters.php) | Changing the rule; hidden tasks; which semester it is |

Tests: [SubjectDetail.test.jsx](../../../frontend/src/pages/student/SubjectDetail.test.jsx),
[EnrolledSubjectsTable.test.jsx](../../../frontend/src/features/subjects/components/EnrolledSubjectsTable.test.jsx),
[JoinClassForm.test.jsx](../../../frontend/src/features/subjects/components/JoinClassForm.test.jsx),
[GradeReviewPanel.test.jsx](../../../frontend/src/features/subjects/components/GradeReviewPanel.test.jsx),
[linkPreview.test.js](../../../frontend/src/features/subjects/lib/linkPreview.test.js), [ruleChange.test.js](../../../frontend/src/features/subjects/lib/ruleChange.test.js),
[EnrolmentTest.php](../../../backend/tests/Feature/Api/EnrolmentTest.php), [JoinTest.php](../../../backend/tests/Feature/Api/JoinTest.php), [ClassInvitationsTest.php](../../../backend/tests/Feature/Api/ClassInvitationsTest.php),
[LeavingClassTest.php](../../../backend/tests/Feature/Api/LeavingClassTest.php), [ChangeRuleTest.php](../../../backend/tests/Feature/Api/ChangeRuleTest.php), [HiddenTasksTest.php](../../../backend/tests/Feature/Api/HiddenTasksTest.php),
[PastSemesterTest.php](../../../backend/tests/Feature/Api/PastSemesterTest.php).

## 3. Trace: adding a subject

```mermaid
sequenceDiagram
    autonumber
    actor S as Student
    participant F as useAddSubjectForm.js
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
    SS->>DB: one transaction: hold the student, check code and rule again, subject (reused if it exists), class, enrolment (target 90)
    C-->>E: 201 the enrolment
    E->>E: notifyDataChanged()
    E-->>F: the new subject, and the table reads again
```

1. [useAddSubjectForm.js:61-110](../../../frontend/src/features/subjects/hooks/useAddSubjectForm.js#L61-L110): ignore a second click, check that
   nothing is empty, then send through `useApiAction`. The API's messages come back under the fields.
2. [enrolments.js:17-24](../../../frontend/src/services/enrolments.js#L17-L24) posts to [api.php:127](../../../backend/routes/api.php#L127) (students only).
3. [StoreEnrolmentRequest.php:70-94](../../../backend/app/Http/Requests/Enrolment/StoreEnrolmentRequest.php#L70-L94): tidies the text before
   validating, then checks the rule is one the student may use and that they don't already have this
   code this semester.
4. [EnrolmentController.php:84-89](../../../backend/app/Http/Controllers/EnrolmentController.php#L84-L89) hands over to
   [StudentSubjects.php:61-92](../../../backend/app/Support/StudentSubjects.php#L61-L92). In **one transaction** it holds the student's row, checks
   the code and the rule **again**, and makes the class and the enrolment.
5. The answer is the full enrolment record; `notifyDataChanged()` makes the table and the sidebar
   read again.

### Joining a professor's class

```mermaid
flowchart TD
    A["A code, or an invitation"] --> B["JoinClass::check()"]
    B -- "already in it" --> X1["409"]
    B -- "removed by the professor (code only), or finalized" --> X2["403"]
    B -- ok --> C["preview: the class, and the student's own subjects this semester"]
    C --> D{"an own subject with the same code?"}
    D -- yes --> E["it must be linked"]
    D -- no --> F["the student may link one, or none"]
    E --> G["an outcome for each own task: merge, pair, keep, move or remove"]
    F --> G
    G --> H["JoinClass::join(): hold the student, then the class, and check everything again"]
    H --> I["ClassLinker::link() in one transaction, or ClassMembership::enter()"]
```

- The code opens the class ([JoinController.php:25-30](../../../backend/app/Http/Controllers/JoinController.php#L25-L30)), and so does the
  invitation ([InvitationController.php:48-53](../../../backend/app/Http/Controllers/InvitationController.php#L48-L53)); both end in
  [JoinClass.php:74-96](../../../backend/app/Support/JoinClass.php#L74-L96).
- Two tasks **match** when their term, criterion, maximum and title are the same
  ([TaskMatcher.php:20-43](../../../backend/app/Support/TaskMatcher.php#L20-L43)). The student chooses for the others
  ([linkPreview.js:43-55](../../../frontend/src/features/subjects/lib/linkPreview.js#L43-L55)).
- [ClassLinker.php:47-66](../../../backend/app/Support/ClassLinker.php#L47-L66) does exactly what was chosen: a merged or paired task's score
  goes on the professor's task, a kept one moves as a custom task, a removed one is deleted. If the
  tasks changed since the preview, nothing is saved and the student looks again
  ([useJoinClass.js:99-112](../../../frontend/src/features/subjects/hooks/useJoinClass.js#L99-L112)).

**Subject Detail** reads one enrolment ([useSubjectDetail.js:39-42](../../../frontend/src/features/subjects/hooks/useSubjectDetail.js#L39-L42));
someone else's id is a 404 from the policy ([EnrolmentController.php:74-79](../../../backend/app/Http/Controllers/EnrolmentController.php#L74-L79)).

## 4. Decisions and why

- **What the request checked is checked again inside the transaction**
  ([StudentSubjects.php:55-72](../../../backend/app/Support/StudentSubjects.php#L55-L72), [JoinClass.php:67-87](../../../backend/app/Support/JoinClass.php#L67-L87)).
  - Why: the student may have added the same code in another tab, or the professor may just have
    changed the code, cancelled the invitation or removed them.
- **The student is held before the class, everywhere** ([JoinClass.php:79-83](../../../backend/app/Support/JoinClass.php#L79-L83)).
  - Why: Add subject and the professor's roster hold the student too, so the same code is never
    added twice.
- **The API, not the form, decides if the code is taken**
  ([StoreEnrolmentRequest.php:64-83](../../../backend/app/Http/Requests/Enrolment/StoreEnrolmentRequest.php#L64-L83)). A retake in another semester is
  allowed.
- **The student sees what linking does before it happens, and decides**
  ([ClassLinker.php:15-35](../../../backend/app/Support/ClassLinker.php#L15-L35)).
- **When two tasks could match the same one, none of them does**
  ([TaskMatcher.php:20-23](../../../backend/app/Support/TaskMatcher.php#L20-L23)). The student decides.
- **Leaving a professor's class keeps the records; removing your own subject deletes it**
  ([EnrolmentController.php:126-155](../../../backend/app/Http/Controllers/EnrolmentController.php#L126-L155)). Joining again brings everything back
  ([ClassMembership.php:28-56](../../../backend/app/Support/ClassMembership.php#L28-L56)).
- **Changing the rule deletes no task or score** ([RuleChange.php:12-17](../../../backend/app/Support/RuleChange.php#L12-L17)).
  - A professor's class follows its professor's rule, so there it is refused (lines 31-35).
- **The grade review's three parts add up** ([review.js:16-58](../../../frontend/src/lib/review.js#L16-L58)): each part is the change
  from the step before, rounded to the two decimals on screen.
- **The celebration fires only when a grade has just reached the target**, not when the page opens
  ([useSubjectDetail.js:55-78](../../../frontend/src/features/subjects/hooks/useSubjectDetail.js#L55-L78), [celebration.js:18-30](../../../frontend/src/lib/celebration.js#L18-L30)).
  Another rule isn't an achievement, so it starts again there.
- **The selected term is in the URL** (`?term=midterm`), so the sandbox can link back to the same term
  ([useSubjectDetail.js:1-11](../../../frontend/src/features/subjects/hooks/useSubjectDetail.js#L1-L11)). Without it, the page opens on the last
  term that has a score ([useSubjectDetail.js:29-46](../../../frontend/src/features/subjects/hooks/useSubjectDetail.js#L29-L46)).
- **The semester is worked out in Manila time** ([Semesters.php:7-36](../../../backend/app/Support/Semesters.php#L7-L36)): August to
  December is the first, January to May the second, June and July the summer.

## 5. Likely questions

<details>
<summary><b>"What is the difference between the official and the expected grade on the table?"</b></summary>

- Official: the professor's scores only. Expected: official first, then the student's own scores
- Both are the final grade so far ([subjects.js:28-71](../../../frontend/src/lib/subjects.js#L28-L71)). Once the grades are released there
  is no expected grade
</details>

<details>
<summary><b>"Who verifies a new subject?"</b></summary>

- Nobody: the student's own subject is private to them ([StudentSubjects.php:14-20](../../../backend/app/Support/StudentSubjects.php#L14-L20))
- It becomes the professor's class only when the student joins that class themselves
</details>

<details>
<summary><b>"What if the id in the URL isn't the student's?"</b></summary>

- The API answers 404, as if it didn't exist ([EnrolmentPolicy.php:30-34](../../../backend/app/Policies/EnrolmentPolicy.php#L30-L34))
- The page shows "This subject isn't available" instead of someone else's grades
  ([SubjectDetail.jsx:101-120](../../../frontend/src/pages/student/SubjectDetail.jsx#L101-L120))
</details>

<details>
<summary><b>"What happens to the student's scores when they join a professor's class?"</b></summary>

- A task that is the same as the professor's merges, and its score becomes the student's own score
  there, unless it is more than that task's maximum
- The others are paired, kept as custom tasks, or removed, as the student chose
- A kept task under a criterion the professor's rule lacks stays saved but doesn't count
- Draft scores are dropped, because they belonged to the old tasks
  ([ClassLinker.php:20-34](../../../backend/app/Support/ClassLinker.php#L20-L34))
</details>

<details>
<summary><b>"A professor removed me. Can I use the class code again?"</b></summary>

- No: the code answers 403 until the professor lets the student back in or invites them
  ([JoinClass.php:26-36](../../../backend/app/Support/JoinClass.php#L26-L36), [ClassMembership.php:64-68](../../../backend/app/Support/ClassMembership.php#L64-L68))
- A student who left by themselves can use it, and gets everything back
</details>

<details>
<summary><b>"How does the grade review explain the difference?"</b></summary>

- It works the grade out four times: with the student's own scores first, with official scores first,
  without the student's own scores, and without custom tasks ([review.js:16-23](../../../frontend/src/lib/review.js#L16-L23))
- The differences between those steps are the three parts
- Then it lists the tasks to check, the one that moves the grade most first
  ([review.js:60-97](../../../frontend/src/lib/review.js#L60-L97))
</details>

<details>
<summary><b>"How does the celebration avoid firing when you just open the page?"</b></summary>

- It compares with the achievement the student last saw for this subject, term and rule
- When the page has only just opened there is no "last seen", so nothing fires
  ([celebration.js:18-23](../../../frontend/src/lib/celebration.js#L18-L23))
</details>

## 6. Security and QA notes

- **Students only**: every route here is in the `role:student` group ([api.php:125-163](../../../backend/routes/api.php#L125-L163)).
- **A confirmed email is needed** for class codes and invitations ([api.php:131-144](../../../backend/routes/api.php#L131-L144)).
- **Codes are rate-limited**: 5 previews a minute, and joining is counted apart from them
  ([JoinController.php:21-24](../../../backend/app/Http/Controllers/JoinController.php#L21-L24), [AppServiceProvider.php:133-137](../../../backend/app/Providers/AppServiceProvider.php#L133-L137)).
- **A classmate's custom tasks never show in the preview** ([ClassLinker.php:300-308](../../../backend/app/Support/ClassLinker.php#L300-L308)).
- **Validation lengths match the columns** (20, 100, 100, 30), so the database never cuts text
  ([StoreEnrolmentRequest.php:17-23](../../../backend/app/Http/Requests/Enrolment/StoreEnrolmentRequest.php#L17-L23)).
- **A student's own subject has the status `pending`** ([StudentSubjects.php:74-85](../../../backend/app/Support/StudentSubjects.php#L74-L85)), and a
  professor's class `verified` ([spec/data-model.md](../../../spec/data-model.md) §5). Nobody has to approve it: it works in full
  until the student links it to a professor's class.
- **Tests:** `EnrolmentTest.php` (add, list, remove, someone else's enrolment), `JoinTest.php`
  (preview, join, link, 5 a minute), `LeavingClassTest.php`, `ChangeRuleTest.php`,
  `HiddenTasksTest.php`, and the component tests above.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `pages/student/SubjectDetail.jsx` | 76 | 52 | Jun Mari Manla, 2026-10-06 (Lian Dumangas 14, LerasanReyian 2) |
| `pages/student/StudentDashboard.jsx` | 50 | 22 | Jun Mari Manla, 2026-10-06 (Kit Jasper M. Caballero 12, Lian Dumangas 5, Marco Liu 1, LerasanReyian 1) |
| `pages/student/SubjectMenu.jsx` | 35 | 20 | Jun Mari Manla, 2026-10-06 (Lian Dumangas 3, Kit Jasper M. Caballero 3) |
| `features/subjects/components/EnrolledSubjectsTable.jsx` | 25 | 22 | Jun Mari Manla, 2026-10-25 |
| `features/subjects/components/AddSubjectForm.jsx` | 19 | 14 | Lian Dumangas, 2026-10-25 (then Jun Mari Manla, 17) |
| `features/subjects/hooks/useSubjectDetail.js` | 13 | all | Jun Mari Manla, 2026-11-13 |
| `JoinClassForm.jsx`, `ClassInvitations.jsx`, `hooks/useJoinClass.js` | 5, 3, 2 | all | Jun Mari Manla, 2026-12-01 and 2026-12-25 |
| `GradeReviewPanel.jsx`, `lib/review.js`, `ChangeRuleDialog.jsx` | 6, 7, 1 | all | Jun Mari Manla, 2026-12-24 and 2026-12-31 |
| `backend/.../EnrolmentController.php`, `JoinController.php`, `InvitationController.php` | 10, 7, 2 | all | Jun Mari Manla, 2026-11-30 and 2026-12-25 |
| `backend/.../StudentSubjects.php`, `ClassLinker.php`, `JoinClass.php`, `RuleChange.php` | 5, 9, 3, 1 | all | Jun Mari Manla, 2026-11-30 to 2026-12-31 |

## 8. Self-check

- [ ] Give the add-subject trace from Save to the database, without notes.
- [ ] Say why the code and the rule are checked twice.
- [ ] Explain what happens to a student's own tasks when they join a professor's class.
- [ ] Say what makes two tasks "the same", and what happens when two could match.
- [ ] Say the difference between leaving a professor's class and removing your own subject.
- [ ] Explain the three parts of the grade review.
- [ ] Explain when the celebration fires and when it doesn't.

[↑ Back to the top](#subjects-featuressubjects) · [Role guide: 1.4](../role-guide.md#14-lead-frontend-developer)
