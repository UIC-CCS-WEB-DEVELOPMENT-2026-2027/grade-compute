# Spec text: files in and out of the class record, and the student's CSV

The exact changes to the spec for [`class-record-import-export.md`](class-record-import-export.md), grouped
by the task that builds them ([the plan](class-record-import-export-plan.md)). **First approval:
the owner, 2027-01-02, for parts A to G as they were then.** Part H, and the lines in part C that other
layouts need, were added the same night. The second approval comes before anything is written (`AGENTS.md`
§2).

It can be approved as one bundle. Each part is written into the spec in the pull request that builds it, so
the spec and the app never disagree. If building a part shows its text is wrong, the new wording comes back
to the owner first.

"Before" is the text in the spec on `main` at `c37be248`. "…" stands for text that stays as it is.
`<date>` in a changelog line is the day it is written.

| Part | Built in | Files |
| --- | --- | --- |
| A. An exact half rounds up | T-JM-222 | `spec/grading-rules.md` §4 |
| B. Download your grades | T-3 | `SPEC.md` §2; `spec/features.md` F14, F30; `spec/api.md` §6 |
| C. Make a rule from a file | T-JM-224 | `SPEC.md` §2; `spec/roles/professor.md` intro, §4, §12; `spec/features.md` F10, F20; `spec/grading-rules.md` §4 |
| H. Show where things are | T-JM-230 | `spec/roles/professor.md` §12 |
| D. Import tasks and scores | T-JM-225 | `spec/roles/professor.md` §11, §12 |
| E. Make a rule during an import | T-JM-226 | `spec/roles/professor.md` §12 |
| F. Download as Excel | T-JM-227 | `SPEC.md` §2; `spec/roles/professor.md` §11, §12; `spec/features.md` F20 |
| G. Import attendance | T-JM-228 | `SPEC.md` §2; `spec/roles/professor.md` intro, §10, §12; `spec/features.md` F20 |

T-JM-223 (a whole class saves quickly) and T-JM-229 (docs and QA tasks) change no spec text.

**Checked, and staying as they are:** `SPEC.md` §8 already says Excel for one class belongs to the
professor workspace; `spec/privacy-notice.md`, because a file is never uploaded and nothing new is kept;
`spec/roles/professor.md` §14; `spec/data-model.md`, because nothing stored changes.

## Part A. An exact half rounds up (T-JM-222)

### A1. `spec/grading-rules.md` §4, "How the engine applies them"

**Before:**

> - **Rounding** is half up (84.5 becomes 85).

**After:**

> - **Rounding** is half up (84.5 becomes 85). A computer can hold an exact 84.5 as 84.49999999999999, so
>   the initial grade and the mean of the term grades are first cleaned to 9 decimals. The conversion
>   table, the rounding, the grade scale, the descriptors and the passing grade all use the cleaned grade
>   (T-JM-222).

### A2. `SPEC.md` §11, a new line at the end

> - **&lt;date&gt;:** §4 (`spec/grading-rules.md`): a grade of exactly a half rounds up, also when the
>   computer holds it as slightly less (T-JM-222, owner approved).

## Part B. Download your grades (T-3)

### B1. `SPEC.md` §2, "**Features the UI already points to:**"

**Before:**

> … are built (T-1, T-2; F2a, F13). The CSV export (T-3) isn't; Help no longer mentions it (F30).

**After:**

> … are built (T-1, T-2; F2a, F13), and so is the CSV export, for a student's own grades (T-3; F14).

### B2. `spec/features.md` F14, "Account Actions"

**Before:**

> - Account Actions: "Download account data" saves a JSON file of everything the account owns; "Delete my
>   account" …

**After:**

> - Account Actions: "Download account data" saves a JSON file of everything the account owns; for a
>   student, "Download your grades" saves their scores and grades as a CSV file (below); "Delete my
>   account" …

### B3. `spec/features.md` F14, a new bullet after "**Every role**"

**After:**

