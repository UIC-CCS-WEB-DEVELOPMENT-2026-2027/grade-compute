# Proposal: a faster, roomier class record

Written 2026-12-30 from a design conversation with the owner, who approved it the same day.
**None of this is the spec.** Each change to `SPEC.md` or `spec/` goes through the protocol in
`AGENTS.md` §2.

Marks used below: **[Owner]** is a decision the owner made on 2026-12-30. **[Proposed]** is a call
made while writing this document, for the owner to check. §11 lists every one.

## 1. Why

Professors come to CompUGrade from Excel and Google Sheets. The class record is where they spend most
of their time, and today it feels behind those apps:

- **It's slow.** Every key redraws the whole sheet: about 3,470 cells for 40 students and 26 tasks.
- **The top takes too much room.** On a 1366×768 laptop, 114px of bars sit above the sheet and 14
  students fit.
- **Basics are missing:** the fill corner, cut, finding a student, scrolling while dragging, and
  changing a column's width.
- **Task names repeat.** The **+** column looks only at its own group, so CO1 can get a second TLA.5.
- **The chosen cell has no border.** The spec promises a thick one (`spec/roles/professor.md` §11),
  but a style cancels it.

**Goals**

- Typing and moving feel instant, on a slow laptop too.
- More students on screen, with the bar out of the way when it isn't needed.
- What a professor's hands already know from Excel or Google Sheets works here.
- No two tasks in a term share a name.

**Non-goals**

- Importing and exporting Excel files. That is the next design, and it builds on this one.
- Typing formulas into cells. The rule works the grades out.
- Selecting several separate blocks with Ctrl+click.
- Offline use, or two people editing at once.
- Any change to how a grade is computed or rounded, or to what students and parents see.

**Anti-goals: this has failed if**

- a score lands in the wrong cell, or is lost, when a professor types fast
- something the record does today is gone or harder to find
- unsaved changes can be out of sight

## 2. Approaches considered

| Approach | For | Against |
| --- | --- | --- |
| **Improve our own grid** | Keeps every rule the record has (refused scores, one-step undo, attendance marks, saving all or nothing). No new dependency. The trial was the fastest | We build the missing basics ourselves |
| Build on RevoGrid | Its look, column resizing and drawing only what shows come ready-made | In the test, fast typing put scores in the wrong cells (11, 12, 13 became 11, 2, 13), and the record's rules would still have to be rebuilt on top |
| Leave the grid, fix only the bars and names | Smallest change | The slowness stays, and it is the biggest complaint |

**Chosen: our own grid [Owner]**, with other spreadsheets as references for features and speed. The
owner likes RevoGrid's look, and that comes across without the library.

A throwaway trial proved the approach. Its code isn't kept: the real version is written properly, with
tests. What the trial measured, with 40 made-up students and 26 tasks:

| | Today | Trial |
| --- | --- | --- |
| Cells drawn | about 3,470 | about 490 |
| One key, on the owner's PC | 35–150 ms | 3–15 ms |
| One key, processor slowed 4 times | about 190–300 ms | arrows and typing 15–45 ms, Enter 35–70 ms |
| Memory the page uses | about 60 MB | about 17 MB |
| Space above the sheet, 1366×768 | 114px | 40px, or 0px with the bar hidden |
| Students that fit, 1366×768 | 14 | 18, or 19 with the bar hidden |
| Students that fit, 375×667 phone | 4 | 8, or 9 with the bar hidden |

The times are from quiet runs. With other work running, both versions took two to five times longer, and
the trial stayed far ahead.

## 3. Speed

**Only what shows is drawn**, with a few rows and columns beyond each edge. A cell redraws only when
something it shows has changed.

- The chosen cell is always drawn, even when it's scrolled away, so typing and the arrow keys never
  lose their place.
- Screen readers still hear the full size and position: the sheet states its total rows and columns,
  and each cell its own row and column number.
- Because the browser's own Find can't see rows that aren't drawn, the record gets its own (§6.3).

**Targets**, for 60 students and 60 tasks, with the processor slowed 4 times: half of the arrow and
typing keys within 50 ms, and half of the Enter keys within 100 ms. **[Proposed]**

**Fast typing is the safety check.** Five two-digit scores typed down a column at 20 ms between keys
must land in the right cells, every time, in 20 runs. Today's version crashed twice in the trial's
typing test and then not once in nine more tries; the cause isn't known, so these runs also watch for a
crash.

## 4. The look **[Owner]**

As in the trial, after RevoGrid: white cells, thin lines, and light grey headings and names.

- A criterion's colour is a line under its group heading instead of a tint over it.
- Rows aren't banded, and attendance isn't green. Its heading names it.
- The chosen cell has a thick border in the primary colour, and its row and column headings are tinted.
- The warning tint for a grade below passing, and the marks for unsaved, refused and deleted cells, stay
  as they are, with their words for screen readers.
