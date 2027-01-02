# Target Grade Sandbox (`features/sandbox/`)

- Last checked against: `d0605587`
- Covers: `frontend/src/features/sandbox/`, `frontend/src/pages/student/TargetGradeSandboxPage.jsx`, `frontend/src/lib/sandbox.js`, `frontend/src/lib/targets.js`, `frontend/src/lib/courseGoal.js`, `frontend/src/lib/coursePlanText.js`, `backend/app/Http/Controllers/TermPlanController.php`, `backend/app/Http/Requests/Enrolment/UpdateTermPlanRequest.php`, `backend/app/Models/TermPlan.php`
- Owner: see [README](../README.md#who-owns-what)

**Role guide:** [1.4 Frontend, prelim](../role-guide.md#14-lead-frontend-developer) ·
[1.6 Demo script, prelim](../role-guide.md#16-demo-script)

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Files](#2-where-the-code-is) · [3 Trace](#3-trace-the-student-types-a-draft-score) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [6 Security and QA](#6-security-and-qa-notes) ·
[7 AI](#7-ai-provenance) · [8 Self-check](#8-self-check)

The solver's maths and a worked example are in [grade-maths.md](grade-maths.md) §3. This
chapter is the screen, the whole-course plan, and how they save.

## 1. What it does

- For one subject and term, answers **"What percentage do I need on each remaining task to reach
  my target?"** ([sandbox.js:3-4](../../../frontend/src/lib/sandbox.js#L3-L4)).
- One row per deepest criterion of the rule: how many **upcoming** tasks the student expects, and
  optionally the % they **expect** on that criterion.
- **Draft scores**: "what if" scores for tasks already added. They are used only here and never
  change the real self-reported score ([sandbox.js:25-27](../../../frontend/src/lib/sandbox.js#L25-L27)).
- **Whole course** (classes with more than one term): the final grade the student wants, and what
  each open term needs for it ([CoursePlan.jsx:1-3](../../../frontend/src/features/sandbox/components/CoursePlan.jsx#L1-L3)).
- A term's target can **follow the course goal**: when another term becomes final, it moves by
  itself ([courseGoal.js:1-6](../../../frontend/src/lib/courseGoal.js#L1-L6)).
- A **released** term has no sandbox: the page shows its official grade and a way to an open term
  ([ClosedTermSandbox.jsx:12-36](../../../frontend/src/features/sandbox/components/ClosedTermSandbox.jsx#L12-L36)).
- The plan is the student's own; it is saved per term in the `term_plans` table.

## 2. Where the code is

| File | Role |
| --- | --- |
| [TargetGradeSandboxPage.jsx](../../../frontend/src/pages/student/TargetGradeSandboxPage.jsx) | The page: reads the enrolment, picks the term, says when it is closed |
| [TargetGradeSandbox.jsx](../../../frontend/src/features/sandbox/components/TargetGradeSandbox.jsx) | The screen: target, gauges, chart, the steps |
| [SandboxResult.jsx](../../../frontend/src/features/sandbox/components/SandboxResult.jsx) | The answer, in words, for each status |
| [SandboxCriteriaTable.jsx](../../../frontend/src/features/sandbox/components/SandboxCriteriaTable.jsx), [DraftScores.jsx](../../../frontend/src/features/sandbox/components/DraftScores.jsx) | Step 2, what is left; step 3, draft scores |
| [CoursePlan.jsx](../../../frontend/src/features/sandbox/components/CoursePlan.jsx), [coursePlanText.js](../../../frontend/src/lib/coursePlanText.js) | The whole-course plan and its words |
| [useTermPlanSaver.js](../../../frontend/src/features/sandbox/hooks/useTermPlanSaver.js) | Collects changes and saves them together after a pause |
| [sandbox.js](../../../frontend/src/lib/sandbox.js), [targets.js](../../../frontend/src/lib/targets.js), [courseGoal.js](../../../frontend/src/lib/courseGoal.js) | The solver, where a target comes from, targets that follow the goal |
| [TermPlanController.php](../../../backend/app/Http/Controllers/TermPlanController.php), [UpdateTermPlanRequest.php](../../../backend/app/Http/Requests/Enrolment/UpdateTermPlanRequest.php) | Saving one term's plan |

Tests: [TargetGradeSandbox.test.jsx](../../../frontend/src/features/sandbox/components/TargetGradeSandbox.test.jsx),
[TargetGradeSandboxPage.test.jsx](../../../frontend/src/pages/student/TargetGradeSandboxPage.test.jsx), [sandbox.test.js](../../../frontend/src/lib/sandbox.test.js),
[targets.test.js](../../../frontend/src/lib/targets.test.js), [courseGoal.test.js](../../../frontend/src/lib/courseGoal.test.js), [coursePlanText.test.js](../../../frontend/src/lib/coursePlanText.test.js),
[ScoresTest.php](../../../backend/tests/Feature/Api/ScoresTest.php) (the term plan requests), [CourseGoalTest.php](../../../backend/tests/Feature/Api/CourseGoalTest.php).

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

1. [TargetGradeSandbox.jsx:162-174](../../../frontend/src/features/sandbox/components/TargetGradeSandbox.jsx#L162-L174) `saveDraftScore`: checks the
   score, changes the page's copy, then queues the save.
2. [TargetGradeSandbox.jsx:95-110](../../../frontend/src/features/sandbox/components/TargetGradeSandbox.jsx#L95-L110): the plan is computed on a record
   with the drafts in place ([sandbox.js:273-302](../../../frontend/src/lib/sandbox.js#L273-L302)); the official grade uses the real record
   (line 100).
3. [useTermPlanSaver.js:84-92](../../../frontend/src/features/sandbox/hooks/useTermPlanSaver.js#L84-L92) merges the change into what is waiting and
   restarts a 600 ms timer; `flush` ([useTermPlanSaver.js:49-82](../../../frontend/src/features/sandbox/hooks/useTermPlanSaver.js#L49-L82)) sends one
   `PATCH` per term and keeps what failed for "Try again".
4. [TermPlanController.php:28-71](../../../backend/app/Http/Controllers/TermPlanController.php#L28-L71): only the fields sent change; criteria merge
   per leaf; a draft sent as `null` is removed.
5. Leaving the page sends what is still waiting
   ([useTermPlanSaver.js:96-102](../../../frontend/src/features/sandbox/hooks/useTermPlanSaver.js#L96-L102)).

### The whole-course plan

```mermaid
flowchart TD
    A["Each term the class shows"] --> B{"Released, or nothing left to score?"}
    B -- yes --> C["done: its grade is fixed"]
    B -- no --> D["open: its lowest and highest possible grade"]
    C --> E["needed mean = the lowest mean that finishes at the goal"]
    D --> E
    E --> F{"Every term done?"}
    F -- yes --> G["complete: the final grade"]
    F -- no --> H{"Reached with every open term at its lowest?"}
    H -- yes --> I["reached"]
    H -- no --> J{"Missed with every open term at its highest?"}
    J -- yes --> K["impossible: show the best"]
    J -- no --> L["required: the same grade for each open term, and a term that can't reach it gives its best"]
```

- [sandbox.js:390-447](../../../frontend/src/lib/sandbox.js#L390-L447) `getCoursePlan`; the sharing is [sandbox.js:348-364](../../../frontend/src/lib/sandbox.js#L348-L364).
- With the seed record after the 45 on TLA 1 and a goal of 85: Prelim's best is 83.55, so it needs
  that, and Midterm and Finals need (3 × 85 − 83.55) / 2 = 85.725, shown as **85.73%**.

## 4. Decisions and why

- **Wait 600 ms and send changes together** ([useTermPlanSaver.js:1-7](../../../frontend/src/features/sandbox/hooks/useTermPlanSaver.js#L1-L7)).
  - Why: the sandbox changes on every keystroke, and the API allows 60 requests a minute.
- **Send only what changed, and let the API merge** ([TermPlanController.php:11-18](../../../backend/app/Http/Controllers/TermPlanController.php#L11-L18)).
- **The page starts from a snapshot**, not a live read
  ([TargetGradeSandboxPage.jsx:47-54](../../../frontend/src/pages/student/TargetGradeSandboxPage.jsx#L47-L54)).
  - Why: a read landing while the student types would put older values back on screen.
- **Draft scores live apart from real scores** ([sandbox.js:25-27](../../../frontend/src/lib/sandbox.js#L25-L27)).
- **Rounded up to 2 decimals** ([sandbox.js:44-47](../../../frontend/src/lib/sandbox.js#L44-L47)).
  - Why: scoring exactly the shown value always reaches the target.
- **A criterion with no tasks starts with one upcoming task** ([sandbox.js:73-78](../../../frontend/src/lib/sandbox.js#L73-L78)).
  - Why: so it counts toward the plan (for example, the term exam).
- **Empty tasks stay "to come" in the plan**, even when the rule counts them as zero
  ([sandbox.js:81-84](../../../frontend/src/lib/sandbox.js#L81-L84)).
- **A target the student typed never moves by itself**; the app asks first
  ([courseGoal.js:88-103](../../../frontend/src/lib/courseGoal.js#L88-L103), [coursePlanText.js:48-71](../../../frontend/src/lib/coursePlanText.js#L48-L71)).
- **A move that comes too late changes nothing** ([TermPlanController.php:73-87](../../../backend/app/Http/Controllers/TermPlanController.php#L73-L87)).
  - Why: the student may have typed a target since, or another tab moved it first.

## 5. Likely questions

<details>
<summary><b>"How does the sandbox find the required score?"</b></summary>

- The term grade is a straight line in R, the one % every open task needs: A + B × R
- R = (target − A) / B; above 100 is impossible, 0 or below is already reached
- Worked through with the seed data in [grade-maths.md](grade-maths.md) §3
</details>

<details>
<summary><b>"Do draft scores change my grade?"</b></summary>

- No. `withDraftScores` makes a copy used only on this screen ([sandbox.js:273-278](../../../frontend/src/lib/sandbox.js#L273-L278))
- The saved scores and the official grade never see them
</details>

<details>
<summary><b>"Why not save on every change?"</b></summary>

- The API allows 60 requests a minute ([useTermPlanSaver.js:1-7](../../../frontend/src/features/sandbox/hooks/useTermPlanSaver.js#L1-L7))
- Changes are merged and sent once, 600 ms after the last one
</details>

<details>
<summary><b>"What if the save fails?"</b></summary>

- The screen keeps the change; "Saving…" becomes an error with "Try again"
- What failed is kept and sent again, unless the API said no
  ([useTermPlanSaver.js:71-79](../../../frontend/src/features/sandbox/hooks/useTermPlanSaver.js#L71-L79))
- After a 403 the page reads the subject again, because it has closed
</details>

<details>
<summary><b>"What does 'follows the goal' mean?"</b></summary>

- "Use as my Finals target" in a professor's class saves the goal and marks that target
  ([TargetGradeSandbox.jsx:150-160](../../../frontend/src/features/sandbox/components/TargetGradeSandbox.jsx#L150-L160))
- When another term becomes final, the plan is worked out again and the target moves
  ([courseGoal.js:114-120](../../../frontend/src/lib/courseGoal.js#L114-L120))
- Typing a target stops it ([sandbox.js:243-248](../../../frontend/src/lib/sandbox.js#L243-L248))
</details>

## 6. Security and QA notes

- **Only the enrolment's own student** can save a plan, and only while the term is open
  ([UpdateTermPlanRequest.php:35-41](../../../backend/app/Http/Requests/Enrolment/UpdateTermPlanRequest.php#L35-L41)).
- **The term is one of three** ([api.php:154-156](../../../backend/routes/api.php#L154-L156)).
- **Inputs are range-checked on both sides**: targets 0 to 100, upcoming 0 to 20, drafts 0 to max and
  only for this subject's tasks ([UpdateTermPlanRequest.php:57-76](../../../backend/app/Http/Requests/Enrolment/UpdateTermPlanRequest.php#L57-L76),
  [UpdateTermPlanRequest.php:106-128](../../../backend/app/Http/Requests/Enrolment/UpdateTermPlanRequest.php#L106-L128)).
- **Tests:** `sandbox.test.js` covers the statuses and the settings; `TargetGradeSandbox.test.jsx`
  the screen, its saving and the whole-course plan; `courseGoal.test.js` the targets that move.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `features/sandbox/components/TargetGradeSandbox.jsx` | 50 | 42 | Lian Dumangas, 2026-10-25 (Lian Dumangas 3, Jun Mari Manla 47) |
| `pages/student/TargetGradeSandboxPage.jsx` | 34 | 26 | Lian Dumangas, 2026-10-25 (Lian Dumangas 4, Jun Mari Manla 30) |
| `features/sandbox/hooks/useTermPlanSaver.js` | 3 | 3 | Jun Mari Manla, 2026-11-30 |
| `SandboxResult.jsx`, `DraftScores.jsx` | 2, 3 | all | Jun Mari Manla, 2026-12-24 |
| `CoursePlan.jsx`, `ClosedTermSandbox.jsx`, `lib/courseGoal.js`, `lib/coursePlanText.js` | 4, 2, 2, 6 | all | Jun Mari Manla, 2026-12-31 and 2027-01-01 |
| `backend/.../TermPlanController.php`, `UpdateTermPlanRequest.php` | 5 each | all | Jun Mari Manla, 2026-11-30 |

## 8. Self-check

- [ ] Explain A + B × R and solve it for the seed record (answer: 90% on each remaining task).
- [ ] Say why draft scores can't change the official grade.
- [ ] Explain why saves wait 600 ms and are merged.
- [ ] Say what the API does with a draft score sent as `null`.
- [ ] Work out what Midterm and Finals need for an 85 when Prelim can reach at most 83.55.
- [ ] Say when a target moves by itself, and what stops it.

[↑ Back to the top](#target-grade-sandbox-featuressandbox) · [Role guide: 1.4](../role-guide.md#14-lead-frontend-developer)
