# Proposal: Excel and Google Sheets files in the class record

Draft written on 2026-12-31 for the owner to review, and updated the same day with the owner's
answers to its four questions (§11). It follows `class-record-upgrade.md`.
**None of this is the spec, and nothing is built.** Each change to `SPEC.md` or `spec/` goes through
the protocol in `AGENTS.md` §2.

Marks used below:

- **[Owner]**: a decision the owner has made.
- **[Spec]**: already in `spec/roles/professor.md` §12, which is `[PLANNED]`.
- **[Proposed]**: a call made while writing this, for the owner to check.

No question is open. What is marked **[Proposed]** is still for the owner to check.

## 1. Why

Professors already have a class record: an Excel or Google Sheets file. Today, moving to CompUGrade
means adding every task by hand and pasting each term's scores. Once they've moved, they can't get a
file back that looks like the one their department knows.

**Goals**

- A professor brings in their own file and finds their tasks and scores where they expect them.
- They see everything the import will do before it does it.
- Their grading rule can be made from the same file, so they don't build it by hand.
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

Four things in them affect the design:

- **The same marks to look for.** Both have "Number of Items >>" and "Name of Students" in column A.
  That is how the import finds the headings, whichever way round they are.
- **Unused columns.** The Master's file has TLA 7 to TLA 10 with no number of items and no scores.
- **Empty scores count as 0.** A rule has a setting for this ("Empty tasks: Counted as zero"), and the
  college template uses it. With a rule that leaves empty scores out, the grades won't match the file.
- **"Passed" is counted differently.** The college term sheets count a grade above 75, so exactly 75
  fails. Their Summary counts above 74. CompUGrade counts 75 and up. An exported file follows
  CompUGrade (§6), so its counts can differ from the old file's.

## 3. Approaches considered

