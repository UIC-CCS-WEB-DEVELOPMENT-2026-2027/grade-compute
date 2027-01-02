# CompUGrade — Specification, §4

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11.

## 4. Grading rules (exactly as implemented)

**Task percentage** (`grades.js`, `taskPercentage`)

- `score / maxScore × 100`.
- It is null when `maxScore` isn't a number above 0, or when the score is empty (`""`, `null` or `undefined`).

**The three states** (`grades.js`, `pickScore`)

- **Official:** a numeric `officialScore`. The official grade (`calculateOfficialGrade`) counts only these and skips custom tasks.
- **Self-reported:** a numeric `studentReportedScore`. The expected grade (`calculateUnofficialGrade`) uses the official score if there is one, otherwise the self-reported score. Custom tasks are included.
- **Empty:** neither score is set. The task isn't counted.

**Grades**

- **Criterion grade:** the plain mean of its task percentages. Every task counts equally, whatever its `maxScore`.
- **Term grade** (`calculateTermGrade`):
  - `Σ(grade_c × w_c) / Σ w_c`, over the leaf criteria that have a weight above 0 and at least one counted task
  - `w_c = rule.effectiveMultipliers[leafId]`
  - the weights are renormalised, so this is "the grade so far"
  - null if nothing counts
- **Final grade** (`calculateFinalGrade`): the mean of whichever of prelim, midterm and finals have a grade, weighted equally. Null if none do.

**Rounding**

- The engine never rounds. Display rounding varies by place:
  - enrolled-subjects table: 1 decimal, trailing zeros removed
  - Subject Detail gauges: 0 decimals on screen, 2 in the aria label
  - sandbox, history and tooltips: 2 decimals, trailing zeros removed
  - a task's score percentage in the history table and tooltip: 1 decimal, trailing zero kept ("90.0%")
  - sandbox gauge aria label: 0 decimals
- **Status** (`subjects.js`), from the expected final grade:
  - "Passing" at 75 or more (`PASSING_GRADE`)
  - "Below passing" under 75
  - "No grades yet" when null

**Semesters** (`subjects.js`)

- First Semester runs August–December, Second January–May, and Summer June–July.
- The academic year starts in August.
- A class without a `semester` counts as First Semester of the current academic year, so what the Dashboard shows depends on today's date (AUDIT B12).
- New subjects get the current semester.
- **A past semester** `[BUILT]` (T-JM-121): one that ended before today, in Manila time. The API works
  it out from the same months. A later semester that hasn't started isn't past.

**Rule maths** (`rules.js`)

- **Units:** shares are integer hundredths of a percent (10000 = 100%). A typed percentage is rounded to 2 decimals.
- **Limits:** each criterion is at least 1%. A level holds at most 8 criteria, and a rule is at most 3 levels deep. Names are at most 30 characters and unique within their level (case-insensitive). A rule lists at most 20 schools. Only the parts of a rule described here are saved, and a criterion's id has the form the editor gives it (T-JM-162).
- **Effective shares:** apportioned per level by largest remainder, with ties going to the leftmost criterion. `effectiveMultipliers[leaf] = effective / 10000`.
- **Changing a percentage** trades with the right-hand neighbour, or the left-hand one for the last criterion.
- **Deleting a criterion** gives its share to the left neighbour, or the right-hand one if it was first.
- **Splitting a criterion** keeps the old id on the new child, so the recorded tasks move with it.
- **Legacy rules:** old `hierarchy` and AT/TLA rules are rebuilt when they are read.
- **Formula multipliers:** 4 decimals, with up to 2 trailing zeros removed.

**Sandbox** (`sandbox.js`, `getSandboxPlan`), for each leaf criterion

- **Scored tasks** use the official score, else the self-reported score. Custom tasks are included.
- **`upcoming`:** defaults to 1 if the criterion has no tasks, otherwise 0. It is rounded and clamped to 0–20.
- **`slots`** = open tasks + `upcoming`.
- **`expected`:** clamped to 0–100, or null.
- **Criterion grade:** `scoredSum/total + (slots/total)·R` when `expected` is null; otherwise `(scoredSum + slots·expected)/total`.
- **Counted:** when `total > 0` and the weight is above 0.
- **Term grade:** `A + B·R`, normalised over the counted weights.
- **Status:**
  - `empty`: nothing counts
  - `complete`: `B ≤ 0`, and projected = A
  - `impossible`: `R > 100 + 1e-9`
  - `reached`: `R ≤ 0`
  - otherwise `required`, where `required = min(100, roundUp2(R))` and `roundUp2(v) = ceil(v·100 − 1e-9)/100`
