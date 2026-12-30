# Spec text: the class record upgrade

The exact changes to the spec for [`class-record-upgrade.md`](class-record-upgrade.md), which the owner
approved on 2026-12-30. **Waiting for the owner's approval; nothing here is in the spec yet.**

It is approved as one bundle and applied in five parts. Each part goes in with the pull request that
builds it, so the spec and the app never disagree. If building a part shows its text is wrong, the new
wording comes back to the owner first.

"Before" is the text in the spec on `main` at `c2f3703`. "…" stands for text that stays as it is.

| Part | Built in | Files |
| --- | --- | --- |
| A. Task names | T-JM-199 | `spec/roles/professor.md` §5, §11; `spec/api.md` §5.6 |
| B. The new grid and its look | T-JM-200 | `spec/roles/professor.md` §11 |
| C. The one-row bar | T-JM-201 | `spec/roles/professor.md` §5, §11 |
| D. Fill corner, cut, find, scrolling while dragging | T-JM-202 | `spec/roles/professor.md` §11 |
| E. Column widths | T-JM-203 | `spec/roles/professor.md` §11 |

The chosen cell's border (T-JM-198) needs no change: §11 already promises it.

## Part A. Task names

### A1. `spec/roles/professor.md` §5, a new bullet after "**Changing:**"

**After:**

