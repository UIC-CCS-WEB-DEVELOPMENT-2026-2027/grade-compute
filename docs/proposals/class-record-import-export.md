# Proposal: Excel and Google Sheets files in the class record

Draft written on 2026-12-31 for the owner to review. It follows `class-record-upgrade.md`.
**None of this is the spec, and nothing is built.** Each change to `SPEC.md` or `spec/` goes through
the protocol in `AGENTS.md` §2.

Marks used below:

- **[Owner]**: a decision the owner has made.
- **[Spec]**: already in `spec/roles/professor.md` §12, which is `[PLANNED]`.
- **[Proposed]**: a call made while writing this, for the owner to check.

The four questions that need an answer are in §10.

## 1. Why

Professors already have a class record: an Excel or Google Sheets file. Today, moving to CompUGrade
means adding every task by hand and pasting each term's scores. Once they've moved, they can't get a
file back that looks like the one their department knows.

**Goals**

- A professor brings in their own file and finds their tasks and scores where they expect them.
- They see everything the import will do before it does it.
- They can download a file laid out like their own sheet, and it opens in Excel and Google Sheets.
- A downloaded file can be edited and brought back in.

**Non-goals**

- A live link to Google Sheets. It needs Google sign-in and access to the professor's Drive.
- Copying colours, fonts or column widths from the file.
- Creating student accounts, or adding students to the class from the file.
- Old `.xls` files, and `.csv` files. A `.csv` holds one sheet and loses the headings' layout; copying
  and pasting already covers it.

**Anti-goals: this has failed if**

- a score goes to the wrong student or the wrong task
- a score is left out and the professor isn't told
- students see anything before the professor has checked it and pressed Save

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
| Attendance | 14 dates; 1 absent, 0.5 late | the same |
| Size | 79 KB, about 11,100 cells | 34 KB, about 3,600 cells |

Three things in them affect the design:

- **The same marks to look for.** Both have "Number of Items >>" and "Name of Students" in column A.
  That is how the import finds the headings, whichever way round they are.
- **Unused columns.** The Master's file has TLA 7 to TLA 10 with no number of items and no scores.
- **"Passed" is counted differently.** The college term sheets count a grade above 75, so exactly 75
  fails. Their Summary counts above 74. CompUGrade counts 75 and up. An exported file follows
  CompUGrade (§6), so its counts can differ from the old file's.

## 3. Approaches considered

