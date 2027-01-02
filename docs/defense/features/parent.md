# Parent portal (`features/parent/`)

- Last checked against: `850689d8`
- Covers: `frontend/src/features/parent/`, `frontend/src/pages/parent/`, `frontend/src/pages/StopEmails.jsx`, `frontend/src/services/parent.js`, `frontend/src/lib/parentLink.js`, `frontend/src/lib/dom/keptLinkCode.js`, `backend/app/Http/Controllers/ParentLinkController.php`, `backend/app/Http/Controllers/ParentLinkCodeController.php`, `backend/app/Http/Controllers/Parent/`, `backend/app/Http/Requests/ParentLink/`, `backend/app/Http/Resources/ParentEnrolmentResource.php`, `backend/app/Http/Resources/ParentLinkResource.php`, `backend/app/Policies/ParentLinkPolicy.php`, `backend/app/Policies/ParentLinkCodePolicy.php`, `backend/app/Models/ParentLink.php`, `backend/app/Models/ParentLinkCode.php`, `backend/app/Support/WeeklyEmail.php`, `backend/app/Mail/WeeklyScoresMail.php`
- Owner: see [README](../README.md#who-owns-what)

**Role guide:** [2.3 Backend, midterm](../role-guide.md#23-lead-backend-developer) ·
[2.4 Frontend, midterm](../role-guide.md#24-lead-frontend-developer) ·
[2.2 PM, midterm](../role-guide.md#22-project-manager)

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Files](#2-where-the-code-is) · [3 Trace](#3-trace-from-the-students-link-to-the-childs-grades) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [6 Security and QA](#6-security-and-qa-notes) ·
[7 AI](#7-ai-provenance) · [8 Self-check](#8-self-check)

## 1. What it does

- A parent is **linked** to their child, then sees the child's **official** subjects, scores and grades,
  read only. Never the student's own scores, custom tasks, targets or plans.
- **Only the student approves a link.** A parent starts one in one of two ways, and picks which
  ([linkRequest.js:20-61](../../../frontend/src/features/parent/lib/linkRequest.js#L20-L61)):
  - **Link code**: the student makes it in Settings and gives it as a QR code, a link or 8 characters.
    Giving it is the student's agreement, so it links at once.
  - **Guardian details**: the parent types the student number, and their own name and email as the
    student saved them. This waits for the student's Allow or Decline.
- Once a week, a parent can get an **email** that says there are new scores, if the student agreed.

```mermaid
stateDiagram-v2
    [*] --> approved: a right link code
    [*] --> waiting_for_student: matching guardian details
    waiting_for_student --> approved: the student allows
    waiting_for_student --> rejected: the student declines
    rejected --> approved: only with a link code
    waiting_for_student --> [*]: the parent or the student removes it
    approved --> [*]: the parent or the student removes it
```

## 2. Where the code is

| File | Role |
| --- | --- |
| [ParentStudents.jsx](../../../frontend/src/pages/parent/ParentStudents.jsx), [ParentStudent.jsx](../../../frontend/src/pages/parent/ParentStudent.jsx) | The landing page; one linked student's subjects |
| [OpenParentLink.jsx](../../../frontend/src/pages/parent/OpenParentLink.jsx), [parentLink.js](../../../frontend/src/lib/parentLink.js), [keptLinkCode.js](../../../frontend/src/lib/dom/keptLinkCode.js) | `/link`, the page a student's link or QR code opens |
| [LinkStudentForm.jsx](../../../frontend/src/features/parent/components/LinkStudentForm.jsx), [linkRequest.js](../../../frontend/src/features/parent/lib/linkRequest.js) | "Link a student": the two ways, their fields and checks |
| [LinkedStudentCard.jsx](../../../frontend/src/features/parent/components/LinkedStudentCard.jsx), [OfficialSubjectView.jsx](../../../frontend/src/features/parent/components/OfficialSubjectView.jsx), [portal.js](../../../frontend/src/features/parent/lib/portal.js) | The official, read-only view |
| [ParentRequestNotices.jsx](../../../frontend/src/features/subjects/components/ParentRequestNotices.jsx), [ParentLinks.jsx](../../../frontend/src/features/settings/components/ParentLinks.jsx), [ParentLinkCode.jsx](../../../frontend/src/features/settings/components/ParentLinkCode.jsx) | The student's side: the notice, Allow and Decline, the link |
| [ParentLinkController.php](../../../backend/app/Http/Controllers/ParentLinkController.php) | Ask, list, allow, decline, change the weekly email, remove |
| [ParentLinkCodeController.php](../../../backend/app/Http/Controllers/ParentLinkCodeController.php), [ParentLinkCode.php](../../../backend/app/Models/ParentLinkCode.php) | Make a code; only its hash is stored |
| [StudentEnrolmentController.php](../../../backend/app/Http/Controllers/Parent/StudentEnrolmentController.php), [ParentEnrolmentResource.php](../../../backend/app/Http/Resources/ParentEnrolmentResource.php) | A linked student's official subjects |
| [WeeklyEmail.php](../../../backend/app/Support/WeeklyEmail.php), [WeeklyScoresMail.php](../../../backend/app/Mail/WeeklyScoresMail.php), [StopEmails.jsx](../../../frontend/src/pages/StopEmails.jsx) | The weekly email, and stopping it |

Tests: [linkRequest.test.js](../../../frontend/src/features/parent/lib/linkRequest.test.js), [portal.test.js](../../../frontend/src/features/parent/lib/portal.test.js),
[ParentStudents.test.jsx](../../../frontend/src/pages/parent/ParentStudents.test.jsx), [ParentStudent.test.jsx](../../../frontend/src/pages/parent/ParentStudent.test.jsx),
[OpenParentLink.test.jsx](../../../frontend/src/pages/parent/OpenParentLink.test.jsx), [StopEmails.test.jsx](../../../frontend/src/pages/StopEmails.test.jsx);
[ParentLinksTest.php](../../../backend/tests/Feature/Api/ParentLinksTest.php), [ParentLinkRequestTest.php](../../../backend/tests/Feature/Api/ParentLinkRequestTest.php), [ParentPortalTest.php](../../../backend/tests/Feature/Api/ParentPortalTest.php),
[WeeklyEmailTest.php](../../../backend/tests/Feature/Api/WeeklyEmailTest.php).

## 3. Trace: from the student's link to the child's grades

```mermaid
sequenceDiagram
    autonumber
    actor S as Student
    actor P as Parent
    participant B as The app
    participant L as Laravel
    S->>B: Settings, Create a link
    B->>L: POST /api/parent-link-codes
    L->>L: makes a code, stores only its hash, 48 hours
    L-->>B: the code, this once
    B-->>S: a QR code, a link and the code
    S->>P: gives one of them
    P->>B: opens /link with the code after the hash sign
    B->>B: keeps the code in this tab, then Log In or Create Account
    P->>B: relationship, Link student
    B->>L: POST /api/parent-links (method code)
    L->>L: finds the hash, deletes the code, makes an approved link
    P->>B: opens the student
    B->>L: GET /api/parent/students/{id}/enrolments
    L->>L: an approved link, or 404
    L-->>B: official subjects only
    B->>B: portal.js works out the grades
```

1. **The student makes the link.** `issueFor` makes a random code, keeps its SHA-256 for 48 hours and
   returns the code once ([ParentLinkCode.php:67-90](../../../backend/app/Models/ParentLinkCode.php#L67-L90)). `makeParentLink` puts it after a `#`
   ([parentLink.js:5-15](../../../frontend/src/lib/parentLink.js#L5-L15)).
2. **The parent opens it.** `OpenParentLink` reads the code, keeps it in the tab's `sessionStorage` and
   sends a signed-out parent to register with Parent chosen
   ([OpenParentLink.jsx:23-36](../../../frontend/src/pages/parent/OpenParentLink.jsx#L23-L36), [keptLinkCode.js:6-12](../../../frontend/src/lib/dom/keptLinkCode.js#L6-L12)).
3. **The parent sends it.** The form starts with the code filled in
   ([LinkStudentForm.jsx:40-59](../../../frontend/src/features/parent/components/LinkStudentForm.jsx#L40-L59)) and posts to
   [api.php:112-113](../../../backend/routes/api.php#L112-L113): parents only, a confirmed email, 5 tries a minute.
4. **The API links them** ([ParentLinkController.php:119-150](../../../backend/app/Http/Controllers/ParentLinkController.php#L119-L150)), in one
   transaction: it deletes the code **and checks that a row was deleted**, so two parents who send the
   same code at the same moment can't both be linked.
5. **The parent opens the student.** `StudentEnrolmentController` looks for the student among the
   parent's **approved** links, else 404; then reads only professors' classes in the semester, with the
   class's own tasks ([StudentEnrolmentController.php:23-44](../../../backend/app/Http/Controllers/Parent/StudentEnrolmentController.php#L23-L44),
   [User.php:262-268](../../../backend/app/Models/User.php#L262-L268), [Enrolment.php:73-79](../../../backend/app/Models/Enrolment.php#L73-L79)).
6. **The Resource names every field it sends**: the class, its rule, each task with its official score
   ([ParentEnrolmentResource.php:27-84](../../../backend/app/Http/Resources/ParentEnrolmentResource.php#L27-L84)).
7. **The grades are worked out in the browser**, with the same functions the student's screens use
   ([portal.js:35-55](../../../frontend/src/features/parent/lib/portal.js#L35-L55), [grade-maths.md](grade-maths.md)).

**With guardian details** the request is saved only if exactly one active student with that number has a
guardian with that name and email ([ParentLinkController.php:152-179](../../../backend/app/Http/Controllers/ParentLinkController.php#L152-L179)). The
student sees a notice above their subjects, and answers in Settings
([ParentLinkController.php:235-255](../../../backend/app/Http/Controllers/ParentLinkController.php#L235-L255)).

## 4. Decisions and why

- **Only the student approves** ([ParentLinkController.php:21-25](../../../backend/app/Http/Controllers/ParentLinkController.php#L21-L25)).
  - Owner decision, 2026-12-23: the school's approval step and the administrator were removed
    (`spec/roles/parent.md` §2).
- **A code works once, for 48 hours, and is stored only as a hash** ([ParentLinkCode.php:53-65](../../../backend/app/Models/ParentLinkCode.php#L53-L65)).
  - A new one replaces it in the same row, so a student never has two.
- **After a decline, the same parent can only use a link code**
  ([ParentLinkController.php:166-176](../../../backend/app/Http/Controllers/ParentLinkController.php#L166-L176)). A declined request can't be removed either
  ([ParentLinkPolicy.php:30-35](../../../backend/app/Policies/ParentLinkPolicy.php#L30-L35)), or removing it would allow asking again.
- **A waiting request shows the student number the parent typed, not the student's name**
  ([ParentLinkResource.php:34-46](../../../backend/app/Http/Resources/ParentLinkResource.php#L34-L46)).
  - Why: the name shows only once the student agrees.
- **The parent's API answer is its own Resource**, not the student's with fields hidden
  ([ParentEnrolmentResource.php:22-57](../../../backend/app/Http/Resources/ParentEnrolmentResource.php#L22-L57)). A term's status is sent, its dates and reason
  aren't.
- **The weekly email says nothing about the grades**: no name, no subject, no score
  ([WeeklyScoresMail.php:11-35](../../../backend/app/Mail/WeeklyScoresMail.php#L11-L35)).
  - Why: those stay behind the sign-in.
- **The email is marked as sent before it is sent** ([WeeklyEmail.php:41-67](../../../backend/app/Support/WeeklyEmail.php#L41-L67)).
  - Why: two runs at once can't both send it. It is unmarked only if it surely didn't go out.
- **At most 50 emails a day** ([WeeklyEmail.php:29-30](../../../backend/app/Support/WeeklyEmail.php#L29-L30)).
  - Why: the codes and password links use the same email plan.

## 5. Likely questions

<details>
<summary><b>"How do you stop a stranger from seeing a student's grades?"</b></summary>

- The student must agree: by giving a code, or by pressing Allow
- Every read looks for an **approved** link, else 404
  ([StudentEnrolmentController.php:25-27](../../../backend/app/Http/Controllers/Parent/StudentEnrolmentController.php#L25-L27))
- Codes can't be guessed in practice: 8 random characters, 5 tries a minute, 48 hours
</details>

<details>
<summary><b>"What can a parent see?"</b></summary>

- Professors' classes, official scores, and official grades
- Not self-reported scores, custom tasks, targets, plans, or a term's dates and reasons
  ([ParentEnrolmentResource.php:32-56](../../../backend/app/Http/Resources/ParentEnrolmentResource.php#L32-L56))
</details>

<details>
<summary><b>"What does a parent see when the student removes the link?"</b></summary>

- The next read is a 404, and the screen says the student isn't available
  ([ParentStudent.jsx:49-61](../../../frontend/src/pages/parent/ParentStudent.jsx#L49-L61), [ParentStudent.jsx:86-89](../../../frontend/src/pages/parent/ParentStudent.jsx#L86-L89))
</details>

<details>
<summary><b>"Why does the code follow a # in the link?"</b></summary>

- Browsers don't send that part to a server, so no log has it ([parentLink.js:1-9](../../../frontend/src/lib/parentLink.js#L1-L9))
- Opening the page also takes it out of the address
</details>

<details>
<summary><b>"When does the weekly email go out?"</b></summary>

- Daily where Laravel's scheduler runs ([console.php:237-242](../../../backend/routes/console.php#L237-L242)); on Render's free plan, each
  time the server starts ([start.sh:36](../../../backend/docker/start.sh#L36))
- Only to parents who are due: 7 days since the last one, and an official score first entered since then
  and since the student agreed ([WeeklyEmail.php:72-117](../../../backend/app/Support/WeeklyEmail.php#L72-L117))
</details>

<details>
<summary><b>"How can 'Stop these emails' work without signing in?"</b></summary>

- The link holds the parent's id and a signature made with the app's key
  ([WeeklyEmail.php:145-169](../../../backend/app/Support/WeeklyEmail.php#L145-L169)), so nobody can make one for another parent
- The page asks once before it stops them: an email program that opens links by itself stops nothing
  ([StopEmails.jsx:1-3](../../../frontend/src/pages/StopEmails.jsx#L1-L3))
</details>

## 6. Security and QA notes

- **Roles on the routes**: asking is `role:parent`, allowing and declining `role:student`, the portal
  `role:parent` ([api.php:100-121](../../../backend/routes/api.php#L100-L121)).
- **Someone else's link is a 404**, so nothing shows that it exists
  ([ParentLinkPolicy.php:25-49](../../../backend/app/Policies/ParentLinkPolicy.php#L25-L49)).
- **Only its student answers, and only while it waits** (409 otherwise). The row is locked first, so two
  tabs can't both answer ([ParentLinkController.php:235-255](../../../backend/app/Http/Controllers/ParentLinkController.php#L235-L255)).
- **A deactivated student's grades are hidden** from their parents
  ([StudentEnrolmentController.php:27](../../../backend/app/Http/Controllers/Parent/StudentEnrolmentController.php#L27)).
- **Tests:** `ParentPortalTest.php` (no link, waiting, approved, removed, and what is left out),
  `ParentLinkRequestTest.php` (both ways), `ParentLinksTest.php` (allow, decline, remove),
  `WeeklyEmailTest.php` (who gets it, when, and what it never says).

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `pages/parent/ParentStudents.jsx`, `ParentStudent.jsx` | 5, 9 | all | Jun Mari Manla, 2026-12-02 |
| `features/parent/lib/portal.js`, `linkRequest.js` | 8, 5 | all | Jun Mari Manla, 2026-12-02 |
| `pages/parent/OpenParentLink.jsx`, `lib/parentLink.js` | 1 each | all | Jun Mari Manla, 2026-12-30 |
| `backend/.../ParentLinkController.php`, `ParentLinkCode.php` | 7, 4 | all | Jun Mari Manla, 2026-11-30 |
| `backend/.../Parent/StudentEnrolmentController.php` | 4 | 4 | Jun Mari Manla, 2026-12-02 |
| `backend/.../WeeklyEmail.php` | 2 | 2 | Jun Mari Manla, 2026-12-31 |

## 8. Self-check

- [ ] Draw the link's states and who moves it from one to the next.
- [ ] Say why a code links at once and guardian details don't.
- [ ] Explain how two parents with the same code can't both be linked.
- [ ] Say what a parent sees and what is hidden, and which file decides.
- [ ] Give the trace of a parent opening their child's subjects, with the 404 check.
- [ ] Say why the weekly email has no grade in it.

[↑ Back to the top](#parent-portal-featuresparent) · [Role guide: 2.3](../role-guide.md#23-lead-backend-developer)
