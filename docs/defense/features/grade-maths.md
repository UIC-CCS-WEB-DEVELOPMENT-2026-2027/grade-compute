# Grade maths (`frontend/src/lib/`)

- Last checked against: `d0605587`
- Covers: `frontend/src/lib/grades.js`, `frontend/src/lib/gradeStatus.js`, `frontend/src/lib/ruleSettings.js`, `frontend/src/lib/rules.js`, `frontend/src/lib/sandbox.js`, `frontend/src/lib/history.js`, `frontend/src/lib/targets.js`, `frontend/src/lib/scores.js`, `frontend/src/lib/number.js`, `frontend/src/lib/format.js`, `frontend/src/lib/terms.js`, `frontend/src/lib/celebration.js`, `frontend/src/lib/subjects.js`, `frontend/src/lib/attendance.js`, `frontend/src/lib/passSummary.js`, `frontend/src/lib/review.js`, `backend/app/Support/RuleMath.php`, `backend/app/Support/RuleSettings.php`, `backend/app/Support/ScoreText.php`
- Owner: see [README](../README.md#who-owns-what)

**Role guide:** [1.4 Frontend, prelim](../role-guide.md#14-lead-frontend-developer) ·
[1.1 Everyone, prelim](../role-guide.md#11-everyone) ·
[1.2 PM, prelim](../role-guide.md#12-project-manager)

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Files](#2-where-the-code-is) · [3 Trace](#3-trace-how-one-grade-is-computed-worked-example) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [6 Security and QA](#6-security-and-qa-notes) ·
[7 AI](#7-ai-provenance) · [8 Self-check](#8-self-check)

Everyone needs this chapter: every screen shows a number that comes from here.

## 1. What it does

- Turns a grading rule plus a student's tasks into grades: official, expected, per term and final.
- Applies a rule's **settings** (T-JM-63): a linear base or a conversion table, component totals,
  empty tasks as zero, rounding, the passing grade, another grade scale, status words.
- Knows a term's **stage** (entering, review, final) and so which scores count in it.
- Edits grading rules safely: percentages always add up to exactly 100%.
- Solves "what do I need on the remaining tasks?" for one term, and for the whole course.
- Builds the grade-history points, the grade review, the class record's pass count and the
  attendance summary.
- All of it is **pure functions**: no React, no storage, no network
  ([rules.js:3-5](../../../frontend/src/lib/rules.js#L3-L5), [sandbox.js:1](../../../frontend/src/lib/sandbox.js#L1)).
- The API checks the same rules again before storing anything
  ([RuleMath.php:5-11](../../../backend/app/Support/RuleMath.php#L5-L11), [ScoreText.php:5-10](../../../backend/app/Support/ScoreText.php#L5-L10)).

```mermaid
flowchart LR
    A["Each task: pick a score (3-state rule)"] --> B["task % = score / max × 100 (lifted by a linear base)"]
    B --> C["criterion = mean of its task % (or Σ score / Σ max)"]
    C --> D["term = weighted mean over the criteria that have a grade (renormalised)"]
    D --> E["rule settings: conversion table, rounding"]
    E --> F["final = mean of the class's terms that have a grade, rounded"]
```

## 2. Where the code is

| File | What is in it |
| --- | --- |
| [grades.js](../../../frontend/src/lib/grades.js) | The grading engine: the 3-state score pick, term grade, final grade, the class record's per-task and per-criterion grades |
| [gradeStatus.js](../../../frontend/src/lib/gradeStatus.js) | A term's stage, which scores it counts, and why a term or subject is closed |
| [ruleSettings.js](../../../frontend/src/lib/ruleSettings.js) | A rule's settings, their defaults, conversion, rounding, status, validation |
| [rules.js](../../../frontend/src/lib/rules.js) | Rule trees: share units, editing, effective shares, saving, impact counts |
| [sandbox.js](../../../frontend/src/lib/sandbox.js), [targets.js](../../../frontend/src/lib/targets.js) | The sandbox's solver, draft scores, the whole-course plan, where a target comes from ([sandbox.md](sandbox.md)) |
| [history.js](../../../frontend/src/lib/history.js) | Grade-history points and chart axes ([history.md](history.md)) |
| [review.js](../../../frontend/src/lib/review.js) | The grade review: why a released grade differs from the student's own ([subjects.md](subjects.md)) |
| [subjects.js](../../../frontend/src/lib/subjects.js) | The subjects table's rows: grades, stage, status, scale |
| [attendance.js](../../../frontend/src/lib/attendance.js), [passSummary.js](../../../frontend/src/lib/passSummary.js) | Absences and the Active, Consult, Drop status; who passed ([professor.md](professor.md)) |
| [scores.js](../../../frontend/src/lib/scores.js) | Checking a typed score against its max; an own score above a lowered max |
| [terms.js](../../../frontend/src/lib/terms.js) | The terms, and which of them a class shows |
| [number.js](../../../frontend/src/lib/number.js), [format.js](../../../frontend/src/lib/format.js), [celebration.js](../../../frontend/src/lib/celebration.js) | Small helpers: `toNumber`, display format, when to celebrate |
| Back end: [RuleMath.php](../../../backend/app/Support/RuleMath.php), [RuleSettings.php](../../../backend/app/Support/RuleSettings.php), [ScoreText.php](../../../backend/app/Support/ScoreText.php) | The same checks in PHP, so the API refuses what the editor wouldn't make |

Tests sit next to each file in [lib/](../../../frontend/src/lib/) (`grades.test.js`, `gradesSettings.test.js`,
`gradeStatus.test.js`, `hiddenTerms.test.js`, `loweredMaximum.test.js`, `ruleSettings.test.js`,
`rules.test.js`, `sandbox.test.js`, …), and [RuleMathTest.php](../../../backend/tests/Unit/RuleMathTest.php) on the back end.

### The data the maths reads

- A rule has a `criteria` tree (weights are fractions of the parent) and a flat
  `effectiveMultipliers` map keyed by each deepest criterion's id
  ([grades.js:1-7](../../../frontend/src/lib/grades.js#L1-L7), [rules.js:16-21](../../../frontend/src/lib/rules.js#L16-L21)).
- An enrolment, as the API sends it, has `grades.{term}.{criterionId}`: the task list, each task
  with `officialScore` and `studentReportedScore`
  ([EnrolmentResource.php:95-130](../../../backend/app/Http/Resources/EnrolmentResource.php#L95-L130)).
- The seed rule "Standard IT Rule (70/30)": Classwork 70% (AT 70%, TLA 30%), Exam 30%, so
  `AT 0.49, TLA 0.21, Exam 0.3` ([ComputationRuleSeeder.php:22-40](../../../backend/database/seeders/ComputationRuleSeeder.php#L22-L40)).

## 3. Trace: how one grade is computed (worked example)

The seed student (`ysa@student.edu`) in IT101, Prelim, with the seed rule
([SchoolClassSeeder.php:45-102](../../../backend/database/seeders/SchoolClassSeeder.php#L45-L102)):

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
    M -- yes --> S{"studentReportedScore set, and not above the max?"}
    S -- yes --> U2["use the self-reported score"]
    S -- no --> X
    M -- no --> Z{"rule says empty tasks count as zero?"}
    Z -- yes --> U3["count as 0"]
    Z -- no --> X
```

1. **Pick each task's score** ([grades.js:45-51](../../../frontend/src/lib/grades.js#L45-L51), [grades.js:60-69](../../../frontend/src/lib/grades.js#L60-L69)).
2. **Task %** = score / max × 100; **criterion** = the mean of its task percentages, so every task
   counts equally whatever its max ([grades.js:75-85](../../../frontend/src/lib/grades.js#L75-L85)).
3. **Term** = weighted mean over the criteria that have a grade; the weights are divided by the
   weights that counted ("renormalised", the grade so far) ([grades.js:92-119](../../../frontend/src/lib/grades.js#L92-L119)).
4. **The rule's settings finish it**: a conversion table, then rounding
   ([ruleSettings.js:73-81](../../../frontend/src/lib/ruleSettings.js#L73-L81)). The seed rule has none.

| Step | Official Prelim | Expected Prelim |
| --- | --- | --- |
| AT | AT 1 only: 18/20 = 90% | AT 1 90%, AT 2 45/50 = 90% → mean **90%** |
| TLA, Exam | no score → not counted | no score → not counted |
| Term | 0.49 × 90 / 0.49 = **90%** | **90%** |
| The student types **45** on TLA 1 | still **90%** (self-reported) | (0.49 × 90 + 0.21 × 45) / (0.49 + 0.21) = **76.5%** |

5. **Final** = the mean of the class's terms that have a grade, then the rule's rounding
   ([grades.js:195-207](../../../frontend/src/lib/grades.js#L195-L207)): Prelim only → **76.5%**.

The same record under other rule settings (each checked by running the functions):

| Setting | Effect | Result |
| --- | --- | --- |
| Linear base 50 | each % becomes 50 + 0.5 × % ([ruleSettings.js:55-59](../../../frontend/src/lib/ruleSettings.js#L55-L59)) | official 95%; expected after the 45: 88.25% |
| Empty tasks count as zero | official only: TLA 1 and the exam count as 0 ([grades.js:60-69](../../../frontend/src/lib/grades.js#L60-L69)) | official 0.49 × 90 = **44.1%** |
| Rounding: whole | the term and final grades are rounded ([ruleSettings.js:67-69](../../../frontend/src/lib/ruleSettings.js#L67-L69)) | expected 76.5 → **77** |

### A term's stage decides which scores count

- `entering`: the expected grade counts the student's own scores. `review` and `final`: only
  official scores count, in the expected grade too ([gradeStatus.js:27-30](../../../frontend/src/lib/gradeStatus.js#L27-L30),
  [gradeStatus.js:44-48](../../../frontend/src/lib/gradeStatus.js#L44-L48), [grades.js:181-189](../../../frontend/src/lib/grades.js#L181-L189)).
- Each term has its own stage; without a term, the question is about the whole class
  ([gradeStatus.js:18-25](../../../frontend/src/lib/gradeStatus.js#L18-L25)).

### The sandbox answer for the same record

[sandbox.js:146-232](../../../frontend/src/lib/sandbox.js#L146-L232), target 90 (the seed's `desired_final_grade`):

```mermaid
flowchart TD
    A["Each deepest criterion: scored tasks are fixed, open and upcoming tasks are slots"] --> B["term grade = A + B × R (a straight line in R)"]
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
  ([sandbox.js:208-211](../../../frontend/src/lib/sandbox.js#L208-L211)).
- R = (90 − 44.1) / 0.51 = **90%** on each of the 2 remaining tasks
  ([sandbox.js:223](../../../frontend/src/lib/sandbox.js#L223)).
- After the 45 on TLA 1: R = 121.5 > 100 → **impossible**, best possible 83.55%
  ([sandbox.js:224-226](../../../frontend/src/lib/sandbox.js#L224-L226)).
- With target 80 after the 45: **88.17%** on the exam (88.1667 rounded up,
  [sandbox.js:44-47](../../../frontend/src/lib/sandbox.js#L44-L47)). With "rounding: whole" the rule turns 79.5 into 80, so the answer
  drops to **86.5%** ([ruleSettings.js:105-112](../../../frontend/src/lib/ruleSettings.js#L105-L112)).

## 4. Decisions and why

- **Rule percentages are whole numbers of hundredths ("share units": 100% = 10000)**
  ([rules.js:7-9](../../../frontend/src/lib/rules.js#L7-L9), [rules.js:28](../../../frontend/src/lib/rules.js#L28)).
  - Why: integer maths has no floating-point drift, so siblings always total exactly 100%.
- **Effective shares use the largest-remainder method** ([rules.js:425-460](../../../frontend/src/lib/rules.js#L425-L460)).
  - Why: rounded children still add up exactly to their parent (33.33 + 33.33 + 33.34).
- **Changing one percentage trades with one neighbour** (right, or left if last); a value out of
  range is refused with a message, not clamped ([rules.js:170-213](../../../frontend/src/lib/rules.js#L170-L213)).
- **New criterion ids are random** ([rules.js:265-275](../../../frontend/src/lib/rules.js#L265-L275)).
  - Why: tasks are stored under criterion ids; reusing a deleted id would attach old tasks to a
    new criterion.
- **Splitting a criterion hands its id to the new child** ([rules.js:404-419](../../../frontend/src/lib/rules.js#L404-L419)).
  - Why: tasks already recorded under it move into the subcriterion.
- **Every task counts equally inside a criterion** (the mean of percentages), unless the rule
  turns on component totals ([grades.js:71-85](../../../frontend/src/lib/grades.js#L71-L85)).
- **A grade is cleaned to 9 decimals before it is rounded or looked up in a table** (T-JM-222)
  ([ruleSettings.js:61-65](../../../frontend/src/lib/ruleSettings.js#L61-L65)).
  - Why: an exact 83.5 can be held as 83.49999999999999, which would round down or miss its row.
- **An own score above a maximum the professor lowered counts nowhere** until the student changes
  it ([scores.js:20-32](../../../frontend/src/lib/scores.js#L20-L32)).
- **The final grade uses only the terms the class shows** (T-JM-164)
  ([grades.js:191-207](../../../frontend/src/lib/grades.js#L191-L207), [terms.js:24-33](../../../frontend/src/lib/terms.js#L24-L33)).
- **The status follows the expected grade while scores are being entered, then the official one**
  ([subjects.js:41-46](../../../frontend/src/lib/subjects.js#L41-L46), [ruleSettings.js:88-95](../../../frontend/src/lib/ruleSettings.js#L88-L95)).
  - Why: the expected grade already prefers official scores, so it is the most complete picture.
- **Functions return new objects and never change their inputs**; a failure returns the original
  tree, so the editor can always call `setTree(result.tree)` ([rules.js:125-133](../../../frontend/src/lib/rules.js#L125-L133)).
- **The maths stays in the browser; the API re-checks** the tree, the multipliers and the settings
  ([RuleMath.php:56-107](../../../backend/app/Support/RuleMath.php#L56-L107), [RuleSettings.php:65-121](../../../backend/app/Support/RuleSettings.php#L65-L121)).

## 5. Likely questions

<details>
<summary><b>"Walk me through how the expected grade is computed."</b></summary>

- 3-state pick per task: official, else self-reported, else empty ([grades.js:38-51](../../../frontend/src/lib/grades.js#L38-L51))
- task % = score / max × 100; criterion = the mean of its task %
- term = weighted mean over the criteria that have a score, renormalised
- the rule's conversion table and rounding, then final = the mean of the terms that have a grade
</details>

<details>
<summary><b>"What is the difference between official and expected?"</b></summary>

- Official: professor scores only; custom tasks skipped ([grades.js:121-124](../../../frontend/src/lib/grades.js#L121-L124))
- Expected: official first, then the student's own scores ([grades.js:177-189](../../../frontend/src/lib/grades.js#L177-L189))
- Same engine, two sets of switches: `OFFICIAL` and `EXPECTED` ([grades.js:42-43](../../../frontend/src/lib/grades.js#L42-L43))
- Once a term is released, both count official scores only
</details>

<details>
<summary><b>"Why don't you use floating point for rule percentages?"</b></summary>

- 0.1 + 0.2 ≠ 0.3 in JavaScript
- Share units are integers, so sums are exact ([rules.js:7-9](../../../frontend/src/lib/rules.js#L7-L9))
- `validateTree` checks every level totals exactly 10000 ([rules.js:656-657](../../../frontend/src/lib/rules.js#L656-L657))
</details>

<details>
<summary><b>"How does the sandbox find the required score?"</b></summary>

- The term grade is a straight line in R: A + B × R
- R = (target − A) / B
- B ≤ 0 → `complete`; R > 100 → `impossible`; R ≤ 0 → `reached` ([sandbox.js:219-231](../../../frontend/src/lib/sandbox.js#L219-L231))
- Rounded up, so the shown value is always enough
</details>

<details>
<summary><b>"What does 'renormalised' mean?"</b></summary>

- Only criteria with a grade count; their weights are divided by the weights that counted
- With only AT scored, AT's 0.49 becomes the whole: the grade is "the grade so far", not a grade
  that treats missing work as 0 ([grades.js:106-118](../../../frontend/src/lib/grades.js#L106-L118))
- A rule can choose "empty tasks count as zero" for the official grade instead
</details>

<details>
<summary><b>"What happens to tasks when a criterion is deleted from a rule?"</b></summary>

- They stay stored but stop counting (the engine only reads ids in `effectiveMultipliers`)
- Before saving, `getRuleChangeImpact` counts them for the warning dialog
  ([rules.js:1090-1099](../../../frontend/src/lib/rules.js#L1090-L1099))
</details>

<details>
<summary><b>"Why is this code not in a React component, or in Laravel?"</b></summary>

- `AGENTS.md` §6: grade computation is pure functions in `lib/`, and components never redo the maths
- The tests call the functions directly, without a browser
- Laravel stores and checks the inputs; the browser computes the grade
</details>

<details>
<summary><b>"What is a grade when nothing is scored?"</b></summary>

- `null`, shown as "—" ([format.js:4-8](../../../frontend/src/lib/format.js#L4-L8))
- Not 0%: a missing grade never reaches a target ([celebration.js:10-16](../../../frontend/src/lib/celebration.js#L10-L16))
</details>

## 6. Security and QA notes

- **Tests:** every file with grade maths in `lib/` has a test file; the date is frozen at 2026-11-11
  ([fixedDate.js](../../../frontend/src/test/fixedDate.js)), so semester logic is repeatable.
- **Input checks on both sides:** a typed score is digits, 0 to max, with no more digits than the
  max ([scores.js:12-18](../../../frontend/src/lib/scores.js#L12-L18)); the API refuses the same
  ([ScoreText.php:14-23](../../../backend/app/Support/ScoreText.php#L14-L23)).
- **A student can't fake an official score**: the browser could be edited, but the API never lets a
  student write `official_score` ([backend.md](../backend.md) §4).
- **Bad stored values don't crash the maths:** `toNumber` turns empty or invalid values into `null`
  ([number.js:3-9](../../../frontend/src/lib/number.js#L3-L9)); damaged task lists are filtered ([grades.js:24-32](../../../frontend/src/lib/grades.js#L24-L32)); a rule
  that can't be read is taken out of its record, so the screen says so
  ([rules.js:607-641](../../../frontend/src/lib/rules.js#L607-L641)).
- **Display rounding only:** grades are not rounded in the maths unless the rule says so;
  `formatGrade` rounds for display ([format.js:4-8](../../../frontend/src/lib/format.js#L4-L8)).

## 7. AI provenance

From `git log --follow` on each file (see [ai-log.md](../ai-log.md) for the method and its limits).

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `grades.js` | 20 | 16 | Lian Dumangas, 2026-10-19 (then Jun Mari Manla, 19) |
| `rules.js` | 16 | 13 | Jun Mari Manla, 2026-10-25 (also Lian Dumangas, 1) |
| `sandbox.js` | 17 | 16 | Jun Mari Manla, 2026-10-25 |
| `history.js` | 20 | 17 | Jun Mari Manla, 2026-10-25 |
| `subjects.js` | 21 | 19 | Jun Mari Manla, 2026-10-25 |
| `terms.js` | 7 | 6 | Jun Mari Manla, 2026-10-25 |
| `gradeStatus.js`, `review.js` | 4, 7 | all | Jun Mari Manla, 2026-12-23 and 2026-12-24 |
| `ruleSettings.js`, `attendance.js`, `passSummary.js` | 2, 1, 2 | all | Jun Mari Manla, 2026-12-02 and 2026-12-03 |
| `targets.js`, `scores.js` | 3, 4 | all | Jun Mari Manla, 2026-11-11 (extracted in the clean-up) |
| `backend/.../RuleMath.php`, `RuleSettings.php`, `ScoreText.php` | 2, 1, 1 | all | Jun Mari Manla, 2026-11-30 and 2026-12-02 |

- Files first committed on 2026-11-11 were **extracted** from older page files during the
  clean-up; their logic is older than their first commit.
- Each owner must be able to explain these files line by line, whoever typed them.

## 8. Self-check

- [ ] Compute the seed student's expected Prelim grade by hand after a 45/100 on TLA 1 (answer: 76.5%).
- [ ] Explain why a custom task is ignored in the official grade ([grades.js:46](../../../frontend/src/lib/grades.js#L46)).
- [ ] Explain what "renormalised" means, with the seed rule.
- [ ] Say what 10000 means in `rules.js` and why it isn't 100.
- [ ] Solve A + B × R = target for the seed record with target 80 after the 45 (answer: 88.17% on the exam).
- [ ] Say what a linear base of 50 does to a 90% task (answer: 95%).
- [ ] Say which scores count once a term is in review.
- [ ] Explain what `splitCriterion` does to ids, and why.
- [ ] Name the five sandbox statuses and when each happens ([sandbox.js:137-142](../../../frontend/src/lib/sandbox.js#L137-L142)).

[↑ Back to the top](#grade-maths-frontendsrclib) · [Role guide: 1.4](../role-guide.md#14-lead-frontend-developer)