> - **Download your grades** (students only, in both views; T-3, owner decision, 2027-01-02): "Save your
>   scores and grades from every semester as a CSV file, for Excel or Google Sheets." **Download** saves
>   `compugrade-grades.csv`, made in the browser, and says "Your grades were downloaded."
>   - One row for each task the app shows, the current semester first, then the newest: Semester, Academic year, Subject
>     code, Subject, Professor, Term, Criterion, Task, Added by (Professor or You), Highest score, Official
>     score, Your score, Official term grade, Expected term grade. Grades have up to 2 decimals and repeat
>     on each of the term's rows; no score or grade is an empty cell.
>   - A subject with no tasks has one row with its details. A subject whose rule can't be read (F10) has
>     its scores and no grades.
>   - Names with ñ and accents open correctly in Excel. A text that starts with =, +, - or @ gets an
>     apostrophe in front, as copying from the class record does, so a spreadsheet never runs it as a
>     formula.
>   - With no subject in any semester: "You have no grades to download yet." If a semester can't be loaded,
>     nothing is saved and the usual message shows.
>   - The consent screen (F31), which also has "Download account data", doesn't offer it.

### B4. `spec/features.md` F30, "Answers describe only what the app does."

**Before:**

> - Answers describe only what the app does. The CSV export that the old pop-up promised isn't
>   mentioned.

**After:**

> - Answers describe only what the app does. A student's "Can I save my grades as a spreadsheet?" points to
>   Download your grades (F14).

### B5. `spec/api.md` §6, the endpoints each screen uses, "Settings (F14)"

**Before:** `` `profile`, `profile/photo`, `sessions`, `guardians`, `parent-links` `` (what it reads)

**After:** `` `profile`, `profile/photo`, `sessions`, `guardians`, `parent-links`; for Download your grades, `enrolments/semesters` and each semester's `enrolments` ``

### B6. `SPEC.md` §11, a new line at the end

> - **&lt;date&gt;:** §2, F14, F30 (`spec/features.md`) and `spec/api.md` §6: a student can download their
>   own scores and grades as a CSV file (T-3, owner approved).

## Part C. Make a rule from a file (T-JM-224)

### C1. `SPEC.md` §2, "**Professor workspace**"

**Before:**

> … (T-JM-120, T-JM-123). Excel import and export stays `[PLANNED]`, on the back burner.

**After:**

> … (T-JM-120, T-JM-123). Files from Excel and Google Sheets are `[PARTIAL]` (§12): making a grading rule
> from one is built; importing and downloading a class record are `[PLANNED]`.

### C2. `spec/roles/professor.md`, the introduction

**Before:**

> … Built in the role workflow (T-JM-62 to T-JM-79), except §12 (Excel), which is `[PLANNED]`. …

**After:**

> … Built in the role workflow (T-JM-62 to T-JM-79), except the parts of §12 (Excel and Google Sheets
> files) marked `[PLANNED]`. …

### C3. `spec/roles/professor.md` §4, a new bullet after the first

**After:**

> - **Make a rule from a file**, beside **New rule** on the professor's Grade Rules page, makes one from an
>   Excel or Google Sheets class record (§12).

### C4. `spec/roles/professor.md` §12, the whole section

**Before:** the section "## 12. Excel — `[PLANNED]`, on the back burner (owner decision, 2026-12-01)", from
its heading to "only the sheets needed are read."

**After:**