- Numbers line up on the right, as in Excel and Google Sheets. **[Proposed]** The trial has them on the
  left.
- A group's name (CO1) stays in view while its columns scroll past. **[Proposed]**
- The Summary sheet gets the same look, so the tabs match.

Every colour is a token in `frontend/src/index.css`. The trial's text contrast is 5.35:1 or better
(WCAG AA asks for 4.5:1).

## 5. The bar

### 5.1 One row

The toolbar and the cell bar become one 40px row on a computer:

```
 [⌃] QA203 · BSIT-2A ▾ [Save 3] ✕ ↶ ↷   Cruz, Ana · TLA.2 · out of 20 [ 17        ]   ⋯  ⌨  ⛶
 ┌───────────┬───────────────────────────────┬────────────────────────
 │ Student   │              CO1              │              CO2
```

- **In the ⋯ menu:** Find a student, Copy, Cut, Clear, Fill down, Fill right, Select to here, and where
  the Number of items row goes (today's **View** menu).
- **The reason** for changing saved scores moves to the status bar, and shows only while a saved score is
  changed. It keeps its 200 characters and its explanation. **[Proposed]**
- **On a phone** there are two lines: the buttons, then the chosen cell with its field and **Done**.
  Discard and Redo move into **⋯**. For an attendance mark, **P**, **L**, **A** and **Clear** take the
  field's place.
- Outside full screen the row is the same, without the class menu.

### 5.2 Hiding it **[Owner]**

One button hides and shows the bar, and it stays in the same spot: the bar's far left, then the sheet's
top-left corner beside "Student".

```
 ┌──────────────────────┬────────────────────────
 │ [⌄] Student [Save 3] │         CO1
```

- **⌃** hides the bar and **⌄** shows it. Ctrl+Shift+F does both, as Google Sheets' compact controls do
  ([shortcut list](https://support.google.com/docs/answer/181110?hl=en&co=GENIE.Platform%3DDesktop)).
- While the bar is hidden, the button has a light outline, so it's quiet but findable. **[Proposed]**
- **Save** shows in that corner whenever something is unsaved.
- The bar shows by default, and the choice is kept in this browser.
- After a click, typing goes on in the chosen cell. After a key press, focus stays on the button.
- **On a phone** only the buttons hide. The line for typing stays, because that is where a phone types.
- **On a tablet** there is no hide button: the typing line shares that row, so hiding frees nothing. If
  the bar is already hidden when a window gets that narrow, the show button stays.
- With a rule that has no groups, the corner is one row high; the button fits it, and the row grows to
  44px on touch screens.
- On the Summary sheet, Save must not cover the name's sorting menu. (It does in the trial.)

Hovering over the top edge to show the bar was considered and dropped: the headings are right there, so
it would open by accident and cover them, and touch screens have no hover.

## 6. The missing basics

Every one follows today's rules: a refused value is marked, one action is one undo step, collapsed and
**+** columns are treated as pasting treats them, and nothing is saved until Save.

### 6.1 Fill corner

The chosen cell or block has a small square at its bottom-right corner, as Excel has
([fill handle](https://support.microsoft.com/en-us/office/display-or-hide-the-fill-handle-80918200-9ae9-4615-93c9-13d4f1496f81)).
Dragging it down or right repeats the block's values, as Ctrl+D and Ctrl+R do. It never makes a series
(17, 18, 19), because scores aren't one. **[Proposed]** It isn't shown on touch screens, where one
finger scrolls; Fill down and Fill right are in the ⋯ menu.

### 6.2 Cut

Ctrl+X, and **Cut** in the cell and ⋯ menus, copies the block and clears it at once. **[Proposed]** In
Excel and Google Sheets the cells wait until you paste. Clearing at once is simpler and harder to get
wrong: the empty cells show as unsaved, and one Ctrl+Z brings them back.

### 6.3 Find a student

Ctrl+F, or **Find a student** in the ⋯ menu, opens a small field over the sheet.

- It matches any part of a name, ignoring capitals and accents, and goes to the first match as you type.
- Enter goes to the next match and Shift+Enter to the one before. It says "2 of 3", or "No student
  matches."
- Esc closes it with that student's row in view, and the chosen cell in it, in the same column as before.

### 6.4 Scrolling while dragging

Dragging a block or the fill corner past the sheet's edge scrolls that way, faster the further out.

### 6.5 Column widths

- Dragging the right edge of a task's heading, or of the name column, changes its width.
  Double-clicking the edge fits it to its name.
- **Fit to name** and **Reset width** in the heading's menu do it without dragging.
- Widths stay in this browser. Copying, pasting and saving don't depend on them.

This is the least needed of the five, so it's built last and can be dropped. **[Proposed]**

## 7. Task names

**The rule [Owner]:** no two tasks of a class have the same name in the same term, whatever their
course outcome. The next term may use the names again, as the owner's undergraduate sheet does.

- **The same name** means the same apart from capitals, spaces, dots and dashes: "TLA 1", "TLA.1" and
  "tla1" are one name. Between two digits a dot still counts, so "Quiz 1.1" isn't "Quiz 11".
- **The + column** continues its group's last number, past every number the term already uses: with
  TLA.1–4 in CO1 and TLA.5–8 in CO2, both offer TLA.9. An empty group continues from the groups with the
  same criterion name.
- **Existing tasks are never renumbered** by adding or deleting one, because students have seen those
  names.
- **Typing a used name** marks the heading at once: "Another task this term is already named TLA.1."
  Nothing is saved until it's changed.
- **What counts is the result of the save:** swapping two names, or reusing the name of a task deleted in
  the same save, is fine.
- **Names that already repeat** are left alone until someone renames them, so no class is locked out of
  saving. **[Proposed]**
- **The server checks it too**, on all three routes that take a name, inside the lock each save already
  holds, so two tabs can't both add TLA.9.
- Students' own custom tasks aren't checked.

There is no database change. A unique index isn't possible while old repeats are allowed.

**For the Excel design:** the owner's Master's sheet repeats AT1 and AT2 under every CO. Import has to
rename them (the recommendation is AT1 to AT8, shown before anything is saved). That is still the
owner's decision, and nothing here depends on it.

## 8. Spec changes

The exact before and after text is written once this design is approved, and goes through the protocol as
one bundle.

| Where | What changes |
| --- | --- |
| `spec/roles/professor.md` §5 | Number of items moves from **View** to **⋯**; task names don't repeat in a term; where the reason shows |
| `spec/roles/professor.md` §11 | The one-row bar, hiding it, the status bar's reason field, the fill corner, Cut, Find a student, scrolling while dragging, column widths, how **+** picks a number, the colours, and the new keys |
| `spec/api.md` §5.6 | The new 422 message on `POST /api/classes/{id}/tasks`, `PATCH /api/tasks/{id}` and `PUT /api/classes/{id}/record` |
| `SPEC.md` §11 | One Changelog line per change |

`spec/data-model.md` and `spec/grading-rules.md` don't change.

## 9. Order of work

Each step is one board task and one pull request, and leaves the app working.

1. **The chosen cell's border.** A one-line fix, live first.
2. **Task names.** The rule on the server and in the record. The Excel import needs it.
3. **The new grid and its look**, with the Summary sheet. Everything the record does today still works.
4. **The one-row bar and hiding it.**
5. **Fill corner, cut, find a student and scrolling while dragging.**
6. **Column widths.**

After step 5: new screenshots, the QA tasks that name moved buttons, and the Code Defense Guide's
chapters. T-JM-99 (Safari copy and paste) is best done after step 5 too, so it tests the new version.

## 10. How we know it works

- **The record's existing tests keep passing.** A test is changed only where §8 changes the spec. In the trial,
  144 of 149 passed: four failed because something moved on purpose, and one showed a real gap (a
  finalized class still offered a menu on its date headings), which step 3 must not have.
- **New unit tests:** naming, with the same list of examples for the server and the browser; which rows
  and columns are drawn; filling, cutting and finding.
- **New Pest tests:** a repeated name refused on all three routes, swaps and delete-then-reuse allowed,
  and old repeats still saving.
- **New end-to-end tests in a real browser:** fast typing, typing after scrolling away, hiding the bar
  with unsaved changes, the fill corner, and Find.
- **By hand:** 375, 768, 1024 and 1440 wide, a keyboard only, and a screen reader on the new grid.
- **Speed** is measured with a script and written in `docs/LOAD_PERFORMANCE.md`. It isn't a CI check,
  because timings on shared machines vary too much.
- The build stays inside the bundle-size budget.

## 11. Decisions to check

**The owner's:** our own grid with others as references; RevoGrid's look; a slim bar that can be hidden,
with the button in the corner; no repeated task names in a term.

**Proposed here:**

1. Numbers line up on the right (§4).
2. A group's name stays in view while scrolling (§4).
3. The reason field shows only when a saved score changes, in the status bar (§5.1).
4. A light outline on the button while the bar is hidden (§5.2).
5. The fill corner repeats values and never counts up (§6.1).
6. Cut clears at once (§6.2).
7. Column widths come last and can be dropped (§6.5).
8. Names that already repeat are left alone (§7).
9. The speed targets (§3).

**Left to the builder:** how the grid is split into files, how drawing only what shows is written, the
exact row heights within the token sizes, and how widths are stored.
