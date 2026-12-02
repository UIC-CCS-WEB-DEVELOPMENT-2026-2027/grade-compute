# Target Grade Sandbox (`features/sandbox/`)

- Last checked against: `e4aa8de`
- Covers: `frontend/src/features/sandbox/`, `frontend/src/pages/student/TargetGradeSandboxPage.jsx`, `frontend/src/lib/sandbox.js`, `frontend/src/lib/targets.js`, `backend/app/Http/Controllers/TermPlanController.php`, `backend/app/Http/Requests/Enrolment/UpdateTermPlanRequest.php`
- Owner: see [README](../README.md#who-owns-what)

The solver's maths and a worked example are in [grade-maths.md](grade-maths.md) §3. This
chapter is the screen and how it saves.

## 1. What it does

- For one subject and term, answers **"What percentage do I need on each remaining task to reach
  my target?"** ([sandbox.js:3-4](../../../frontend/src/lib/sandbox.js#L3-L4)).
- One row per deepest criterion of the rule: how many **upcoming** tasks the student expects, and
  optionally the % they **expect** on that criterion.
- **Draft scores**: "what if" scores for tasks already added. They are used only here and never
  change the real self-reported score ([sandbox.js:25-27](../../../frontend/src/lib/sandbox.js#L25-L27)).
- Shows the required %, the best and worst possible grade, the gauges and a plan chart.
- Everything is private to the student; it is saved per term in the `term_plans` table.

## 2. Where the code is

| File | Role |
| --- | --- |
| [TargetGradeSandboxPage.jsx](../../../frontend/src/pages/student/TargetGradeSandboxPage.jsx) | The page: reads the enrolment, picks the term |
| [TargetGradeSandbox.jsx](../../../frontend/src/features/sandbox/components/TargetGradeSandbox.jsx) | The screen: target, rows, draft scores, gauges, chart |
| [useTermPlanSaver.js](../../../frontend/src/features/sandbox/hooks/useTermPlanSaver.js) | Collects changes and saves them together after a pause |
| [sandbox.js](../../../frontend/src/lib/sandbox.js), [targets.js](../../../frontend/src/lib/targets.js) | The solver, draft scores, where a target comes from |
| [TermPlanController.php](../../../backend/app/Http/Controllers/TermPlanController.php), [UpdateTermPlanRequest.php](../../../backend/app/Http/Requests/Enrolment/UpdateTermPlanRequest.php) | Saving one term's plan |

Tests: [TargetGradeSandbox.test.jsx](../../../frontend/src/features/sandbox/components/TargetGradeSandbox.test.jsx),
[sandbox.test.js](../../../frontend/src/lib/sandbox.test.js),
[targets.test.js](../../../frontend/src/lib/targets.test.js),
[ScoresTest.php](../../../backend/tests/Feature/Api/ScoresTest.php) (the term plan requests).

## 3. Trace: the student types a draft score

```mermaid
sequenceDiagram
    autonumber
    actor S as Student
    participant T as TargetGradeSandbox.jsx
    participant L as lib/sandbox.js
    participant Q as useTermPlanSaver.js
    participant A as Laravel
    S->>T: types 80 as a draft for TLA 1
    T->>T: validateScore (0 to max)
    T->>T: setDraftScore on the page's copy, so the plan updates at once
    T->>L: withDraftScores() then getSandboxPlan()
    L-->>T: status, required %, best, worst
    T->>Q: queue(term, draftScores)
    Note over Q: waits 600 ms after the last change, merging changes
    Q->>A: PATCH /api/enrolments/{id}/terms/prelim
    A->>A: merge the criteria and draft scores into the saved plan
    A-->>Q: 200 the plan
```

1. [TargetGradeSandbox.jsx:267-278](../../../frontend/src/features/sandbox/components/TargetGradeSandbox.jsx#L267-L278)
   `saveDraftScore`: checks the score, changes the page's copy, then queues the save.
2. [TargetGradeSandbox.jsx:226-241](../../../frontend/src/features/sandbox/components/TargetGradeSandbox.jsx#L226-L241):
   the plan is computed on a record with the drafts in place
   ([sandbox.js:257-286](../../../frontend/src/lib/sandbox.js#L257-L286)); the official grade uses the
   real record (line 231).
3. [useTermPlanSaver.js:71-79](../../../frontend/src/features/sandbox/hooks/useTermPlanSaver.js#L71-L79)
   merges the change into what is waiting and restarts a 600 ms timer;
   [useTermPlanSaver.js:40-69](../../../frontend/src/features/sandbox/hooks/useTermPlanSaver.js#L40-L69)
   sends one `PATCH` per term and keeps a failed batch for "Try again".
4. [TermPlanController.php:19-50](../../../backend/app/Http/Controllers/TermPlanController.php#L19-L50):
   only the fields sent change; criteria merge per leaf; a draft sent as `null` is removed.
5. Leaving the page sends what is still waiting
   ([useTermPlanSaver.js:81-87](../../../frontend/src/features/sandbox/hooks/useTermPlanSaver.js#L81-L87)).

## 4. Decisions and why

- **Wait 600 ms and send changes together** ([useTermPlanSaver.js:1-6](../../../frontend/src/features/sandbox/hooks/useTermPlanSaver.js#L1-L6)).
  - Why: the sandbox changes on every keystroke; one request each would pass 60 a minute.
- **Send only what changed, and let the API merge** ([TermPlanController.php:10-16](../../../backend/app/Http/Controllers/TermPlanController.php#L10-L16)).
  - Why: smaller requests, and two quick changes to different rows can't undo each other.
- **Draft scores live apart from real scores** (`term_plans.draft_scores`).
  - Why: "what if" must never change the grade the professor or a parent sees.
- **Rounded up to 2 decimals** ([sandbox.js:36-39](../../../frontend/src/lib/sandbox.js#L36-L39)).
  - Why: scoring exactly the shown value always reaches the target.
- **A criterion with no tasks starts with one upcoming task**
  ([sandbox.js:61-63](../../../frontend/src/lib/sandbox.js#L61-L63)).
  - Why: the term exam usually isn't posted yet, but it will count.

## 5. Likely questions

<details>
<summary><b>"How does the sandbox find the required score?"</b></summary>

- The term grade is a straight line in R, the one % every open task needs: A + B × R
- R = (target − A) / B; above 100 is impossible, 0 or below is already reached
- Worked through with the seed data in [grade-maths.md](grade-maths.md) §3
</details>

<details>
<summary><b>"Do draft scores change my grade?"</b></summary>

- No. `withDraftScores` makes a copy used only on this screen
  ([sandbox.js:257-262](../../../frontend/src/lib/sandbox.js#L257-L262)); the saved scores and the
  official grade never see them
</details>

<details>
<summary><b>"Why not save on every change?"</b></summary>

- The API allows 60 requests a minute; typing "85" in a few boxes would use many
- Changes are merged and sent once, 600 ms after the last one
</details>

<details>
<summary><b>"What if the save fails?"</b></summary>

- The screen keeps the change; "Saving…" becomes an error with "Try again"
- A failed batch is kept and sent again, unless the API said the values are wrong
  ([useTermPlanSaver.js:60-66](../../../frontend/src/features/sandbox/hooks/useTermPlanSaver.js#L60-L66))
</details>

## 6. Security and QA notes

- **Only the enrolment's own student** can save a plan (the `update` policy, through the Form Request).
- **The term is one of three** (`whereIn('term', Task::TERMS)`, [api.php:109-110](../../../backend/routes/api.php#L109-L110)).
- **Inputs are range-checked on both sides**: targets 0 to 100, upcoming 0 to 20, drafts 0 to max.
- **Tests:** `sandbox.test.js` covers every status and the settings; `TargetGradeSandbox.test.jsx`
  the screen and its saving.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `features/sandbox/components/TargetGradeSandbox.jsx` | 44 | 36 | Lian Dumangas, 2026-10-25 (then Jun Mari Manla, 41) |
| `pages/student/TargetGradeSandboxPage.jsx` | 27 | 19 | Lian Dumangas, 2026-10-25 (then Jun Mari Manla, 23) |
| `features/sandbox/hooks/useTermPlanSaver.js` | 1 | 1 | Jun Mari Manla, 2026-11-30 |
| `backend/.../TermPlanController.php` | 1 | 1 | Jun Mari Manla, 2026-11-30 |

## 8. Self-check

- [ ] Explain A + B × R and solve it for the seed record (answer: 90% on each remaining task).
- [ ] Say why draft scores can't change the official grade.
- [ ] Explain why saves wait 600 ms and are merged.
- [ ] Say what the API does with a draft score sent as `null`.
- [ ] Name the five statuses and when each happens.