> ## 12. Excel and Google Sheets files — `[PARTIAL]`
>
> A professor can start from the class record file they already have, and download one laid out the same way
> (owner decisions, 2026-12-31 and 2027-01-02). This replaces reading files on the server with PhpSpreadsheet
> (2026-12-01). Making a rule from a file is `[BUILT]` (T-JM-224). `[PLANNED]`, in this order:
>
> - showing the app where things are, in a layout it can't read by itself (T-JM-230)
> - importing a file's tasks and scores into the class record, where the professor resolves every difference
>   (T-JM-225)
> - making the class's rule during an import (T-JM-226)
> - downloading the class record as an Excel file with formulas (T-JM-227)
> - importing attendance (T-JM-228)
>
> ### Reading a file
>
> - **In the browser only.** Files are read and written by the app's own code on the professor's computer. A
>   file is never uploaded, and nothing from it is kept: the API gets only what the professor saves.
> - **Which files:** `.xlsx`, up to 5 MB, and up to 50 MB once opened. The first step says how to get one
>   from Google Sheets: "In Google Sheets, choose File, Download, Microsoft Excel (.xlsx)."
> - **Any layout with students in rows and scores in columns** (owner decision, 2027-01-02). The app works out
>   which is which from how the sheet is built, not from fixed places or exact words:
>   - **Students:** the rows that repeat the same formulas or hold a list of names. Headings such as "Name of
>     students", "Learners' names" or "Student" help, and so do last and first names in two columns. Lines
>     such as "Male" and "Female" aren't students.
>   - **Highest scores:** the row of numbers that the students' formulas divide by, or the row of numbers above
>     the students that no score goes over. Labels such as "Number of items", "Highest possible score" or
>     "Total points" help.
>   - **Tasks:** the columns where scores are typed. A task's criteria are the headings above it, then the
>     letters its name starts with (TLA, AT). A task headed only by a number or "Score" takes its group's name
>     ("Written Works 1").
>   - **The term's grade:** the formula that rests on every task.
>   - **Terms:** from the sheet's name or its headings (Prelim, Midterm, Finals, Term 1, First quarter). A
>     sheet with several terms side by side is read as one part per term.
>   - **Attendance:** columns of dates, or under a heading such as "Attendance".
> - **It never guesses in silence.** What it found is always shown before anything happens, and what it isn't
>   sure of is asked.
> - **Files are treated as untrusted:** no macro or link in them is run, and everything in them is shown as
>   plain text. Only the formulas needed to make a rule are worked out, by the app's own calculator.
> - **When a file can't be read,** nothing changes and the message says what to do:
>
> | The file | What it says |
> | --- | --- |
> | An old `.xls` | "This is an older Excel file. Open it and save it as .xlsx, then try again." |
> | Locked with a password | "This file is locked with a password. Remove the password, then try again." |
> | Not a spreadsheet, or damaged | "This file couldn't be opened. Check that it's an .xlsx file." |
> | Nothing that looks like a class record | "No class record was found in this file. It needs students in rows and scores in columns." |
> | Too big | "This file is too big. Remove pictures or extra sheets, then try again." |
>
> ### Make a rule from a file — `[BUILT]` (T-JM-224)
>
> - **Where:** on the professor's Grade Rules page (§4). A file with no students in it works too.
> - **How:** the criteria come from the headings. The weights, the base, what an empty score counts as, the
>   rounding, and any conversion table, grade scale or descriptors come from putting made-up scores through the
>   file's own formulas, whatever they look like. Then 500 made-up students are graded both ways.
> - **What opens** is the rule editor (F10) with a new rule that isn't saved, and one of these lines on top:
>   - "Made from &lt;file&gt;. It gives the same grades as your file."
>   - "Made from &lt;file&gt;. It gives the same grades as your file for &lt;n&gt; of 500 made-up students. For
>     example, scores that give &lt;a&gt; in your file give &lt;b&gt; here. Check it before you save." (any
>     difference over 0.1, before rounding)
>   - "Made from &lt;file&gt;. Cell &lt;cell&gt; uses &lt;function&gt;, which CompUGrade can't read. The
>     criteria are filled in; type their weights."
>   - "Made from &lt;file&gt;. Its grades are typed, not calculated, so the weights come from its headings." When
>     the headings have no percentages: "… so type the weights." The check then uses the file's own students:
>     "It gives the grade in your file for &lt;n&gt; of &lt;n&gt; students."
> - **What CompUGrade does differently** is said, not hidden: a file that leaves out the lowest score, adds a
>   bonus, or works out the final grade in another way than the average of the terms: "Your file's final grade
>   isn't the average of its terms. CompUGrade averages them."
> - **What the file doesn't show,** such as a passing grade, starts at the usual setting, marked "Not in your
>   file. Check this."
> - **Names:** a criterion's name has at most 30 characters, so a longer heading becomes the part before its
>   first colon, bracket or dash, or its first 30 characters, marked "Shortened from your file."
> - **A rule that already fits:** if one of the professor's rules, or a template, gives the same grades, it
>   says "&lt;rule&gt; already gives the same grades as this file.", with **Open it** and **Make a new one**.
> - **More than one sheet:** when the term sheets don't give the same rule, it says "Your sheets are graded
>   differently. Which one should the rule follow?" and the professor chooses.
> - It never changes a saved rule or a class by itself.
> - **Limits:** weights are kept to 0.01%, so grades can differ from the file by less than 0.01. A file that
>   shares an unused criterion's weight among only some of the others differs from CompUGrade, which shares it
>   among all of them (`spec/grading-rules.md` §4), until each has a task.

