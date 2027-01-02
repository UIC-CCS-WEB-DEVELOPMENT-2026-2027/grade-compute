# Proposal: Excel and Google Sheets files in the class record

Draft written on 2026-12-31 and updated on 2027-01-02, after it was checked against today's app, its two
risky parts were tested, and the owner answered eight more questions (§12). It follows
`class-record-upgrade.md`. The work is planned in
[`class-record-import-export-plan.md`](class-record-import-export-plan.md), and the exact spec text is in
[`class-record-import-export-spec.md`](class-record-import-export-spec.md).
**Finished: built on 2027-01-02 (T-3, T-JM-222 to T-JM-230).** What the app does is in the spec,
`spec/roles/professor.md` §12 first; this document keeps why. Where the two differ, the spec is right.

Marks used below:

- **[Owner]**: a decision the owner has made, on 2026-12-31 or 2027-01-02. Everything that was marked
  [Proposed] in the first draft was approved on 2027-01-02, with the two changes in §12.
- **[New]**: written after those answers, for the owner to check with the plan.

**What is [New]:**

1. The rule from a file is built before the import, and using it inside an import is its own small task
   (§10).
2. A class in a past semester can still take an import, because its record can still be changed (§4).
3. Long headings become criterion names of at most 30 characters (§7).
4. When the file's term sheets don't give the same rule, the professor chooses one sheet (§7).
5. The details of importing attendance (§5).
6. Two details of the student's CSV: who added the task, and a row for a subject with no tasks (§11).
7. How other layouts are read, and **Show where things are** for the ones the app can't read (§14). That
   layouts differ is the owner's own point, of 2027-01-02.

## 1. Why

Professors already have a class record: an Excel or Google Sheets file. Today, moving to CompUGrade
means adding every task by hand and pasting each term's scores. Once they've moved, they can't get a
file back that looks like the one their department knows. Students can't take their grades out as a
spreadsheet either, which the first Help text promised (T-3).

**Goals**

- A professor brings in their own file and finds their tasks and scores where they expect them.
- They see everything the import will do before it does it.
- Their grading rule can be made from the same file, so they don't build it by hand.
- They can download a file laid out like their own sheet, and it opens in Excel and Google Sheets.
- A downloaded file can be edited and brought back in.
- A student can save their own scores and grades as a spreadsheet.

**Non-goals**

- A live link to Google Sheets. It needs Google sign-in and access to the professor's Drive.
- Copying colours, fonts or column widths from the file.
- Creating student accounts, or adding students to the class from the file.
- Reading old `.xls` files, and `.csv` files. A `.csv` holds one sheet and loses the headings' layout;
  copying and pasting already covers it.
- A CSV of a professor's class. The Excel file covers it, and Excel can save it as CSV **[Owner]**.

**Anti-goals: this has failed if**

- a score goes to the wrong student or the wrong task
- a score is left out and the professor isn't told
- a saved score is replaced without the professor choosing it
- students see anything before the professor has checked it and pressed Save
- a rule made from a file grades differently from that file and nobody is told

## 2. What the owner's two files look like

Both files were read for this draft: headings and formulas, on every sheet.

| | College file | Master's file |
| --- | --- | --- |
| Sheets | Prelim, Midterm, Finals, Summary | One, for the whole course |
| Number of items | Above the task names | Below the task names |
| Task names | TLA.1 to TLA.9 and AT.1 to AT.6, no repeats in a term | TLA 1 to TLA 10; **AT1 and AT2 under each of CO 1 to CO 4** |
| Exam | One column, headed "Score" under "Exam" | Two columns: Midterm Exam and Finals Exam |
| Term grade | 70% average of the COs + 30% exam | 30% TLA + 40% average of the COs + 30% exams, rounded, then 1.0 to 2.0 |
| Percentages | score ÷ items × 60 + 40 | the same |
| An empty score | Counts as 0, so 40% | the same |
| Attendance | 14 dates; 1 absent, 0.5 late | the same |
| Size | 79 KB, about 11,100 cells | 34 KB, about 3,600 cells |

