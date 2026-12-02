# Parent portal (`features/parent/`)

- Last checked against: `e4aa8de`
- Covers: `frontend/src/features/parent/`, `frontend/src/pages/parent/`, `frontend/src/services/parent.js`, `backend/app/Http/Controllers/ParentLinkController.php`, `backend/app/Http/Controllers/Parent/`, `backend/app/Http/Controllers/Admin/ParentLinkController.php`, `backend/app/Http/Resources/ParentEnrolmentResource.php`, `backend/app/Policies/ParentLinkPolicy.php`, `backend/app/Models/ParentLink.php`, `backend/app/Models/ParentLinkCode.php`
- Owner: see [README](../README.md#who-owns-what)

## 1. What it does

- A parent registers, then asks to be **linked** to their child. Each parent is given one of three
  ways to ask, at random (an A/B test): **A** a link code the student made in Settings, **B** the
  guardian details the student listed, **C** the student's name and student number
  ([AuthController.php:47-48](../../../backend/app/Http/Controllers/Auth/AuthController.php#L47-L48)).
- The **student** allows or declines; an **administrator** approves or rejects.
- Once approved, the parent sees the student's **official** subjects, grades and scores, read
  only. Never the student's own scores, custom tasks, targets or plans.

```mermaid
stateDiagram-v2
    [*] --> waiting_for_student: parent asks with details (B) or name and number (C)
    [*] --> pending: parent asks with the student's link code (A)
    waiting_for_student --> pending: the student allows
    waiting_for_student --> rejected: the student declines
    pending --> approved: an administrator approves
    pending --> rejected: an administrator rejects (with a note)
    approved --> [*]: the parent or the student removes it
```

## 2. Where the code is

| File | Role |
| --- | --- |
| [ParentStudents.jsx](../../../frontend/src/pages/parent/ParentStudents.jsx), [ParentStudent.jsx](../../../frontend/src/pages/parent/ParentStudent.jsx) | The landing page; one linked student's subjects |
| [LinkStudentForm.jsx](../../../frontend/src/features/parent/components/LinkStudentForm.jsx), [linkRequest.js](../../../frontend/src/features/parent/lib/linkRequest.js) | "Link a student" with the parent's variant |
| [LinkedStudentCard.jsx](../../../frontend/src/features/parent/components/LinkedStudentCard.jsx), [OfficialSubjectView.jsx](../../../frontend/src/features/parent/components/OfficialSubjectView.jsx), [portal.js](../../../frontend/src/features/parent/lib/portal.js) | The official, read-only view |
| [parent.js](../../../frontend/src/services/parent.js) | The parent's calls |
| [ParentLinkController.php](../../../backend/app/Http/Controllers/ParentLinkController.php) | Ask, list, allow, decline, remove |
| [StudentEnrolmentController.php](../../../backend/app/Http/Controllers/Parent/StudentEnrolmentController.php), [ParentEnrolmentResource.php](../../../backend/app/Http/Resources/ParentEnrolmentResource.php) | A linked student's official subjects |
| [Admin/ParentLinkController.php](../../../backend/app/Http/Controllers/Admin/ParentLinkController.php) | The administrator's approve and reject |

Tests: [linkRequest.test.js](../../../frontend/src/features/parent/lib/linkRequest.test.js),
[portal.test.js](../../../frontend/src/features/parent/lib/portal.test.js),
[ParentStudents.test.jsx](../../../frontend/src/pages/parent/ParentStudents.test.jsx),
[ParentStudent.test.jsx](../../../frontend/src/pages/parent/ParentStudent.test.jsx),
[ParentLinksTest.php](../../../backend/tests/Feature/Api/ParentLinksTest.php),
[ParentLinkRequestTest.php](../../../backend/tests/Feature/Api/ParentLinkRequestTest.php),
[ParentPortalTest.php](../../../backend/tests/Feature/Api/ParentPortalTest.php).

## 3. Trace: a linked parent opens their child's subjects

1. [ParentStudent.jsx](../../../frontend/src/pages/parent/ParentStudent.jsx) reads
   `GET /api/parent/students/{studentId}/enrolments` ([api.php:88-89](../../../backend/routes/api.php#L88-L89), `role:parent`).
2. [StudentEnrolmentController.php:21-46](../../../backend/app/Http/Controllers/Parent/StudentEnrolmentController.php#L21-L46):
   no **approved** link to this student → 404 (lines 23-27); otherwise the student's **professors'**
   classes in the semester (line 32), with only the class's own tasks (line 39).
3. [ParentEnrolmentResource.php](../../../backend/app/Http/Resources/ParentEnrolmentResource.php)
   sends the class, its rule and the official scores. Never a custom task, a self-reported score,
   a target or a plan.
4. [portal.js](../../../frontend/src/features/parent/lib/portal.js) computes the official grades
   with the same engine ([grade-maths.md](grade-maths.md)).

**Asking for a link** ([ParentLinkController.php:34-51](../../../backend/app/Http/Controllers/ParentLinkController.php#L34-L51)):
with a code the request goes straight to an administrator (`pending`); with details or a name and
number it waits for the student.

## 4. Decisions and why

- **Three approvals before a parent sees anything**: the parent asks, the student allows, the
  school approves (the state diagram above).
  - Why: grades are the student's private data; a stranger claiming to be a parent must not get them.
- **Variant C answers the same whether or not a student matches**
  ([ParentLinkController.php:35-39](../../../backend/app/Http/Controllers/ParentLinkController.php#L35-L39)).
  - Why: the form can't be used to find out who is a student.
- **Nothing tells the parent whether the student or the school said no**
  ([ParentLinkController.php:78-82](../../../backend/app/Http/Controllers/ParentLinkController.php#L78-L82),
  as `spec/roles/parent.md` §2 asks): the parent sees only "This request wasn't approved."
- **Only professors' classes, only official scores** ([StudentEnrolmentController.php:30-41](../../../backend/app/Http/Controllers/Parent/StudentEnrolmentController.php#L30-L41),
  [ParentEnrolmentResource.php](../../../backend/app/Http/Resources/ParentEnrolmentResource.php)).
  - Why: the student's own entries are planning, not grades.
- **Each parent gets a variant at random** ([Profile.php:70-73](../../../backend/app/Models/Profile.php#L70-L73)).
  - Why: an A/B test of which way of linking works best (`spec/roles/parent.md` §2).
- **Link codes are stored as a hash and expire** ([settings.md](settings.md) §4).
- **Asking is rate-limited** ([api.php:80-81](../../../backend/routes/api.php#L80-L81), 5 a minute).

## 5. Likely questions

<details>
<summary><b>"How do you stop a stranger from seeing a student's grades?"</b></summary>

- A link must be allowed by the student and approved by an administrator
- Every read checks for an **approved** link, else 404
  ([StudentEnrolmentController.php:23-27](../../../backend/app/Http/Controllers/Parent/StudentEnrolmentController.php#L23-L27))
</details>

<details>
<summary><b>"What can a parent see?"</b></summary>

- The student's professors' classes, official scores and official grades, read only
- Not self-reported scores, custom tasks, targets or plans
  ([ParentEnrolmentResource.php](../../../backend/app/Http/Resources/ParentEnrolmentResource.php))
</details>

<details>
<summary><b>"What is the A/B test?"</b></summary>

- Each parent is given one of three ways to ask (code, guardian details, name and number)
- Comparing how many links each way completes shows which one to keep
</details>

<details>
<summary><b>"Why does variant C never say 'no student found'?"</b></summary>

- That answer would let anyone check whether a name and number belong to a student
</details>

## 6. Security and QA notes

- **`role:parent`** on the portal and on asking; the student's side is `role:student`
  ([api.php:70-89](../../../backend/routes/api.php#L70-L89)).
- **Only its student answers, and only while the request waits for them** (409 otherwise,
  [ParentLinkController.php:211](../../../backend/app/Http/Controllers/ParentLinkController.php#L211)).
- **Tests:** `ParentPortalTest.php` (no link, waiting link, approved link, what is hidden),
  `ParentLinkRequestTest.php` (each variant), `ParentLinksTest.php` (allow, decline, remove).

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `pages/parent/ParentStudents.jsx`, `ParentStudent.jsx` | 3, 1 | all | Jun Mari Manla, 2026-12-02 |
| `features/parent/lib/portal.js`, `linkRequest.js` | 1 each | all | Jun Mari Manla, 2026-12-02 |
| `backend/.../ParentLinkController.php` | 2 | 2 | Jun Mari Manla, 2026-11-30 |
| `backend/.../Parent/StudentEnrolmentController.php` | 1 | 1 | Jun Mari Manla, 2026-12-02 |

Written with Claude Code (T-JM-5 for the links, T-JM-76 and T-JM-77 for the portal).

## 8. Self-check

- [ ] Draw the link's states and who moves it from one to the next.
- [ ] Say what a parent sees and what is hidden, and which file decides.
- [ ] Explain why variant C answers the same either way.
- [ ] Give the trace of a parent opening their child's subjects, with the 404 check.