### C5. `spec/features.md` F10, "**Who writes rules:**"

**Before:**

> … on the same pages at `/professor/rules` (`spec/roles/professor.md` §4, T-JM-70). …

**After:**

> … on the same pages at `/professor/rules` (`spec/roles/professor.md` §4, T-JM-70), also from a class record
> file (`spec/roles/professor.md` §12). …

### C6. `spec/features.md` F20

**Before:**

> … Excel import and export for a class (`spec/roles/professor.md` §12) stays `[PLANNED]`. …

**After:**

> … Importing and downloading a class record as a file (`spec/roles/professor.md` §12) stay `[PLANNED]`. …

### C7. `spec/grading-rules.md` §4, "**Template rules for school levels**"

**Before:**

> … Not built yet, waiting for the official sources: the Master's template (its full 1.0–2.0 scale and the
> grade where "Passed" starts), the other DepEd subject groups of Tables 9 and 10, and the adjusted
> transmutation table of Annex D for SY 2026–2027.

**After:**

> … Not built yet, waiting for the official sources: the other DepEd subject groups of Tables 9 and 10, and
> the adjusted transmutation table of Annex D for SY 2026–2027. A Master's template isn't planned any more:
> a professor makes that rule from their own sheet (`spec/roles/professor.md` §12; owner decision,
> 2027-01-02).

### C8. `spec/grading-rules.md` §4, the list under it

**Before:**

> - "College, Master's": TLA 30%, assessment tasks by course outcome 40%, exams 30%; linear base 40; rounded;
>   the 1.0–2.0 scale; "Passed" below 1.8, otherwise "No Credit"

**After:** removed.

### C9. `SPEC.md` §11, a new line at the end

> - **&lt;date&gt;:** §2, `spec/roles/professor.md` intro, §4 and §12, F10 and F20 (`spec/features.md`), and §4
>   (`spec/grading-rules.md`): files are read in the browser with the app's own code, not on the server with
>   PhpSpreadsheet; a professor can make a rule from a class record file; the Master's template isn't
>   planned any more (T-JM-224, owner approved).

## Part H. Show where things are (T-JM-230)

Built after part C and before part D.

### H1. `spec/roles/professor.md` §12, the list of what is planned

**Before** (from C4): the line "- showing the app where things are, in a layout it can't read by itself
(T-JM-230)", and "Making a rule from a file is `[BUILT]` (T-JM-224)."

**After:** the line is removed, and "Making a rule from a file (T-JM-224) and showing where things are
(T-JM-230) are `[BUILT]`."

### H2. `spec/roles/professor.md` §12, the table of messages

**Before** (from C4):

> | Nothing that looks like a class record | "No class record was found in this file. It needs students in rows and scores in columns." |

**After:**

> | Nothing that looks like a class record | "We couldn't find the students and scores in this file.", with **Show where things are** (below) |

### H3. `spec/roles/professor.md` §12, a new part after "Reading a file"

**After:**

