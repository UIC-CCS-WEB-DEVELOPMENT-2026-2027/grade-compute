# Student extras: Simple view, Recent Updates and Help

- Last checked against: `850689d8`
- Covers: `frontend/src/features/simple-view/`, `frontend/src/pages/student/simple/`, `frontend/src/lib/simpleView.js`, `frontend/src/app/StudentView.jsx`, `frontend/src/hooks/useSimpleView.js`, `frontend/src/hooks/useDisplayPreferences.js`, `frontend/src/features/updates/`, `frontend/src/services/updates.js`, `frontend/src/lib/courseGoal.js`, `frontend/src/features/help/`, `frontend/src/pages/Help.jsx`, `frontend/src/pages/SimpleHelp.jsx`, `frontend/src/features/changelog/`, `frontend/src/pages/Changelog.jsx`, `backend/app/Http/Controllers/UpdateController.php`, `backend/app/Support/StudentUpdates.php`
- Owner: see [README](../README.md#who-owns-what)

**Role guide:** [3.4 Frontend, final](../role-guide.md#34-lead-frontend-developer) ·
[3.2 PM, final](../role-guide.md#32-project-manager)

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Files](#2-where-the-code-is) · [3 Trace](#3-trace) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [6 Security and QA](#6-security-and-qa-notes) ·
[7 AI](#7-ai-provenance) · [8 Self-check](#8-self-check)

Three smaller parts of the app that sit on top of the grades. The Standard screens are in
[subjects.md](subjects.md), the sandbox and the course goal in [sandbox.md](sandbox.md), and the Privacy
Notice and consent in [auth.md](auth.md).

## 1. What it does

- **Simple view**: a second way to see the student's screens, with bigger text and one thing at a time.
  The student turns it on in Settings or when they register. The addresses are the same.
- **Recent Updates**: what happened in the student's classes in the last 14 days (new scores, changed
  scores, released, finalized or reopened grades, answered questions), on the Dashboard and under the
  header's bell.
- **Help**: each role's common questions, by topic or by search. Simple view has six short ones.
- **What's New** (`/changelog`): every version of the app in plain words, signed in or not.

## 2. Where the code is

| File | Role |
| --- | --- |
| [StudentView.jsx](../../../frontend/src/app/StudentView.jsx), [useSimpleView.js](../../../frontend/src/hooks/useSimpleView.js) | Draw the Standard or the Simple screen at one address |
| [useDisplayPreferences.js](../../../frontend/src/hooks/useDisplayPreferences.js) | The account's display choices, and this browser's copy |
| [simple/](../../../frontend/src/pages/student/simple/), [simple-view/](../../../frontend/src/features/simple-view/) | Simple view's pages, cards, forms and words |
| [simpleView.js](../../../frontend/src/lib/simpleView.js) | Which grade shows, the next step, My Goal's answer: pure functions |
| [updates/](../../../frontend/src/features/updates/), [updates.js](../../../frontend/src/services/updates.js) | The bell, the Dashboard's card, and their calls |
| [courseGoal.js](../../../frontend/src/lib/courseGoal.js) | The targets that follow the goal for a course |
| [UpdateController.php](../../../backend/app/Http/Controllers/UpdateController.php), [StudentUpdates.php](../../../backend/app/Support/StudentUpdates.php) | `GET /api/updates` and `POST /api/updates/seen` |
| [questions.js](../../../frontend/src/features/help/questions.js), [Help.jsx](../../../frontend/src/pages/Help.jsx), [SimpleHelp.jsx](../../../frontend/src/pages/SimpleHelp.jsx) | Help |
| [Changelog.jsx](../../../frontend/src/pages/Changelog.jsx), [releases.js](../../../frontend/src/features/changelog/releases.js) | What's New, and its versions |

Tests: [simpleView.test.js](../../../frontend/src/lib/simpleView.test.js), [StudentView.test.jsx](../../../frontend/src/app/StudentView.test.jsx), [useSimpleView.test.jsx](../../../frontend/src/hooks/useSimpleView.test.jsx),
[SimpleHome.test.jsx](../../../frontend/src/pages/student/simple/SimpleHome.test.jsx), [SimpleGoal.test.jsx](../../../frontend/src/pages/student/simple/SimpleGoal.test.jsx),
[courseGoal.test.js](../../../frontend/src/lib/courseGoal.test.js), [updateText.test.js](../../../frontend/src/features/updates/lib/updateText.test.js),
[questions.test.js](../../../frontend/src/features/help/questions.test.js), [Help.test.jsx](../../../frontend/src/pages/Help.test.jsx), [Changelog.test.jsx](../../../frontend/src/pages/Changelog.test.jsx),
[UpdatesTest.php](../../../backend/tests/Feature/Api/UpdatesTest.php).

## 3. Trace

**One address, two screens**

```mermaid
flowchart TD
    A["/student/dashboard"] --> G["RequireStudent: signed in as a student?"]
    G --> V{"StudentView: is Simple view on?"}
    V -->|no| S["StudentDashboard"]
    V -->|yes| H["SimpleHome"]
    S --> E["GET /api/enrolments"]
    H --> E
    E --> M["lib/grades.js: the same grades for both"]
```

1. The router gives each student address both screens
   ([App.jsx:172-213](../../../frontend/src/app/App.jsx#L172-L213)), and [StudentView.jsx:1-7](../../../frontend/src/app/StudentView.jsx#L1-L7) draws one. Each is its own chunk, so a
   student downloads only the one they use.
2. [useDisplayPreferences.js:146-150](../../../frontend/src/hooks/useDisplayPreferences.js#L146-L150) `isSimpleView` is true only for a student who chose it.
   While the session loads, this browser's copy decides, so a reload doesn't change view
   ([useDisplayPreferences.js:31-36](../../../frontend/src/hooks/useDisplayPreferences.js#L31-L36)).
3. [simpleView.js:35-55](../../../frontend/src/lib/simpleView.js#L35-L55) `getShownGrade` picks the one grade to show: the teacher's, or before
   the teacher's first score the one with the student's own scores. The numbers come from
   `lib/grades.js`.
4. [simpleView.js:128-149](../../../frontend/src/lib/simpleView.js#L128-L149) `getNextStep` picks the one thing to do next: add a subject, check a
   released grade, help a subject below passing, add a first score, or plan a goal. Standard's
   Dashboard uses the same function.

**The bell, and a term that becomes final**

```mermaid
sequenceDiagram
    autonumber
    participant B as UpdatesBell.jsx
    participant A as UpdateController
    participant U as StudentUpdates.php
    participant T as useTargetMoves.js
    participant P as TermPlanController
    B->>A: GET /api/updates
    A->>U: for(student)
    U-->>A: read from scores, score changes, status changes, questions
    A-->>B: the newest 30, and how many are unseen
    B->>T: a term became final?
    T->>T: getTargetMoves(): what the goal needs now
    T->>P: PATCH the target of each open term that follows the goal
    B->>A: POST /api/updates/seen, when the student opens the bell
```

- [StudentUpdates.php:34-54](../../../backend/app/Support/StudentUpdates.php#L34-L54) builds the list from records that already exist.
- [UpdatesBell.jsx:14-26](../../../frontend/src/features/updates/components/UpdatesBell.jsx#L14-L26) shows the dot, and counts them as seen when
  the bell opens.
- [useTargetMoves.js:11-27](../../../frontend/src/features/updates/hooks/useTargetMoves.js#L11-L27) sends each moved target once.

## 4. Decisions and why

- **Simple view changes what is shown, never how a grade is worked out** ([simpleView.js:1-4](../../../frontend/src/lib/simpleView.js#L1-L4)).
  - Why: the same record must have the same teacher's grade in both views.
- **The same addresses in both views** ([StudentView.jsx:1-2](../../../frontend/src/app/StudentView.jsx#L1-L2)).
  - A link opens in either view, and switching needs no other page.
- **The choice is saved on the account, with a copy in the browser**
  ([useDisplayPreferences.js:1-9](../../../frontend/src/hooks/useDisplayPreferences.js#L1-L9)).
  - Why: it follows the student to another device, and the first screen already draws right.
- **No grade before the teacher's first score** ([simpleView.js:27-33](../../../frontend/src/lib/simpleView.js#L27-L33)).
  - Why: a rule that counts empty tasks as zero would say a student needs help before anything was marked.
- **What is needed is rounded up, and the most they can get is rounded down**
  ([simpleView.js:162-166](../../../frontend/src/lib/simpleView.js#L162-L166)).
  - Why: scoring the number shown then always reaches the goal.
- **Updates are read from the records, not stored** ([StudentUpdates.php:17-22](../../../backend/app/Support/StudentUpdates.php#L17-L22)).
  - So they can't disagree with the scores, and there is no table of notices to clean up.
- **The browser moves the targets, not the API** ([useTargetMoves.js:1-4](../../../frontend/src/features/updates/hooks/useTargetMoves.js#L1-L4)).
  - Why: the API doesn't compute grades. It happens the next time the student opens the app.
- **A target the student typed is never changed without asking** ([courseGoal.js:74-78](../../../frontend/src/lib/courseGoal.js#L74-L78)).
- **Help's answers are data, not markup** ([questions.js:1-3](../../../frontend/src/features/help/questions.js#L1-L3)).

## 5. Likely questions

<details>
<summary><b>"Is Simple view a second app?"</b></summary>

- No: the same addresses, the same API calls and the same grade functions; only the screens differ
- [StudentView.jsx:5-7](../../../frontend/src/app/StudentView.jsx#L5-L7) is the whole switch
</details>

<details>
<summary><b>"Can the two views show different grades?"</b></summary>

- The teacher's grade is always the same
- The status can differ: Simple view's follows the grade it shows, and Standard's table follows the
  expected grade ([simpleView.js:103-116](../../../frontend/src/lib/simpleView.js#L103-L116))
</details>

<details>
<summary><b>"How does the bell know what is new?"</b></summary>

- The profile keeps when the student last opened it ([UpdateController.php:17-37](../../../backend/app/Http/Controllers/UpdateController.php#L17-L37))
- Updates after that time are unseen, on every device
</details>

<details>
<summary><b>"Why does the browser compute what a goal needs, and not the API?"</b></summary>

- Grade maths lives only in `lib/` ([grade-maths.md](grade-maths.md) §4); the API stores the target
- If the student doesn't open the app for 14 days, the target stays as it was
</details>

<details>
<summary><b>"Could a student read another student's updates?"</b></summary>

- No: the list starts from the signed-in student's own enrolments
  ([StudentUpdates.php:36-41](../../../backend/app/Support/StudentUpdates.php#L36-L41)), and the route takes no id
- A test checks other students, a class they left and their own subjects
</details>

## 6. Security and QA notes

- **Students only:** professors and parents get no updates; `UpdatesTest.php` checks both roles.
- **The list is limited** to 14 days and 30 updates ([StudentUpdates.php:25-27](../../../backend/app/Support/StudentUpdates.php#L25-L27)), and a test
  checks that the number of database queries doesn't grow with it.
- **Only known display choices are kept** from the browser's copy, so a changed `localStorage` value does
  nothing ([useDisplayPreferences.js:45-62](../../../frontend/src/hooks/useDisplayPreferences.js#L45-L62)).
- **If a moved target can't be saved,** it is tried again from the next page; the student sees no error.
- **Help must match the app:** its answers are checked by hand against the spec when a feature changes.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `lib/simpleView.js`, `pages/student/simple/SimpleSubjectDetail.jsx` | 8, 8 | all | Jun Mari Manla, 2026-12-24 |
| `SimpleGoal.jsx`, `SimpleHome.jsx`, `SimpleSubjects.jsx`, `StudentView.jsx` | 5, 4, 4, 1 | all | Jun Mari Manla, 2026-12-24 |
| `hooks/useDisplayPreferences.js` | 5 | all | Jun Mari Manla, 2026-12-01 |
| `backend/.../StudentUpdates.php`, `UpdateController.php` | 2, 1 | all | Jun Mari Manla, 2027-01-01 |
| `features/updates/components/UpdatesBell.jsx`, `useTargetMoves.js`, `goalUpdate.js` | 2, 1, 1 | all | Jun Mari Manla, 2027-01-01 |
| `features/help/questions.js`, `pages/Help.jsx` | 17, 2 | all | Jun Mari Manla, 2026-12-24 |
| `pages/Changelog.jsx` | 2 | all | Jun Mari Manla, 2026-12-03 |

Written with Claude Code (T-JM-93, T-JM-136, T-JM-139 to T-JM-142, T-1, T-2, T-JM-214).

## 8. Self-check

- [ ] Say what decides which of the two screens a student sees, also while the session loads.
- [ ] Explain why both views always have the same teacher's grade.
- [ ] Give the six next steps in order.
- [ ] Say where Recent Updates come from, and why nothing is stored for them.
- [ ] Explain what happens to a target when a term becomes final, and who computes it.

[↑ Back to the top](#student-extras-simple-view-recent-updates-and-help) · [Role guide: 3.4](../role-guide.md#34-lead-frontend-developer)