What in them affects the design:

- **The same marks to look for.** Both have "Number of Items >>" and "Name of Students" in column A.
  That is how the import finds the headings, whichever way round they are.
- **Unused columns.** The Master's file has TLA 7 to TLA 10 with no number of items and no scores.
- **Empty scores count as 0.** A rule has a setting for this ("Empty tasks: Counted as zero"), and the
  college template uses it. With a rule that leaves empty scores out, the grades won't match the file.
- **"Passed" is counted differently.** The college term sheets count a grade above 75, so exactly 75
  fails. Their Summary counts above 74. CompUGrade counts 75 and up. An exported file follows
  CompUGrade (§6), so its counts can differ from the old file's.
- **Names that aren't names.** In the college file, Midterm and Finals take their names from Prelim by
  formula, and the empty rows give 0. Only text counts as a name.
- **Rows with scores but no name.** The Master's file has some. They are listed, never guessed (§5).
- **Dates.** A date typed in the Number of items row looks like a huge number of items. Only plain
  numbers count as items.
- **Long headings.** The Master's file has headings of 72 and 116 characters. A criterion's name can have
  30 (§7).
- **An exam called "Score".** When a task's own heading says only "Score", it takes its group's name.

## 3. Approaches considered

| Approach | For | Against |
| --- | --- | --- |
| **A. Read and write the file in the browser, with our own small code** | Students' names and grades never leave the professor's computer until they press Save. No waiting for the free server to wake up. No new dependency | We write and look after the code for the file format |
| B. In the browser, with a library (SheetJS) | Reads many formats, well tested by others | A new dependency. Its makers say the npm version is out of date and to install from their own site instead ([SheetJS docs](https://docs.sheetjs.com/docs/getting-started/installation/frameworks/)), so our usual update checks may not cover it |
| C. On the server, with PhpSpreadsheet (what the spec recommends today) | The best-known PHP library for this | A new dependency. The whole file is uploaded and read on the slow free server |

**Chosen: A [Owner].** An `.xlsx` file is a zip of XML files, and today's browsers can open both
by themselves. The unzipping part has worked in all of them since May 2023
([MDN](https://developer.mozilla.org/docs/Web/API/DecompressionStream/DecompressionStream)). We need
only a small part of the format: sheet names, cells, merged headings, formulas and saved results.

Both halves were tested on 2027-01-02 and passed (§13), so the fallback to C isn't needed.

## 4. Importing: what the professor does

**Where:** **Import from a file** in the class record's **⋯** menu, and a button on a record with no
tasks. A class with no students yet can take a file's tasks.

**Which terms can take it** is what the class record already allows:

- **Entering scores:** yes.
- **Under review:** yes **[Owner]**, because the professor can still change everything then. The preview
  says "Students see each change to a score they already had."
- **Finalized:** no. The sheet is listed as "Finalized, so it isn't imported", and the other terms import
  as usual. With every term finalized, the menu doesn't offer it.
- **A past semester:** the same as above **[New]**. The date never locks the professor out.

If a term is finalized in another tab during the import, the record's own refusal and **Discard Prelim
changes** deal with it.

**Unsaved changes first [Owner].** With something unsaved in the record, it asks: "Save or discard your
changes first": **Save**, **Discard changes** or **Cancel**. An import never mixes with typing that was
already there.

**Google Sheets:** File → Download → Microsoft Excel (.xlsx), then the same steps. The first screen
says so.

1. **Choose the file.**
2. **Check what was found.** One screen, nothing changed yet:

```
Import from CC013 Class Record.xlsx

Sheets      Prelim  →  Prelim   [change]
            Midterm →  Midterm  [change]
            Finals  →  Don't import: no scores
            Summary →  Don't import: CompUGrade works this out

Tasks       12 already in your class · 3 new · 8 renamed             [see all]
              AT1 under CO 2   →  AT3   (this file uses AT1 four times)
            2 have no scores yet: TLA.8, TLA.9                       [add them]
Students    36 matched · 4 haven't joined · 1 no longer in this class [see all]
            2 rows have scores but no name: rows 48 and 49
Scores      540 new                                                  [see all]
Grades      35 of 36 Prelim grades match your file                   [see all]

10 conflicts need your choice: 2 students, 8 scores.
Nothing is changed until you've gone through them.

                                        [Cancel]   [Resolve 10 conflicts]
```

3. **Resolve the conflicts**, one at a time (below). A file with none skips this step.
4. **Put in the class record.** The tasks and scores appear in the record as **unsaved changes**, just
   as if they had been typed. Ctrl+Z takes the whole import back in one step.
5. **Save**, as always. Students see nothing until then. All of it is saved, or none of it.

Because the last two steps are the record's own, its checks, its change history and its "someone else
changed this" warning all apply without new rules, and the API doesn't change.

**Tasks with a number of items but no scores [Owner]** are listed apart and left out unless the professor
ticks them. With a rule that counts empty tasks as 0, the preview says why it matters: "Tasks with no
score count as 0, so adding these lowers every student's grade until they have scores." If the file counts
them as 0 already, leaving them out makes its grades differ, and the grade check says that too.

### Resolving conflicts, one at a time

**[Owner]** The professor must know about every conflict and choose how to resolve it. Several conflicts
come as a queue that says how many are left and helps with each one.

```
Scores · Conflict 3 of 8 · 5 left after this

Ana Santos · TLA.4 (Prelim), out of 10
Your file has a different score from the one already saved.

  ┌──────────────────────────────┐  ┌──────────────────────────────┐
  │ Keep 8                       │  │ Use 9                        │
  │ Saved in CompUGrade          │  │ In your file                 │
  │ Changed on Dec 12:           │  │ File last saved on Dec 5     │
  │ "Rechecked item 4"           │  │                              │
  │ Prelim grade stays 84.5      │  │ Prelim grade becomes 84.6    │
  └──────────────────────────────┘  └──────────────────────────────┘

The saved score changed after this file was last saved, so the file may be an old copy.

[Back]   [Decide later]                    [Do the same for the other 3…]
```

- **Nothing is chosen in advance**, and no choice looks like the recommended one. The line under the
  choices gives facts, such as which score is newer. It is left out when the file has no saved date.
  Files from Google Sheets have none.
- **Every conflict must be resolved** before **Put in the class record** appears. **Decide later** moves
  one to the end of the queue. **Back** returns to the last one, to change it.
- **For many alike, Do the same for the other 3…** lists the ones of the same kind first, each with its
  old and new score, and asks once: "Keep the saved score for these 3?" Without it, an old file with 200
  differences would mean 200 presses, and so would a file whose names all have middle initials.
- **At the end** it says what was chosen: "All 10 resolved. Kept 4 saved scores, used 2 from your file,
  corrected 2 and matched 2 students." Each one can still be opened and changed.
- **Leaving early** asks first and changes nothing in the class.

The queue goes tasks, then students, then scores, because each answer decides what comes next. Matching a
student can bring up new score conflicts, so the number left counts one kind at a time.

| Kind | The conflict | The choices |
| --- | --- | --- |
| Tasks | It isn't clear which criterion a group belongs to | Choose the criterion, or leave the group out |
| Tasks | The number of items differs: 10 in the class, 15 in the file | Keep 10, or Use 15. It says how many saved scores' percentages would change |
| Tasks | Scores with no number of items, or one that isn't a whole number | Type the number, or leave the task out |
| Tasks | A repeated name, matched by its place, whose number of items or most of whose scores differ (§5) | Choose the task, add it as a new one, or leave it out |
| Students | A name is close but not the same, or two students share it | Choose the student, or leave the row out |
| Scores | The score differs from the saved one | Keep the saved one, or use the file's |
| Scores | The score can't be used: 12 out of 10, or 7.5 | Type the right score, or leave it out |

Renamed tasks, students who haven't joined or have left, and rows with no name need no choice, so they are
only listed on the first screen.

### The grade check

**[Owner]** The file holds the grades it worked out itself. CompUGrade works them
out again with the class's rule and lists every student whose term grade differs by 0.1 or more. This
catches a wrong rule, a wrong weight or a misplaced column before anything is saved. It is a warning
only, and the file's grades are never saved. If the only cause is empty scores (§2), it says that once
instead of listing every student. It is shown again once the conflicts are resolved, because they can
change it. A file with no term grade says "This file has no grades to compare."

## 5. Importing: how things are matched

**Sheets.** By name: Prelim, Midterm, Finals ("Final" too), or Term 1 to Term 3. A file with one sheet
goes to a class with one period for the whole course. If a sheet's term isn't clear, the professor
picks it. Summary sheets are skipped.

**Columns.** A column is a task when it has a number of items. A column with neither a number of items
nor scores is skipped, and the preview counts it. A column with scores but no number of items is a
conflict (§4). Computed columns are never read as scores.

**Criteria.** Headings are matched to the rule's criteria: the CO above the task, then the letters its
name starts with (TLA, AT). A group that isn't clear is a conflict (§4). If the class's rule has
no place for a group, the preview says so and those tasks aren't imported. It then offers **Make a rule
from this file** (§7). Import never changes the rule by itself.

**Tasks.** Task names don't repeat in a term (T-JM-199), so a name finds one task, compared as the class
record compares them. When the file itself repeats names, they are renumbered:

- **AT1 and AT2 under CO 1 to CO 4 become AT1 to AT8**, in the sheet's order, and the preview shows each
  old and new name. **[Owner]** Names that don't repeat keep the professor's spelling.
- **On a later import, repeated names are matched by their place, not their number [Owner].** The
  second AT under CO 2 is always the class's second AT under CO 2. Otherwise, adding an AT3 under CO 1
  would push every later number up by one and put scores in the wrong tasks. The new one takes the next
  free name, AT9.
- **The place can be wrong** when a task was deleted in the class since. So it becomes a conflict when the
  number of items differs, or when more than half of the scores both sides have are different **[Owner]**.
- A task whose number of items differs from the class's is a conflict (§4).
- A new task goes last in its criterion, as in the class record, also when its column is in the middle of
  the file. The order changes no grade.
- A task that is in the class but not in the file is left alone. Import never deletes.
- One save takes at most 100 new tasks, the API's limit. With more, the preview says to import one term
  at a time.

**Students.** By name, as pasting by name does today: capitals, commas, extra spaces and word order
don't count.

- A name that is close but not the same, such as one with a middle initial or without an accent, is
  **suggested, never matched by itself**. It is a conflict (§4).
- Two students with the same name, in the file or in the class, are a conflict too.
- **Students who haven't joined can't get scores**, because an account belongs to the student. The
  preview names them. The professor imports the same file again after they join, and only the missing
  scores are added.
- **Students who left** read "No longer in this class" (T-JM-161). Their scores aren't imported.

**Scores.**

- An empty cell in the file changes nothing. It never clears a saved score.
- A score that differs from a saved one is a conflict (§4). **[Owner]** One that is the same is skipped.
- A score that isn't a whole number, is below 0, or is above the number of items is a conflict too.
  CompUGrade takes whole numbers only, so 7.5 is never rounded for the professor.
- A cell with a formula gives its saved result. A cell showing an error, such as #REF!, can't be used, so
  it is a conflict as well.

**Attendance** comes after tasks and scores work (§10). Only for a class that takes attendance; otherwise
the preview says "This file has attendance, but this class doesn't take it. Turn it on in Class settings
to import it." The rest is **[New]** unless marked:

- A column under "Attendance" with a date is a session. One still headed "Date", or with no marks at all,
  is skipped **[Owner]**.
- A heading that isn't a real date, such as the text "12/2", is a conflict: choose the date, or leave the
  column out. 12/2 can be December 2 or 12 February.
- **Marks:** 1 is absent, 0.5 is late and 0 is present, as the sheets use them. The class's own counts
  work too, because exported files use them, and so do P, L and A. A value that is none of these, or that
  the sheets and the class read differently, is one question for the whole file: "What does 2 mean in this
  file?": Present, Late, Absent, or Leave these cells out.
- **An empty cell is Present when anyone has a mark on that date [Owner]**, because the sheets count it as
  no absence.
- A mark that differs from a saved one is a conflict, with the same two choices as a score. That includes
  an empty cell, which means Present, where the class has Late or Absent.
- A date that the class already has in another term is left out, and the preview says where it is: "Dec 2
  is already in Midterm." A class has one session a day.
- Each mark is sent with what it was when the page loaded, so one changed in another tab stops the save as
  it does today (T-JM-146).

## 6. Exporting

**Where:** **Download as Excel** in the **⋯** menu, for one term or the whole class. It also works for
finalized classes and past semesters.

**What is in it:** one sheet per term and a Summary, laid out like the professor's own sheet:

- the group, task-name and number-of-items rows, with number of items above or below as the record shows
  it
- raw scores, then the computed columns, then attendance if the class takes it
- the counts under the table: passed, failed and rate, and each outcome's attainment
- each criterion's weight, in the Number of items row above its grade, because the formulas use it
- with a conversion table, a grade scale or descriptors, a "Grade tables" sheet the formulas look in
- the headings and the name column stay in place when scrolling

**Grades are formulas where they can be [Owner].** The professor's own file works this way: change a
score and the grade follows. Each formula cell also stores the grade CompUGrade shows, for viewers that
don't calculate. Only functions that Excel and Google Sheets share are used. Every setting a rule can have
today is covered (§13). If a rule uses something
the formulas don't cover later, that class's grades are plain numbers, and a line on the sheet says so. A
file must never look live when it isn't.

**The same grade to the last digit.** Excel rounds an exact 63.5 to 64. The app shows 63 today, for about
one student in 300 under a rule that rounds (§13). That bug is fixed first, as its own task **[Owner]**, so
the file and the app agree.

**Unsaved changes.** The file has what is saved. With unsaved changes, it asks: **Save and download**,
**Download without them** or **Cancel**.

**Bringing it back in** uses the same import. Names are unique in a term, so the file needs no hidden
codes.

**Privacy.** The file has students' names and grades. The download says so in one line: "This file has
your students' names and grades. Keep it somewhere safe." It has no emails or student numbers.

## 7. Making the grading rule from a file

**[Owner]** The owner asked to try this instead of leaving it for later.

**Where:** **Make a rule from a file** on the professor's Grade Rules page, and in the import preview
when the class's rule doesn't fit the file. A file with no students in it, such as a blank template,
works too.

**How the rule is found.** Every professor writes formulas differently, so reading them for patterns
would be fragile. Instead, CompUGrade works like someone testing the file by hand:

1. It finds the criteria from the headings: CO1, CO2, TLA, AT, Exam.
2. It puts made-up scores through the file's own formulas. Full marks, then one task at 0, shows what
   that task is worth. All zeros shows the base (40). An empty score shows whether empty counts as 0.
3. From that it gets the weights, the base, the rounding, and any table such as 1.0 to 2.0.
4. **It checks itself.** It grades 500 made-up students with the new rule and with the file's formulas.
   If any grade differs by more than 0.1 before rounding, it says the rule doesn't match the file and
   shows an example.

**What was found in the owner's files.** With the headings found by the code itself:

| | College file | Master's file |
| --- | --- | --- |
| Weights found | Each CO: TLA 7%, AT 16.33%. Exam 30% | TLA 30%, each CO 10%, each exam 15% |
| Base | 40 | 40 |
| Empty score | Counts as 0 | Counts as 0 |
| Rounding | None | Whole number |
| Scale | None | 99 and up is 1.0, then 0.1 more for every 2 points down; below 81 is 2.0 |
| Passed | Not in the term grade's formulas | 85 and up; below that, "No Credit" |

**What the professor does.** The rule opens in the rule editor that exists today, as a new rule that
isn't saved. A line on top says what was found and whether the check matched. They change what they want
and press Save.

- If one of their rules, or a template, already gives the same grades, it is offered instead of a copy.
- It never changes an existing rule or a class by itself.
- What the file doesn't show, such as the college file's passing grade, starts at the usual setting and
  is marked "Not in your file. Check this."
- **A heading over 30 characters [New]** becomes the part before its first colon, bracket or dash, or its
  first 30 characters, and is marked "Shortened from your file."
- **When the term sheets don't give the same rule [New]**, it says so and the professor chooses the sheet
  to use. A class has one rule.

**During an import [Owner].** The professor saves the rule and comes back to the import without choosing
the file again. Before it goes on, it asks "Use this rule for &lt;code&gt; &lt;section&gt;?", with the same
warning as Class settings when the class already has official scores. A class with a finalized term can't
change its rule, so the preview doesn't offer this there, and says why.

**What it can't do**

- **Formulas it doesn't know.** It understands arithmetic, IF, SUM, AVERAGE, COUNT, COUNTA, COUNTBLANK
  and ROUND, which cover both files, and the functions our own exported files use. With any other function
  it names the cell it couldn't read, and
  opens the editor with the criteria filled in and the weights left to type.
- **Rules CompUGrade can't hold**, such as dropping the lowest quiz. The check in step 4 finds these.
- **Weights finer than 0.01%.** Three equal COs become 33.33%, 33.33% and 33.34%, as in the template.
  Grades can differ from the file by less than 0.01.
- **Unused COs.** When CO 4 has no tasks yet, the Master's file shares its weight among the other COs
  only. CompUGrade shares it among everything, exams too. Grades can differ until every CO has a task,
  and the preview says so.

## 8. When the file can't be read

Each case has its own message and changes nothing.

| The file | What the professor reads |
| --- | --- |
| An old `.xls` | "This is an older Excel file. Open it and save it as .xlsx, then try again." |
| Locked with a password | "This file is locked with a password. Remove the password, then try again." |
| Not a spreadsheet, or damaged | "This file couldn't be opened. Check that it's an .xlsx file." |
| Nothing that looks like a class record | "We couldn't find the students and scores in this file.", with **Show where things are** (§14) |
| Too big: over 5 MB, or over 50 MB once opened | "This file is too big. Remove pictures or extra sheets, then try again." |

A protected sheet, like the Master's file, isn't locked. It opens normally.

**Safety.** The file is treated as untrusted:

- the size limits are checked while it opens, so a small file can't swell and freeze the browser
- it's read as data only: no macro or link in it is ever run. Formulas are worked out only to make a
  rule (§7), by our own small calculator, which knows the functions listed there and nothing else
- a file that defines its own shortcuts in its XML (a DOCTYPE) is refused, because they can be made to
  swell without end
- everything it holds is shown as plain text
- in an exported file, names are written as text, so a name that starts with "=" can't become a formula

## 9. How we'll know it works

- **Test files:** made-up copies of both layouts, from Excel and from Google Sheets, with repeated
  names, missing students, bad scores and swapped rows. Never real students' data.
- **There and back:** export a class, import the file, and nothing changes.
- **No wrong places:** import a file with its students in another order and a new column in the middle.
  Every score still lands on its own student and task.
- **Conflicts:** nothing is chosen in advance, the number left is always right, and nothing reaches the
  record while one is left. "Do the same" changes only the ones it listed.
- **By keyboard and screen reader:** each new conflict and the number left are read out, and the whole
  queue works without a mouse. On a phone, the two choices stack.
- **Rules from files:** each test layout gives the right rule, and a file with a changed weight, a
  dropped lowest score or an unknown function is reported as not matching.
- **By hand, by the owner:** the exported file opens in Excel and in Google Sheets with no repair
  message, and changing a score there changes the grade. Tests can't check this.
- **Speed:** the college file is ready to check within 2 seconds on a slow laptop. A whole class is saved
  within 5 seconds on the hosted site, measured on the QA site before the import is built (§10).

## 10. Order of work

Each part is its own task and pull request, and is useful by itself. Details and board tasks are in the
plan.

| # | Part | Task | Needs |
| --- | --- | --- | --- |
| 1 | A grade of exactly a half rounds up | T-JM-222 | — |
| 2 | A student's grades as a CSV | T-3 | 1 |
| 3 | A whole class saves quickly | T-JM-223 | — |
| 4 | Make a rule from a file | T-JM-224 | 1 |
| 5 | Show where things are, for any other layout | T-JM-230 | 4 |
| 6 | Import tasks and scores | T-JM-225 | 3, 5 |
| 7 | Make a rule during an import | T-JM-226 | 6 |
| 8 | Download as Excel | T-JM-227 | 1, 2, 6 |
| 9 | Import attendance | T-JM-228 | 6, 8 |
| 10 | Docs and QA tasks | T-JM-229 | 9 |

**[New]** The rule from a file comes before the import, the other way round from the order of
2027-01-02. Both need the code that reads a file and finds its headings. The rule part is the smaller
place to build it, because it has no class, no students and no conflicts. That keeps the import's pull
request to the import.

None of the parts needs a database change. Only part 3 changes the API's code, and not what it accepts or
returns.

**No longer planned [Owner]:** a ready-made Master's template, because part 4 makes that rule from the
file. `spec/grading-rules.md` §4 has been waiting for its scale and passing grade; both are in the file
(§7).

## 11. The student's CSV (T-3)

**[Owner]** It is for a student's own grades. Professors get the Excel file.

- **Where:** Settings, Account Actions, beside "Download account data": **Download your grades**. Settings
  is the same page in Standard and Simple view.
- **What:** one row for each task, for every semester: the semester, subject, professor, term, criterion,
  task, highest score, official score, the student's own score, and the term's official and expected
  grades. **[New]** It also says who added the task (the professor or the student), because the student's
  own tasks don't count in the official grade. A subject with no tasks has one row, so it doesn't vanish.
- **It is made in the browser** from what the app already reads, so it needs no new endpoint.
- **Names with ñ and accents** open correctly in Excel, because the file starts with the mark Excel looks
  for (a byte order mark). Without it they came out wrong (§13).
- **Text that starts with =, +, - or @** gets an apostrophe in front, as copying from the class record
  does, so it never runs as a formula. In a CSV the apostrophe can be seen.
- **One thing a CSV can't prevent:** Excel turns a task named "1-2" into a date (2-Jan) when it opens the
  file. The file itself is right.

## 12. The owner's answers

On 2026-12-31 **[Owner]**:

1. Files are read in the browser, with our own code (§3).
2. Exported grades are formulas (§6).
3. Making a rule from a file or a template is tried now, not left for later (§7).
4. When a file and the class disagree, neither is chosen in advance. The professor resolves each conflict
   in a queue that shows how many are left and helps them through it (§4).

On 2027-01-02 **[Owner]**, each as recommended:

1. The CSV is for the student's own grades, in Settings, Account Actions (§11).
2. The rounding bug is fixed first, as its own task (§6).
3. A term under review can take an import, with a line about what students see (§4).
4. Tasks with a number of items but no scores are left out unless the professor ticks them (§4).
5. Unsaved changes are saved or discarded before an import (§4).
6. An empty attendance cell is Present when anyone has a mark on that date (§5).
7. One task makes large saves faster, before the import. It measures first, and stops if they are fast
   already (§10).
8. The rest of the first draft is approved, with two changes: a repeated name becomes a conflict when its
   number of items or most of its scores don't match (§5), and after saving a new rule the professor comes
   back to the import without choosing the file again (§7).

## 13. What was tested

On 2027-01-02, with throwaway scripts outside the repository and made-up students.

| Test | Result |
| --- | --- |
| Finding the headings in both of the owner's layouts, with no help | Passed. Tasks, dates, students and the grade column on every sheet. Written while looking at those two files, so a third layout is untested |
| The rule from those headings, against the file's formulas for 500 made-up students a sheet | Passed. Largest difference 1e-13 |
| Our exported files in Excel | Passed. Five files opened by script with no repair, two by the owner |
| Our exported files in Google Sheets | Passed, by the owner. No problem opening, and the grades follow a changed score |
| A changed score changes the term grade and the Summary | Passed in Excel and Google Sheets |
| Files saved again by Excel, Google Sheets and LibreOffice, read back | Passed. All 1,865 scores, every task, student and date right each time |
| The Google Sheets files, opened in Excel | Passed. Every formula kept and live |
| Excel's grades against the app's, 82,733 results over every rule setting | 18 differ, in 6 students. Excel is right: the app rounds an exact half down when the computer holds it as 63.49999999999999 |
| The fix for that, on 20,000 made-up students | 68 wrong grades today, none with the fix |
| Names that start with =, +, - or @ | Never became a formula, in Excel files or CSV |
| CSV with ñ and accents, in Excel | Right with the byte order mark, wrong without it |
| A whole class saved at once, on a developer's computer with SQLite | 2.3 seconds for 60 students, 48 tasks and 42 dates, but about 8,100 database queries. The app stops waiting after 20 seconds, and the hosted database is a network trip away for each query |

| The reader, finder and writer inside Chromium, Firefox and WebKit, and at iPhone and Pixel sizes, with the site's content rules | Passed. 13 to 150 ms a file |

**Not tested yet:** other layouts (§14), the attainment rows of the export, a large save on the hosted site,
and a real iPhone or Mac. WebKit is the engine Safari uses, but not Safari itself. Each is in its task's
checks.

## 14. Files with another layout

**[Owner, 2027-01-02]** A professor's file may look nothing like the two in §2, so the app has to work out
which rows and columns are which, and how that file works out its grades. The details are **[New]**.

**What can differ,** seen in the two files and in DepEd's public class record templates:

| | The two files | DepEd's |
| --- | --- | --- |
| Names | "Name of Students" | "LEARNERS' NAMES", taken by formula from another sheet, in "MALE" and "FEMALE" parts |
| Highest scores | "Number of Items >>" | "HIGHEST POSSIBLE SCORE", empty in a new file |
| Task names | TLA.1, AT.1 | 1 to 10 under "WRITTEN WORKS (40%)" |
| How it adds up | Mean of the tasks, base 40 | Total score over total possible, rounded to 2 decimals at each step |
| The grade | Direct, or a scale | "Initial Grade", then a lookup table for "Quarterly Grade" |
| Sheets | One per term, or one | Four quarters, a summary, and a sheet of details |

**How the app reads one it hasn't seen.** It looks at how the sheet is built before it looks at words:

1. **The students' rows** repeat the same formulas one row after another. That shows where the table starts
   and ends, even in an empty template.
2. **The row of highest scores** is the one those formulas all point to. Without formulas, it is the row of
   numbers above the students that no score goes over.
3. **The tasks** are the columns where numbers are typed and that the grade rests on.
4. **The grade** is the first formula that rests on every task.
5. **Words only help:** a list of common labels settles a tie, and a percentage in a heading is checked
   against the formulas.
6. **The calculation** is found by putting made-up scores through the file's own formulas (§7), so it doesn't
   matter how they are written. The calculator knows the functions gradebooks use, such as IFERROR, VLOOKUP,
   INDEX and MATCH, MIN, MAX, SUMIF and ROUND, named cells, and cells on other sheets.

**When it can't tell, it asks.** **Show where things are** shows the sheet and asks which column has the names,
who is first and last, which row has the highest scores, which columns are scores and which is the grade. So
any file with students in rows and scores in columns can be used, also one nobody has seen before.

**What still can't be read:** students across the top instead of down the side, scores inside pictures, and
several classes mixed in one table. The message says what the file needs.

**What CompUGrade can't copy** is said, not hidden: the lowest quiz left out, bonus points, four quarters in a
class of three terms, or a final grade that isn't the average of the terms.