> ### Show where things are — `[BUILT]` (T-JM-230)
>
> For a layout the app can't read by itself, or reads wrongly. It opens by itself when something needed isn't
> found, and **Something wrong? Show where things are** opens it at any time before the last step.
>
> - It shows the sheet as it is in the file, with what the app found marked in colour and in words.
> - It asks one thing at a time, each starting from what was found: "Which column has the students' names?",
>   "Who is the first student?", "Who is the last student?", "Which row has the highest possible scores?" (or
>   **There isn't one**), "Which columns are scores?" and "Which column is the term's grade?" (or **There isn't
>   one**). The professor answers by choosing the cell, row or column. **Back** returns to the question before.
> - With no row of highest scores, each task asks for its number, or one number for all: "Use 100 for every
>   task".
> - For the file's other sheets with the same layout it asks once: "Use this for Midterm and Finals too?"
> - It works by keyboard and on a phone, where the sheet scrolls under the question.
> - The answers are kept only while the file is open.

### H4. `SPEC.md` §11, a new line at the end

> - **&lt;date&gt;:** `spec/roles/professor.md` §12: a professor can show the app where the students, scores and
>   grades are in a file whose layout it can't read by itself (T-JM-230, owner approved).

## Part D. Import tasks and scores (T-JM-225)

### D1. `spec/roles/professor.md` §11, "**The bar**"

**Before:**

