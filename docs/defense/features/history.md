# Grade history (`features/history/`)

- Last checked against: `850689d8`
- Covers: `frontend/src/features/history/`, `frontend/src/components/history-chart/`, `frontend/src/lib/history.js`
- Owner: see [README](../README.md#who-owns-what)

**Role guide:** [1.4 Frontend, prelim](../role-guide.md#14-lead-frontend-developer)

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Files](#2-where-the-code-is) · [3 Trace](#3-trace-one-subjects-history-points) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [6 Security and QA](#6-security-and-qa-notes) ·
[7 AI](#7-ai-provenance) · [8 Self-check](#8-self-check)

## 1. What it does

- **Subject Detail and the sandbox**: one line for one subject and term, showing how the term grade
  changed as each scored task came in, then the sandbox plan drawn after it.
- **Dashboard**: one line per subject for the chosen term, each with its target as a dashed line,
  the passing line, and a "target reached" marker. It opens on the last term that has a line
  ([AllSubjectsHistory.jsx:34-41](../../../frontend/src/features/history/components/AllSubjectsHistory.jsx#L34-L41)). Clicking a point opens that
  subject at that task.
- A **released** term is drawn from the official scores alone, without a target or a plan
  ([SubjectGradeHistory.jsx:31-39](../../../frontend/src/features/history/components/SubjectGradeHistory.jsx#L31-L39)).
- **"Show as a table"**: the same data as a table, under every chart.
- Where the student's own score was later replaced by an official one, the chart shows how far
  off they were ("ghost" grade).
- No API of its own: it reads the enrolments the other screens already read.

## 2. Where the code is

| File | Role |
| --- | --- |
| [history.js](../../../frontend/src/lib/history.js) | The points, the plan points, accuracy, axes (pure) |
| [SubjectGradeHistory.jsx](../../../frontend/src/features/history/components/SubjectGradeHistory.jsx) | Subject Detail's chart |
| [AllSubjectsHistory.jsx](../../../frontend/src/features/history/components/AllSubjectsHistory.jsx), [AllSubjectsPlot.jsx](../../../frontend/src/features/history/components/AllSubjectsPlot.jsx) | The Dashboard's chart |
| [HistoryCard.jsx](../../../frontend/src/features/history/components/HistoryCard.jsx) | The card around a chart |
| [history-chart/](../../../frontend/src/components/history-chart/) | The shared chart kit: chart, frame, plot, legend, tooltip, table (Recharts). The sandbox uses it too |

Tests: [history.test.js](../../../frontend/src/lib/history.test.js), [HistoryChartFrame.test.jsx](../../../frontend/src/components/history-chart/HistoryChartFrame.test.jsx),
[AllSubjectsHistory.test.jsx](../../../frontend/src/features/history/components/AllSubjectsHistory.test.jsx).

## 3. Trace: one subject's history points

```mermaid
flowchart LR
    A["Enrolment record (from the API)"] --> B["getScoredTasks(): every scored task of the term, in the order it was scored"]
    B --> C["for step i: a record with only tasks 1..i"]
    C --> D["calculateUnofficialGrade() = the grade at step i"]
    D --> E["point { step, grade, label, isOfficial, ghostGrade }"]
    E --> F["HistoryChart (Recharts) or HistoryTable"]
    G["getSandboxPlan()"] --> H["getPlanPoints(): each remaining task as one more step"]
    H --> F
```

1. [history.js:49-97](../../../frontend/src/lib/history.js#L49-L97) `getScoredTasks`: every task of the rule's criteria that has a score
   (official first, else self-reported), ordered by when it was first scored
   ([history.js:5-13](../../../frontend/src/lib/history.js#L5-L13)).
2. [history.js:126-161](../../../frontend/src/lib/history.js#L126-L161) `getGradeHistory`: for each step, the grade engine runs on a record
   holding only the tasks up to that step (line 135). A released term first loses the student's own
   scores (lines 128-130).
3. If an official score replaced the student's own entry, the grade is computed again with the
   entry (lines 136-146): that is the ghost point.
4. [history.js:198-280](../../../frontend/src/lib/history.js#L198-L280) `getPlanPoints` turns the sandbox plan into steps after the real
   history.
5. The chart kit draws it; the table view shows the same points as rows.

## 4. Decisions and why

- **Each point is recomputed with the real engine** ([history.js:12-13](../../../frontend/src/lib/history.js#L12-L13), [history.js:135](../../../frontend/src/lib/history.js#L135)),
  so there is no second formula.
- **Tasks are ordered by when they were first scored** ([history.js:8-11](../../../frontend/src/lib/history.js#L8-L11)). Saving keeps the
  first time ([grades.js:230-240](../../../frontend/src/lib/grades.js#L230-L240)).
- **"Target reached" only on the latest point** ([history.js:177-184](../../../frontend/src/lib/history.js#L177-L184)).
  - Why: an earlier peak that later dropped doesn't count.
- **The plan uses the current grade, not 0%, when the target is already reached**
  ([history.js:198-207](../../../frontend/src/lib/history.js#L198-L207)).
  - Why: 0% would draw a misleading fall.
- **Recharts loads on its own, after the page's text** (T-JM-50)
  ([HistoryChart.jsx:26-30](../../../frontend/src/components/history-chart/HistoryChart.jsx#L26-L30)).
  - A placeholder of the same height holds its place, so nothing moves
    ([HistoryChartFrame.jsx:4-5](../../../frontend/src/components/history-chart/HistoryChartFrame.jsx#L4-L5)).
- **The Dashboard never starts on an empty chart while another term has a line**
  ([AllSubjectsHistory.jsx:34-41](../../../frontend/src/features/history/components/AllSubjectsHistory.jsx#L34-L41)).

## 5. Likely questions

<details>
<summary><b>"How do you compute each point on the line?"</b></summary>

- Take the scored tasks in the order they were scored
- For step i, run `calculateUnofficialGrade` on a record holding only tasks 1 to i
  ([history.js:133-135](../../../frontend/src/lib/history.js#L133-L135))
</details>

<details>
<summary><b>"What is the ghost grade?"</b></summary>

- The grade if the student's own entry had been used instead of the official score that replaced it
- It shows how accurate their own guesses were ([history.js:163-175](../../../frontend/src/lib/history.js#L163-L175))
</details>

<details>
<summary><b>"Why is the chart library not in the main bundle?"</b></summary>

- Each page is its own chunk ([App.jsx:23-27](../../../frontend/src/app/App.jsx#L23-L27)), and the plots are their own chunks inside it
- CI checks a bundle-size budget ([check-bundle-size.mjs](../../../frontend/scripts/check-bundle-size.mjs))
</details>

<details>
<summary><b>"How does someone who can't see the chart read it?"</b></summary>

- The plot has the role of an image with a description in words
  ([HistoryChartFrame.jsx:34-39](../../../frontend/src/components/history-chart/HistoryChartFrame.jsx#L34-L39))
- "Show as a table" has the same points, with a button that opens each task
  ([HistoryTable.jsx:1-4](../../../frontend/src/components/history-chart/HistoryTable.jsx#L1-L4))
</details>

## 6. Security and QA notes

- **Read only**: no writes, so no new API surface; it shows only the signed-in student's own data.
- **Accessibility**: a table view, chips that are real buttons, and a chart described in words.
- **Tests:** `history.test.js` (ordering, ghost points, plan points, target reached, a released
  term), `AllSubjectsHistory.test.jsx` (the term it starts on).

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `lib/history.js` | 20 | 17 | Jun Mari Manla, 2026-10-25 |
| `features/history/components/AllSubjectsHistory.jsx` | 30 | 27 | Jun Mari Manla, 2026-10-25 |
| `features/history/components/SubjectGradeHistory.jsx` | 26 | 23 | Jun Mari Manla, 2026-10-25 (Lian Dumangas, 1) |
| `components/history-chart/HistoryChart.jsx` | 28 | 24 | Jun Mari Manla, 2026-10-25 |
| `components/history-chart/HistoryChartFrame.jsx`, `HistoryTable.jsx` | 9, 3 | all | Jun Mari Manla, 2026-11-12 and 2026-11-13 |
| `features/history/components/AllSubjectsPlot.jsx` | 4 | 4 | Jun Mari Manla, 2026-11-30 |

## 8. Self-check

- [ ] Explain how the grade at step 3 is computed.
- [ ] Say what the ghost grade shows.
- [ ] Explain why "target reached" uses only the latest point.
- [ ] Say what changes on the chart once the term is released.

[↑ Back to the top](#grade-history-featureshistory) · [Role guide: 1.4](../role-guide.md#14-lead-frontend-developer)