- **Raw score needed on a task:** `min(max, roundUp2(pct·max/100))`.

**Whole course** (`sandbox.js`, `getCoursePlan`; T-JM-193)

- Each of the class's terms has its sandbox plan, as the student has set it, draft scores and upcoming tasks included. A term is **done** when its plan is `complete`, and **open** otherwise.
- The average needed on the open terms is `(N × goal − Σ done grades) / open terms`, with `N` the class's terms, rounded up to 2 decimals. A rule that rounds to a whole number needs half a point less than a whole goal.
- An open term that can't reach that average needs the highest grade it can still get instead. That grade is then counted like a done term's, and the average is worked out again for the other open terms, until each of them can reach it.
- **Status:**
  - `complete`: no open terms
  - `reached`: the final grade is at or above the goal with every open term at its lowest
  - `impossible`: it is below the goal with every open term at its highest
  - otherwise `required`
- **A target that follows the goal** takes its term's grade needed, when the goal changes or a term becomes final and the status is `required`. A typed target is **too low** when it is below its term's grade needed.

**Targets**

- **Default:** 90.
- **Sandbox:** `terms[t].sandboxDesiredFinalGrade` → `terms[t].desiredFinalGrade` → `sandboxDesiredFinalGrade` → `desiredFinalGrade` → 90. Each value must be 0–100.
- **Subject (history):** `terms[t].desiredFinalGrade` → `desiredFinalGrade` → 90, range-checked.
- **Subject Detail:** the same chain, but not range-checked (AUDIT B11).
- **Target input on Subject Detail:** saves `terms[t].desiredFinalGrade`. An empty box, text, or a value outside 0–100 isn't saved: the box goes back to the saved target and shows "Enter a target grade from 0 to 100.", as the sandbox does (T-30).

**History** (`history.js`)

- **Task order:** by first score time (the earlier of `studentScoredAt` and `officialScoredAt`), then `createdAt`, then the timestamp in a `CUSTOM-<ms>` id. Tasks with no time come first, in rule order.
- **Points:** each point is the expected term grade using the tasks up to that step.
- **Ghost point:** the same grade, but using the student's replaced entry instead of the official score.
- **"Target reached":** the last point is at or above the target.
- **Plan points:** criteria that use the required % come first, then those with an expected %. The fill is `required`, or 100 if the target is impossible, or the current grade clamped to 0–100 if it is already reached.

> **With the back end** (`spec/data-model.md` §5), every task has a `createdAt` and a number as its
> id. The timestamp in a `CUSTOM-<ms>` id is only a fallback for older data.

**Celebration** (`useSubjectDetail.js`, `celebration.js`)

- Fires when the **official or the expected** term grade goes from below the target to at or above it.
  Once the term is released, only the official one (F27).
- Only while the page is open, on the same subject and term.
- Shows a message, plays audio and runs confetti for 6 seconds.

**Score-entry validation** (`scores.js`, `validateScore`; each component shows its own message)

- a whole number: digits only, with no decimal part, as the API takes it (`spec/api.md` §5.4)
- between 0 and `maxScore`
- no more digits than `maxScore` has
- the message, in Current Term Records and the sandbox's draft scores alike: "Enter a score
  between 0 and &lt;maxScore&gt;."
- a custom task's `maxScore` must be a positive integer

**Known inconsistencies**, kept as they are during the clean-up:

- An `officialScore` of `""` counts as official in Current Term Records but as empty in the engine (AUDIT B10).
- The sandbox "Upcoming tasks" input forces 0 as soon as it is cleared (AUDIT B16).