> - **Names don't repeat in a term** (owner decision, 2026-12-30): a new or renamed task can't have the
>   name of another of the class's tasks in the same term, whatever its criterion. Another term may use
>   the name again. Names are compared ignoring capitals, spaces, dots and dashes ("TLA 1", "TLA.1" and
>   "tla1" are one name), except between two digits ("Quiz 1.1" isn't "Quiz 11"). The heading is marked
>   as soon as the name is typed: "Another task this term is already named &lt;title&gt;.", and nothing
>   is saved until it's changed. What counts is the record as the save leaves it, so two tasks can swap
>   names, and a deleted task's name can be used again in the same save. Names that already repeated
>   before this rule stay until someone changes them.

### A2. `spec/roles/professor.md` §11, "**The + column** at the end of each leaf criterion's group"

**Before:**

> … the title continues the number at the end of the group's last task (TLA.3 → TLA.4, Quiz 2 → Quiz 3),
> a title with no number gets " 2", and the first task of an empty group is "&lt;criterion&gt; 1". …

**After:**

> … the title continues the number at the end of the group's last task (TLA.3 → TLA.4, Quiz 2 → Quiz 3),
> past every number the term already uses: with TLA.1 to TLA.4 in CO1 and TLA.5 to TLA.8 in CO2, both
> offer TLA.9. A title with no number gets " 2". The first task of an empty group continues from the
> groups whose criterion has the same name, or is "&lt;criterion&gt; 1" when none has a task. Adding or
> deleting a task never renames another. …

### A3. `spec/api.md` §5.6, after the paragraph that starts "Tasks are built (T-JM-67)"

**After:**

> A new or renamed task with the name of another of the class's tasks in the same term is a 422 on `title`
> (`tasks.N.title` in `PUT /api/classes/{id}/record`): "Another task this term is already named
> &lt;title&gt;." (T-JM-199). `POST /api/classes/{id}/tasks`, `PATCH /api/tasks/{id}` and the record's
> save all check it, inside the save's lock, against the tasks as the save leaves them, and compare names
> as `spec/roles/professor.md` §5 does.

## Part B. The new grid and its look

### B1. `spec/roles/professor.md` §11, "**The layout:**"

**Before:**

> … Rows have one height (taller on touch screens), names stay on one line, and messages never show inside
> a cell.

**After:**

> … Rows have one height (taller on touch screens), names stay on one line, numbers line up on the right,
> and messages never show inside a cell. A group's name stays in view while its columns scroll past. Only
> the rows and columns in view, and a few beyond them, are drawn, so a large class stays fast; screen
> readers still hear the sheet's full size and each cell's place in it.

### B2. `spec/roles/professor.md` §11, "**Selecting:**"

**Before:**

> … The chosen cell has a thick border and its row and column are tinted. …

**After:**

> … The chosen cell has a thick border, its row is lightly tinted, and its student's name and column
> heading are tinted more. …

### B3. `spec/roles/professor.md` §11, "**Colours:**"

**Before:**

> - **Colours:** each criterion's group heading is tinted in its rule colour, with a bar in that
>   colour over its tasks' headings; student rows are banded; the computed columns are on a grey
>   tint and the attendance block on a green one. An unsaved cell …

**After:**

> - **Colours:** cells are white, with thin lines between them; headings and names are on light grey, and
>   the computed columns on a fainter one. Each criterion's group heading has a line under it in its rule
>   colour. The Summary sheet looks the same. An unsaved cell …

## Part C. The one-row bar

### C1. `spec/roles/professor.md` §5, "the **Number of items** row"

**Before:** "as the professor chooses in the record's **View** menu"

**After:** "as the professor chooses in the bar's **⋯** menu (§11)"

### C2. `spec/roles/professor.md` §5, "**History**"

**Before:**

> … (optional, up to 200 characters, in "Reason for changing saved scores (optional)" beside Save, which
> applies to every changed cell of that save: … A cell with changes has a small mark in its corner, and
> **Changes** in its menu and in the cell bar lists them …

**After:**

> … (optional, up to 200 characters, in "Reason for changing saved scores (optional)" in the status bar,
> shown only while a saved score is changed, which applies to every changed cell of that save: … A cell
> with changes has a small mark in its corner, and **Changes** in its menu and in the bar lists them …

### C3. `spec/roles/professor.md` §11, "**Full screen:**"

**Before:** "and the toolbar starts with a menu named by the class's code and section that opens"

**After:** "and the bar has a menu named by the class's code and section that opens"

**Before:** "**Full screen** in the toolbar, or Esc"

**After:** "**Full screen** in the bar, or Esc"

### C4. `spec/roles/professor.md` §11, "**The layout:**"

**Before:** "from top to bottom, the toolbar, the cell bar, the sheet, and the status bar with the sheet
tabs."

**After:** "from top to bottom, the bar, the sheet, and the status bar with the sheet tabs."

### C5. `spec/roles/professor.md` §11, "**Moving:**"

**Before:** "F6 between the toolbar, the cell bar, the sheet and the status bar."

**After:** "F6 between the bar's buttons, its cell field, the sheet and the status bar, skipping what is
hidden."

### C6. `spec/roles/professor.md` §11: "**The cell bar**" and "**The toolbar**" are removed, and these take the place of "**The cell bar**"

**Before:** the bullets that start "**The cell bar**, above the sheet, says where" and "**The toolbar**,
one row:", whole.

**After:**

> - **The bar**, one row above the sheet: the button that hides it (below); in full screen, the class's
>   menu; **Save**, **Discard changes**, **Undo** and **Redo**; where the chosen cell is ("Ana Cruz ·
>   Quiz 2 · out of 20", "Quiz 2 · Number of items", "Ana Cruz · Dec 2 · P, L or A") with a field that
>   edits its value, and **Changes** for a score with a history (§5); then **⋯**, **Keyboard shortcuts**
>   (also Ctrl+/, listing every key in this section) and **Full screen**. The **⋯** menu has **Copy**,
>   **Clear**, **Fill down**, **Fill right**, **Select to here** (choose a cell, press it, then choose the
>   block's last cell), and where the Number of items row goes (§5). Buttons without words have their name
>   as a tooltip. On a phone the chosen cell and its field take a second line, and **Discard changes** and
>   **Redo** move into **⋯**.
> - **Hiding the bar** (owner decision, 2026-12-30): **⌃** at the bar's far left hides it, and **⌄** at the
>   same spot, now the sheet's top-left corner beside "Student", shows it again; Ctrl+Shift+F does both, as
>   in Google Sheets. While the bar is hidden, **Save** shows in that corner whenever something is unsaved.
>   The bar shows at first, and the choice is kept in this browser. On a phone only the buttons hide: the
>   chosen cell's line stays, because typing happens there. On a tablet, where that line shares the bar's
>   row, there is no **⌃**.

### C7. `spec/roles/professor.md` §11, "**The status bar**"

**Before:** "… counting only scores entered."

**After:** "… counting only scores entered. While a saved score is changed, it also has the reason for the
change (§5)."

### C8. `spec/roles/professor.md` §11, "**Touch screens:**"

**Before:** "tapping the cell bar's field, or the chosen cell again, edits it in the cell bar, and **Done**
or the keyboard's Enter keeps it and moves down. For a mark the cell bar has **P**, **L**, **A** and
**Clear**."

**After:** "tapping the bar's field, or the chosen cell again, edits it in the bar, and **Done** or the
keyboard's Enter keeps it and moves down. For a mark the bar has **P**, **L**, **A** and **Clear** in the
field's place."

## Part D. Fill corner, cut, find a student, scrolling while dragging

### D1. `spec/roles/professor.md` §11, "**Copying:**"

**Before:** "Delete or Backspace clears its scores and marks."

**After:** "Ctrl+X, or **Cut** in a cell's menu or the **⋯** menu, copies it and clears its scores and marks
at once, as one undo step; Delete or Backspace only clears them."

### D2. `spec/roles/professor.md` §11, "**Filling:**"

**Before:** "… Ctrl+R fills it right from its left cell, as pasting does across the **+** and collapsed
columns."

**After:** "… Ctrl+R fills it right from its left cell, as pasting does across the **+** and collapsed
columns. Dragging the small square at the selection's bottom-right corner down or right does the same,
repeating the selection's values; it never counts up. The square isn't shown on touch screens, or on cells
that can't be changed."

### D3. `spec/roles/professor.md` §11, two new bullets after "**Filling:**"

**After:**

> - **Finding a student:** Ctrl+F, or **Find a student** in the **⋯** menu, opens a field over the sheet.
>   It goes to the first student whose name has what's typed, ignoring capitals and accents; Enter goes to
>   the next and Shift+Enter to the one before, with "2 of 3" beside it, or "No student matches." Esc
>   closes it, with that student's cell chosen in the same column as before.
> - **Dragging past the edge** of the sheet, to select a block or to fill, scrolls it that way, faster the
>   further out.

### D4. `spec/roles/professor.md` §11, "**Menus:**"

**Before:** "A cell's menu has **Copy**, **Paste**, **Clear**,"

**After:** "A cell's menu has **Cut**, **Copy**, **Paste**, **Clear**,"

### D5. `spec/roles/professor.md` §11, "**Esc**"

**Before:** "**Esc** closes an open menu; otherwise stops editing;"

**After:** "**Esc** closes an open menu or Find a student; otherwise stops editing;"

## Part E. Column widths

### E1. `spec/roles/professor.md` §11, a new bullet after "**Collapsing:**"

**After:**

> - **Column widths:** dragging the right edge of a task's heading, or of the name column, changes its
>   width, and double-clicking the edge fits it to its name. **Fit to name** and **Reset width** in the
>   heading's menu do it without dragging. Kept in this browser; copying, pasting and saving don't depend
>   on it.

## The Changelog, `SPEC.md` §11

One line with each part, dated the day it's applied:

> - **&lt;date&gt;:** `spec/roles/professor.md` §5 and §11, `spec/api.md` §5.6: task names don't repeat in
>   a term, and the **+** column continues past every number the term uses (T-JM-199, owner approved).
> - **&lt;date&gt;:** `spec/roles/professor.md` §11: the class record draws only what's in view, with a
>   plainer look (T-JM-200, owner approved).
> - **&lt;date&gt;:** `spec/roles/professor.md` §5 and §11: the toolbar and cell bar become one bar that can
>   be hidden, and the reason moves to the status bar (T-JM-201, owner approved).
> - **&lt;date&gt;:** `spec/roles/professor.md` §11: the fill corner, Cut, Find a student, and scrolling
>   while dragging (T-JM-202, owner approved).
> - **&lt;date&gt;:** `spec/roles/professor.md` §11: column widths (T-JM-203, owner approved).
