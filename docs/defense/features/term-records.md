# Current term records (`features/term-records/`)

- Last checked against: `850689d8`
- Covers: `frontend/src/features/term-records/`, `frontend/src/components/DraftInput.jsx`, `frontend/src/lib/questions.js`, `frontend/src/services/questions.js`, `backend/app/Http/Controllers/ScoreController.php`, `backend/app/Http/Controllers/CustomTaskController.php`, `backend/app/Http/Controllers/ScoreQuestionController.php`, `backend/app/Http/Controllers/ScoreQuestionFileController.php`, `backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php`, `backend/app/Http/Requests/Enrolment/StoreCustomTaskRequest.php`, `backend/app/Http/Requests/Enrolment/StoreScoreQuestionRequest.php`, `backend/app/Policies/ScoreQuestionPolicy.php`, `backend/app/Policies/ScoreQuestionFilePolicy.php`, `backend/app/Support/StudentEdits.php`, `backend/app/Support/EvidenceFile.php`, `backend/app/Support/ScoreText.php`
- Owner: see [README](../README.md#who-owns-what)

**Role guide:** [1.4 Frontend, prelim](../role-guide.md#14-lead-frontend-developer) ·
[1.3 Backend, prelim](../role-guide.md#13-lead-backend-developer) ·
[1.5 Testing, prelim](../role-guide.md#15-lead-test-developer)

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Files](#2-where-the-code-is) · [3 Trace](#3-trace-the-student-enters-a-score) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [6 Security and QA](#6-security-and-qa-notes) ·
[7 AI](#7-ai-provenance) · [8 Self-check](#8-self-check)

Everyone must know this chapter's trace: it is the main trace of the app, from a keystroke to
MySQL. The network half is in [architecture.md](../architecture.md) §3 and
[backend.md](../backend.md) §3.

## 1. What it does

- On Subject Detail, one section per deepest criterion of the subject's rule (AT, TLA, Exam, …),
  listing that term's tasks ([CurrentTermRecords.jsx:52-64](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L52-L64)).
- The student types **their own score** for a task. A task with an **official** score (the
  professor's) is locked.
- The student can **add a custom task** of their own, with their score if they have it. It counts
  in the expected grade only.
- Once the term is **released**, its tasks are in two groups: "Official grade" and "Not in the
  official grade" ([CurrentTermRecords.jsx:373-393](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L373-L393)).
- In a professor's class, the student can **ask about a score** (F28), with up to three photos or
  PDFs, until that term's grades are final.
- Tasks under criteria the rule no longer has are counted and reported, not shown as normal rows
  ([CurrentTermRecords.jsx:116-119](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L116-L119)).

## 2. Where the code is

| File | Role |
| --- | --- |
| [CurrentTermRecords.jsx](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx) | The card: sections, groups, messages, the breakdown |
| [TermTaskRow.jsx](../../../frontend/src/features/term-records/components/TermTaskRow.jsx) | One task: whose score it is, the score or the box, the More menu |
| [AddTaskForm.jsx](../../../frontend/src/features/term-records/components/AddTaskForm.jsx) | Add a custom task, and another |
| [useScoreSaver.js](../../../frontend/src/features/term-records/hooks/useScoreSaver.js) | Checking and saving a score; also used by Simple view |
| [DraftInput.jsx](../../../frontend/src/components/DraftInput.jsx) | A box that keeps typing as a draft and reports it only on blur or Enter |
| [AskAboutScoreDialog.jsx](../../../frontend/src/features/term-records/components/AskAboutScoreDialog.jsx), [QuestionDialog.jsx](../../../frontend/src/features/term-records/components/QuestionDialog.jsx), [shrinkEvidence.js](../../../frontend/src/features/term-records/lib/shrinkEvidence.js) | Ask about a score; what was sent and the reply; making a photo smaller |
| [enrolments.js](../../../frontend/src/services/enrolments.js), [questions.js](../../../frontend/src/services/questions.js) | `saveScore`, `addCustomTask`; `askAboutScore`, `fetchMyQuestions` |
| [ScoreController.php](../../../backend/app/Http/Controllers/ScoreController.php), [UpdateScoreRequest.php](../../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php), [ScoreText.php](../../../backend/app/Support/ScoreText.php) | Saving the student's score |
| [CustomTaskController.php](../../../backend/app/Http/Controllers/CustomTaskController.php), [StoreCustomTaskRequest.php](../../../backend/app/Http/Requests/Enrolment/StoreCustomTaskRequest.php) | Adding a custom task |
| [StudentEdits.php](../../../backend/app/Support/StudentEdits.php) | Whether the student can still change the subject or the term |
| [ScoreQuestionController.php](../../../backend/app/Http/Controllers/ScoreQuestionController.php), [EvidenceFile.php](../../../backend/app/Support/EvidenceFile.php) | Sending a question; checking its files |

Tests: [CurrentTermRecords.test.jsx](../../../frontend/src/features/term-records/components/CurrentTermRecords.test.jsx),
[ScoreQuestions.test.jsx](../../../frontend/src/features/term-records/components/ScoreQuestions.test.jsx),
[shrinkEvidence.test.js](../../../frontend/src/features/term-records/lib/shrinkEvidence.test.js), [scores.test.js](../../../frontend/src/lib/scores.test.js),
[ScoresTest.php](../../../backend/tests/Feature/Api/ScoresTest.php), [ScoreQuestionsTest.php](../../../backend/tests/Feature/Api/ScoreQuestionsTest.php), [PastSemesterTest.php](../../../backend/tests/Feature/Api/PastSemesterTest.php),
[TwoTabsTest.php](../../../backend/tests/Feature/Api/TwoTabsTest.php).

## 3. Trace: the student enters a score

```mermaid
flowchart TD
    K["Keystroke in a score box"] --> A{"checkScore(): allowed?"}
    A -- "no: official score, or not digits 0 to max" --> R["the text stays to be corrected, with a message. It is never saved"]
    A -- yes --> D["DraftInput keeps it as a draft (no save, no recalculation)"]
    D --> B{"blur or Enter?"}
    B -- "Escape" --> X["draft thrown away"]
    B -- yes --> S["saveTaskScore(): show it at once (optimistic)"]
    S --> P["PUT /api/enrolments/{id}/scores/{task}"]
    P -- 200 --> OK["replace with the saved task, and other screens read again"]
    P -- "422 or 403" --> BACK["back to the saved score, with the API's reason"]
    P -- "no connection" --> KEEP["keep the typed score, offer Try again"]
```

1. Each keystroke goes to `checkScore` ([useScoreSaver.js:54-80](../../../frontend/src/features/term-records/hooks/useScoreSaver.js#L54-L80)):
   an official score is locked; otherwise [scores.js:12-18](../../../frontend/src/lib/scores.js#L12-L18) allows digits from 0 to the
   max, with no more digits than the max.
2. [DraftInput.jsx:20-39](../../../frontend/src/components/DraftInput.jsx#L20-L39) keeps the text as a draft and calls `onCommit` only on
   blur or Enter, and only when the text is allowed.
3. `saveTaskScore` ([useScoreSaver.js:82-135](../../../frontend/src/features/term-records/hooks/useScoreSaver.js#L82-L135)) checks again, shows
   the score at once with `withStudentScore`, then awaits `saveScore`
   ([enrolments.js:100-108](../../../frontend/src/services/enrolments.js#L100-L108)).
4. The request ([UpdateScoreRequest.php:22-53](../../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php#L22-L53)): the student's own
   enrolment, one of its tasks, the term still open, digits 0 to max.
5. The controller ([ScoreController.php:27-49](../../../backend/app/Http/Controllers/ScoreController.php#L27-L49)), in one transaction that holds
   the class ([StudentEdits.php:55-70](../../../backend/app/Support/StudentEdits.php#L55-L70)): reads the task again, refuses a task with an
   official score, checks the max again, and keeps the first time it was scored.
6. On success the saved task replaces the shown one. On 422 or 403 the saved score comes back with
   the API's reason. With no connection the typed score stays and "Try again" appears
   ([useScoreSaver.js:106-134](../../../frontend/src/features/term-records/hooks/useScoreSaver.js#L106-L134)).

**Adding a custom task**: [AddTaskForm.jsx:77-120](../../../frontend/src/features/term-records/components/AddTaskForm.jsx#L77-L120) checks the
name, a whole-number max above 0 and the score, then `POST /api/enrolments/{id}/tasks`
([CustomTaskController.php:17-32](../../../backend/app/Http/Controllers/CustomTaskController.php#L17-L32)). The task belongs to this enrolment only,
so no other student sees it. Its score is saved after it, as above.

**Asking about a score** (F28): [AskAboutScoreDialog.jsx:97-113](../../../frontend/src/features/term-records/components/AskAboutScoreDialog.jsx#L97-L113)
sends the details, the student's score if they want, and the files. The API
([ScoreQuestionController.php:35-77](../../../backend/app/Http/Controllers/ScoreQuestionController.php#L35-L77)) saves the question with its files or
neither. The professor's side is in [professor.md](professor.md).

## 4. Decisions and why

- **Save on blur or Enter, not on every keystroke** ([DraftInput.jsx:1-9](../../../frontend/src/components/DraftInput.jsx#L1-L9)).
  - Why: half-typed values like "8" on the way to "85" would recalculate the grade and could fire
    the celebration.
- **A text that isn't allowed saves nothing, not even what was typed before it**
  ([DraftInput.jsx:7-9](../../../frontend/src/components/DraftInput.jsx#L7-L9)).
  - Why: otherwise a "25" out of 20 would save the 2.
- **Optimistic update** ([useScoreSaver.js:92-107](../../../frontend/src/features/term-records/hooks/useScoreSaver.js#L92-L107)).
  - Why: the grade follows at once; the API's answer then confirms or undoes it.
- **Different handling for "the API said no" and "the API couldn't be reached"**
  ([useScoreSaver.js:4-7](../../../frontend/src/features/term-records/hooks/useScoreSaver.js#L4-L7)).
  - A refused score goes back to the saved one. One that couldn't be sent is kept until it is saved,
    whatever the student types or opens meanwhile.
- **Only the latest save of a score decides what shows**
  ([useScoreSaver.js:92-111](../../../frontend/src/features/term-records/hooks/useScoreSaver.js#L92-L111)).
  - Why: a newer score for the same task makes an older answer old.
- **The same score rule on both sides** ([scores.js:4-11](../../../frontend/src/lib/scores.js#L4-L11), [ScoreText.php:5-10](../../../backend/app/Support/ScoreText.php#L5-L10)).
- **The term can close while the page is open**, so the API checks it inside the transaction
  ([StudentEdits.php:55-70](../../../backend/app/Support/StudentEdits.php#L55-L70)): two tabs, or the student and the professor, can't change
  the same score at once.
- **A class closes to its student when its grades are finalized or its semester has passed; the
  student's own subject never closes** ([StudentEdits.php:10-15](../../../backend/app/Support/StudentEdits.php#L10-L15)).
- **One open question per task** ([ScoreQuestionController.php:46-48](../../../backend/app/Http/Controllers/ScoreQuestionController.php#L46-L48)).
- **A photo is drawn again before it is sent** ([shrinkEvidence.js:1-7](../../../frontend/src/features/term-records/lib/shrinkEvidence.js#L1-L7)).
  - Why: it gets smaller, and what the camera stored with it, such as where it was taken, is left out.

## 5. Likely questions

<details>
<summary><b>"Walk me through what happens when I type 18 in a score box."</b></summary>

- Each keystroke is checked (`checkScore`): locked if official, digits 0 to max
- `DraftInput` holds it; on blur `saveTaskScore` shows it at once and calls `saveScore`
- `PUT /api/enrolments/{id}/scores/{task}` → middleware → `UpdateScoreRequest` → `ScoreController`
- The answer replaces the task; `notifyDataChanged` makes the subject and the lists read again
</details>

<details>
<summary><b>"Can a student change an official score by calling the API directly?"</b></summary>

- No. The request only accepts `studentReportedScore`
  ([UpdateScoreRequest.php:38-53](../../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php#L38-L53))
- If the task has an official score, the controller refuses with 422
  ([ScoreController.php:33-35](../../../backend/app/Http/Controllers/ScoreController.php#L33-L35))
</details>

<details>
<summary><b>"Can a student save a score on someone else's enrolment?"</b></summary>

- No: `authorize()` asks the policy, which answers 404 for anyone but its own student
  ([UpdateScoreRequest.php:22-33](../../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php#L22-L33))
- The task must belong to that enrolment: a class task or its own custom task
</details>

<details>
<summary><b>"What if the professor finalizes the grades while the student is typing?"</b></summary>

- The save runs in a transaction that locks the class row and checks the term again
  ([StudentEdits.php:61-70](../../../backend/app/Support/StudentEdits.php#L61-L70))
- The API answers 403 with the reason; the box goes back, and the page reads the subject again
  ([useScoreSaver.js:118-126](../../../frontend/src/features/term-records/hooks/useScoreSaver.js#L118-L126))
</details>

<details>
<summary><b>"What happens when the professor lowers a task's maximum below my score?"</b></summary>

- The score stays in its box with a message, and counts nowhere until it is changed
  ([scores.js:20-37](../../../frontend/src/lib/scores.js#L20-L37), [TermTaskRow.jsx:144-146](../../../frontend/src/features/term-records/components/TermTaskRow.jsx#L144-L146))
</details>

<details>
<summary><b>"Who can see a question and its photos?"</b></summary>

- The student who asked and the class's professor. Nobody else may know it exists, linked parents
  included ([ScoreQuestionPolicy.php:10-41](../../../backend/app/Policies/ScoreQuestionPolicy.php#L10-L41))
- The API checks a file from its bytes, not its name: JPG, PNG or PDF, up to 1 MB, photos up to 4096
  pixels a side ([EvidenceFile.php:38-66](../../../backend/app/Support/EvidenceFile.php#L38-L66))
</details>

<details>
<summary><b>"What is an optimistic update, and what if it fails?"</b></summary>

- Showing the change before the server confirms it
- On 422 or 403 we put the old value back; on a lost connection we keep the new one and offer
  "Try again"
</details>

## 6. Security and QA notes

- **The browser's checks can be skipped**; the API repeats every one (owner, digits, max, official
  lock, closed term).
- **Files can't pass for another kind**: the real type decides the ending of the saved name
  ([EvidenceFile.php:68-84](../../../backend/app/Support/EvidenceFile.php#L68-L84)). One student's files take at most 20 MB together
  ([ScoreQuestionController.php:60-63](../../../backend/app/Http/Controllers/ScoreQuestionController.php#L60-L63)), and questions are limited to 10 a
  minute ([AppServiceProvider.php:141-142](../../../backend/app/Providers/AppServiceProvider.php#L141-L142)).
- **Accessibility:** a wrong box points to its message with `aria-describedby`
  ([TermTaskRow.jsx:213-215](../../../frontend/src/features/term-records/components/TermTaskRow.jsx#L213-L215)).
- **Tests:** `CurrentTermRecords.test.jsx` (typing, locking, saving, the API's reason, Try again,
  the two groups), `ScoresTest.php` (own enrolment only, official lock, digits and max),
  `ScoreQuestionsTest.php` (who can read, files, closed terms, 10 a minute).

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `features/term-records/components/CurrentTermRecords.jsx` | 55 | 38 | Lian Dumangas, 2026-10-12 (Lian Dumangas 12, Jun Mari Manla 43) |
| `components/DraftInput.jsx` | 9 | 8 | Jun Mari Manla, 2026-10-25 |
| `TermTaskRow.jsx`, `AddTaskForm.jsx`, `hooks/useScoreSaver.js` | 6, 3, 3 | all | Jun Mari Manla, 2026-12-23 and 2026-12-24 |
| `AskAboutScoreDialog.jsx`, `QuestionDialog.jsx`, `lib/shrinkEvidence.js` | 3, 2, 1 | all | Jun Mari Manla, 2026-12-24 |
| `backend/.../ScoreController.php`, `CustomTaskController.php` | 3 each | all | Jun Mari Manla, 2026-11-30 |
| `backend/.../ScoreQuestionController.php`, `EvidenceFile.php`, `StudentEdits.php` | 4, 2, 4 | all | Jun Mari Manla, 2026-12-23 and 2026-12-24 |

`CurrentTermRecords.jsx` was started by Lian Dumangas: both authors should know its trace.

## 8. Self-check

- [ ] Give the score-entry trace from the keystroke to MySQL and back, without notes.
- [ ] Say why scores are saved on blur and not on every keystroke.
- [ ] Explain the two different failures and what the box does for each.
- [ ] Say which file stops a student overwriting an official score, on each side.
- [ ] Say when a professor's class closes to its student.
- [ ] Explain what makes a task "custom", in the database and in the grade.
- [ ] Say who can read a question's photo, and how the API knows it is a photo.

[↑ Back to the top](#current-term-records-featuresterm-records) · [Role guide: 1.4](../role-guide.md#14-lead-frontend-developer)