> **Sandbox draft scores (AUDIT B9, fixed 2026-11-11).**
> "Try draft scores" stores each draft in `targetGradeSandbox.terms[term].draftScores` (`{ [taskId]: score }`, the typed text) and never writes `studentReportedScore`.
>
> - Drafts feed the sandbox only: its result card, its expected gauge and its plan chart. Subject Detail, Current Term Records and the official grade never see them.
> - A draft box starts from the task's real self-reported score. A cleared box stores `""`, which counts as no score in the sandbox.
> - On the sandbox chart, tasks scored by a draft are drawn after all real scores, in rule order (owner decision, 2026-11-11).
> - There was no migration: scores saved by the old behaviour stay real scores.

**Rule settings for every school level — `[BUILT]`** (owner decision, 2026-12-01; T-JM-63,
`frontend/src/lib/ruleSettings.js`)

Each rule may carry the settings below. Every one has a default that gives today's behaviour, so
existing rules don't change.

- **Score conversion** (default: none). How a score becomes a percentage:
  - *none:* `score / maxScore × 100`, as today
  - *linear base:* `score / maxScore × (100 − base) + base`, applied to each task. With base 40
    (the college sheets): 0 becomes 40 and a full score 100
  - *table:* the term's initial grade is looked up in a conversion table (for example DepEd's
    adjusted transmutation table for SY 2026–2027, where an initial grade of 70.00 becomes 75)
- **Component totals** (default: off). When on, a criterion's grade is its total score over its
  total maximum (DepEd: `total raw score / highest possible score × 100`), instead of the mean of
  its task percentages.
- **Empty tasks** (default: not counted). *Counted as zero* makes a task with no score count as
  0 (the undergraduate sheet). It applies to the official grade; the expected grade and the
  sandbox keep treating empty tasks as still to come.
