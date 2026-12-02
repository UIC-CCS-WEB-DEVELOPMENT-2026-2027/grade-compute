# Grade history (`features/history/`)

- Last checked against: `e4aa8de`
- Covers: `frontend/src/features/history/`, `frontend/src/components/history-chart/`, `frontend/src/lib/history.js`
- Owner: see [README](../README.md#who-owns-what)

## 1. What it does

- **Subject Detail and the sandbox**: one line for one subject and term, showing how the term grade
  changed as each scored task came in, then the sandbox plan drawn after it.
- **Dashboard**: one line per subject for the chosen term, each with its target as a dashed line,
  the passing line, and a "target reached" marker. Clicking a point opens that subject at that task.
- **"Show as a table"**: the same data as a table, for screen readers and small screens.
- Where the student's own score was later replaced by an official one, the chart shows how far
  off they were ("ghost" grade).
- No API of its own: it reads the enrolments the other screens already read.

## 2. Where the code is

| File | Role |
| --- | --- |
| [history.js](../../../frontend/src/lib/history.js) | The points, the plan points, accuracy, axes (pure) |
| [SubjectGradeHistory.jsx](../../../frontend/src/features/history/components/SubjectGradeHistory.jsx) | Subject Detail's and the sandbox's chart |
| [AllSubjectsHistory.jsx](../../../frontend/src/features/history/components/AllSubjectsHistory.jsx), [AllSubjectsPlot.jsx](../../../frontend/src/features/history/components/AllSubjectsPlot.jsx) | The Dashboard's chart |
| [HistoryCard.jsx](../../../frontend/src/features/history/components/HistoryCard.jsx) | The card around a chart |
| [history-chart/](../../../frontend/src/components/history-chart/) | The shared chart kit: chart, frame, plot, legend, tooltip, table (Recharts) |

Tests: [history.test.js](../../../frontend/src/lib/history.test.js),
[HistoryChartFrame.test.jsx](../../../frontend/src/components/history-chart/HistoryChartFrame.test.jsx).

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

1. [history.js:49](../../../frontend/src/lib/history.js#L49) `getScoredTasks`: every task of the
   rule's criteria that has a score (official first, else self-reported), ordered by when it was
   first scored ([history.js:1-13](../../../frontend/src/lib/history.js#L1-L13)).
2. [history.js:110-142](../../../frontend/src/lib/history.js#L110-L142) `getGradeHistory`: for each
   step, the grade engine runs on a record holding only the tasks up to that step (line 116), so
   the line is exactly the grade the student would have seen then.
3. If an official score replaced the student's own entry, the grade is computed again with the
   entry (lines 117-127): that is the ghost point.
4. [history.js:179-189](../../../frontend/src/lib/history.js#L179-L189) `getPlanPoints` turns the
   sandbox plan into steps after the real history.
5. The chart kit draws it; the table view shows the same points as rows.

## 4. Decisions and why

- **Each point is recomputed with the real engine** ([history.js:116](../../../frontend/src/lib/history.js#L116)).
  - Why: the chart can't disagree with the grade shown elsewhere; no second formula to maintain.
- **Tasks are ordered by when they were first scored** ([history.js:8-11](../../../frontend/src/lib/history.js#L8-L11)).
  - Why: the line shows the grade as it changed over time. Saving keeps the first time
    ([grades.js:193-203](../../../frontend/src/lib/grades.js#L193-L203)).
- **"Target reached" only on the latest point** ([history.js:158-166](../../../frontend/src/lib/history.js#L158-L166)).
  - Why: an earlier peak that later dropped isn't "reached".
- **The plan uses the current grade, not 0%, when the target is already reached**
  ([history.js:179-188](../../../frontend/src/lib/history.js#L179-L188)).
  - Why: 0% would draw a misleading fall.
- **A table view for every chart** ([HistoryTable.jsx](../../../frontend/src/components/history-chart/HistoryTable.jsx)).
  - Why: a chart alone isn't accessible to screen readers.
- **Recharts is loaded only by the pages that use it** (lazy pages, [App.jsx:13-17](../../../frontend/src/app/App.jsx#L13-L17)).

## 5. Likely questions

<details>
<summary><b>"How do you compute each point on the line?"</b></summary>

- Take the scored tasks in the order they were scored
- For step i, run `calculateUnofficialGrade` on a record holding only tasks 1 to i
  ([history.js:114-116](../../../frontend/src/lib/history.js#L114-L116))
</details>

<details>
<summary><b>"What is the ghost grade?"</b></summary>

- The grade if the student's own entry had been used instead of the official score that replaced it
- It shows how accurate their own guesses were ([history.js:144-156](../../../frontend/src/lib/history.js#L144-L156))
</details>

<details>
<summary><b>"Why is the chart library not in the main bundle?"</b></summary>

- Each page is its own chunk; the sign-in page never downloads Recharts
- CI checks a bundle-size budget (`scripts/check-bundle-size.mjs`)
</details>

## 6. Security and QA notes

- **Read only**: no writes, so no new API surface; it shows only the signed-in student's own data.
- **Accessibility**: a table view, chips that are real buttons, and a described chart region.
- **Tests:** `history.test.js` (ordering, ghost points, plan points, target reached).

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `lib/history.js` | 13 | 10 | Jun Mari Manla, 2026-10-25 |
| `features/history/components/AllSubjectsHistory.jsx` | 26 | 23 | Jun Mari Manla, 2026-10-25 |
| `features/history/components/SubjectGradeHistory.jsx` | 23 | 20 | Jun Mari Manla, 2026-10-25 (Lian Dumangas, 1) |
| `components/history-chart/HistoryChart.jsx` | 25 | 21 | Jun Mari Manla, 2026-10-25 |
| `components/history-chart/HistoryTable.jsx` | 3 | 3 | Jun Mari Manla, 2026-11-13 |

## 8. Self-check

- [ ] Explain how the grade at step 3 is computed.
- [ ] Say what the ghost grade shows.
- [ ] Explain why "target reached" uses only the latest point.
- [ ] Say why every chart has a table view.
