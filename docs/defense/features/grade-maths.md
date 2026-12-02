# Grade maths (`frontend/src/lib/`)

- Last checked against: `e4aa8de`
- Covers: `frontend/src/lib/grades.js`, `frontend/src/lib/ruleSettings.js`, `frontend/src/lib/rules.js`, `frontend/src/lib/sandbox.js`, `frontend/src/lib/history.js`, `frontend/src/lib/targets.js`, `frontend/src/lib/scores.js`, `frontend/src/lib/number.js`, `frontend/src/lib/format.js`, `frontend/src/lib/terms.js`, `frontend/src/lib/celebration.js`, `frontend/src/lib/subjects.js`, `frontend/src/lib/attendance.js`, `backend/app/Support/RuleMath.php`, `backend/app/Support/RuleSettings.php`, `backend/app/Support/ScoreText.php`
- Owner: see [README](../README.md#who-owns-what)

Everyone needs this chapter: every screen shows a number that comes from here.

## 1. What it does

- Turns a grading rule plus a student's tasks into grades: official, expected, per term and final.
- Applies a rule's **settings** (T-JM-63): a linear base or a conversion table, component totals,
  empty tasks as zero, rounding, the passing grade, another grade scale, status words.
- Edits grading rules safely: percentages always add up to exactly 100%.
- Solves "what do I need on the remaining tasks?" for the sandbox.
- Builds the grade-history chart points, and the attendance summary.
- All of it is **pure functions**: no React, no storage, no network
  ([rules.js:3-5](../../../frontend/src/lib/rules.js#L3-L5), [sandbox.js:1](../../../frontend/src/lib/sandbox.js#L1)).
- The API checks the same rules again before storing anything
  ([RuleMath.php:5-11](../../../backend/app/Support/RuleMath.php#L5-L11),
  [ScoreText.php](../../../backend/app/Support/ScoreText.php)).

```mermaid
flowchart LR
    A["Each task: pick a score (3-state rule)"] --> B["task % = score / max × 100 (lifted by a linear base)"]
    B --> C["criterion = mean of its task % (or Σ score / Σ max)"]
    C --> D["term = weighted mean over the criteria that have a grade (renormalised)"]
    D --> E["rule settings: conversion table, rounding"]
    E --> F["final = mean of the terms that have a grade, rounded"]
```

## 2. Where the code is

| File | What is in it |
| --- | --- |
| [grades.js](../../../frontend/src/lib/grades.js) | The grading engine: the 3-state score pick, term grade, final grade, the class record's per-task and per-criterion grades |
| [ruleSettings.js](../../../frontend/src/lib/ruleSettings.js) | A rule's settings, their defaults, conversion, rounding, status, validation |
| [rules.js](../../../frontend/src/lib/rules.js) | Rule trees: share units, editing, effective shares, saving, impact counts |
| [sandbox.js](../../../frontend/src/lib/sandbox.js) | The Target Grade Sandbox solver, draft scores |
| [history.js](../../../frontend/src/lib/history.js) | Grade-history points and chart axes ([history.md](history.md)) |
| [targets.js](../../../frontend/src/lib/targets.js) | Where a target grade comes from |
| [subjects.js](../../../frontend/src/lib/subjects.js) | Enrolled-subject rows (grades, status, scale), link-change lines, verification rows |
| [attendance.js](../../../frontend/src/lib/attendance.js) | Absences and the Active, Consult, Drop status ([professor.md](professor.md)) |
| [scores.js](../../../frontend/src/lib/scores.js) | Checking a typed score against its max |
| [number.js](../../../frontend/src/lib/number.js), [format.js](../../../frontend/src/lib/format.js), [terms.js](../../../frontend/src/lib/terms.js), [celebration.js](../../../frontend/src/lib/celebration.js) | Small helpers: `toNumber`, display format, the terms and grading periods, when to celebrate |
| Back end: [RuleMath.php](../../../backend/app/Support/RuleMath.php), [RuleSettings.php](../../../backend/app/Support/RuleSettings.php), [ScoreText.php](../../../backend/app/Support/ScoreText.php) | The same checks in PHP, so the API refuses what the editor wouldn't make |

Tests sit next to each file in [lib/](../../../frontend/src/lib/) (`grades.test.js`,
`gradesSettings.test.js`, `ruleSettings.test.js`, `rules.test.js`, `sandbox.test.js`, …), and
[RuleMathTest.php](../../../backend/tests/Unit/RuleMathTest.php) on the back end.

### The data the maths reads

- A rule has a `criteria` tree (weights are fractions of the parent) and a flat
  `effectiveMultipliers` map keyed by each deepest criterion's id
  ([grades.js:1-7](../../../frontend/src/lib/grades.js#L1-L7), [rules.js:16-21](../../../frontend/src/lib/rules.js#L16-L21)).
- An enrolment, as the API sends it, has `grades.{term}.{criterionId}`: the task list, each task
  with `officialScore` and `studentReportedScore`
  ([EnrolmentResource.php:88-126](../../../backend/app/Http/Resources/EnrolmentResource.php#L88-L126)).
- The seed rule "Standard IT Rule (70/30)": Classwork 70% (AT 70%, TLA 30%), Exam 30%, so
  `AT 0.49, TLA 0.21, Exam 0.3` ([ComputationRuleSeeder.php:22-40](../../../backend/database/seeders/ComputationRuleSeeder.php#L22-L40)).

## 3. Trace: how one grade is computed (worked example)

The seed student (`ysa@student.edu`) in IT101 (BSIT-2A, first semester 2026-2027), Prelim, with the seed rule
([SchoolClassSeeder.php:43-100](../../../backend/database/seeders/SchoolClassSeeder.php#L43-L100)):

| Task | Criterion | Max | Official | Self-reported | Custom? |
| --- | --- | --- | --- | --- | --- |
| AT 1 | AT | 20 | **18** | | no |
| AT 2 | AT | 50 | | **45** | yes |
| TLA 1 | TLA | 100 | | | no |
| Prelim Exam | Exam | 100 | | | no |

```mermaid
flowchart TD
    T["A task"] --> C{"Official grade and a custom task?"}
    C -- yes --> X["skipped"]
    C -- no --> O{"officialScore set?"}
    O -- yes --> U1["use the official score"]
    O -- no --> M{"Expected grade?"}
    M -- yes --> S{"studentReportedScore set?"}
    S -- yes --> U2["use the self-reported score"]
    S -- no --> X
    M -- no --> Z{"rule says empty tasks count as zero?"}
    Z -- yes --> U3["count as 0"]
    Z -- no --> X
```

1. **Pick each task's score** ([grades.js:35-42](../../../frontend/src/lib/grades.js#L35-L42),
   [grades.js:51-60](../../../frontend/src/lib/grades.js#L51-L60)).
2. **Task %** = score / max × 100; **criterion** = the mean of its task percentages, so every task
   counts equally whatever its max ([grades.js:66-76](../../../frontend/src/lib/grades.js#L66-L76)).
3. **Term** = weighted mean over the criteria that have a grade; the weights are divided by the
   weights that counted ("renormalised", the grade so far)
   ([grades.js:83-110](../../../frontend/src/lib/grades.js#L83-L110)).
4. **The rule's settings finish it**: a conversion table, then rounding
   ([ruleSettings.js:66-73](../../../frontend/src/lib/ruleSettings.js#L66-L73)). The seed rule has none.

| Step | Official Prelim | Expected Prelim |
| --- | --- | --- |
| AT | AT 1 only: 18/20 = 90% | AT 1 90%, AT 2 45/50 = 90% → mean **90%** |
| TLA, Exam | no score → not counted | no score → not counted |
| Term | 0.49 × 90 / 0.49 = **90%** | **90%** |
| The student types **45** on TLA 1 | still **90%** (self-reported) | (0.49 × 90 + 0.21 × 45) / (0.49 + 0.21) = **76.5%** |

5. **Final** = the mean of the terms that have a grade, then the rule's rounding
   ([grades.js:176-183](../../../frontend/src/lib/grades.js#L176-L183)): Prelim only → **76.5%**.

The same record under other rule settings (each checked by running the functions):

| Setting | Effect | Result |
| --- | --- | --- |
| Linear base 50 | each % becomes 50 + 0.5 × % ([ruleSettings.js:55-59](../../../frontend/src/lib/ruleSettings.js#L55-L59)) | official 95%; expected after the 45: 88.25% |
| Empty tasks count as zero | official only: TLA 1 and the exam count as 0 ([grades.js:51-60](../../../frontend/src/lib/grades.js#L51-L60)) | official 0.49 × 90 = **44.1%** |
| Rounding: whole | the term and final grades are rounded ([ruleSettings.js:61-63](../../../frontend/src/lib/ruleSettings.js#L61-L63)) | expected 76.5 → **77** |

### The sandbox answer for the same record

[sandbox.js:133-219](../../../frontend/src/lib/sandbox.js#L133-L219), target 90 (the seed's
`desired_final_grade`):

```mermaid
flowchart TD
    A["Each deepest criterion: scored tasks are fixed; open + upcoming tasks are slots"] --> B["term grade = A + B × R (a straight line in R)"]
    B --> C{"B ≤ 0?"}
    C -- yes --> D["complete: nothing uses R"]
    C -- no --> E["R = (needed − A) / B"]
    E --> F{"R > 100?"}
    F -- yes --> G["impossible: show the best possible"]
    F -- no --> H{"R ≤ 0?"}
    H -- yes --> I["reached"]
    H -- no --> J["required: R rounded UP to 2 decimals"]
```

- A = 0.49 × 90 = 44.1 (AT is fully scored); B = 0.21 + 0.30 = 0.51 (TLA 1 and the exam are open)
  ([sandbox.js:195-198](../../../frontend/src/lib/sandbox.js#L195-L198)).
- R = (90 − 44.1) / 0.51 = **90%** on each of the 2 remaining tasks
  ([sandbox.js:210](../../../frontend/src/lib/sandbox.js#L210)).
- After the 45 on TLA 1: R = 121.5 > 100 → **impossible**, best possible 83.55%
  ([sandbox.js:211-213](../../../frontend/src/lib/sandbox.js#L211-L213)).
- With target 80 after the 45: **88.17%** on the exam (88.1667 rounded up,
  [sandbox.js:36-39](../../../frontend/src/lib/sandbox.js#L36-L39)). With "rounding: whole" the rule turns
  79.5 into 80, so the answer drops to **86.5%** ([ruleSettings.js:97-104](../../../frontend/src/lib/ruleSettings.js#L97-L104)).

## 4. Decisions and why

- **Rule percentages are whole numbers of hundredths ("share units": 100% = 10000)**
  ([rules.js:7-9](../../../frontend/src/lib/rules.js#L7-L9), [rules.js:28](../../../frontend/src/lib/rules.js#L28)).
  - Why: integer maths has no floating-point drift, so siblings always total exactly 100%.
- **Effective shares use the largest-remainder method**
  ([rules.js:423-458](../../../frontend/src/lib/rules.js#L423-L458)).
  - Why: rounded children still add up exactly to their parent (33.33 + 33.33 + 33.34).
- **Changing one percentage trades with one neighbour** (right, or left if last); a value out of
  range is refused with a message, not clamped
  ([rules.js:168-211](../../../frontend/src/lib/rules.js#L168-L211)).
  - Why: the student sees exactly which other criterion changed.
- **New criterion ids are random** ([rules.js:263-273](../../../frontend/src/lib/rules.js#L263-L273)).
  - Why: tasks are stored under criterion ids; reusing a deleted id would attach old tasks to a
    new criterion.
- **Splitting a criterion hands its id to the new child**
  ([rules.js:402-417](../../../frontend/src/lib/rules.js#L402-L417)).
  - Why: tasks already recorded under it move into the subcriterion instead of being lost.
- **Every task counts equally inside a criterion** (the mean of percentages), unless the rule
  turns on component totals ([grades.js:62-76](../../../frontend/src/lib/grades.js#L62-L76)).
- **Rule settings default to the old behaviour** ([ruleSettings.js:19-29](../../../frontend/src/lib/ruleSettings.js#L19-L29)).
  - Why: rules saved before T-JM-63 grade exactly as they did.
- **The status follows the expected grade and the rule's passing grade** (75 by default)
  ([subjects.js:26-30](../../../frontend/src/lib/subjects.js#L26-L30), [ruleSettings.js:82-87](../../../frontend/src/lib/ruleSettings.js#L82-L87)).
  - Why: the expected grade already prefers official scores, so it is the most complete picture.
- **Functions return new objects and never change their inputs**; a failure returns the original
  tree, so the editor can always call `setTree(result.tree)` ([rules.js:123-131](../../../frontend/src/lib/rules.js#L123-L131)).
- **The maths stays in the browser; the API re-checks** the tree, the multipliers and the settings
  ([RuleMath.php:32-75](../../../backend/app/Support/RuleMath.php#L32-L75)).
  - Why: the maths was built and tested first; the API's job is to refuse bad data, not to grade.

## 5. Likely questions

<details>
<summary><b>"Walk me through how the expected grade is computed."</b></summary>

- 3-state pick per task: official, else self-reported, else empty ([grades.js:35-42](../../../frontend/src/lib/grades.js#L35-L42))
- task % = score / max × 100; criterion = the mean of its task %
- term = weighted mean over the criteria that have a score, renormalised
- the rule's conversion table and rounding, then final = the mean of the terms that have a grade
</details>

<details>
<summary><b>"What is the difference between official and expected?"</b></summary>

- Official: professor scores only; custom tasks skipped ([grades.js:113-115](../../../frontend/src/lib/grades.js#L113-L115))
- Expected: official first, then the student's own scores ([grades.js:170-172](../../../frontend/src/lib/grades.js#L170-L172))
- Same engine, one flag: `includeSelfReported`
</details>

<details>
<summary><b>"Why don't you use floating point for rule percentages?"</b></summary>

- 0.1 + 0.2 ≠ 0.3 in JavaScript
- Share units are integers, so sums are exact ([rules.js:7-9](../../../frontend/src/lib/rules.js#L7-L9))
- `validateTree` checks every level totals exactly 10000 ([rules.js:579-580](../../../frontend/src/lib/rules.js#L579-L580))
</details>

<details>
<summary><b>"How does the sandbox find the required score?"</b></summary>

- The term grade is a straight line in R: A + B × R
- R = (target − A) / B
- B ≤ 0 → `complete`; R > 100 → `impossible`; R ≤ 0 → `reached`
  ([sandbox.js:206-218](../../../frontend/src/lib/sandbox.js#L206-L218))
- Rounded up, so the shown value is always enough
</details>

<details>
<summary><b>"What does 'renormalised' mean?"</b></summary>

- Only criteria with a grade count; their weights are divided by the weights that counted
- With only AT scored, AT's 0.49 becomes the whole: the grade is "the grade so far", not a grade
  that treats missing work as 0 ([grades.js:102-109](../../../frontend/src/lib/grades.js#L102-L109))
- A rule can choose "empty tasks count as zero" for the official grade instead
</details>

<details>
<summary><b>"What happens to tasks when a criterion is deleted from a rule?"</b></summary>

- They stay stored but stop counting (the engine only reads ids in `effectiveMultipliers`)
- Before saving, `getRuleChangeImpact` counts them for the warning dialog
  ([rules.js:1013-1019](../../../frontend/src/lib/rules.js#L1013-L1019))
</details>

<details>
<summary><b>"Why is this code not in a React component, or in Laravel?"</b></summary>

- `AGENTS.md` §6: grade computation is pure functions in `lib/`, easy to unit-test without a browser
- Components call it; they never redo the maths
- Laravel stores and checks the inputs; the browser computes, so a grade updates as the student types
</details>

<details>
<summary><b>"What is a grade when nothing is scored?"</b></summary>

- `null`, shown as "—" ([format.js:4-8](../../../frontend/src/lib/format.js#L4-L8))
- Not 0%: a missing grade never reaches a target ([celebration.js:10-16](../../../frontend/src/lib/celebration.js#L10-L16))
</details>

## 6. Security and QA notes

- **Tests:** every maths file has a test file; the date is frozen at 2026-11-11
  ([fixedDate.js](../../../frontend/src/test/fixedDate.js)) so semester logic is repeatable.
- **Input checks on both sides:** a typed score is digits, 0 to max, with no more digits than the
  max ([scores.js:11-17](../../../frontend/src/lib/scores.js#L11-L17)); the API refuses the same
  ([ScoreText.php](../../../backend/app/Support/ScoreText.php)).
- **A student can't fake an official score**: the browser could be edited, but the API never lets a
  student write `official_score` ([backend.md](../backend.md) §4).
- **Bad stored values don't crash the maths:** `toNumber` turns empty or invalid values into
  `null` ([number.js:5-9](../../../frontend/src/lib/number.js#L5-L9)); damaged task lists are filtered
  ([grades.js:18-30](../../../frontend/src/lib/grades.js#L18-L30)).
- **Display rounding only:** grades are not rounded in the maths unless the rule says so;
  `formatGrade` rounds for display ([format.js:4-8](../../../frontend/src/lib/format.js#L4-L8)).

## 7. AI provenance

From `git log --follow` on each file (see [ai-log.md](../ai-log.md) for the method and its limits).

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `grades.js` | 14 | 10 | Lian Dumangas, 2026-10-19 (then Jun Mari Manla, 13) |
| `rules.js` | 14 | 11 | Jun Mari Manla, 2026-10-25 (also Lian Dumangas, 1) |
| `sandbox.js` | 11 | 10 | Jun Mari Manla, 2026-10-25 |
| `history.js` | 13 | 10 | Jun Mari Manla, 2026-10-25 |
| `subjects.js` | 12 | 10 | Jun Mari Manla, 2026-10-25 |
| `ruleSettings.js`, `attendance.js` | 1 each | 1 each | Jun Mari Manla, 2026-12-02 |
| `targets.js`, `scores.js` | 3 each | all | Jun Mari Manla, 2026-11-11 (extracted in the clean-up) |

- Files first committed on 2026-11-11 were **extracted** from older page files during the
  clean-up; their logic is older than their first commit.
- Each owner must be able to explain these files line by line, whoever typed them.

## 8. Self-check

- [ ] Compute the seed student's expected Prelim grade by hand after a 45/100 on TLA 1 (answer: 76.5%).
- [ ] Explain why a custom task is ignored in the official grade ([grades.js:36](../../../frontend/src/lib/grades.js#L36)).
- [ ] Explain what "renormalised" means, with the seed rule.
- [ ] Say what 10000 means in `rules.js` and why it isn't 100.
- [ ] Solve A + B × R = target for the seed record with target 80 after the 45 (answer: 88.17% on the exam).
- [ ] Say what a linear base of 50 does to a 90% task (answer: 95%).
- [ ] Explain what `splitCriterion` does to ids, and why.
- [ ] Name the five sandbox statuses and when each happens ([sandbox.js:124-132](../../../frontend/src/lib/sandbox.js#L124-L132)).
