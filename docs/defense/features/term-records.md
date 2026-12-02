# Current term records (`features/term-records/`)

- Last checked against: `e4aa8de`
- Covers: `frontend/src/features/term-records/`, `frontend/src/components/DraftInput.jsx`, `frontend/src/services/enrolments.js`, `backend/app/Http/Controllers/ScoreController.php`, `backend/app/Http/Controllers/CustomTaskController.php`, `backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php`, `backend/app/Http/Requests/Enrolment/StoreCustomTaskRequest.php`, `backend/app/Support/ScoreText.php`
- Owner: see [README](../README.md#who-owns-what)

Everyone must know this chapter's trace: it is the main trace of the app, from a keystroke to
MySQL. The network half is in [architecture.md](../architecture.md) §3 and
[backend.md](../backend.md) §3.

## 1. What it does

- On Subject Detail, one section per deepest criterion of the subject's rule (AT, TLA, Exam, …),
  listing that term's tasks ([CurrentTermRecords.jsx:43-51](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L43-L51)).
- The student types **their own score** for a task. A task with an **official** score (the
  professor's) is locked.
- The student can **add a custom task** of their own (for example a quiz the professor hasn't
  posted yet). It counts in the expected grade only.
- Tasks under criteria the rule no longer has are counted and reported, not shown as normal rows
  ([CurrentTermRecords.jsx:83-86](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L83-L86)).

## 2. Where the code is

| File | Role |
| --- | --- |
| [CurrentTermRecords.jsx](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx) | The sections, score boxes, the add-task form, saving |
| [DraftInput.jsx](../../../frontend/src/components/DraftInput.jsx) | A box that keeps typing as a draft and reports it only on blur or Enter |
| [enrolments.js](../../../frontend/src/services/enrolments.js) | `saveScore`, `addCustomTask` |
| [grades.js](../../../frontend/src/lib/grades.js), [scores.js](../../../frontend/src/lib/scores.js) | `withStudentScore`, `updateTermTasks`; `validateScore` |
| [ScoreController.php](../../../backend/app/Http/Controllers/ScoreController.php), [UpdateScoreRequest.php](../../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php), [ScoreText.php](../../../backend/app/Support/ScoreText.php) | Saving the student's score |
| [CustomTaskController.php](../../../backend/app/Http/Controllers/CustomTaskController.php), [StoreCustomTaskRequest.php](../../../backend/app/Http/Requests/Enrolment/StoreCustomTaskRequest.php) | Adding a custom task |

Tests: [CurrentTermRecords.test.jsx](../../../frontend/src/features/term-records/components/CurrentTermRecords.test.jsx),
[scores.test.js](../../../frontend/src/lib/scores.test.js),
[ScoresTest.php](../../../backend/tests/Feature/Api/ScoresTest.php).

## 3. Trace: the student enters a score

```mermaid
flowchart TD
    K["Keystroke in a score box"] --> A{"acceptTyping: checkScore()"}
    A -- "official score, or not digits 0 to max" --> R["keystroke refused, message shown"]
    A -- ok --> D["DraftInput keeps it as a draft (no save, no recalculation)"]
    D --> B{"blur or Enter?"}
    B -- "Escape" --> X["draft thrown away"]
    B -- yes --> S["saveTaskScore(): show it at once (optimistic)"]
    S --> P["PUT /api/enrolments/{id}/scores/{task}"]
    P -- 200 --> OK["replace with the saved task; other screens read again"]
    P -- 422 --> BACK["back to the saved score, with the API's reason"]
    P -- "no connection" --> KEEP["keep the typed score, offer Try again"]
```

1. Each keystroke goes through `acceptTyping` → `checkScore`
   ([CurrentTermRecords.jsx:396-399](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L396-L399),
   [CurrentTermRecords.jsx:101-121](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L101-L121)):
   an official score is locked; otherwise [scores.js:11-17](../../../frontend/src/lib/scores.js#L11-L17)
   allows digits from 0 to the max, with no more digits than the max.
2. [DraftInput.jsx](../../../frontend/src/components/DraftInput.jsx) keeps the text as a draft and
   calls `onCommit` only on blur or Enter, so "8" on the way to "85" never recalculates the grade.
3. [CurrentTermRecords.jsx:126-149](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L126-L149)
   `saveTaskScore`: checks again, shows the score at once with `withStudentScore` (line 129), then
   awaits `saveScore` (line 133).
4. The API: [UpdateScoreRequest.php:21-51](../../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php#L21-L51)
   (the student's own enrolment, the task is theirs, digits 0 to max), then
   [ScoreController.php:25-40](../../../backend/app/Http/Controllers/ScoreController.php#L25-L40)
   (an official score can't be overwritten; the first time it was scored is kept).
5. On success the saved task replaces the shown one; on 422 the old score comes back with the
   API's reason; with no connection the typed score stays and "Try again" appears
   ([CurrentTermRecords.jsx:134-145](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L134-L145)).

**Adding a custom task**: [CurrentTermRecords.jsx:151-189](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L151-L189)
checks the name and a whole-number max above 0, then `POST /api/enrolments/{id}/tasks`
([CustomTaskController.php:16-31](../../../backend/app/Http/Controllers/CustomTaskController.php#L16-L31)).
The task belongs to this enrolment only (`enrolment_id` set), so no other student sees it.

## 4. Decisions and why

- **Save on blur or Enter, not on every keystroke** ([DraftInput.jsx](../../../frontend/src/components/DraftInput.jsx)).
  - Why: half-typed values would recalculate the grade and could fire the celebration too early;
    and one request per keystroke would hit the 60-a-minute limit.
- **Optimistic update** ([CurrentTermRecords.jsx:129](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L129)).
  - Why: the gauges move at once; the API's answer then confirms or undoes it.
- **Different handling for "the API said no" and "the API couldn't be reached"**
  ([CurrentTermRecords.jsx:138-145](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L138-L145)).
  - Why: a 422 means the value is wrong, so undo it; a lost connection means the value may be
    fine, so keep it for "Try again".
- **The same score rule on both sides** ([scores.js:3-10](../../../frontend/src/lib/scores.js#L3-L10),
  [ScoreText.php](../../../backend/app/Support/ScoreText.php)).
  - Why: the browser's check is for speed; the API's is the one that counts.
- **Official scores are locked on both sides** ([CurrentTermRecords.jsx:105-109](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L105-L109),
  [ScoreController.php:28-30](../../../backend/app/Http/Controllers/ScoreController.php#L28-L30)).
- **Scores are whole numbers** ([scores.js:11-17](../../../frontend/src/lib/scores.js#L11-L17)): the
  `scores` columns are integers.

## 5. Likely questions

<details>
<summary><b>"Walk me through what happens when I type 18 in a score box."</b></summary>

- Each keystroke is checked (`checkScore`): locked if official, digits 0 to max
- `DraftInput` holds it; on blur `saveTaskScore` shows it at once and calls `saveScore`
- `PUT /api/enrolments/{id}/scores/{task}` → middleware → `UpdateScoreRequest` → `ScoreController`
- The answer replaces the task; `notifyDataChanged` makes other screens read again
</details>

<details>
<summary><b>"Can a student change an official score by calling the API directly?"</b></summary>

- No. The request only accepts `studentReportedScore`; `official_score` isn't in it
- And if the task has an official score, the controller refuses with 422
  ([ScoreController.php:28-30](../../../backend/app/Http/Controllers/ScoreController.php#L28-L30))
</details>

<details>
<summary><b>"Can a student save a score on someone else's enrolment?"</b></summary>

- No: `authorize()` asks the policy, which answers 404 for anyone but its own student
  ([UpdateScoreRequest.php:21-31](../../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php#L21-L31))
- And the task must belong to that enrolment: a class task or its own custom task
</details>

<details>
<summary><b>"Why does a custom task not count in the official grade?"</b></summary>

- Only the professor's tasks are official; the engine skips custom tasks in official mode
  ([grades.js:35-42](../../../frontend/src/lib/grades.js#L35-L42))
</details>

<details>
<summary><b>"What is an optimistic update, and what if it fails?"</b></summary>

- Showing the change before the server confirms it
- On 422 we put the old value back; on a lost connection we keep the new one and offer "Try again"
</details>

## 6. Security and QA notes

- **The browser's checks can be skipped**; the API repeats every one (owner, digits, max, official lock).
- **Accessibility:** a wrong box points to its message with `aria-describedby`
  ([CurrentTermRecords.jsx:64-65](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L64-L65)).
- **Tests:** `CurrentTermRecords.test.jsx` (typing, locking, saving, 422, Try again),
  `ScoresTest.php` (own enrolment only, official lock, digits and max).

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `features/term-records/components/CurrentTermRecords.jsx` | 42 | 25 | Lian Dumangas, 2026-10-12 (Lian Dumangas 12, Jun Mari Manla 30) |
| `components/DraftInput.jsx` | 8 | 7 | Jun Mari Manla, 2026-10-25 |
| `backend/.../ScoreController.php`, `CustomTaskController.php` | 1 each | 1 each | Jun Mari Manla, 2026-11-30 |

`CurrentTermRecords.jsx` was started by Lian Dumangas: both authors should know its trace.

## 8. Self-check

- [ ] Give the score-entry trace from the keystroke to MySQL and back, without notes.
- [ ] Say why scores are saved on blur and not on every keystroke (two reasons).
- [ ] Explain the two different failures and what the box does for each.
- [ ] Say which file stops a student overwriting an official score, on each side.
- [ ] Explain what makes a task "custom", in the database and in the grade.