| Approach | For | Against |
| --- | --- | --- |
| **A. Read and write the file in the browser, with our own small code** | Students' names and grades never leave the professor's computer until they press Save. No waiting for the free server to wake up. No new dependency | We write and look after the code for the file format |
| B. In the browser, with a library (SheetJS) | Reads many formats, well tested by others | A new dependency. Its makers say the npm version is out of date and to install from their own site instead ([SheetJS docs](https://docs.sheetjs.com/docs/getting-started/installation/frameworks/)), so our usual update checks may not cover it |
| C. On the server, with PhpSpreadsheet (what the spec recommends today) | The best-known PHP library for this | A new dependency. The whole file is uploaded and read on the slow free server |

**Recommended: A [Proposed].** An `.xlsx` file is a zip of XML files, and today's browsers can open both
by themselves. The unzipping part has worked in all of them since May 2023
([MDN](https://developer.mozilla.org/docs/Web/API/DecompressionStream/DecompressionStream)). We need
only a small part of the format: sheet names, cells, merged headings and saved results. A short script
that reads just those handled both of the owner's files while this draft was written. Writing files is
less certain: whether Excel and Google Sheets open ours without a warning is the first thing to test.

Memory isn't the reason to avoid C. PhpSpreadsheet uses about 1.6 KB a cell
([its docs](https://phpspreadsheet.readthedocs.io/en/latest/topics/memory_saving/)), so the college
file needs about 18 MB of the server's 512 MB. The reasons are the upload, the wait and the dependency.

If A turns out harder than expected, the fallback is C. Sections 4 to 8 stay the same either way,
because only the part that opens the file changes.

## 4. Importing: what the professor does

**Where:** **Import from a file** in the class record's **⋯** menu, and a button in an empty record.
It isn't offered while the class is under review or finalized, or in a past semester.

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
Students    36 matched · 2 to check · 4 haven't joined               [see all]
              "Dela Cruz, Juan P."   →  [Juan Dela Cruz? Choose…]
Scores      540 new · 6 change a saved score · 2 can't be used       [see all]
              Ana Santos, TLA.4: 12 is more than its 10 items
Grades      35 of 36 Prelim grades match your file                   [see all]

                                     [Cancel]   [Put in the class record]
```

3. **Put in the class record.** The tasks and scores appear in the record as **unsaved changes**, just
   as if they had been typed. Ctrl+Z takes the whole import back in one step.
4. **Save**, as always. Students see nothing until then. All of it is saved, or none of it.

Because the last two steps are the record's own, its checks, its change history and its "someone else
changed this" warning all apply without new rules.

**The grade check [Proposed].** The file holds the grades it worked out itself. CompUGrade works them
out again with the class's rule and lists every student whose term grade differs by 0.1 or more. This
catches a wrong rule, a wrong weight or a misplaced column before anything is saved. It is a warning
only, and the file's grades are never saved.

## 5. Importing: how things are matched

**Sheets.** By name: Prelim, Midterm, Finals ("Final" too), or Term 1 to Term 3. A file with one sheet
goes to a class with one period for the whole course. If a sheet's term isn't clear, the professor
picks it. Summary sheets are skipped.

**Columns.** A column is a task when it has a number of items. A column with neither a number of items
nor scores is skipped, and the preview counts it. A column with scores but no number of items needs a
number typed in before it can be imported. Computed columns are never read as scores.

**Criteria.** Headings are matched to the rule's criteria: the CO above the task, then the letters its
name starts with (TLA, AT). A group that isn't clear has a list to choose from. If the class's rule has
no place for a group, the preview says so and those tasks aren't imported. Import never changes the
rule.

**Tasks.** Task names don't repeat in a term (T-JM-199), so a name finds one task. When the file itself
repeats names, they are renumbered:

- **AT1 and AT2 under CO 1 to CO 4 become AT1 to AT8**, in the sheet's order, and the preview shows each
  old and new name. **[Owner]** Names that don't repeat keep the professor's spelling.
- **On a later import, repeated names are matched by their place, not their number [Proposed].** The
  second AT under CO 2 is always the class's second AT under CO 2. Otherwise, adding an AT3 under CO 1
  would push every later number up by one and put scores in the wrong tasks. The new one takes the next
  free name, AT9.
- A task whose number of items differs from the class's is shown with both numbers. The class's number
  stays unless the professor chooses the file's.
- A task that is in the class but not in the file is left alone. Import never deletes.

**Students.** By name, as pasting by name does today: capitals, commas, extra spaces and word order
don't count.

- A name that is close but not the same, such as one with a middle initial, is **suggested, never
  matched by itself**. The professor confirms it.
- Two students with the same name, in the file or in the class, are always the professor's choice.
- **Students who haven't joined can't get scores**, because an account belongs to the student. The
  preview names them. The professor imports the same file again after they join, and only the missing
  scores are added.

**Scores.**

- An empty cell in the file changes nothing. It never clears a saved score.
- A score that differs from a saved one is listed as old → new, with **Keep the saved scores** or **Use
  the file's scores** for the whole import. It starts on **Keep the saved scores**. **[Proposed]**
- A score that isn't a whole number, is below 0, or is above the number of items isn't imported. Each
  one is listed. CompUGrade takes whole numbers only, so 7.5 is refused, not rounded.
- A cell with a formula gives its saved result. A cell showing an error, such as #REF!, isn't imported.

**Attendance** comes after tasks and scores work (§9): the dates, and 0, 0.5 and 1 as present, late and
absent. A column still headed "Date" is skipped.

## 6. Exporting

**Where:** **Download as Excel** in the **⋯** menu, for one term or the whole class. It also works for
finalized classes and past semesters.

**What is in it [Spec]:** one sheet per term and a Summary, laid out like the professor's own sheet:

- the group, task-name and number-of-items rows, with number of items above or below as the record shows
  it
- raw scores, then the computed columns, then attendance if the class takes it
- the counts under the table: passed, failed and rate, and each outcome's attainment
- the headings and the name column stay in place when scrolling

**Grades are formulas where they can be [Proposed].** The professor's own file works this way: change a
score and the grade follows. Each formula cell also stores the grade CompUGrade shows, for viewers that
don't calculate. Only functions that Excel and Google Sheets share are used. If a rule uses something
the formulas don't cover, that class's grades are plain numbers, and a line on the sheet says so. A file
must never look live when it isn't.

**Unsaved changes.** The file has what is saved. With unsaved changes, it asks: **Save and download**,
**Download without them** or **Cancel**.

**Bringing it back in** uses the same import. Names are unique in a term, so the file needs no hidden
codes.

**Privacy.** The file has students' names and grades. The download says so in one line: "This file has
your students' names and grades. Keep it somewhere safe." It has no emails or student numbers.

## 7. When the file can't be read

Each case has its own message and changes nothing.

| The file | What the professor reads |
| --- | --- |
| An old `.xls` | "This is an older Excel file. Open it and save it as .xlsx, then try again." |
| Locked with a password | "This file is locked with a password. Remove the password, then try again." |
| Not a spreadsheet, or damaged | "This file couldn't be opened. Check that it's an .xlsx file." |
| No "Number of Items" row | "No class record was found on &lt;sheet&gt;. It needs a Number of Items row and a Name of Students heading." |
| Too big: over 5 MB, or over 50 MB once opened | "This file is too big. Remove pictures or extra sheets, then try again." |

A protected sheet, like the Master's file, isn't locked. It opens normally.

**Safety.** The file is treated as untrusted:

- the size limits are checked while it opens, so a small file can't swell and freeze the browser
- it's read as data only: no formula, macro or link in it is ever run
- everything it holds is shown as plain text
- in an exported file, names are written as text, so a name that starts with "=" can't become a formula

## 8. How we'll know it works

- **Test files:** made-up copies of both layouts, from Excel and from Google Sheets, with repeated
  names, missing students, bad scores and swapped rows. Never real students' data.
- **There and back:** export a class, import the file, and nothing changes.
- **No wrong places:** import a file with its students in another order and a new column in the middle.
  Every score still lands on its own student and task.
- **By hand, by the owner:** the exported file opens in Excel and in Google Sheets with no repair
  message, and changing a score there changes the grade. Tests can't check this.
- **Speed:** the college file is ready to check within 2 seconds on a slow laptop. Saving 40 students ×
  48 scores at once is measured on the QA site first; that many haven't been tried on the free server.

## 9. Order of work

Each part is its own task and pull request, and is useful by itself.

| # | Part | Needs |
| --- | --- | --- |
| 1 | **Import tasks and scores**, with the preview, renumbering and grade check | T-JM-201, for the **⋯** menu |
| 2 | **Export**, with formulas | T-JM-201 |
| 3 | **Import attendance** | Part 1 |
| 4 | **A Master's rule template**, so a professor doesn't build that rule by hand | Nothing |

Import is first because it is what a professor needs on their first day. None of the parts needs a
database change. Part 4 adds a rule to the seed data.

**Left for later:** working out a rule from a file's formulas, which the spec plans. The college file
already has a matching template, and part 4 covers the Master's. Guessing weights from formulas is the
hardest part of the plan and the easiest to get quietly wrong. **[Proposed]**

**Spec changes**, written once this is approved: `spec/roles/professor.md` §5, §11 and §12, `SPEC.md` §2
and `spec/grading-rules.md` §4 for the template. §12 now names PhpSpreadsheet and reading on the server,
and says an import can infer the rule, so both would change.

## 10. Questions for the owner

1. **Read files in the browser with our own code (A), or on the server with PhpSpreadsheet (C)?**
   Recommended: A. The files stay on the professor's computer, and there is no new dependency.
2. **Should exported grades be formulas, or plain numbers?** Recommended: formulas where possible, as in
   your own files. Plain numbers are quicker to build, but changing a score in Excel would leave the old
   grade beside it.
3. **Can working out a rule from a file wait, with a Master's template instead?** Recommended: yes.
4. **When a file's score differs from a saved one, which should be chosen at first?** Recommended: keep
   the saved score, because students have already seen it.