> … The **⋯** menu has **Copy**, **Clear**, **Fill down**, **Fill right**, **Select to here** (choose a cell,
> press it, then choose the block's last cell), and where the Number of items row goes (§5). …

**After:**

> … The **⋯** menu has **Copy**, **Clear**, **Fill down**, **Fill right**, **Select to here** (choose a cell,
> press it, then choose the block's last cell), **Import from a file** (§12), and where the Number of items
> row goes (§5). …

### D2. `spec/roles/professor.md` §12, the list of what is planned

**Before** (from H1):

> … Making a rule from a file (T-JM-224) and showing where things are (T-JM-230) are `[BUILT]`. `[PLANNED]`, in
> this order:
>
> - importing a file's tasks and scores into the class record, where the professor resolves every difference
>   (T-JM-225)
> - making the class's rule …

**After:**

> … Making a rule from a file (T-JM-224), showing where things are (T-JM-230) and importing tasks and scores
> (T-JM-225) are `[BUILT]`. `[PLANNED]`, in this order:
>
> - making the class's rule …

### D3. `spec/roles/professor.md` §12, a new part at the end

**After:**

> ### Import tasks and scores — `[BUILT]` (T-JM-225)
>
> **Import from a file** is in the class record's **⋯** menu, and on a record with no tasks. It works while
> any term can still be changed, in past semesters too. Nothing in the class changes until the professor
> presses Save.
>
> 1. **Unsaved changes first:** with something unsaved in the record, "Save or discard your changes first.",
>    with **Save**, **Discard changes** and **Cancel**.
> 2. **Choose the file.**
> 3. **Check what was found:** each sheet and its term, which can be changed; the tasks already in the class,
>    new and renamed; the students matched, not joined yet ("haven't joined") and "No longer in this class"
>    (§3); rows with scores but no name; the new scores; and the grade check. **See all** opens each list.
>    - A sheet for a finalized term reads "Finalized, so it isn't imported." (§15). One for a term under
>      review adds "Students see each change to a score they already had."
>    - **Tasks with a number of items but no scores** are listed apart and left out unless the professor ticks
>      them. When the rule counts empty tasks as 0: "Tasks with no score count as 0, so adding these lowers
>      every student's grade until they have scores."
>    - A group of tasks the class's rule has no place for isn't imported, and the screen says so.
>    - With more than 100 new tasks: "One import can add up to 100 tasks. Import one term at a time."
> 4. **Resolve the conflicts** (below).
> 5. **Put in the class record** adds everything as unsaved changes, as if typed, in one step for Undo:
>    "Imported &lt;n&gt; scores and &lt;n&gt; new tasks. Check them, then save." Then the record's own checks,
>    Save, history and "changed since you opened it" apply (§5).
>
> **How things are matched**
>
> - **Sheets** by their term's name or heading; a file with one sheet goes to a class with one period. A sheet
>   whose term isn't clear asks, and so does a file with more terms than the class, such as four quarters.
>   Summary sheets are skipped.
> - **Tasks** by name, compared as §5 compares them. A name the file repeats (AT1 and AT2 under each CO) is
>   numbered on through the term in the sheet's order (AT1 to AT8), with each old and new name shown. On a
>   later import those are matched by their place in the criterion, not their number, and a new one takes the
>   next free name. A new task goes last in its criterion.
> - **Students** by name, as pasting by name does (§11). A close name is suggested, never matched by itself.
>   Students who haven't joined get no scores; importing the file again after they join adds only what is
>   missing.
> - **Scores:** an empty cell changes nothing, and never clears a score. One that is the same is skipped.
> - Nothing in the class is deleted, and a task that isn't in the file is left alone.
>
> **Conflicts.** The professor chooses for each one; nothing is chosen in advance, and no choice looks like
> the recommended one.
>
> | Kind | Conflict | Choices |
> | --- | --- | --- |
> | Tasks | A group whose criterion isn't clear | Choose the criterion, or Leave it out |
> | Tasks | A different number of items | Keep &lt;n&gt;, or Use &lt;n&gt;, with how many saved scores it affects |
> | Tasks | Scores with no number of items, or one that isn't a whole number | Type the number, or Leave it out |
> | Tasks | A repeated name whose place may be wrong: its number of items differs, or more than half of the scores both have | Choose the task, Add it as a new task, or Leave it out |
> | Students | A close name, or a name two students share | Choose the student, or Leave the row out |
> | Scores | A score that differs from the saved one | Keep &lt;n&gt;, or Use &lt;n&gt;, with the term grade each gives |
> | Scores | A score that isn't a whole number from 0 to the number of items, or a cell with an error | Type the score, or Leave it out |
>
> - They come one at a time, tasks, then students, then scores: "Scores · Conflict 3 of 8 · 5 left after
>   this". For a saved score it shows when it last changed and why, and when the file was last saved, if the
>   file says.
> - **Decide later** moves one to the end, and **Back** returns to the last one. **Do the same for the other
>   &lt;n&gt;** lists the ones of the same kind first, then asks once.
> - **Put in the class record** appears only when none is left, with what was chosen: "All 10 resolved. Kept 4
>   saved scores, used 2 from your file, corrected 2 and matched 2 students." Each can still be changed.
> - Leaving before that asks "Leave the import?" ("Nothing from the file has been added.", **Stay** or
>   **Leave**).
>
> **The grade check** compares the file's own term grades with the ones the class's rule gives, before and
> after the conflicts: "&lt;n&gt; of &lt;n&gt; Prelim grades match your file.", with each student whose grade
> differs by 0.1 or more. It is a warning only, and the file's grades are never saved. When empty scores are
> the only cause it says that once: "Your file counts empty scores as 0. This class's rule doesn't." A file
> with no term grades: "This file has no grades to compare."

### D4. `SPEC.md` §2, "**Professor workspace**"

**Before** (from C1):

> … making a grading rule from one is built; importing and downloading a class record are `[PLANNED]`.

**After:**

> … making a grading rule from one and importing its tasks and scores are built; downloading a class record
> and importing attendance are `[PLANNED]`.

### D5. `SPEC.md` §11, a new line at the end

> - **&lt;date&gt;:** §2, `spec/roles/professor.md` §11 and §12: importing a class record file's tasks and scores,
>   with a queue for everything that differs from the class and a check of the file's own grades (T-JM-225,
>   owner approved).

## Part E. Make a rule during an import (T-JM-226)

### E1. `spec/roles/professor.md` §12, the list of what is planned

**Before** (from D2): the line "- making the class's rule during an import (T-JM-226)", and "… importing tasks and
scores (T-JM-225) are `[BUILT]`."

**After:** the line is removed, and "… importing tasks and scores (T-JM-225), and making the class's rule
during an import (T-JM-226) are `[BUILT]`."

### E2. `spec/roles/professor.md` §12, "Import tasks and scores"

**Before** (from D3):

> - A group of tasks the class's rule has no place for isn't imported, and the screen says so.

**After:**

> - A group of tasks the class's rule has no place for isn't imported, and the screen says so, with **Make a
>   rule from this file** (T-JM-226). It opens the rule editor as above. Saving the rule, or choosing one that
>   already fits, comes back to this import with the same file and asks "Use &lt;rule&gt; for &lt;code&gt;
>   &lt;section&gt;?" (**Use this rule** or **Keep the class's rule**), with Class settings' own warning when
>   the class has official scores (§8). Leaving the editor without saving comes back too.
> - While a term is finalized the class's rule can't change (§15), so it isn't offered: "Prelim is finalized,
>   so this class's rule can't be changed. Reopen it first."
> - The file is kept only in the open page. Reloading, signing out or leaving the import forgets it.

### E3. `SPEC.md` §11, a new line at the end

> - **&lt;date&gt;:** `spec/roles/professor.md` §12: making the class's rule from the file being imported, then
>   going on with the import (T-JM-226, owner approved).

## Part F. Download as Excel (T-JM-227)

### F1. `spec/roles/professor.md` §11, "**The bar**"

**Before** (from D1): "… **Import from a file** (§12), and where the Number of items row goes (§5). …"

**After:** "… **Import from a file** and **Download as Excel** (§12), and where the Number of items row goes
(§5). …"

### F2. `spec/roles/professor.md` §12, the list of what is planned

**Before** (from E1): the line "- downloading the class record as an Excel file with formulas (T-JM-227)", and
"… are `[BUILT]`."

**After:** the line is removed, and the sentence before it ends "…, making the class's rule during an import
(T-JM-226) and downloading the class record (T-JM-227) are `[BUILT]`."

### F3. `spec/roles/professor.md` §12, a new part at the end

**After:**

> ### Download as Excel — `[BUILT]` (T-JM-227)
>
> **Download as Excel** in the class record's **⋯** menu saves an `.xlsx` file, made in the browser, that
> opens in Excel and Google Sheets. It also works for finalized terms and past semesters.
>
> - **It asks** which sheets: the term shown, or "All terms and the Summary", and says "This file has your
>   students' names and grades. Keep it somewhere safe." The file has no emails or student numbers. With one
>   period there is nothing to choose.
> - **Unsaved changes:** the file has what is saved. With something unsaved: **Save and download**, **Download
>   without them** or **Cancel**.
> - **What is in it:** a sheet per term as the record shows it (§5), with the students by name: the group,
>   task and Number of items rows (above or below, as chosen), the raw scores, the computed columns, and with
>   attendance on, each date with the class's counts, the absences and the status. Under the students are the
>   counts of passed and failed, the pass rate, and each course outcome's attainment (§9). Each criterion's
>   weight is in the Number of items row above its grade. The Summary has each term's grade and the final
>   grade. With a conversion table, a grade scale or descriptors, a "Grade tables" sheet has them.
> - **Grades are formulas,** so changing a score in the file changes the grade, its counts and the Summary.
>   Each cell also holds the grade CompUGrade shows, for viewers that don't calculate. If a rule uses
>   something the formulas don't cover, its grades are plain numbers and the sheet says "These grades are
>   numbers, not formulas. They don't change when you edit a score."
> - **Names and titles are text,** so one that starts with "=" never runs as a formula.
> - **Its name** is "&lt;code&gt; &lt;section&gt; Class Record.xlsx", without characters a file name can't
>   have.
> - **Bringing it back:** the file can be edited and imported again. With nothing edited, the import says
>   "Nothing to import: this file matches your class."

### F4. `spec/features.md` F20

**Before** (from C6):

> … Importing and downloading a class record as a file (`spec/roles/professor.md` §12) stay `[PLANNED]`. …

**After:**

> … A class record can be imported from and downloaded as a file (`spec/roles/professor.md` §12); importing
> attendance stays `[PLANNED]`. …

### F5. `SPEC.md` §2, "**Professor workspace**"

**Before** (from D4):

> … making a grading rule from one and importing its tasks and scores are built; downloading a class record
> and importing attendance are `[PLANNED]`.

**After:**

> … making a grading rule from one, importing its tasks and scores, and downloading a class record are built;
> importing attendance is `[PLANNED]`.

### F6. `SPEC.md` §11, a new line at the end

> - **&lt;date&gt;:** §2, `spec/roles/professor.md` §11 and §12, F20 (`spec/features.md`): downloading the class
>   record as an Excel file whose grades are formulas (T-JM-227, owner approved).

## Part G. Import attendance (T-JM-228)

### G1. `spec/roles/professor.md` §12, the heading and the introduction

**Before:** "## 12. Excel and Google Sheets files — `[PARTIAL]`", and the sentences from "Making a rule from a
file" to the end of the list of what is planned.

**After:** "## 12. Excel and Google Sheets files — `[BUILT]` (T-JM-224 to T-JM-228)". The sentences and the
list are removed.

### G2. `spec/roles/professor.md`, the introduction

**Before** (from C2):

> … Built in the role workflow (T-JM-62 to T-JM-79), except the parts of §12 (Excel and Google Sheets files)
> marked `[PLANNED]`. …

**After:**

> … Built in the role workflow (T-JM-62 to T-JM-79) and after it. …

### G3. `spec/roles/professor.md` §10, a new bullet after "**Marks:**"

**After:**

> - **From a file:** importing a class record file can add its sessions and marks (§12).

### G4. `spec/roles/professor.md` §12, a new part after "Import tasks and scores"

**After:**

> ### Import attendance — `[BUILT]` (T-JM-228)
>
> The same import also reads the columns under "Attendance", for a class that takes attendance. For one that
> doesn't: "This file has attendance, but this class doesn't take it. Turn it on in Class settings to import
> it."
>
> - **Dates:** a column with a date is a session of its sheet's term. One headed "Date", or with no marks, is
>   skipped. A date the class already has in the same term adds to that session; in another term it is left
>   out: "Dec 2 is already in Midterm."
> - **Marks:** 1 is absent, 0.5 late and 0 present, as the sheets use them; the class's own counts and P, L
>   and A work too. **An empty cell is Present when anyone has a mark on that date,** because the sheets count
>   it as no absence.
> - **More conflicts in the queue,** after the scores:
>
> | Conflict | Choices |
> | --- | --- |
> | A heading that isn't a date, such as "12/2" typed as text | Choose the date, or Leave it out |
> | A value with no clear meaning, once for the whole file: "What does 2 mean in this file?" | Present, Late, Absent, or Leave these cells out |
> | A mark that differs from the saved one | Keep &lt;mark&gt;, or Use &lt;mark&gt; |
>
> - Attendance never changes a grade, so the grade check doesn't look at it.

### G5. `spec/features.md` F20

**Before** (from F4): "… (`spec/roles/professor.md` §12); importing attendance stays `[PLANNED]`. …"

**After:** "… (`spec/roles/professor.md` §12). …"

### G6. `SPEC.md` §2, "**Professor workspace**"

**Before** (from F5):

> … Files from Excel and Google Sheets are `[PARTIAL]` (§12): making a grading rule from one, importing its
> tasks and scores, and downloading a class record are built; importing attendance is `[PLANNED]`.

**After:**

> … Making a grading rule from an Excel or Google Sheets class record, importing one and downloading one are
> `[BUILT]` too (§12; T-JM-224 to T-JM-228).

### G7. `SPEC.md` §11, a new line at the end

> - **&lt;date&gt;:** §2, `spec/roles/professor.md` intro, §10 and §12, F20 (`spec/features.md`): importing
>   attendance; §12 is built (T-JM-228, owner approved).