| Approach | For | Against |
| --- | --- | --- |
| **A. Read and write the file in the browser, with our own small code** | Students' names and grades never leave the professor's computer until they press Save. No waiting for the free server to wake up. No new dependency | We write and look after the code for the file format |
| B. In the browser, with a library (SheetJS) | Reads many formats, well tested by others | A new dependency. Its makers say the npm version is out of date and to install from their own site instead ([SheetJS docs](https://docs.sheetjs.com/docs/getting-started/installation/frameworks/)), so our usual update checks may not cover it |
| C. On the server, with PhpSpreadsheet (what the spec recommends today) | The best-known PHP library for this | A new dependency. The whole file is uploaded and read on the slow free server |

**Chosen: A [Owner].** An `.xlsx` file is a zip of XML files, and today's browsers can open both
by themselves. The unzipping part has worked in all of them since May 2023
([MDN](https://developer.mozilla.org/docs/Web/API/DecompressionStream/DecompressionStream)). We need
only a small part of the format: sheet names, cells, merged headings and saved results. A short script
that reads just those handled both of the owner's files while this draft was written. Writing files is
less certain: whether Excel and Google Sheets open ours without a warning is the first thing to test.

Memory isn't the reason to avoid C. PhpSpreadsheet uses about 1.6 KB a cell
([its docs](https://phpspreadsheet.readthedocs.io/en/latest/topics/memory_saving/)), so the college
file needs about 18 MB of the server's 512 MB. The reasons are the upload, the wait and the dependency.

If A turns out harder than expected, the fallback is C. Sections 4 to 9 stay the same either way,
because only the part that opens the file changes.

## 4. Importing: what the professor does

**Where:** **Import from a file** in the class record's **⋯** menu, and a button in an empty record.
It isn't offered while the class is under review or finalized, or in a past semester. If terms can later
be finalized one at a time, a finalized term's sheet is listed but can't be imported.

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
Students    36 matched · 4 haven't joined                            [see all]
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
changed this" warning all apply without new rules.

### Resolving conflicts, one at a time

**[Owner]** The professor must know about every conflict and choose how to resolve it. Several conflicts
come as a queue that says how many are left and helps with each one. The details are **[Proposed]**.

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
- **Every conflict must be resolved** before **Put in the class record** appears. **Decide later** moves
  one to the end of the queue. **Back** returns to the last one, to change it.
- **For many alike, Do the same for the other 3…** lists the ones of the same kind first, each with its
  old and new score, and asks once: "Keep the saved score for these 3?" Without it, an old file with 200 differences would
  mean 200 presses.
- **At the end** it says what was chosen: "All 10 resolved. Kept 4 saved scores, used 2 from your file,
  corrected 2 and matched 2 students." Each one can still be opened and changed.
- **Leaving early** asks first and changes nothing in the class.

The queue goes tasks, then students, then scores, because each answer decides what comes next. Matching a
student can bring up new score conflicts, so the number left counts one kind at a time.

| Kind | The conflict | The choices |
| --- | --- | --- |
| Tasks | It isn't clear which criterion a group belongs to | Choose the criterion, or leave the group out |
| Tasks | The number of items differs: 10 in the class, 15 in the file | Keep 10, or Use 15. It says how many saved scores' percentages would change |
| Tasks | Scores with no number of items | Type the number, or leave the task out |
| Students | A name is close but not the same, or two students share it | Choose the student, or leave the row out |
| Scores | The score differs from the saved one | Keep the saved one, or use the file's |
| Scores | The score can't be used: 12 out of 10, or 7.5 | Type the right score, or leave it out |

Renamed tasks and students who haven't joined need no choice, so they are only listed on the first screen.

### The grade check

**[Proposed]** The file holds the grades it worked out itself. CompUGrade works them
out again with the class's rule and lists every student whose term grade differs by 0.1 or more. This
catches a wrong rule, a wrong weight or a misplaced column before anything is saved. It is a warning
only, and the file's grades are never saved. If the only cause is empty scores (§2), it says that once
instead of listing every student. It is shown again once the conflicts are resolved, because they can
change it.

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

**Tasks.** Task names don't repeat in a term (T-JM-199), so a name finds one task. When the file itself
repeats names, they are renumbered:

- **AT1 and AT2 under CO 1 to CO 4 become AT1 to AT8**, in the sheet's order, and the preview shows each
  old and new name. **[Owner]** Names that don't repeat keep the professor's spelling.
- **On a later import, repeated names are matched by their place, not their number [Proposed].** The
  second AT under CO 2 is always the class's second AT under CO 2. Otherwise, adding an AT3 under CO 1
  would push every later number up by one and put scores in the wrong tasks. The new one takes the next
  free name, AT9.
- A task whose number of items differs from the class's is a conflict (§4).
- A task that is in the class but not in the file is left alone. Import never deletes.

**Students.** By name, as pasting by name does today: capitals, commas, extra spaces and word order
don't count.

- A name that is close but not the same, such as one with a middle initial, is **suggested, never
  matched by itself**. It is a conflict (§4).
- Two students with the same name, in the file or in the class, are a conflict too.
- **Students who haven't joined can't get scores**, because an account belongs to the student. The
  preview names them. The professor imports the same file again after they join, and only the missing
  scores are added.

**Scores.**

- An empty cell in the file changes nothing. It never clears a saved score.
- A score that differs from a saved one is a conflict (§4). **[Owner]** One that is the same is skipped.
- A score that isn't a whole number, is below 0, or is above the number of items is a conflict too.
  CompUGrade takes whole numbers only, so 7.5 is never rounded for the professor.
- A cell with a formula gives its saved result. A cell showing an error, such as #REF!, can't be used, so
  it is a conflict as well.

**Attendance** comes after tasks and scores work (§10): the dates, and 0, 0.5 and 1 as present, late and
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

**Grades are formulas where they can be [Owner].** The professor's own file works this way: change a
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

## 7. Making the grading rule from a file

**[Owner]** The owner asked to try this instead of leaving it for later. How it works is **[Proposed]**.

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

**What was tried for this draft.** A throwaway script did steps 2 to 4 on the owner's two files, being
told which cells hold the tasks and the grade. All 4,000 made-up students got the same grade in each:

| | College file | Master's file |
| --- | --- | --- |
| Weights found | Each CO: TLA 7%, AT 16.33%. Exam 30% | TLA 30%, each CO 10%, each exam 15% |
| Base | 40 | 40 |
| Empty score | Counts as 0 | Counts as 0 |
| Rounding | None | Whole number |
| Scale | None | 99 and up is 1.0, then 0.1 more for every 2 points down; below 81 is 2.0 |
| Passed | Not in the term grade's formulas | 85 and up; below that, "No Credit" |

Finding the headings by itself hasn't been tried yet. It is the first thing to build and test.

**What the professor does.** The rule opens in the rule editor that exists today, as a new rule that
isn't saved. A line on top says what was found and whether the check matched. They change what they want
and press Save.

- If one of their rules, or a template, already gives the same grades, it is offered instead of a copy.
- It never changes an existing rule or a class by itself.
- What the file doesn't show, such as the college file's passing grade, starts at the usual setting and
  is marked "Not in your file. Check this."

**What it can't do**

- **Formulas it doesn't know.** It understands arithmetic, IF, SUM, AVERAGE, COUNT, COUNTA, COUNTBLANK
  and ROUND, which cover both files. With any other function it names the cell it couldn't read, and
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
| No "Number of Items" row | "No class record was found on &lt;sheet&gt;. It needs a Number of Items row and a Name of Students heading." |
| Too big: over 5 MB, or over 50 MB once opened | "This file is too big. Remove pictures or extra sheets, then try again." |

A protected sheet, like the Master's file, isn't locked. It opens normally.

**Safety.** The file is treated as untrusted:

- the size limits are checked while it opens, so a small file can't swell and freeze the browser
- it's read as data only: no macro or link in it is ever run. Formulas are worked out only to make a
  rule (§7), by our own small calculator, which knows the functions listed there and nothing else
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
- **Speed:** the college file is ready to check within 2 seconds on a slow laptop. Saving 40 students ×
  48 scores at once is measured on the QA site first; that many haven't been tried on the free server.

## 10. Order of work

Each part is its own task and pull request, and is useful by itself.

| # | Part | Needs |
| --- | --- | --- |
| 1 | **Import tasks and scores**, with the preview, the conflict queue, renumbering and grade check | T-JM-201, for the **⋯** menu |
| 2 | **Make the grading rule from a file**, with its check | Part 1, which reads the file |
| 3 | **Export**, with formulas | T-JM-201 |
| 4 | **Import attendance** | Part 1 |

Import is first because it is what a professor needs on their first day, and the college file already has
a matching template. The rule comes next: it helps everyone whose file has none, such as the Master's.
None of the parts needs a database change.

**No longer planned:** a ready-made Master's template, because part 2 makes that rule from the file.
`spec/grading-rules.md` §4 has been waiting for its scale and passing grade; both are in the file (§7).

**Spec changes**, written once this is approved: `spec/roles/professor.md` §4, §5, §11 and §12,
`spec/features.md` F10, `spec/grading-rules.md` §4 and `SPEC.md` §2. §12 now names PhpSpreadsheet and
reading on the server, which would change.

## 11. The owner's answers

All on 2026-12-31 **[Owner]**:

1. Files are read in the browser, with our own code (§3).
2. Exported grades are formulas (§6).
3. Making a rule from a file or a template is tried now, not left for later (§7).
4. When a file and the class disagree, neither is chosen in advance. The professor resolves each conflict
   in a queue that shows how many are left and helps them through it (§4).