- **Rounding** (default: none). The term grade and the final grade may be rounded to a whole
  number (DepEd, the Master's sheet). Display rounding (above) is unchanged.
- **Passing grade** (default 75), used by the status, the history's passing line and every count
  of who passed. "At or above the passing grade" passes, everywhere.
- **Grade scale** (default: none). A table that turns the grade into another scale, for example
  99+ → 1.0, 97–98 → 1.1, … below 81 → 2.0 (the Master's sheet), shown beside the grade.
- **Descriptors** (default: Passing, Below passing, No grades yet, as today). A table of ranges
  and words, for example DepEd's Advancing (90–100), Benchmarking (80–89), Connecting (75–79),
  Developing (65–74) and Emerging (0–64), or "Passed" / "No Credit".
- **Final grade** (default: the mean of the term grades that have one). The class's grading
  periods (`spec/roles/professor.md` §8) decide which terms there are. Only those terms count: tasks
  saved under a term the class doesn't show count in no grade, for the student, the parent and the
  professor alike (T-JM-164, owner decision, 2026-12-25).

A criterion may also be marked a **course outcome** (`spec/roles/professor.md` §9).

How the engine applies them (T-JM-63):

- **Order:** each task's percentage (lifted by a linear base), each criterion's grade (the mean of
  its tasks, or with component totals Σ score / Σ maximum, lifted once), the weighted term grade
  renormalised over the criteria that have scores (the *initial grade*), then the conversion
  table, then rounding. The final grade is the mean of the term grades, then rounding.
- **Tables** are rows in ascending order, the first starting at 0, each `{min, …}`: a grade takes
  the last row whose `min` it reaches. A conversion table's rows give the term grade (`grade`), a
  grade scale's what is shown beside the grade (`value`, up to 10 characters), and descriptors'
  the status's words (`label`, up to 30 characters).
- **Rounding** is half up (84.5 becomes 85). A computer can hold an exact 84.5 as 84.49999999999999, so
  the initial grade and the mean of the term grades are first cleaned to 9 decimals. The conversion
  table, the rounding, the grade scale, the descriptors and the passing grade all use the cleaned grade
  (T-JM-222).
- **Empty tasks counted as zero** count a professor's task with no official score as 0 in the
  official grade only. A student's own tasks never do, and the expected grade, the history and the
  sandbox keep treating empty tasks as still to come.
- **Status:** "passing" or "below" comes from the rule's passing grade; its words are the
  descriptor of the grade, when the rule has descriptors, otherwise Passing, Below passing and No
  grades yet. The subjects table shows them, and the grade scale's value in brackets beside each
  grade. The history's passing line is at the rule's passing grade, on Subject Detail and in the
  sandbox; the Dashboard's all-subjects chart keeps 75.
- **The sandbox** solves for the raw percentage needed on the remaining tasks. A linear base and
  component totals keep the plan a straight line in R; with component totals an upcoming task is
  assumed to have the mean maximum of its criterion's tasks (100 when it has none). With a
  conversion table or rounding, it solves for the lowest initial grade the rule turns into the
  target (half a point below a whole target when rounded), and shows the term grade the rule
  gives.
- **The editor's checks**, with the API's words: "Choose a conversion.", "Enter a base from 0 to
  99.", "Add the table's rows, starting from 0.", "Each row starts above the one before it, from 0
  to 100.", "Choose how empty tasks count.", "Choose a rounding.", "Enter a passing grade from 0 to
  100.", "Give each row a value, and start the first row at 0." and "Give each row a word, and
  start the first row at 0."

**Template rules for school levels — `[PARTIAL]`.** The seeder adds templates, read-only and
duplicated before use (F10). Built (T-JM-64, `backend/database/seeders/data/level-templates.json`,
`LevelTemplateSeeder`, which adds only what is missing, so the owner can run it on a database that
already has data): "College, outcomes-based (CO1–CO3)", and "DepEd: English, Filipino, Math,
Science, AP, GMRC/VE (from SY 2027–2028)" with no conversion. Not built yet, waiting for the
official sources: the Master's template (its full 1.0–2.0 scale and the grade where "Passed"
starts), the other DepEd subject groups of Tables 9 and 10, and the adjusted transmutation table
of Annex D for SY 2026–2027.

- "College, outcomes-based (CO1–CO3)" `[BUILT]`: each course outcome 30% TLA and 70% AT, the
  outcomes averaged for 70% (33.33%, 33.33% and 33.34%), the exam 30%; linear base 40; empty tasks
  counted as zero
- "College, Master's": TLA 30%, assessment tasks by course outcome 40%, exams 30%; linear base
  40; rounded; the 1.0–2.0 scale; "Passed" below 1.8, otherwise "No Credit"
- DepEd, one per subject group of DO 015, s. 2026 Tables 9 and 10 (for example English, Filipino,
  Mathematics, Science, AP and GMRC/VE: Written/Oral Works 20%, Performance Tasks 50%,
  Examinations 30%, with Examinations split 30/30/40 into Summative Tests 1 and 2 and the Term
  Exam); component totals; rounded; DepEd's descriptors; the adjusted transmutation table for SY
  2026–2027 and no conversion from SY 2027–2028

**Once a term's grades are released — `[BUILT]`** (F27; T-JM-121, T-JM-122, T-JM-210)

- **The term's grade** is its official grade above, with nothing changed in how it is worked out. In a
  released term the **expected** grade is the official one: the student's own scores and custom tasks
  don't count, and "Empty tasks counted as zero" applies.
- **The expected final grade** is the mean of the terms' expected grades, so it has the official grade
  of each released term. For example, Prelim finalized at 86.4, Midterm under review at 91.6, and
  Finals at 85.2 with the student's own scores: (86.4 + 91.6 + 85.2) / 3 = 87.73. Once every term is
  released it equals the official final grade.
- **The course goal** (`getCoursePlan`) counts a released term as done with its official grade. One
  with no official grade isn't in `N`.
- **The review's difference** goes from the term's grade with the student's own scores to its official
  one in three steps, so the parts always add up:

| Step | Counts | The part is the change from the step before |
| --- | --- | --- |
| Start | the student's own score where there is one, otherwise the official score; custom tasks | "With your own scores" |
| 1 | the official score where there is one, otherwise the student's own; custom tasks | Official score differs from yours |
| 2 | official scores only, and custom tasks | No official score |
| 3 | official scores only: the term's official grade | Your own tasks |

- "Empty tasks counted as zero" applies from step 2, as it applies only to the official grade. The
  rule's conversion and rounding apply at every step.
- **A task's effect** is how far the term's official grade would move if the task's official score were
  the student's own. Tasks are listed by the size of the effect, the largest first; between equals, a
  missing official score comes before a different one.
- With no official grade for the term there is no difference to show.
