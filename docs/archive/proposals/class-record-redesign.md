# The class record redesign (T-JM-96)

Proposal, 2026-12-03. **None of this is the spec yet.** It changes no code, no spec file and no
board line by itself. The board blocks in §6 are added only when the owner asks.

**Approved by the owner on 2026-12-03**, with the answers in §8. The spec text S1–S12 (§5) was
approved as one bundle and confirmed for `spec/roles/professor.md`, `spec/api.md`,
`spec/data-model.md` and `SPEC.md` (`AGENTS.md` §2, both approvals). It's written word for word in
T-JM-96's own PR after the build, with the changelog dated the day it's written.

Read against `main` at `8829431` (PR #276, T-JM-95, merged). Code read: `RecordSheet.jsx`,
`ClassRecord.jsx`, `SummarySheet.jsx`, `TaskForm.jsx`, `lib/record.js`, `lib/recordShortcuts.js`,
`lib/recordAttendance.js`, `ProfessorClassDetail.jsx`, `PageShell.jsx`, their tests,
`e2e/professor.spec.js`, `scripts/screenshots.mjs`, `index.css`, and in `backend/`
`ClassRecordController`, `SaveClassRecordRequest`, `ClassTaskController`, `AttendanceController`
and `tests/Feature/Api/ClassRecordTest.php`.

Contents:

1. [The problems](#1-the-problems)
2. [The design](#2-the-design)
3. [How each problem is solved](#3-how-each-problem-is-solved)
4. [New tokens](#4-new-tokens)
5. [The spec text](#5-the-spec-text)
6. [The board blocks](#6-the-board-blocks)
7. [The plan](#7-the-plan)
8. [Risks and open questions](#8-risks-and-open-questions)
9. [Sources](#9-sources)

---

## 1. The problems

Paths are under `frontend/src/features/professor/` unless they say otherwise.

**From the owner (2026-12-03):**

| # | Problem | Where |
| --- | --- | --- |
| 1 | **About one row on short screens.** The sheet is capped at 70vh; its header is about 240px (group rows, a Number of items row of inputs, a task row of inputs with "+ add next" under them); rows are 52–60px. Above it: the page heading, the class tabs, Save/Discard, the Reason field, the toolbar, a 4-line help paragraph and the sheet tabs. | `components/RecordSheet.jsx:523` (`max-h-record-sheet`), `:311–386`; `ClassRecord.jsx:798–967`; `index.css` `--spacing-record-sheet: 70vh` |
| 2 | **Two scroll bars:** the page and the sheet's box. | `RecordSheet.jsx:519–524`; `components/layout/PageShell.jsx:12–16` |
| 3a | **Every cell, title and Number of items is a live `<Input>`:** a click puts the caret in the text, left/right leave a cell only at the edge of its text, dragging selects text. | `RecordSheet.jsx:643–659`, `:711–730`, `:263–273`, `:288–299` |
| 3b | **Headers stack small buttons** (collapse, sort, ⋮, "+ add next"). | `RecordSheet.jsx:105–139`, `:334–356` |
| 4 | **Everything blends:** every cell white with the same grey border; raw, computed and attendance alike; `criteria-1..8` unused; no banding. | `RecordSheet.jsx:25–28`, `:637–641`, `:683–688` |

**Found in the code (the owner's 3–10):**

| # | Problem | Where |
| --- | --- | --- |
| P3 | **Paste lands in the wrong columns.** Each leaf has an extra placeholder column on screen and a collapsed group is one column, so an Excel block (which has neither) lands one column off per group it crosses; values that fall on those columns are dropped without a word. Paste, paste by name and fill all use the same numbering. | `lib/record.js:249–270` (`getSheetColumns`: `folded`, `placeholder`); `ClassRecord.jsx:546–557` (`cellAt` returns null), `:571–584`, `:586–617`; `lib/recordShortcuts.js:90–100` |
| P4 | **Sorting by grade or absences re-sorts on every keystroke**: the student jumps away, and Enter goes to another student. | `ClassRecord.jsx:529–545` (`sortRows` on every render) |
| P5 | **The selection is row and column numbers** and survives a sheet switch, a sort or a collapse, so Clear and Fill can change cells the professor didn't choose. A single chosen cell isn't highlighted. | `ClassRecord.jsx:206`, `:619–669`; `RecordSheet.jsx:215–226` (`many`) |
| P6 | **Mixed save model.** Edit details, Delete task and Delete session save at once and wipe undo. | `ClassRecord.jsx:236–238`, `:1070–1080`, `:1120–1126`, `:1166–1173` |
| P7 | **On phones every cell is a text box**: a tap opens the keyboard over a sheet that shows few rows. | `RecordSheet.jsx:643`, `:711` |
| P8 | **Row heights change under the cursor**: inline messages, the "Changed" link, and long names wrapping in a fixed 160px column. | `RecordSheet.jsx:141–147`, `:661–673`, `:25` (`w-40`), `:616` (`wrap-anywhere`) |
| P9 | **The Summary sheet doesn't match**: no sorting, no below-passing highlight, no Consult/Drop colour. | `components/SummarySheet.jsx` |
| P10 | The **Attainment** row shows, empty, without course outcomes; the **Number of items** choice sits beside the sheet tabs. | `RecordSheet.jsx:29–34`, `SummarySheet.jsx:182–187`; `ClassRecord.jsx:948–966` |

**Found while reading, not in the owner's list:**

| # | Finding | Where | In this task? |
| --- | --- | --- | --- |
| F1 | **Undo steps are keystrokes.** Every `onChange` pushes a history step, so Ctrl+Z takes back one character at a time, and the 200-step cap drops early changes in a long session. | `ClassRecord.jsx:324–328`, `:364–385` | Yes: one step per entered cell (§2.3) |
| F2 | **"Drop" fails contrast**: `text-destructive` on `bg-warning-soft` is 4.46:1 (AA needs 4.5:1 at 14px). | `RecordSheet.jsx:37–40` | Yes (§2.6) |
| F3 | **`criteria-3` with its `-on` text is 3.40:1** (white on `#4c8ce4`). The design avoids solid criterion fills because of it, but the rule pill editor draws text that way today. | `index.css` (criteria tokens); `features/grade-rules/components/PillLevel.jsx:466–472` | No: report as its own task |
| F4 | **The record's save has no `description`**, so Edit details can't wait for Save without an API change. | `backend/app/Http/Requests/Professor/SaveClassRecordRequest.php:60–83`; `lib/record.js:474–502` | Yes (§2.7) |
| F5 | **QA-28's expected "Save 4 changes" is wrong after `qa:roster`**: a new date column starts every student present (T-JM-88), so 41 students give 2 sessions and 82 marks. | `docs/qa/TASKS.md` QA-28 | Yes, while rewriting QA-28 (§7.4) |
| F6 | **`docs/BEHAVIOUR_CHECKLIST.md` A10 and A12** still say the professor workspace is "coming soon". | `docs/BEHAVIOUR_CHECKLIST.md:56–58` | No: report |

---

## 2. The design

The record becomes one spreadsheet surface that fills the window. Everything below keeps the grade
maths in `lib/` (pure functions), uses shadcn/ui on Base UI for every primitive (Button, Tooltip,
Popover, Tabs, Dialog, AlertDialog, Input, RadioGroup, already installed; DropdownMenu, ContextMenu
and Kbd, added through the shadcn CLI in their own commit, `docs/TEAM_WORKFLOW.md` §5), Tailwind
with tokens, and no grid library (owner decision). Base UI already has the menu parts, so I expect
the CLI to add no package; if it does, that's LOCK-deps and your approval first.

### 2.1 Layout

From top to bottom, all inside one flex column of the window's height (`h-dvh`):

1. **Toolbar** (one row, `h-control` + padding).
2. **Cell bar** (one row).
3. **The sheet**: the only part that scrolls (`flex-1 min-h-0 overflow-auto`), with the header rows
   and the name column frozen (`sticky`), as today, but no `max-h` cap.
4. **Status bar**: the sheet tabs on the left, the chosen cell's message and the selection's
   Count, Sum and Average on the right.

**Full screen (owner decision).** The Class record tab opens in full screen. Full screen hides the
sidebar, the app header, the footer, the back link and the class heading. The class's parts
(Students, Class record, Class settings) stay reachable without a row of their own (owner's answer
to Q2: they may show while relevant and compact): the toolbar starts with a small menu button
named by the class's code and section ("CS301 · BSCS-3A ▾"), which says which class this is and
lists the three parts, Class record checked. Choosing Students or Class settings goes to that part
in the normal layout (full screen belongs to the record only) and keeps the unsaved changes, as the
tabs do (T-JM-95); coming back to the record returns to full screen. A **Full screen** toggle button in the toolbar
(`aria-pressed`) and **Esc** (§2.3, when nothing else is open) leave it. The choice is kept in this
browser (`compugrade-record-full-screen`, `"on"` by default, through the existing `useStoredChoice`).

How: `ProfessorClassDetail` owns the choice (it decides the layout), and passes `fullScreen` and
`onFullScreenChange` to `ClassRecord`. `PageShell` gains one prop, `bare`, that renders only
`children` in a `main` of the window's height with no sidebar, header, footer or padding. This is
not the browser's Fullscreen API: that needs a click every time (so it can't open by default), the
browser takes Esc for itself, and iPhones don't support it.

**Not full screen.** The sidebar, header, back link, heading and class tabs show, and the record
fills the rest of the window, so the page still doesn't scroll (the footer is left out on this tab
in both modes, Q7). Below 480px of height the sheet keeps a minimum of `min-h-80` and the page may
scroll; that's the only case with two scroll bars.

**Rows that fit** (header 3 rows, toolbar, cell bar and status bar about 224px on a pointer screen,
280px on touch):

| Screen | Row height | Rows of students visible | Today |
| --- | --- | --- | --- |
| 1440 × 900, full screen | 32px | about 21 | about 6 |
| 1024 × 768, full screen | 32px | about 17 | about 2 |
| 768 × 1024 tablet, full screen | 44px | about 16 | about 6 |
| 375 × 667 phone, full screen | 44px | about 8 | about 1 |

### 2.2 Wireframes

Desktop, 1440 wide, full screen, Prelim sheet, attendance on (`▓` = criterion tint, `░` =
computed tint, `▒` = attendance tint, `◥` = unsaved mark, `◤` = refused mark, `[ ]` = the chosen
cell's thick border, `·` = its row and column tint):

```text
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ [CS301 · BSCS-3A ▾] │ [✓ Save 3 changes] [Reason (optional)          ] [⨯] │ [↶] [↷] │ [⧉] [⌫] [⇣] [⇢] [⬚] │ [⌨] [View ▾] [⤡] │
├─────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Ana Cruz · Quiz 2 · out of 20   [ 18                                       ]   Changes (1)                  │
├────────────────────┬▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓┬▓▓▓▓▓▓▓▓▓▓▓▓▓▓┬░░░░░░░░░░░░░░░░░░░░░░░┬▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒┤
│ Student ▾          │▓ CO1 ▾                       ▓│▓ Exam ▾     ▓│░ Computed ▾           ░│▒ Attendance           ▒│
│                    │▓ TLA ▾          │▓ AT ▾       ▓│▓            ▓│░                      ░│▒                      ▒│
│ Number of items    │ 10    │ 20    │+│ 20    │+│ 100     │+│░ 30% │ 30% │ 40% │      ░│▒      │ │              ▒│
│ Task               │TLA.1 ▾│Quiz 2▾│+│AT 1 ▾ │+│Prelim…▾ │+│░ TLA │ AT  │Exam │Prelim░│▒Dec 2▾│+│Absences▾│Status▒│
├────────────────────┼───────┼·······┼─┼───────┼─┼─────────┼─┼──────┼─────┼─────┼──────┼───────┼─┼─────────┼──────┤
│ Aquino, Jose       │   9   │·  17 ·│ │  18   │ │   81    │ │  90  │ 90  │ 81  │ 86.4 │   0   │ │    0    │Active│
│·Cruz, Ana·········│·· 10 ·│[ 18 ]◥│·│·· 16 ·│·│·· 77 ··│·│·100 ·│·80 ·│·77 ·│·85.8·│·  0.5 ·│·│·· 0.5 ··│Active│
│ Dela Cruz, Juan    │   5   │·  —  ·│ │  12   │ │   40    │ │  50  │ 60  │ 40  │▓46 ▓ │   1   │ │    1    │Active│
│ Mendoza, Kristine  │   —  ◤│·  25  │ │  15   │ │   70    │ │  —   │ 75  │ 70  │ 72   │   0   │ │    0    │Active│
│ …                  │       │·      │ │       │ │         │ │      │     │     │      │       │ │         │      │
├────────────────────┴───────┴───────┴─┴───────┴─┴─────────┴─┴──────┴─────┴─────┴──────┴───────┴─┴─────────┴──────┤
│ Official grades only.                                    Passed 30 · Failed 10 · Pass rate 75%                │
│ Attainment                                      CO1: Attained … (only with course outcomes)                     │
├─────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ [Prelim ●1] [Midterm] [Finals] [Summary]          Enter a score between 0 and 10.      Count 3 · Sum 51 · Average 17 │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Toolbar icons: `✓` Save (keeps its words, Q8), `⨯` Discard changes, `↶` Undo, `↷` Redo, `⧉`
Copy, `⌫` Clear, `⇣` Fill down, `⇢` Fill right, `⬚` Select to here, `⌨` Keyboard shortcuts, `⤡`
Full screen. Every icon button has its name as `aria-label` and as a tooltip. `●1` on a sheet tab
is the count of cells to fix, as today's badge. Juan's `▓46▓` is the warning tint with "Below
passing" for screen readers.

Phone, 375 wide, full screen (touch: 44px rows and controls):

```text
┌─────────────────────────────────────┐
│ [CS301 ▾] [✓ 3] [↶] [↷] [Tools ▾] [⤡]│  toolbar
│ [Reason (optional)              ]   │  only while a saved score is changed
├─────────────────────────────────────┤
│ Cruz, Ana · Quiz 2 · /20            │  cell bar
│ [ 18                    ] [ Done ]  │  (a mark: [P] [L] [A] [Clear])
├──────────────┬────────┬────────┬────┤
│ Student ▾    │▓ CO1 TLA ▾      ▓│▓AT│
│ Items        │  10    │  20    │ +  │
│ Task         │ TLA.1▾ │Quiz 2▾ │ +  │
├──────────────┼────────┼········┼────┤
│ Aquino, Jose │   9    │·  17  ·│    │
│ Cruz, Ana    │  10    │[ 18 ]◥ │    │
│ Dela Cruz, J…│   5    │·  —   ·│    │
│ Mendoza, Kr… │   —   ◤│·  25  ·│    │
│ …            │        │        │    │
├─────────────────────────────────────┤
│ ‹ [Prelim ●1] [Midterm] [Finals] [S… ›│  status bar (tabs scroll)
└─────────────────────────────────────┘
```

On a phone the class menu shows only the code (the section is in the menu), the name column is
`w-36` (truncated, full name in the cell bar and a tooltip), the
selection's Count, Sum and Average move into the cell bar's first line when more than one cell is
selected, and the cell tools are one **Cell tools** menu.

### 2.3 The cell model and every key

A cell is either **chosen** or **being edited** (owner's research item 1). Only the cell being
edited holds a text box (desktop) or is edited in the cell bar (touch). The sheet is a W3C ARIA
grid: the `<table>` has `role="grid"` and `aria-multiselectable="true"`; the chosen cell has
`tabIndex=0`, every other cell `-1` (roving tabindex), and keyboard focus is on the chosen cell
itself. Header cells are `columnheader`, names `rowheader`, computed and footer cells
`aria-readonly="true"`, selected cells `aria-selected="true"`, refused cells `aria-invalid="true"`
with the message as their description.

**What a cell is.** Kinds: task title, Number of items, score, session date (new sessions only;
saved dates are read only, as today), mark, computed, footer, name. Only title, items, score, new
date and mark can be edited.

**Chosen (navigation) mode**

| Key | Does |
| --- | --- |
| Arrow keys | Move one cell, always (computed and footer cells included, so a screen reader can read them; the `+` columns' body cells are skipped) |
| Shift + arrow | Extends the selection |
| Ctrl + arrow (⌘ on a Mac) | To the first or last cell of the row or column |
| Home / End | The row's first / last cell |
| Ctrl + Home / Ctrl + End | The sheet's first score / last cell |
| Page Up / Page Down | A screen up / down |
| Tab / Shift + Tab | The next / previous editable cell in the row, skipping computed columns; past the row's end, the next row's first; past the sheet's last cell, out of the sheet |
| Enter / Shift + Enter | Edits the chosen cell (owner's item 1) |
| F2 | Edits, caret at the end |
| Any character | Starts editing, replacing the cell with what's typed |
| Delete / Backspace | Clears the selected scores and marks (never titles or items, which are only typed over) |
| Space (on a `+` header) | Adds the next task or session |
| Shift + Space / Ctrl + Space | Selects the row / the column |
| Ctrl + A | Selects every score and mark on the sheet |
| Ctrl + C | Copies the selection as rows and tabs |
| Ctrl + V | Pastes (§2.8, P3); onto a name: paste by name |
| Ctrl + D / Ctrl + R | Fill down / right |
| Ctrl + Z / Ctrl + Y, Ctrl + Shift + Z | Undo / redo |
| Ctrl + S | Saves, as Save does (Q6) |
| Ctrl + / | Opens Keyboard shortcuts |
| Shift + F10, the Menu key, Alt + ↓ on a header | Opens the cell's or header's menu |
| F6 / Shift + F6 | Moves focus between the toolbar, the cell bar, the sheet and the status bar (a documented way out of the sheet, WCAG 2.1.2) |
| Esc | Closes an open menu; else shrinks a block to its chosen cell; else leaves full screen (Q3) |

**Editing mode** (one text box in the chosen cell, or the cell bar's field)

| Key | Does |
| --- | --- |
| Enter / Shift + Enter | Keeps the value, moves down / up (from Number of items above the titles: on to the first student, as today) |
| Tab / Shift + Tab | Keeps it, moves right / left |
| Arrow keys | If editing began by typing: keep and move. If it began with Enter, F2 or a double-click: Left and Right move the caret, Up and Down keep and move (Excel's Enter and Edit modes) |
| Esc | Stops editing, the cell keeps what it had |
| Ctrl + Z inside the text box | Undoes the text box's own typing (as T-JM-95) |

A value is **entered** when it's kept (Enter, Tab, an arrow, clicking elsewhere, Done). Entering
one cell is one undo step (F1), and it counts in the computed columns from then on. A value that
isn't valid is kept as typed and marked refused, as today; nothing is saved until it's fixed.

### 2.4 Mouse and touch

**Mouse.** Click chooses a cell. Shift + click extends. Dragging selects a block (`select-none`
on the sheet, so no text is selected). Double-click edits. Clicking a task's title selects its
column, with the title as the chosen cell (typing then renames it; Delete clears the column's
scores, undoably). Clicking a name selects the row. Right-click opens the cell's or header's menu
(shadcn ContextMenu). The wheel scrolls only the sheet.

**Touch** (`(pointer: coarse)`, or below `lg`, the existing `tap:` condition). A tap chooses a cell
and never opens the keyboard (P7). Tapping the cell bar's field, or tapping the chosen cell again,
edits it in the cell bar, which stays at the top above the keyboard; **Done** or the keyboard's
Enter keeps it and moves down, so a column is entered score after score. For a mark, the cell bar
shows **P**, **L**, **A** and **Clear** buttons instead of a field. Long-press opens the menu. One
finger scrolls the sheet (it doesn't select); a block is selected with **Select to here**. The sheet
has `touch-manipulation`, so a double-tap doesn't zoom.

### 2.5 The cell bar, the status bar and the toolbar

**Cell bar** (owner's item 5). Its first line names the chosen cell: "Ana Cruz · Quiz 2 · out of
20", "Quiz 2 · Task name", "Quiz 2 · Number of items", "Ana Cruz · Dec 2 · P, L or A", "Ana Cruz ·
Prelim grade · worked out from the scores" (read only). Its field shows the cell's value and edits
it (Enter keeps it; Esc goes back). For a score with a history it has **Changes (n)**, which opens
today's history dialog. With a block selected it says "12 cells selected".

**Status bar** (owner's item 6). The sheet tabs (shadcn Tabs, `variant="line"`, at the bottom,
owner decision), each with its badge of cells to fix. Then a `role="status"` line: the chosen
cell's message when it's refused, otherwise the record's last message ("Saved.", "Fix the marked
cells, then save again. Nothing was saved.", "Not pasted, no single student matches: …"). Then, with
more than one score selected, **Count**, **Sum** and **Average** (1 decimal) of the entered scores
(as Sheets counts only numbers); not for marks.

**Toolbar** (owner's item 7), one row:

- the class menu (full screen only): the class's code and section, opening Students, Class record
  and Class settings (§2.1)
- **Save** ("Save 3 changes", disabled with none; Q8) and the **Reason** field beside it, small
  (`w-48`, growing to `w-80` while focused), with the placeholder "Reason (optional)", the label
  "Reason for changing saved scores (optional)" for screen readers, and "Your students see it with
  each change to a score they already had." as its tooltip and description. Below `sm` it moves to a
  second toolbar line that shows only while a saved score is changed
- **Discard changes**, **Undo**, **Redo** as icons
- the cell tools as icons: **Copy**, **Clear**, **Fill down**, **Fill right**, **Select to here**;
  below `lg`, one **Cell tools** dropdown with the same five
- **Keyboard shortcuts** (a popover with every key of §2.3, grouped as Moving, Selecting,
  Editing, Copying and filling, Saving; Ctrl+/ like Sheets); it replaces today's 4-line paragraph
- **View** (a dropdown): "Number of items: Above the task names / Below the task names", a radio
  group, kept in this browser as today (P10)
- **Full screen**

### 2.6 Colour with meaning

Every value is a token (§4). Tints sit behind text; overlays are drawn on top of a cell's own
background, so they combine with it (`record-band` as a background image, the focus cross and the
selection as inset shadows, like the existing `--shadow-row-active`).

| What | How | Tokens |
| --- | --- | --- |
| A criterion's group heading | its rule colour at 15% behind the name, a 4px bar on top in the full colour; the same number as on the rule's pages (`getCriterionColors` in `lib/rules.js`) | `bg-criteria-n/15`, `border-t-4 border-criteria-n` (existing; class names from a fixed map of the 8, so Tailwind sees them) |
| A task's title cell | a 2px bar at its bottom in its criterion's colour; the group's first column has a 2px left line in it down the body | `border-b-2 border-criteria-n`, `border-l-2 border-criteria-n` |
| Header rows | the card colour; the name heading and the computed headings on the computed tint | `bg-card`, `bg-muted` |
| Banded rows | every second student row | `record-band` utility (`--record-band`) |
| Computed columns | read-only tint | `bg-muted` (existing) |
| Attendance block | its own tint | `bg-record-attendance` (new) |
| Between blocks (raw / computed / attendance) | a 1px line in the input colour (3.26–3.64:1, so it shows) | `border-l border-input` (existing) |
| Other cell lines | as today | `border-border` |
| The chosen cell | 2px border | `outline-2 -outline-offset-2 outline-primary` (existing `--primary`) |
| Its row and column (Excel's Focus Cell) | yellow overlay | `shadow-record-cross` (new) |
| A selected block | blue overlay | `shadow-record-selected` (new) |
| An unsaved cell | a 6px triangle in the top-right corner, "Unsaved" for screen readers | `border-t-highlight-text` (existing `--highlight-text`, the "pending" family) |
| A refused cell | warning tint, a 6px triangle top-left in the destructive colour, the message in a tooltip and the status bar | `bg-warning-soft`, `border-t-destructive` (existing) |
| A score with a history | a 6px triangle bottom-right in the muted text colour, "Has changes" for screen readers | `border-b-record-muted-foreground` (new) |
| Present marks, deleted columns, "—" | muted text that passes on every tint | `text-record-muted-foreground` (new) |
| Below passing (term and final grades) | warning tint, semibold, "Below passing" in its name | `bg-warning-soft` (existing) |
| Consult | warning tint, semibold | `bg-warning-soft` |
| Drop (fixes F2) | destructive fill, white text, semibold | `bg-destructive text-primary-foreground` (5.34:1) |
| A deleted task or session | struck through, muted, "Deleted when you save" in its tooltip and name | `line-through text-record-muted-foreground` |

Cells with a status colour (below passing, Consult, Drop, refused) keep it: the focus cross and the
selection skip them, and their outline still shows. The criteria colours are never a solid fill
with text on it (F3: `criteria-3` with white text is 3.40:1).

### 2.7 Edit details and the deletes wait for Save (P6, owner decision)

**In the browser.** The record's `edits` (`lib/record.js`) gain:

- `tasks[ref].description`, beside `title` and `maxScore`
- `deletedTasks: { [taskId]: true }` and `deletedSessions: { [sessionId]: true }`

so every change is in `edits`, and undo and redo (which step through `edits`) cover them with no
extra code.

- **Edit details** opens today's task form (`TaskForm`), checked in the browser with the same
  messages; its button is **Done** instead of "Save task", and it puts the title, description and
  maximum into `edits` as one undo step. No request is sent.
- **Delete task** keeps its question (Q4) with "when you save" added: "Delete &lt;title&gt;?"
  ("Its &lt;n&gt; official scores in &lt;code&gt; &lt;section&gt; will be deleted too when you
  save.", **Keep it** / **Delete task**). The task is marked, not gone: its title struck through,
  "Deleted when you save" in its tooltip and the cell bar, its cells muted and read only, and
  `buildRecordEntry` leaves it out, so the computed columns show the grades the save will give. Its
  menu offers **Restore task**. A task that was never saved is simply removed (as today's prune).
- **Delete session** the same: "Delete the session on &lt;date&gt;? Its marks are deleted too when
  you save.", marked, **Restore session**.
- `countChanges` counts each deleted task and session as one change; a deleted task's typed scores
  and a deleted session's typed marks aren't sent, and its changed fields aren't either.
- After a save, the answered `deletedTasks` and `deletedSessions` ids are dropped from the tasks and
  sessions the record shows until the class is read again (today's `mergeById` gains a removal).
- On a 409 for a task deleted here but changed elsewhere, the deletion is dropped and the task
  shows "This was changed since you opened it", as a changed task does today.
- `updateTask`, `deleteTask` and `deleteSession` in `frontend/src/services/classes.js` are no longer
  used, so they're removed (AGENTS.md §6: no unused exports). The API routes stay (Q11).

**In the API** (`PUT /api/classes/{id}/record`, `spec/api.md` §5.6). Exactly what changes:

| Part | Change |
| --- | --- |
| `tasks.*.description` | New, optional: `sometimes`, `nullable`, string, `max:255`, trimmed with an empty string as null (as `StoreClassTaskRequest`); "Use 255 characters or fewer." New tasks may have one too |
| `deletedTasks` | New, optional array of `{id, updatedAt}`, at most one per task of the class ("There are more tasks to delete than this class has."). An id that isn't one of the class's tasks (already deleted elsewhere) is skipped |
| `deletedSessions` | New, optional array of `{id}`, at most one per session of the class ("There are more sessions to delete than this class has."); unknown ids skipped. Refused while attendance is off, like `sessions` ("Turn attendance on in Class settings first.") |
| Same save conflicts | A task in both `tasks` and `deletedTasks`: `tasks.N.id` "This task is deleted in this save."; a score for a deleted task: `scores.N.taskId` the same; a mark for a deleted session: `marks.N.sessionId` "This session is deleted in this save." |
| New session dates | A deleted session's date is free for a new session in the same save (the `TAKEN` check leaves out deleted sessions) |
| 409 | A deleted task whose `updated_at` isn't the `updatedAt` sent is a conflict, answered in `current.tasks` with the others; nothing is written |
| Order in the transaction | Conflicts checked (with `lockForUpdate`, as today); deleted tasks deleted (their scores, and their `score_changes` through the existing cascade, go with them, as `DELETE /api/tasks/{id}` does today); deleted sessions deleted (marks cascade); then new and changed tasks (with `description`), scores, new sessions and marks, as today |
| Answer | Adds `deletedTasks: [ids]` and `deletedSessions: [ids]`, the ones actually deleted |
| Unchanged | `PATCH /api/tasks/{id}`, `DELETE /api/tasks/{id}`, `DELETE /api/class-sessions/{id}` and the other routes stay as they are |

No stored data changes: `tasks.description` exists, and no column, table or seeder changes, so
**no LOCK-data**.

Files: `backend/app/Http/Requests/Professor/SaveClassRecordRequest.php`,
`backend/app/Http/Controllers/Professor/ClassRecordController.php`. Pest cases (in
`tests/Feature/Api/ClassRecordTest.php`):

1. saves a task's description, and clears it with null or an empty string; refuses 256 characters
2. deletes a task with its scores and their history, in the same save as other changes
3. answers 409 for a deleted task changed elsewhere, and writes nothing
4. refuses a task that's both changed and deleted, and a score for a deleted task, under their paths
5. deletes a session with its marks; refuses a mark for it; lets a new session take its date
6. refuses deleting a session while attendance is off
7. skips ids that aren't the class's (another professor's task is never deleted)
8. saves nothing at all when one cell is refused, the deletions included
9. refuses more deletions than the class has tasks or sessions

`vendor/bin/pint --test` and `vendor/bin/pest` pass.

### 2.8 Header menus

Each header has a ▾ (an icon button, `size-control-sm`) that opens its menu (shadcn DropdownMenu);
right-clicking or long-pressing the header opens the same menu (ContextMenu); Shift+F10, the Menu
key or Alt+↓ opens it from the keyboard.

| Header | Menu |
| --- | --- |
| Student (name column) | Sort A to Z · Sort Z to A |
| A group (CO1, TLA, …) | Hide the &lt;group&gt; columns / Show the &lt;group&gt; columns · Add &lt;next task&gt; (leaf groups) |
| A task's title | Edit details… · Fill empty cells with 0 (with "This rule already counts empty tasks as 0." when it does) · Select column · Delete task… / Restore task |
| A `+` column | none: pressing it adds; its tooltip says what ("Add TLA.4", "Add today, Dec 3", "Add the next meeting, Dec 5") |
| Computed | Hide the computed columns / Show them |
| The term grade | Sort lowest first · Sort highest first |
| A session's date | Delete session… / Restore session (a new session: its date is edited in the cell) |
| Absences | Sort most first · Sort fewest first |
| Status | none |

A cell's menu (right-click, long-press, Shift+F10): Copy · Paste · Clear · Fill down · Fill right ·
Changes (n), for a score with a history. Paste from the menu uses `navigator.clipboard.readText`;
when the browser refuses: "This browser didn't let CompUGrade paste. Use Ctrl+V instead." (as Copy's
existing message).

### 2.9 Why a paste into hidden columns is refused (Q1)

A block copied from Excel or Google Sheets has one value for **every** task column, because the
professor's own sheet hides nothing. Say Prelim has Lab 1, Lab 2 (Labs), Quiz 1, Quiz 2
(Quizzes, collapsed) and Prelim Exam, and the professor copies a row from their Excel sheet:
`45 48 18 17 81`. On screen they see Lab 1, Lab 2, one narrow Quizzes column, Prelim Exam.

- **Skipping the hidden columns** would put 45 and 48 in the labs, then 18 in Prelim Exam: the
  quiz scores would land in the wrong task, and 17 and 81 nowhere.
- **Writing into the hidden columns** (what Excel does) puts the right values in the right tasks,
  but changes cells the professor can't see while pasting, so a mistake there goes unnoticed until
  a student asks.
- **Refusing** changes nothing and says why, so the professor shows the columns and pastes again,
  seeing every value land.

So the paste (and a fill that would cross a collapsed group) is refused, and the status bar says
why and what to do: "This block reaches the hidden &lt;group&gt; columns. Show them first, then
paste again, so each value lands on its own task." The Keyboard shortcuts popover's Pasting line
says the same in short: "Show hidden columns before pasting across them." Other leftovers explain
themselves the same way: "&lt;n&gt; values weren't pasted: the block runs past the last task or the
last student."

---

## 3. How each problem is solved

| # | Solution |
| --- | --- |
| 1 | Full screen by default; 32px rows (44px on touch); a 3-row header of plain text (about 96px); no help paragraph; Reason inline; one toolbar row; Number of items choice in View. About 21 rows at 1440 × 900 and 8 on a phone (§2.1) |
| 2 | One scroll area: the window is a flex column of `h-dvh` and only the sheet scrolls (§2.1) |
| 3a | Select first, then type: only the edited cell is a text box; arrows always move; dragging selects cells (§2.3, §2.4) |
| 3b | Headers are plain text with one ▾; collapsing, sorting and the task's actions are in that menu; "+ add next" is a thin `+` column (§2.8) |
| 4 | Criterion colours, banding, tints for computed and attendance, a line between blocks, the focus cross, corner marks (§2.6) |
| P3 | Paste, paste by name and fill work on **data columns**, a new pure list in `lib/record.js` (`getDataColumns`): every task column of the sheet in order, without the `+` columns. A block that would reach a collapsed group's tasks isn't pasted, and the status bar says why (§2.9, owner's answer to Q1). A block stops at the last task column (a block from scores never runs into the computed or attendance columns) and the last student; what's left over is counted: "&lt;n&gt; values weren't pasted: the block runs past the last task or the last student." Nothing is dropped without a word |
| P4 | Sorting is a one-off action: choosing a sort stores the sheet's row order as a list of enrolment ids; scores changing afterwards don't move rows. The header shows the order chosen and "Sort again" in its tooltip; a new student goes last. Each sheet has its own order, kept until the record loads again (Q9) |
| P5 | The selection is stored by identity: `{ anchor, focus }`, each `{ rowId (an enrolment id, or "title"/"items"), columnRef (a task's or session's ref) }`, and turned into positions only to draw. Each sheet keeps its own. A sort keeps the chosen cell (and shrinks a block to it); collapsing keeps the selection only if all its cells still show, else shrinks it to the chosen cell, or to the next shown cell; Clear and Fill act only on cells drawn as selected. A single chosen cell always has its border |
| P6 | Everything waits for Save, undoably (§2.7) |
| P7 | Cells aren't text boxes; a tap chooses; editing happens in the cell bar; marks have P/L/A buttons (§2.4) |
| P8 | Fixed row height: no message, link or wrap inside a cell. Messages go to tooltips and the status bar, "Changed" is a corner mark with **Changes** in the menu and the cell bar, names are one line (`truncate`) in a wider column (`w-52`, `w-36` on phones) with the full name in a tooltip and the cell bar |
| P9 | The Summary sheet uses the same grid component, read only: banding, frozen header and names, keyboard moving, one-off sorting by name, each term grade, the final grade and absences, below-passing highlight on term and final grades, Consult and Drop colours |
| P10 | The Attainment row shows only with course outcomes; without them the footer has "No course outcomes yet. Mark criteria as course outcomes in Class settings." in its place (it leaves the bottom of the page). Number of items moves into View |
| F1 | One undo step per entered cell, paste, fill, add, delete or Edit details |
| F2 | Drop on the destructive fill with white text, 5.34:1 |

**Components.** `RecordSheet.jsx` and `SummarySheet.jsx` are rewritten around one shared
`RecordGrid.jsx` (the table, frozen panes, keys, pointer and touch handling, colours) with small
private parts for the cells. `ClassRecord.jsx` keeps the state and the save, and splits out
`RecordToolbar.jsx`, `RecordCellBar.jsx`, `RecordStatusBar.jsx` and `RecordShortcutsHelp.jsx` (one
exported component per file). New pure functions go in `lib/`: `recordGrid.js` (where each key
moves, which cells are editable, the selection by identity, one-off sort orders) and additions to
`record.js` (`getDataColumns`, deleted tasks and descriptions) and `recordShortcuts.js` (paste
placement with its counts, Count/Sum/Average).

**Kept as §11 promises:** paste by name, Ctrl+C, Ctrl+D, Ctrl+R, Delete, undo and redo, Fill empty
cells with 0, + Today and + Next meeting (now the `+` date column), a new date column starting
everyone present, collapsing, below-passing highlighting with words, the beforeunload question.
**Kept from T-JM-95:** the record stays mounted across the class's tabs, "Leave without saving?"
through `useBlocker`, undo keys in fields outside the sheet stay in that field (the check becomes
"is the target the sheet's own cell editor", since `data-row` inputs go away).

---

## 4. New tokens

Token additions are a rule-file change (`docs/TEAM_WORKFLOW.md` §5): a small PR merged before the
feature PR. Because a pull request closes one task (`AGENTS.md` §8), **I recommend a separate small
task, T-JM-97** (§6), done first.

Each goes **inside its group** in `frontend/src/index.css`:

| Token | Value | Group | Why |
| --- | --- | --- | --- |
| `--record-band` | `#4060930a` (primary at 4%) | `:root` colours, after `--highlight-strong`; `--color-record-band` in `@theme inline` | Banded rows (an overlay, so it works on every tint) |
| `--record-attendance` | `#ebf5ee` | same | The attendance block's tint |
| `--record-muted-foreground` | `#526075` | same | Muted text that passes AA on every grid background (`--muted-foreground` drops to 4.04:1 on some) |
| `--shadow-record-cross` | `inset 0 0 0 100vmax #e9c93624` (highlight-strong at 14%) | `@theme`, beside `--shadow-row-active` | The chosen cell's row and column (Focus Cell) |
| `--shadow-record-selected` | `inset 0 0 0 100vmax #4060931a` (primary at 10%) | same | A selected block |
| `--spacing-record-row` | `2rem` | `@theme` spacing, beside `--spacing-record-sheet`; and `var(--spacing-control-touch)` in the existing `@layer base` touch media block | One row height for every sheet row, 32px or 44px |
| `@utility record-band` | `background-image: linear-gradient(var(--record-band), var(--record-band))` | beside the other `@utility` rules | The band over a cell's own background colour |

Removed in the feature PR (T-JM-96), once nothing uses it: `--spacing-record-sheet` (70vh).

Not needed as tokens (the Tailwind scale or existing tokens cover them): column widths (`w-20`
scores, `w-8` `+` columns, `w-10` collapsed, `w-52`/`w-36` names), the criterion tints
(`bg-criteria-n/15`, the opacity modifier on existing colours), the computed tint (`bg-muted`), the
outline (`outline-primary`), the marks (`border-t-highlight-text`, `border-t-destructive`).

**Contrast (WCAG 2.2 AA: 4.5:1 for text, 3:1 for marks and lines).** Computed for every
background a cell can have; the overlays are composited on the tint underneath. Text is
`--foreground` `#2c2c2c` and the new `--record-muted-foreground` `#526075`.

| Background | Colour | Foreground | Muted (new) | Primary outline | Unsaved mark (`highlight-text`) | Refused mark (`destructive`) | Block line (`input`) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| White | `#ffffff` | 13.97 | 6.39 | 6.34 | 5.30 | 5.34 | 3.64 |
| White + band | `#f8f9fb` | 13.22 | 6.05 | 6.00 | 5.02 | 5.06 | 3.44 |
| White + cross | `#fcf7e3` | 13.03 | 5.96 | 5.91 | 4.94 | 4.98 | 3.39 |
| White + band + cross | `#f5f2df` | 12.41 | 5.68 | 5.64 | 4.71 | 4.75 | 3.23 |
| White + selected | `#eceff4` | 12.09 | 5.53 | 5.49 | 4.59 | 4.62 | 3.15 |
| White + band + selected | `#e5e9f0` | 11.48 | 5.25 | 5.21 | 4.36 | 4.39 | 2.99 |
| Computed (`muted`) | `#f1f5f9` | 12.75 | 5.83 | 5.79 | 4.84 | 4.87 | 3.32 |
| Computed + band | `#eaeff5` | 12.09 | 5.53 | 5.49 | 4.59 | 4.62 | 3.15 |
| Computed + cross | `#f0efdd` | 12.02 | 5.49 | 5.46 | 4.56 | 4.59 | 3.13 |
| Computed + band + cross | `#eaeada` | 11.47 | 5.25 | 5.21 | 4.35 | 4.39 | 2.99 |
| Computed + selected | `#dfe6ef` | 11.09 | 5.07 | 5.03 | 4.21 | 4.24 | 2.89 |
| Computed + band + selected | `#d9e1eb` | 10.55 | 4.82 | 4.79 | 4.00 | 4.03 | 2.75 |
| Attendance (new) | `#ebf5ee` | 12.52 | 5.72 | 5.68 | 4.75 | 4.79 | 3.26 |
| Attendance + band | `#e4efea` | 11.88 | 5.43 | 5.39 | 4.51 | 4.54 | 3.09 |
| Attendance + cross | `#ebefd4` | 11.83 | 5.41 | 5.37 | 4.49 | 4.52 | 3.08 |
| Attendance + band + cross | `#e5ead1` | 11.30 | 5.17 | 5.13 | 4.29 | 4.32 | 2.94 |
| Attendance + selected | `#dae6e5` | 10.90 | 4.98 | 4.95 | 4.14 | 4.17 | 2.84 |
| Attendance + band + selected | `#d4e1e2` | 10.38 | 4.74 | 4.71 | 3.94 | 3.97 | 2.70 |
| `warning-soft` (below passing, Consult, refused; no overlays) | `#f9e7e2` | 11.68 | 5.34 | 5.30 | 4.43 | 4.46 | 3.04 |
| `destructive` (Drop) | `#ab4f44` | white text 5.34 | — | — | — | — | — |
| Criterion tints `criteria-1..8` at 15% (header text) | `#e3e7ef` … `#fef3f2` | 10.91 – 13.41 | — | — | — | — | — |

Every text pair passes 4.5:1 (the lowest is the new muted text at 4.74:1); every mark and the
outline pass 3:1 (the lowest is the unsaved mark at 3.94:1). Today's `--muted-foreground` would
fall to 3.97:1 on the last background, which is why the grid gets its own muted text. The block
line (`input`) falls to 2.70–2.99:1 where a selection or the cross lies over a banded or computed
cell; it's a separation cue beside the headings and the tints, not the only way to tell the blocks
apart, so I judge it acceptable (1.4.11 asks 3:1 for what's needed to understand the content). The criterion
bars on white (yellows `criteria-2` and `-6` are 1.30–1.63:1) are decoration: the group name is
the information. The tints themselves are subtle on purpose (band 1.06:1 against white, computed
1.10:1, attendance 1.12:1); headings and lines carry the meaning, colour supports it.

---

## 5. The spec text

Each change below is one protocol item (`AGENTS.md` §2): **S1 to S12**. The text follows the
recommended answers in §8; a different answer changes the text with it. `&lt;` and `&gt;` are
written as the spec writes them.

### S1 · `spec/roles/professor.md` §5, the heading

Before:

```md
## 5. The class record (`/professor/classes/:classId`, Class record tab) — `[BUILT]` (T-JM-67, T-JM-86)
```

After:

```md
## 5. The class record (`/professor/classes/:classId`, Class record tab) — `[BUILT]` (T-JM-67, T-JM-86, T-JM-96)
```

### S2 · §5, the task row and the Number of items row

Before:

```md
- the **task row**: each task's title, under its leaf criterion, in the rule's order and then by
  sequence number. A leaf criterion with no task shows only its empty column (§11);
- the **Number of items** row: each task's maximum score, directly above the task row (default)
  or below it, as the professor chooses ("Number of items: Above the task names / Below the task
  names", kept in this browser).
```

After:

```md
- the **task row**: each task's title, under its leaf criterion, in the rule's order and then by
  sequence number. Each leaf criterion's group ends with a narrow **+** column that adds its next
  task (§11); a leaf criterion with no task shows only that column;
- the **Number of items** row: each task's maximum score, directly above the task row (default)
  or below it, as the professor chooses in the record's **View** menu ("Number of items: Above the
  task names / Below the task names", kept in this browser).
```

### S3 · §5, typed cells, the footer rows and the Summary sheet

Before:

```md
Typed cells count in the computed columns at once, before they're saved. A student with no grade
yet shows "—".

**Footer rows**, under the students, as the sheets' last rows: under the term grade, "Passed",
"Failed" and "Pass rate" (passed is at or above the rule's passing grade; the rate, 1 decimal, of
the students who have a grade; "no grades yet" before any); under each course outcome's column,
its attainment (§9). "Official grades only." is said once above them.

**The Summary sheet**, read only: each student's term grades and final grade (1 decimal, with the
grade-scale value and descriptor beside them when the rule has them), with the footer rows for each
term and the final grade, and each outcome's attainment for the course (§9).
With attendance on, it also shows each student's absences and status for the whole course (§10).
```

After:

```md
A cell counts in the computed columns as soon as it's entered (§11), before it's saved; a deleted
task doesn't count. A student with no grade yet shows "—".

**Footer rows**, under the students, as the sheets' last rows: under the term grade, "Passed",
"Failed" and "Pass rate" (passed is at or above the rule's passing grade; the rate, 1 decimal, of
the students who have a grade; "no grades yet" before any); under each course outcome's column,
its attainment (§9). "Official grades only." is said once above them. The Attainment row shows
only when the class has course outcomes; without any, the footer says "No course outcomes yet.
Mark criteria as course outcomes in Class settings." in its place.

**The Summary sheet**, read only: each student's term grades and final grade (1 decimal, with the
grade-scale value and descriptor beside them when the rule has them), with the footer rows for each
term and the final grade, and each outcome's attainment for the course (§9).
With attendance on, it also shows each student's absences and status for the whole course (§10).
It sorts and highlights as a term's sheet does (§11): by name, any term grade, the final grade or
absences, with grades below the rule's passing grade and a status of Consult or Drop highlighted
beside their words.
```

### S4 · §5, Tasks

Before:

```md
- **Adding:** typing a title into the empty column at the end of a leaf criterion's group, with
  its maximum in the Number of items cell, adds a task there, numbered next in its criterion. It's
  created when the record is saved. **+ add next** does the same in one press (§11).
- **Changing:** typing over a title or a number of items changes it. A maximum lower than a score
  already entered is refused: "Some scores are higher than this maximum."
- **A task's menu** (on its title): **Edit details** (the task form: Task name, Description
  (optional), Maximum score), **Fill empty cells with 0** (§11), and **Delete task**, which asks
  "Delete &lt;title&gt;?" ("Its &lt;n&gt; official scores in &lt;code&gt; &lt;section&gt; will be
  deleted too.", **Keep it** or **Delete task**) and deletes it at once.
```

After:

```md
- **Adding:** the **+** column at the end of a leaf criterion's group adds the group's next task
  there, numbered next in its criterion (§11); its title and number of items are typed in its
  header cells. It's created when the record is saved.
- **Changing:** typing over a title or a number of items changes it. A maximum lower than a score
  already entered is refused: "Some scores are higher than this maximum."
- **A task's menu** (the ▾ on its title, or right-clicking or long-pressing it; §11): **Edit
  details** (the task form: Task name, Description (optional), Maximum score; **Done** puts them in
  the record as unsaved changes), **Fill empty cells with 0** (§11), **Select column**, and
  **Delete task**, which asks "Delete &lt;title&gt;?" ("Its &lt;n&gt; official scores in
  &lt;code&gt; &lt;section&gt; will be deleted too when you save.", **Keep it** or **Delete
  task**).
- **A deleted task** stays on its sheet until the record is saved: struck through, "Deleted when
  you save", its cells read only and left out of the computed columns. **Restore task** in its menu,
  Undo or Discard changes brings it back. A task that was never saved is removed at once.
- **Every change waits for Save**: new and changed tasks, their details, and deleted tasks, as the
  cells do; Undo and Redo step through them (§11).
```

### S5 · §5, Official scores: Save and refused cells

Before:

```md
- **Save** ("Save &lt;n&gt; changes"; disabled with none) saves every unsaved change on every
  sheet of the record together: new and changed tasks and scores, and with attendance on, new
  sessions and marks (§10). All are saved, or none
  ("Saved."). Switching sheets keeps the unsaved cells. **Discard changes** asks "Discard
  &lt;n&gt; unsaved changes?" and puts every cell back.
- If a cell is refused, nothing is saved: each refused cell shows its message ("Enter a score
  between 0 and &lt;max&gt;.", checked in the browser first), the rest keep what was typed, each
  sheet tab with refused cells shows how many, and the record says "Fix the marked cells, then
  save again. Nothing was saved." A changed maximum the API refuses ("Some scores are higher than
  this maximum.", which also counts the students' own scores the professor can't see) is refused
  the same way.
```

After:

```md
- **Save** ("Save &lt;n&gt; changes"; disabled with none; also Ctrl+S) saves every unsaved change
  on every sheet of the record together: new, changed and deleted tasks with their details, and
  scores, and with attendance on, new and deleted sessions and marks (§10). A deleted task or
  session counts as one change. All are saved, or none ("Saved."). Switching sheets keeps the
  unsaved changes. **Discard changes** asks "Discard &lt;n&gt; unsaved changes?" and puts every
  cell, task and session back.
- If a cell is refused, nothing is saved: each refused cell is marked in the destructive colour,
  with its message ("Enter a score between 0 and &lt;max&gt;.", checked in the browser first) in a
  tooltip and, while it's chosen, in the status bar; the rest keep what was typed, each sheet tab
  with refused cells shows how many, and the record says "Fix the marked cells, then save again.
  Nothing was saved." A changed maximum the API refuses ("Some scores are higher than this
  maximum.", which also counts the students' own scores the professor can't see) is refused the
  same way.
```

### S6 · §5, History and Someone else changed it

Before:

```md
  to a score they already had."). A cell with changes shows a small "Changed" mark; pressing it
  lists the changes ("Changes to &lt;task&gt; for &lt;student&gt;", newest first: "&lt;old&gt; →
  &lt;new or no score&gt;, by &lt;who&gt; on &lt;when&gt;: &lt;reason&gt;"). The student sees the
  same list for their own scores on Subject Detail. Entering a first score isn't a change.
- **Someone else changed it:** if a task or score was saved elsewhere after the record loaded
  (another tab), nothing is saved, and that cell shows "This was changed since you opened it" with
  the newer value, while the other cells keep what was typed; the record says "Some scores were
  changed elsewhere. Nothing was saved; check them and save again." (`spec/api.md`, 409).
```

After:

```md
  to a score they already had."). A cell with changes has a small mark in its corner, and
  **Changes** in its menu and in the cell bar lists them ("Changes to &lt;task&gt; for
  &lt;student&gt;", newest first: "&lt;old&gt; → &lt;new or no score&gt;, by &lt;who&gt; on
  &lt;when&gt;: &lt;reason&gt;"). The student sees the same list for their own scores on Subject
  Detail. Entering a first score isn't a change.
- **Someone else changed it:** if a task or score was saved elsewhere after the record loaded
  (another tab), nothing is saved, and that cell is marked, with "This was changed since you opened
  it" in its tooltip and the status bar, and shows the newer value, while the other cells keep what
  was typed; a task deleted here but changed elsewhere is no longer deleted. The record says "Some
  scores were changed elsewhere. Nothing was saved; check them and save again." (`spec/api.md`,
  409).
```

(The sentence before it, "in "Reason for changing saved scores (optional)" beside Save", stays:
the field is still beside Save, in the toolbar.)

### S7 · `spec/roles/professor.md` §10, adding and deleting a session

Before:

```md
- **Adding a session:** typing a date into the empty date column at the end ("This class already
  has a session on that date."); it's created when the record is saved (§5). **+ Today** and
  **+ Next meeting** do it in one press, and a new date column starts with every student present
  (§11).
```

After:

```md
- **Adding a session:** the **+** column at the end of a term's dates adds a session on the date
  **+ Today** or **+ Next meeting** offers (§11); its date can be changed in its header before
  saving ("This class already has a session on that date."). It's created when the record is saved
  (§5), and a new date column starts with every student present (§11).
```

Before:

```md
- **Deleting a session:** the date's menu, **Delete session** ("Delete the session on
  &lt;date&gt;? Its marks are deleted too."), deletes it at once.
```

After:

```md
- **Deleting a session:** the date's menu, **Delete session** ("Delete the session on
  &lt;date&gt;? Its marks are deleted too when you save."), marks it as a deleted task is marked
  (§5) until the record is saved; **Restore session**, Undo or Discard changes brings it back.
```

### S8 · `spec/roles/professor.md` §11, the whole section

Before (the whole section as it is today):

```md
## 11. Working in the class record — `[BUILT]` (T-JM-67, T-JM-86, T-JM-88)

The record works like a spreadsheet (owner decision, 2026-12-02: faster, but still familiar to a
professor who used the Excel sheets).

- **Moving:** the arrow keys move between cells (left and right at the start or end of a cell's
  text), Tab and Shift+Tab along a row, Enter down and Shift+Enter up, across the title and
  Number of items rows, the scores and the attendance marks; computed columns are skipped.
- **Narrow screens:** the sheet scrolls sideways inside its own area, with the name column and the
  header rows kept in view; the page doesn't scroll sideways.
- **Selecting and copying:** Shift with the arrow keys, or dragging, selects a block. Ctrl+C (⌘C
  on a Mac) copies it as rows and tabs for Excel or Google Sheets; Delete or Backspace clears it.
- **Pasting:** a block copied from Excel or Google Sheets fills the cells from the selected one. A
  pasted value that isn't valid is marked, and nothing is saved until it's fixed.
- **Pasting by name:** a block whose first column holds students' names, pasted into the name
  column, goes to the student each name matches, whatever the order; each row's values fill the
  row from the first score column. Names match ignoring capitals, extra spaces, commas and word
  order ("Dela Cruz, Juan" matches "Juan Dela Cruz"). Rows that match no student, or more than
  one, aren't pasted: "Not pasted, no single student matches: &lt;names&gt;."
- **Filling:** Ctrl+D fills the selected block down from its top cell; Ctrl+R fills it right
  from its left cell.
- **Undo and redo:** Ctrl+Z, and Ctrl+Y or Ctrl+Shift+Z, step through the unsaved changes
  (typing, pastes and fills alike). Saving or discarding clears them. In a field outside the sheet
  (the reason, the task form), the keys undo that field's own typing only.
- **The toolbar** ("Working with cells") does the same without keys, for touch screens: **Undo**,
  **Redo**, **Select to here** (choose a cell, press it, then choose the block's last cell),
  **Copy**, **Clear**, **Fill down** and **Fill right**. A line under it lists the keys.
- **Fill empty cells with 0** (a task's menu) puts 0 in that task's empty cells, as unsaved
  changes. When the rule already counts empty tasks as zero, the menu says so: "This rule already
  counts empty tasks as 0."
- **+ add next**, at the end of each leaf criterion's group, labelled with the task it adds
  ("+ TLA.4"): the title continues the number at the end of the group's last task (TLA.3 → TLA.4,
  Quiz 2 → Quiz 3), a title with no number gets " 2", and the first task of an empty group is
  "&lt;criterion&gt; 1". Its Number of items cell is chosen, holding the group's last maximum
  (empty for the first task); Enter then moves to the first student's score.
- **+ Today (&lt;date&gt;)**, at the end of a term's attendance dates, while the class has no
  session today (in Manila); otherwise **+ Next meeting (&lt;date&gt;)**: the first date after the
  latest session that falls on a weekday the past sessions used (from two sessions or more), or a
  week after the latest session. A date the class already has is skipped. The new date shows in
  its header and can be changed before saving.
- **A new date column** starts with every student present, so only lates and absences are typed.
- **Collapsing:** each group-row heading and the computed columns' heading collapse their columns
  to one narrow column and back; kept in this browser.
- **Sorting:** the name, term grade and Absences headings sort the rows (by name by default). It
  changes only the order shown.
- **Highlighting:** a term grade below the rule's passing grade shows on the warning colour's tint
  with "Below passing" in its name for screen readers; a status of Consult or Drop shows on that
  tint (Drop in the destructive colour), beside its word.
- **Unsaved changes:** they're kept while the professor switches to the class's Students or Class
  settings tab and back. Leaving the class's page inside CompUGrade (a link, the sidebar or the
  browser's Back button) with unsaved changes asks first: "Leave without saving?" ("Your &lt;n&gt;
  unsaved changes in this class record will be lost.", **Stay** or **Leave**). Closing or
  reloading the tab asks too (the browser's own question).
```

After:

```md
## 11. Working in the class record — `[BUILT]` (T-JM-67, T-JM-86, T-JM-88, T-JM-96)

The record works like a spreadsheet (owner decision, 2026-12-02: faster, but still familiar to a
professor who used the Excel sheets; redesigned with the owner's decisions of 2026-12-03, T-JM-96).

- **Full screen:** the Class record tab opens in full screen: the sidebar, the app's header and
  footer, the back link, the class's heading and its tabs are hidden, and the toolbar starts with a
  menu named by the class's code and section that opens the class's Students, Class record and
  Class settings (unsaved changes are kept, as with the tabs). **Full screen** in the toolbar, or
  Esc when nothing else is open
  (below), leaves it; the choice is kept in this browser. Out of full screen the record fills the
  window below the class's tabs, without the footer.
- **The layout:** from top to bottom, the toolbar, the cell bar, the sheet, and the status bar with
  the sheet tabs. Only the sheet scrolls, with the header rows and the name column kept in view; the
  page doesn't scroll. Rows have one height (taller on touch screens), names stay on one line, and
  messages never show inside a cell.
- **Choosing and editing:** a cell is either chosen or being edited, and only the cell being
  edited is a text box. Clicking a cell chooses it; typing replaces what it holds; Enter, F2 or a
  double-click edits what it holds; Esc stops editing without changing it. Enter (down), Shift+Enter
  (up), Tab (right), Shift+Tab (left), an arrow key after typing, or clicking another cell keeps
  what was typed.
- **Moving:** the arrow keys always move between cells, the computed columns and footer rows
  included, so their values can be read; they can't be changed ("This column is worked out from
  the scores."). Tab and Shift+Tab move along a row and Enter and Shift+Enter down and up a column,
  skipping the computed columns, across the task row, the Number of items row, the scores and the
  attendance marks. Home and End go to the row's first and last cell, Ctrl+Home and Ctrl+End to
  the sheet's, Page Up and Page Down a screen up or down, and F6 between the toolbar, the cell bar,
  the sheet and the status bar.
- **The cell bar**, above the sheet, says where the chosen cell is ("Ana Cruz · Quiz 2 · out of
  20", "Quiz 2 · Number of items", "Ana Cruz · Dec 2 · P, L or A") and edits its value, and has
  **Changes** for a score with a history (§5).
- **The status bar**, below the sheet, has the sheet tabs (each with its count of cells to fix),
  the chosen cell's message or the record's last one, and with more than one score selected their
  **Count**, **Sum** and **Average** (1 decimal), counting only scores entered.
- **Selecting:** Shift with the arrow keys, Shift-clicking or dragging selects a block. Clicking a
  task's title selects its column, and clicking a student's name selects their row (also Ctrl+Space
  and Shift+Space); Ctrl+A selects every score and mark on the sheet. The chosen cell has a thick
  border and its row and column are tinted. Each sheet keeps its own selection, by student and
  task: sorting keeps the chosen cell, and collapsing keeps only what still shows.
- **Copying:** Ctrl+C (⌘C on a Mac) copies the selection as rows and tabs for Excel or Google
  Sheets; Delete or Backspace clears its scores and marks.
- **Pasting:** a block copied from Excel or Google Sheets fills the scores (or the marks) from the
  chosen cell, one value per task (or session); the **+** columns aren't counted. A block that would
  reach a collapsed group's columns isn't pasted, because a block from a spreadsheet has a value for
  every task and those values would otherwise land in the wrong tasks or out of sight: "This block
  reaches the hidden &lt;group&gt; columns. Show them first, then paste again, so each value lands on
  its own task." Values past the last task or the last student aren't pasted: "&lt;n&gt; values
  weren't pasted: the block runs past the last task or the last student." A pasted value that isn't
  valid is marked, and nothing is saved until it's fixed.
- **Pasting by name:** a block whose first column holds students' names, pasted onto the name
  column, goes to the student each name matches, whatever the order; each row's values fill the
  row from the first task, as pasting does. Names match ignoring capitals, extra spaces, commas
  and word order ("Dela Cruz, Juan" matches "Juan Dela Cruz"). Rows that match no student, or more
  than one, aren't pasted: "Not pasted, no single student matches: &lt;names&gt;."
- **Filling:** Ctrl+D fills the selected block down from its top cell; Ctrl+R fills it right from
  its left cell, as pasting does across the **+** and collapsed columns.
- **Undo and redo:** Ctrl+Z, and Ctrl+Y or Ctrl+Shift+Z, step through the unsaved changes, one
  entered cell, paste, fill, new or deleted task or session, or task's details at a time. Saving or
  discarding clears them. In a field outside the sheet (the reason, the task form), the keys undo
  that field's own typing only.
- **The toolbar**, one row: **Save** with the reason beside it (on narrow screens, on a line of
  its own while a saved score is changed), **Discard changes**, **Undo**, **Redo**, the cell tools
  (**Copy**, **Clear**, **Fill down**, **Fill right**, and **Select to here**: choose a cell, press
  it, then choose the block's last cell; on narrow screens one **Cell tools** menu), **Keyboard
  shortcuts** (also Ctrl+/, listing every key in this section), **View** (Number of items above or
  below the task names, §5) and **Full screen**. The buttons after Save are icons, each with its
  name as a tooltip.
- **Menus:** each heading's ▾, right-clicking it, or long-pressing it on a touch screen (Shift+F10
  or the Menu key from the keyboard) opens its menu: a task's (§5), a session's (§10), a group's
  and the computed columns' (collapsing, below), and the name's, the term grade's and Absences'
  (sorting, below). A cell's menu has **Copy**, **Paste**, **Clear**, **Fill down**, **Fill right**
  and, for a score with a history, **Changes**.
- **Touch screens:** tapping a cell chooses it without opening the keyboard; tapping the cell
  bar's field, or the chosen cell again, edits it in the cell bar, and **Done** or the keyboard's
  Enter keeps it and moves down. For a mark the cell bar has **P**, **L**, **A** and **Clear**.
  One finger scrolls the sheet; **Select to here** selects a block.
- **Fill empty cells with 0** (a task's menu) puts 0 in that task's empty cells, as unsaved
  changes. When the rule already counts empty tasks as zero, the menu says so: "This rule already
  counts empty tasks as 0."
- **The + column** at the end of each leaf criterion's group adds the group's next task, named in
  its tooltip ("Add TLA.4"): the title continues the number at the end of the group's last task
  (TLA.3 → TLA.4, Quiz 2 → Quiz 3), a title with no number gets " 2", and the first task of an
  empty group is "&lt;criterion&gt; 1". Its Number of items cell is chosen, holding the group's
  last maximum (empty for the first task); Enter then moves to the first student's score.
- **The + column** at the end of a term's attendance dates adds today's session ("Add today,
  &lt;date&gt;") while the class has none today (in Manila); otherwise the next meeting's ("Add the
  next meeting, &lt;date&gt;"): the first date after the latest session that falls on a weekday the
  past sessions used (from two sessions or more), or a week after the latest session. A date the
  class already has is skipped. The new date shows in its header and can be changed before saving.
- **A new date column** starts with every student present, so only lates and absences are typed.
- **Collapsing:** a group's menu and the computed columns' menu collapse their columns to one
  narrow column and back; kept in this browser.
- **Sorting:** the menus of the name, term grade and Absences headings (on the Summary sheet, the
  name, each term grade, the final grade and Absences) sort the rows once, A to Z or Z to A, lowest
  or highest first. The rows keep that order while scores change, until the professor sorts again
  or the record is opened again (by name at first); a new student goes last. Each sheet has its own
  order. It changes only the order shown.
- **Colours:** each criterion's group heading is tinted in its rule colour, with a bar in that
  colour over its tasks' headings; student rows are banded; the computed columns are on a grey
  tint and the attendance block on a green one. An unsaved cell has a mark in its corner, a refused
  one is on the warning tint with a mark in the destructive colour, and a deleted task or session is
  struck through. Colour is never the only sign: each has its words for screen readers.
- **Highlighting:** a term grade or final grade below the rule's passing grade shows on the warning
  colour's tint with "Below passing" in its name for screen readers; Consult shows on that tint and
  Drop on the destructive colour, beside their words.
- **Unsaved changes:** they're kept while the professor switches to the class's Students or Class
  settings tab and back. Leaving the class's page inside CompUGrade (a link, the sidebar or the
  browser's Back button) with unsaved changes asks first: "Leave without saving?" ("Your &lt;n&gt;
  unsaved changes in this class record will be lost.", **Stay** or **Leave**). Closing or
  reloading the tab asks too (the browser's own question).
- **Esc** closes an open menu; otherwise stops editing; otherwise shrinks a block to its chosen
  cell; otherwise leaves full screen.
```

### S9 · `spec/api.md` §5.6, the record's row

Before:

```md
| `PUT /api/classes/{id}/record` | its professor | `tasks`: new and changed tasks, each `{id, key, term, criterionKey, title, maxScore, updatedAt}` (`id` and `updatedAt` null and a browser-made `key` for a new one); `scores`: `{taskId, enrolmentId, officialScore, updatedAt}` as in `official-scores`, where `taskId` may be a new task's `key`, with no fixed limit: up to one per student and task of the class, the save's new tasks included, so a whole sheet saves at once (owner decision, 2026-12-03); `sessions`: new sessions, each `{key, term, heldOn}`; `marks`: `{sessionId, enrolmentId, status}`, where `sessionId` may be a new session's `key`, up to one per student and session of the class, the save's new sessions included; `reason` (optional, up to 200 characters) | 200: the saved tasks (each new one with its `key`), scores, sessions and marks. Everything is saved in one transaction, or nothing, and each change to a saved score writes a `score_changes` row in the same transaction (`spec/roles/professor.md` §5) | 409 with `current: {tasks, scores}`, each changed task or score as it is now; 422 with errors by path (`tasks.2.maxScore`, `scores.3.officialScore`, `sessions.0.heldOn`, `sessions.1.key`, `marks.4.status`, `marks.5.sessionId`, `marks.6.enrolmentId`) in the words of `spec/roles/professor.md` §5 and §10 ("Give each new session its own key.", "This session is not in this class.", "This student is not in this class."), under `scores` "There are more scores than this class's sheet holds.", under `marks` "There are more marks than this class's sheet holds.", and "Turn attendance on in Class settings first." under `sessions` (or `marks` when the save has no session) while attendance is off |
```

After:

```md
| `PUT /api/classes/{id}/record` | its professor | `tasks`: new and changed tasks, each `{id, key, term, criterionKey, title, description, maxScore, updatedAt}` (`id` and `updatedAt` null and a browser-made `key` for a new one; `description` optional, up to 255 characters, null or empty to clear); `deletedTasks`: saved tasks to delete with their scores, each `{id, updatedAt}`, up to one per task of the class (an id that isn't the class's, such as one deleted elsewhere, is skipped); `scores`: `{taskId, enrolmentId, officialScore, updatedAt}` as in `official-scores`, where `taskId` may be a new task's `key`, with no fixed limit: up to one per student and task of the class, the save's new tasks included, so a whole sheet saves at once (owner decision, 2026-12-03); `sessions`: new sessions, each `{key, term, heldOn}`; `deletedSessions`: saved sessions to delete with their marks, each `{id}`, up to one per session of the class (an id that isn't the class's is skipped); `marks`: `{sessionId, enrolmentId, status}`, where `sessionId` may be a new session's `key`, up to one per student and session of the class, the save's new sessions included; `reason` (optional, up to 200 characters) | 200: the saved tasks (each new one with its `key`), scores, sessions and marks, and the ids in `deletedTasks` and `deletedSessions` that were deleted. Everything is saved in one transaction, or nothing: the deletions first, so a new session may take a deleted session's date; a deleted task's scores and their `score_changes` go with it; each change to a saved score writes a `score_changes` row in the same transaction (`spec/roles/professor.md` §5) | 409 with `current: {tasks, scores}`, each changed or deleted task and each changed score as it is now; 422 with errors by path (`tasks.2.maxScore`, `tasks.3.description`, `scores.3.officialScore`, `sessions.0.heldOn`, `sessions.1.key`, `marks.4.status`, `marks.5.sessionId`, `marks.6.enrolmentId`) in the words of `spec/roles/professor.md` §5 and §10 ("Give each new session its own key.", "This session is not in this class.", "This student is not in this class.", "Use 255 characters or fewer."), "This task is deleted in this save." under `tasks.N.id` or `scores.N.taskId` for a task `deletedTasks` also has, "This session is deleted in this save." under `marks.N.sessionId`, under `scores` "There are more scores than this class's sheet holds.", under `marks` "There are more marks than this class's sheet holds.", under `deletedTasks` "There are more tasks to delete than this class has.", under `deletedSessions` "There are more sessions to delete than this class has.", and "Turn attendance on in Class settings first." under `sessions` (or `deletedSessions`, or `marks` when the save has neither) while attendance is off |
```

### S10 · `spec/data-model.md` §5, What stays in the browser

Not in the owner's list for this proposal, but the full-screen choice is a new browser key and this
list names every one, so it needs the same protocol.

Before:

```md
- `compugrade-record-collapsed`: the class record's collapsed column groups (`spec/roles/professor.md` §11, T-JM-88)
```

After:

```md
- `compugrade-record-collapsed`: the class record's collapsed column groups (`spec/roles/professor.md` §11, T-JM-88)
- `compugrade-record-full-screen` (`"on"` or `"off"`; on until the professor leaves full screen): whether the class record opens in full screen (`spec/roles/professor.md` §11, T-JM-96)
```

### S11 · `SPEC.md` §11, the changelog

Added at the end, with the date the change is written (the protocol's step 5):

```md
- **&lt;date&gt;:** `spec/roles/professor.md` §5, §10, §11: the class record redesigned as a spreadsheet: full screen by default, select first then type, a cell bar, a status bar with the sheet tabs at the bottom, header menus, colours with meaning, one-off sorting (the Summary sheet too), paste that skips the + columns and refuses hidden ones, and Edit details and deleted tasks and sessions waiting for Save (T-JM-96, owner approved).
- **&lt;date&gt;:** `spec/api.md` §5.6: the record's save takes task descriptions, `deletedTasks` and `deletedSessions` (T-JM-96, owner approved).
- **&lt;date&gt;:** §5 (`spec/data-model.md`): `compugrade-record-full-screen` in what stays in the browser (T-JM-96, owner approved).
```

### S12 · `SPEC.md` §2, the browser keys

`SPEC.md` §2 says "Only per-browser display choices stay in `localStorage`: the sidebar's minimised
state and the rule-card thumbnail." That has been incomplete since T-JM-86 (it misses the record's
two keys and `compugrade-display`). **Recommended:** replace it with "Only per-browser display
choices stay in `localStorage` (`spec/data-model.md` §5)." Optional; it isn't caused by this task.

---

## 6. The board blocks

To go after T-JM-95 in the **roles** section, in this order, when the owner asks (`AGENTS.md` §8,
board edits on a branch, `docs(board)`).

```md
### T-JM-96 · Professor: the class record redesign

- State: proposed
- Areas: professor (features, pages); layout (`frontend/src/components/layout/PageShell.jsx`: the full-screen mode); `frontend/src/components/ui/` (dropdown-menu, context-menu and kbd, through the shadcn CLI); services (`frontend/src/services/classes.js`); backend-api (`PUT /api/classes/{id}/record`: `SaveClassRecordRequest`, `ClassRecordController` and their Pest tests); tooling (`frontend/e2e/`, `frontend/scripts/screenshots.mjs`); docs/qa/ (`TASKS.md`, `COVERAGE.md`); `docs/BEHAVIOUR_CHECKLIST.md` (P10–P23); SPEC.md, spec/ (LOCK-spec, applying its approved text). No LOCK-data: no stored data changes
- Spec: `spec/roles/professor.md` §5, §10, §11, `spec/api.md` §5.6 and `spec/data-model.md` §5 (What stays in the browser), as approved in `docs/proposals/class-record-redesign.md` (applied in this task's PR, after the build). The owner's decisions of 2026-12-03: one task; full screen by default, kept in this browser; sheet tabs at the bottom; no grid library; Edit details and the deletes wait for Save. After T-JM-95 and T-JM-97
- Done when:
  - the Class record tab opens in full screen (no sidebar, header, footer, back link, class heading or class tabs; the class's parts in a compact menu named by its code and section), left with its button or Esc and kept in this browser; out of it the record fills the window; only the sheet scrolls, with its header rows and names frozen
  - the toolbar is one row (Save with the reason, Discard, Undo, Redo, the cell tools, Keyboard shortcuts with Ctrl+/, View with the Number of items choice, Full screen); the cell bar names and edits the chosen cell; the status bar holds the sheet tabs, the messages and Count, Sum and Average
  - cells are chosen first and edited second, with every key in the proposal's §2.3, as a W3C grid with roving tabindex; only the edited cell is a text box; rows keep one height (32px, 44px on touch)
  - on touch screens a tap chooses a cell without the keyboard, the cell bar edits it, and marks have P, L, A and Clear
  - headers are plain text with a ▾ menu and right-click; the + column adds a task or a session; colours, banding, tints, the focus cross and the corner marks follow the proposal's §2.6, every text pair at 4.5:1 or more
  - paste, paste by name and fill skip the + columns, refuse to reach collapsed columns and say what didn't fit; sorting is one-off; the selection is kept by student and column per sheet; the Summary sheet sorts and highlights; no Attainment row without outcomes
  - Edit details, Delete task and Delete session wait for Save, show as pending, and undo and redo cover them; `PUT /api/classes/{id}/record` takes descriptions, `deletedTasks` and `deletedSessions` in its one transaction, with Pest tests; `vendor/bin/pint --test` passes
  - one undo step per entered cell; Drop passes contrast
  - every promise of spec §11 and T-JM-95 still holds (paste by name, Ctrl+C, Ctrl+D, Ctrl+R, Delete, undo, Fill empty cells with 0, + Today and + Next meeting, everyone present, collapsing, below passing with words, the beforeunload question, kept across tabs, "Leave without saving?", undo keys outside the sheet)
  - Vitest covers each; the e2e professor flows are rewritten for the grid and add full screen, the pending deletes and a phone-sized run; the screenshots shoot the record in and out of full screen; QA-16, QA-20, QA-23 to QA-28 are rewritten and two tasks added (`docs/qa/WRITING_TASKS.md`); `COVERAGE.md` and the checklist's P10–P23 match; every touched screen is checked at 375, 768, 1024 and 1440; the common checks pass

### T-JM-97 · Tokens for the class record redesign

- State: proposed
- Areas: `frontend/src/index.css` (a rule file, `docs/TEAM_WORKFLOW.md` §5)
- Spec: none, and no behaviour change. The tokens and utility in `docs/proposals/class-record-redesign.md` §4, merged before T-JM-96
- Done when:
  - `--record-band`, `--record-attendance`, `--record-muted-foreground` (with their `@theme inline` names), `--shadow-record-cross`, `--shadow-record-selected`, `--spacing-record-row` (44px under the touch condition) and the `record-band` utility are added inside their groups, with a comment each; nothing existing is reordered or reformatted
  - the proposal's contrast table is checked again with the values as written
  - lint, format check, build and tests pass
```

---

## 7. The plan

### 7.1 Order

1. **Spec text approved** (S1–S12, both approvals each, or bundled if the owner says so). The
   text is applied in T-JM-96's own PR after the build, as T-JM-86 to T-JM-88 did.
2. **Board blocks on `main`** (owner asks; a `docs(board)` commit on a branch).
3. **T-JM-97** (tokens): one branch `Manla_style-record-tokens`, one commit
   `style(tokens): tokens for the class record redesign`, merged first.
4. **T-JM-96** on `Manla_feat-record-redesign`, claimed with LOCK-spec. Commits, each passing lint,
   format, build and tests:
   0. `chore(ui): add dropdown-menu, context-menu and kbd` (the shadcn CLI only, with their
      one-off values set to tokens, `AGENTS.md` §7)
   1. `feat(professor): the record's save takes task details and deletions` (back end and Pest)
   2. `feat(professor): pure functions for the grid` (`lib/recordGrid.js`, `getDataColumns`,
      deleted tasks and sessions, descriptions, paste placement, Count/Sum/Average, one-off sort
      orders, selection by identity; their tests)
   3. `feat(professor): Edit details and the deletes wait for Save` (`ClassRecord`, `TaskForm`'s
      Done, `services/classes.js`)
   4. `feat(professor): the record grid: choose first, then type` (`RecordGrid`, keys, pointer;
      replaces `RecordSheet`'s inputs). Starts with the clipboard check of R1
   5. `feat(professor): the toolbar, cell bar, status bar and keyboard shortcuts`
   6. `feat(professor): colours with meaning in the class record`
   7. `feat(professor): the class record in full screen` (`PageShell` `bare`,
      `ProfessorClassDetail`)
   8. `feat(professor): the class record on touch screens`
   9. `feat(professor): the Summary sheet sorts and highlights` (`SummarySheet` on `RecordGrid`)
   10. `style(tokens): remove the record sheet's old height` (`--spacing-record-sheet`)
   11. `test(professor): e2e for the redesigned class record`
   12. `chore(screenshots): the class record in and out of full screen`
   13. `docs(qa): the class record tasks after the redesign`
   14. `docs: the behaviour checklist's class record`
   15. `docs(spec): the class record redesign` (S1–S12 as approved) and the `chore(board)` done line
       and LOCK-spec free (asking for the PR number, as before)

Whether this is one PR or stacked PRs is Q10.

### 7.2 Tests that change

| File | What changes |
| --- | --- |
| `lib/record.test.js` | Kept; adds `getDataColumns` (no `+`, collapsed reported), deleted tasks left out of `buildRecordEntry` and the errors, descriptions and deletions in `getRecordPayload` and `countChanges`, 409 removal. The placeholder tests ("an empty column after each leaf's tasks") become the `+` column |
| `lib/recordShortcuts.test.js` | Kept; adds paste placement (skips `+`, refuses collapsed, counts what didn't fit) and Count/Sum/Average; `sortRows` gains the one-off order |
| `lib/recordAttendance.test.js` | Adds deleted sessions (payload, marks dropped, a deleted date free again) |
| `lib/recordGrid.test.js` (new) | Every key of §2.3 from each cell kind, skipping rules, Tab wrapping, the selection by identity across a sort, a collapse and a sheet switch |
| `components/ClassRecord.test.jsx` | **Rewritten.** All 27 tests query `<input>`s by label (`getByLabel("Lab 1 for Ana Grid")`); they become grid cells (`getByRole("gridcell", { name })`) and typing on a chosen cell. Same behaviours kept, plus: choose-then-type, Esc cancels, Enter/F2/double-click edit, one undo step per cell, paste across `+` and refused across collapsed (P3), one-off sort (P4), selection after a switch, sort and collapse (P5), pending Edit details, Delete task and Delete session with undo and the payload (P6), no text box until editing and the cell bar on a coarse pointer (P7, `matchMedia` mocked), messages in the status bar not the cell (P8), no Attainment row without outcomes and the View menu (P10), Count/Sum/Average, Ctrl+/, Ctrl+S, Esc order. T-JM-95's undo-outside-the-sheet test is kept |
| `components/SummarySheet.test.jsx` (new) | Sorting and highlighting (P9) |
| `pages/professor/ProfessorClassDetail.test.jsx` | Adds full screen: on by default on the record tab, hides the sidebar, header, footer, back link, heading and tabs; the class menu opens Students and Class settings with the unsaved changes kept, and the record comes back in full screen; the button and Esc leave it; kept in `localStorage`. T-JM-95's three tests change only where they type into a cell |
| `components/layout/PageShell.test.jsx` (new; there's none today) | `bare` renders only its children, without the sidebar, header or footer |
| `backend/tests/Feature/Api/ClassRecordTest.php` | The nine cases in §2.7 |
| `frontend/e2e/professor.spec.js` | The grid test, the leave-without-saving test, the demo roster test (40 pasted, paste by name onto a `rowheader`) and the settings and attendance test (the `+` date column instead of typing a date) are rewritten. New: full screen opens by default and Esc leaves it; Edit details and Delete task pending, undone, redone and saved; one test at 375 × 667 (tap a cell, enter in the cell bar, P/L/A). The `paste` helper stays: it dispatches on the chosen cell |
| `frontend/scripts/screenshots.mjs` | Sets `compugrade-record-full-screen` explicitly (as it does the sidebar); shots `professor-class-record` (full screen), `professor-class-record-windowed` and `professor-class-record-summary`; the comment about the Attendance tab goes |

### 7.3 Checks at 375, 768, 1024 and 1440

On the demo roster's CS301 BSCS-3A (`php artisan app:demo-roster --fresh`), in and out of full
screen, with attendance on:

- no horizontal page scroll; only the sheet scrolls, both ways; header rows and names stay frozen
  while scrolling both ways
- row height never changes while typing a wrong score, pasting, or opening a history
- toolbar stays one row (the reason on its own line only on phones with a saved score changed)
- every control at least 44px at 375, 768 and 1024 (touch), and on a touch laptop at 1440
- no text under 14px; no clipped header text without its tooltip
- the sheet tabs reachable at 375 (scrolling tabs), the badges visible
- keyboard only: every key of §2.3, focus always visible, F6 leaves the sheet
- screen reader: NVDA + Chrome and VoiceOver + Safari read the cell, its column and row headers,
  "Below passing", "Unsaved", the refused message, and the edit mode
- `npm run screenshots` before and after, compared

### 7.4 QA tasks (`docs/qa/TASKS.md`, by `docs/qa/WRITING_TASKS.md`)

No task names a screen or button, so most goals stand; the **steps** and **expected results** change
where they describe typing into empty columns, inline messages or the "Changed" link.

| Task | Change |
| --- | --- |
| QA-16 | Step 5 "type its two tasks" becomes "add its two tasks"; expected: the `+` column, Save count unchanged |
| QA-20 | Expected: the reason field beside Save in the toolbar; the history is reached from the cell's corner mark (Changes in its menu or the cell bar), not a "Changed" link |
| QA-23 | Step 2 "Type the task Lab 2" becomes "Add the task Lab 2"; expected: a refused paste is marked in red with its message in the tooltip and the status bar; "values didn't fit" when a block is too big |
| QA-24 | Expected: the record opens in full screen; the Number of items choice is under View; the `+` column replaces "an empty column after its tasks"; the "No course outcomes yet" line is in the footer; Count, Sum and Average for a selected column (an extra check: Lab 1's average) |
| QA-25 | Expected: 55 marked in red, message in the tooltip and status bar (not under the cell); after Discard, the `+` column stays after Lab 2 |
| QA-26 | Expected: "+ Lab 3" becomes the `+` column with "Add Lab 3" in its tooltip; Fill down by Ctrl+D or the cell tools; one undo step for the fill; hiding Labs from its menu; sorting by the Midterm grade happens once (typing doesn't move rows); paste by name the same |
| QA-28 | Steps: the dates are added with the `+` column and yesterday's changed in its header; expected: the count is 2 sessions + 2 marks per student, everyone present first ("Save 4 changes" with only the tester's student, "Save 84 changes" with the 41 of `qa:roster`, F5) |
| **New, after QA-26:** "Tidy up the Midterm" (professor, nothing saved) | Goal: Lab 2 is renamed "Lab 2 · Forms" with a description, and the task you added by mistake is deleted, both waiting; you took the deletion back and put it back, then threw everything away, so the class is as it was. Expected: the pending marks, "Deleted when you save", undo and redo of the delete, Discard's count |
| **New, after it:** "The Midterm on your phone" (professor, nothing saved) | Goal: on a phone, you entered your student's Midterm Exam score and one mark, saw the class's lowest grades, and threw it away. Expected: full screen on the phone, no keyboard until editing, the cell bar, P/L/A |

The two new tasks change no data (like QA-25 and QA-26), so they need no checkpoint; they start
from `professor-midterm`. Inserting them renumbers QA-27…QA-50 as QA-29…QA-52 (rule 7), and
`COVERAGE.md`'s QA numbers with them; its class-record rows (lines 43, 45, 46, 105, 107) get the
full screen, cell bar, status bar, menus, touch and pending deletes. `vendor/bin/pest
tests/Feature/Qa` must pass; then the owner runs `qa:tasks-load` on the test site. They're inserted
now and the tasks after them renumbered (owner's answer to Q12).

---

## 8. Risks and open questions

### Open questions (each with my recommendation)

**The owner's answers (2026-12-03):** the new browser key (S10) stays in; Q1 yes, with the refusal
explained (§2.9); Q2 the class's parts may show in full screen while relevant and compact (the
class menu, §2.1); Q3 yes; Q4 yes; Q10 yes; Q12 insert now; Q5–Q9, Q11 and Q13–Q15 as recommended. The text
above follows them, and no question is open.

| # | Question | Recommendation | Owner |
| --- | --- | --- | --- |
| Q1 | A pasted or filled block that would reach a collapsed group's columns: skip the hidden columns, or refuse? | **Refuse**, explaining why. A block from Excel has every task column, so skipping the hidden ones would shift values into the wrong tasks, and writing into hidden cells puts values where the professor can't see them. Refusing is one extra click and never wrong | Yes, explained: §2.9 and the message in S8 |
| Q2 | Should full screen also hide the class's tabs (Students, Class record, Class settings)? They aren't in your list | Hide the row; the class's code and section start the toolbar | The parts may show while relevant and compact: a menu named by the class's code and section, no row of its own |
| Q3 | Esc's order: close a menu → stop editing → shrink a block → leave full screen? | **Yes.** Pressing Esc twice after typing can leave full screen; nothing is lost (it's only the layout) and the button brings it back. The alternative (only the button leaves) contradicts your decision | Yes |
| Q4 | Keep "Delete &lt;title&gt;?" now that deleting can be undone? | **Keep it**, with "when you save" added. It deletes official scores that students see; one question is cheap | Yes |
| Q5 | Should the arrow keys stop on computed columns and footer rows (today they're skipped)? | **Yes** for arrows (a screen reader user can't read the grades otherwise, and Excel does the same); Tab and Enter still skip them | Yes |
| Q6 | Add Ctrl+S to save? Not in your list | **Yes**: Sheets and Excel professors press it by habit, and today it opens the browser's "Save page" | Yes |
| Q7 | Hide the app footer on the Class record tab out of full screen too? | **Yes**: the page doesn't scroll there, so the footer would be cut off anyway | Yes |
| Q8 | "Save, Discard, Undo and Redo as icons": Save too? | **Save keeps its words** ("Save 3 changes", an icon before them; on phones the icon and the number), because the count is how the professor knows what will be saved; Discard, Undo and Redo are icons | Yes |
| Q9 | One-off sorting: per sheet, and forgotten when the record is opened again? | **Yes to both**: Excel's sheets sort independently, and a stored order would surprise a professor next week | Yes |
| Q10 | One PR, or stacked PRs merged together (as T-JM-6)? | **Stacked**, one task: (a) back end and `lib/`; (b) the grid, toolbar, cell bar and status bar; (c) colours, full screen and touch; (d) Summary, e2e, screenshots, QA, checklist and the spec. Each is reviewable; together they're one change | Yes |
| Q11 | `PATCH /api/tasks/{id}`, `DELETE /api/tasks/{id}` and `DELETE /api/class-sessions/{id}` won't be used by the app any more. Remove them? | **Keep them** for now (the spec lists them and nothing breaks); removing routes is its own small task if you want it | Yes |
| Q12 | Two new QA tasks renumber QA-27 to QA-50. Insert them now, or at the end of the term after QA-50? | **Insert now** if no tester is past QA-26 on the test site; otherwise add them at the end until the term restarts. I couldn't check the test site's progress from here; `qa_assignments` points at `qa_task_id`, but I'm not sure how `qa:tasks-load` matches renumbered tasks, so this needs a look before loading | Insert now |
| Q13 | Values count in the computed columns when entered (Enter, Tab, an arrow, Done), not on each keystroke | **On entry**: grades don't flicker mid-number, and it's what spreadsheets do. Spec S3 says "as soon as it's entered" | Yes |
| Q14 | `SPEC.md` §2's list of browser keys (S12) | **Fix it** in the same spec PR; optional | Yes |
| Q15 | F3 (`criteria-3` text in the rule pill editor, 3.40:1) and F6 (the checklist's "coming soon") | **Separate small tasks**; outside T-JM-96's Areas | Yes |

### Risks

| # | Risk | Mitigation |
| --- | --- | --- |
| R1 | **Copy and paste without a text box.** Browsers fire `copy` and `paste` on a focused non-editable element, but I'm not sure every browser does it the same way (Safari is the usual exception for `copy` with nothing selected) | First step of commit 4: a spike with Playwright in Chromium, Firefox and WebKit. Fallback: copy through `navigator.clipboard.writeText` on Ctrl+C's keydown, and if `paste` doesn't fire, a visually hidden text area holds focus while the grid points at the chosen cell with `aria-activedescendant` (what Sheets does) |
| R2 | **The rewrite is large** (`ClassRecord.jsx` is 1,211 lines, `RecordSheet.jsx` 791) and could lose a §11 promise | The pure logic moves to `lib/` with tests first (commit 2); the "kept" list in §3 is a checklist in the PR; T-JM-88's tests are rewritten, not dropped |
| R3 | **Speed**: an arrow press re-renders the sheet; the demo class is 41 × about 60 cells per term | Fewer elements than today (no 2,400 inputs); rows memoised, the selection drawn from a set; measured on the demo roster with React's profiler before and after |
| R4 | **Screen readers** handle the grid pattern differently | NVDA + Chrome and VoiceOver + Safari in §7.3; every cell keeps its text name; the edit mode is announced through the status line |
| R5 | **Full screen by default surprises** a professor who expects the sidebar | The toolbar's first item is the class's code; Esc and the button are obvious; the choice is remembered |
| R6 | **Touch**: double-tap zoom on iOS, long-press selecting text | `touch-manipulation` and `select-none` on the sheet; tested in the 375 e2e run and by hand on a phone |
| R7 | **QA testers mid-term** see a different record from the one their earlier tasks described | The QA rewrite lands in the same PR; the owner reloads the tasks (Q12) |
| R8 | **`useBlocker` and full screen**: the class tabs hidden in full screen must not change T-JM-95's behaviour | ProfessorClassDetail's tests for T-JM-95 run in both modes |

---

## 9. Sources

The owner's research (2026-12-03):

- Google Sheets, freeze rows and columns: https://support.google.com/docs/answer/9060449
- Google Sheets, keyboard shortcuts: https://support.google.com/docs/answer/181110
- Excel, freeze panes: https://support.microsoft.com/en-gb/office/freeze-panes-d966cd56-4ba7-45f5-9465-da42145b9bcd
- Excel, shading alternate rows: https://support.microsoft.com/en-us/Excel/apply-shading-to-alternate-rows-or-columns-in-a-worksheet
- Excel, Focus Cell: https://techcommunity.microsoft.com/blog/excelblog/focus-cell-is-now-generally-available-everywhere/4303454
- Airtable, row height: https://support.airtable.com/docs/row-height
- W3C ARIA Authoring Practices, the grid pattern: https://www.w3.org/WAI/ARIA/apg/patterns/grid

Contrast ratios were computed with the WCAG 2.2 relative-luminance formula, the overlays
composited onto the tint underneath.
