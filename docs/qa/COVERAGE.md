# QA coverage (reviewer only)

Which tasks in [`TASKS.md`](TASKS.md) exercise each built feature (F1 to F31, `spec/features.md`),
workflow and control (T-JM-58). Testers never need this file. When a task is added or changed,
update its rows here; every feature, workflow and control has at least one task, or says why it
has none.

"Gated" marks a task that needs a role other than the student's (`TASKS.md`, Roles): until that
role is in `QA_ROLES`, no tester gets it. Every role's workspace is built, and its tasks are
written against the built screens (T-JM-78).

## Features

| Feature | Tasks |
| --- | --- |
| F1 Sign-in and registration: register, sign in, a wrong password, the route guard's way back, "How should your screens look?"; confirming the email while registering, later, and after a typo, and what waits until then | QA-1, QA-66 (Simple chosen), QA-40 (signed out elsewhere), QA-51, QA-52; professor and parent registration QA-16, QA-39 (gated); confirming the email QA-67 to QA-69, and what waits for a professor and a parent QA-70 (gated). An expired code, five wrong ones, the sending limits, and invitations, link codes and allowing a parent before confirming: `EmailConfirmationTest.php` and the component tests |
| F2 Student Hub: semester badge, all-subjects history (term switch, subject chips, a point opens its task), enrolled-subjects table | QA-5, QA-13, QA-46, QA-47 |
| F2a Recent Updates: none yet, new scores (one, and several in one day), a changed score, a term released, finalized and reopened, an answered question, and, with a saved goal, what it needs now, a target that followed it and the question about a typed one | QA-13 (none yet); QA-16, QA-20, QA-53 to QA-57, QA-73 to QA-75 (gated); a removed score, "Keep" and a class with one grading period: none. Covered by `frontend/src/features/updates/lib/updateText.test.js`, `frontend/src/features/updates/lib/goalUpdate.test.js` and `backend/tests/Feature/Api/UpdatesTest.php` |
| F3 My Subjects: semester picker, the student's own subjects ("Your own subject") | QA-4, QA-11, QA-13, QA-35 |
| F4 Add subject: the form, a repeated code refused, joining with a class code, linking an own subject to the class and merging its tasks | QA-4, QA-11; joining, and the question about an own subject, QA-16 (gated); linking and merging: none, the later tasks need the tester's own subjects. Covered by `backend/tests/Feature/Api/JoinTest.php` and `frontend/src/features/subjects/components/JoinClassForm.test.jsx` |
| F5 Remove subject | QA-35 |
| F6 3-state engine: self-reported, official (locked), empty | QA-5 to QA-45; official QA-16, QA-20 (gated) |
| F7 Subject Detail: term tabs, target per term, gauges, history, the sandbox link, `?task=`, semester shown, official score changes | QA-5, QA-15, QA-18, QA-36, QA-37, QA-47; score changes QA-20 (gated) |
| F8 Current Term Records: add a custom task, enter and change a score, the score message | QA-5, QA-7, QA-12, QA-14, QA-15, QA-19, QA-36, QA-43, QA-45 |
| F9 Target Grade Sandbox: target, expected %, upcoming tasks, draft scores, the result (required, out of reach), the goal for the whole course and a target that follows it | QA-18, QA-44; the saved goal and the target that follows it QA-74, QA-75 (gated) |
| F10 Rules: new rule, edit with the impact warning, duplicate a template, rename, split, change shares, delete with a replacement, a template only duplicated, a professor's rule only duplicated | QA-3, QA-8, QA-9, QA-10, QA-34; a professor's rule QA-16 (gated) |
| F11 Historical analytics: a subject's term history, the all-subjects chart, the plan line | QA-18, QA-44, QA-47 |
| F12 Target-reached celebration | QA-36 |
| F13 Navigation: sidebar (open, minimised, Ctrl/⌘+B), phone menu, subject list, header with the bell and the menu beside the name | QA-37 (phone), QA-65 (a professor's and a parent's, gated), every task (the sidebar's subject list); the bell QA-13, QA-58, and its dot QA-73 (gated) |
| F14 Settings: profile, account details, photo, parents and guardians, password, sessions, notifications (a parent's), display, download (the account's data, and a student's grades for a spreadsheet), delete my account, log out | QA-2, QA-6, QA-38, QA-39 (gated), QA-40, QA-37, QA-50, QA-76 (the grades), QA-52, QA-72 (notifications), QA-1 (log out) |
| F15 Stored-data upgrade | Removed (T-JM-6): nothing to test |
| F16 Subject emoji and accent colour | `[PLANNED]`: nothing to test |
| F17 Gauges | QA-36, QA-37 |
| F18 Sandbox copy | QA-18, QA-44 |
| F19 Mascot | `[PLANNED]`: nothing to test |
| F20 Professor and parent workspaces | QA-16, QA-20, QA-39, QA-49 (gated); each role task adds its own |
| F21 Easier reading | QA-37 |
| F22 The error screen | None: a tester can't make a screen fail on purpose. Covered by `frontend/src/components/ErrorBoundary.test.jsx` |
| F23 Empty states: no subjects, no match, nothing needs attention, no updates, no tasks in a term, a subject not available | QA-4 (before the first subject), QA-13, QA-35, QA-18 (a Midterm with no tasks yet), QA-51 |
| F24 Not found page | QA-51 |
| Professor: classes (`spec/roles/professor.md` §2, §3): the list by semester, New class, Class settings (edit, delete only without students), the class code (copy, new code, turn off), the sidebar's list | QA-16, QA-17, QA-21 (gated) |
| Professor: roster and missing tasks (`spec/roles/professor.md` §3): each student's official grades, their missing tasks, the class's missing tasks, invite by email, a skipped email, cancel an invitation | QA-22 (gated) |
| Professor: the class record (`spec/roles/professor.md` §5, §11): a sheet per term and the Summary sheet, the group, task and Number of items rows (above or below, in the bar's ⋯ menu, kept in the browser), tasks added with a criterion's + column and changed in place, a task's menu (Edit details, Delete task, Restore task), Edit details and deleted tasks waiting for Save, the computed columns counting entered cells at once, the footer rows (no Attainment row without outcomes), one Save for every sheet (all or nothing, the reason in the status bar, the mark and Changes for a score's history, refused cells counted on their sheet, their message in a tooltip and the status bar), Discard changes, keys and paste; full screen, opened by default and kept in the browser, with the class menu; the bar, which can be hidden (⌃ and ⌄, Ctrl+Shift+F), and the status bar; colours with meaning; the Summary sheet's sorting and highlighting (T-JM-96) | QA-16, QA-20, QA-23 to QA-25, QA-27, QA-28 (gated); a deleted task saved: none, every task stays for later tasks; hiding the bar: no task asks for it. Covered by `frontend/src/features/professor/components/ClassRecord.test.jsx`, `frontend/src/pages/professor/ProfessorClassDetail.test.jsx`, `frontend/e2e/professor.spec.js` and `backend/tests/Feature/Api/ClassRecordTest.php` |
| Professor: class settings and course outcomes (`spec/roles/professor.md` §8, §9): grading periods, school level and its suggestion, the question once scores exist, outcomes, the attainment in the class record's footer rows (a term's and the Summary's); the student's terms follow the class | QA-29 (gated) |
| Professor: working faster in the class record (`spec/roles/professor.md` §11): a cell chosen first and typed into second (Enter, F2, double-click, Esc), the arrows, Tab, Home and End, Page Up and Down, F6; selecting a block (Shift with arrows, dragging, Select to here, a task's or a student's whole column or row, Ctrl+A), Ctrl+C and Copy, Ctrl+X and Cut, Delete and Clear, paste and paste by name with their messages (the + columns skipped, hidden columns refused, what didn't fit counted), Ctrl+D and Ctrl+R, Fill down / Fill right and the small square dragged at a selection's corner, dragging past the sheet's edge, Find a student (Ctrl+F), column widths (a heading's edge dragged or double-clicked, Fit to name, Reset width), undo and redo one entered cell at a time (keys and buttons), Ctrl+S, Keyboard shortcuts (Ctrl+/), Count, Sum and Average, Fill empty cells with 0 and its note, the + column, + Today and + Next meeting with everyone present, collapsing, sorting once, the below-passing and Consult or Drop colours with words, the unsaved-changes question; on a touch screen, the bar with Done and P, L, A | QA-26, QA-28 (gated); Fill empty cells with 0, + Today and + Next meeting: none, they'd change later tasks' data; Cut, Find a student, dragging past the edge and column widths: no task asks for them. Covered by `frontend/src/features/professor/components/ClassRecord.test.jsx`, `frontend/src/features/professor/lib/recordShortcuts.test.js`, `recordFind.test.js` and `recordWidths.test.js` beside it, and `frontend/e2e/professor.spec.js` |
| Professor: attendance (`spec/roles/professor.md` §10): turned on with its counts; on each term's sheet of the class record, sessions added with the + date column and their date changed in its heading, marks typed as P, L, A or the counts, the term's absences and status, the course's on the Summary sheet, saved with the record; Delete session from a date's menu; the student's own attendance on Subject Detail | QA-30 (gated); Delete session (waiting for Save, with Restore session): none, both sessions stay for later tasks. Covered by `frontend/src/features/professor/components/ClassRecord.test.jsx` and `backend/tests/Feature/Api/ClassRecordTest.php` |
| Professor: rule pages and the impact warning (`spec/roles/professor.md` §4): the list and editor at /professor/rules, the warning with each class and its students, Save as new rule | QA-16, QA-31 (gated) |
| Professor: Excel and Google Sheets files (`spec/roles/professor.md` §12): a rule from a file, with the check against the file's grades; Show where things are; tasks and scores into the class record, what was found, the conflicts one at a time, the grade check, one Undo; a rule made during an import; attendance, and an unknown mark; the class record as an Excel file with formulas, and back | QA-77 to QA-82 (gated); where tasks go without a rule, Do the same for all, two terms in one sheet, a locked term, a sheet with its names in two columns, the files that are refused (too big, .xls, a password, damaged), and the numbers-only and one-term downloads: none, each needs another file or another class. Covered by `frontend/src/lib/spreadsheet/*.test.js`, `frontend/src/features/professor/` (the import's and the download's tests) and `frontend/e2e/professor.spec.js` |
| Parent: linking a student (`spec/roles/parent.md` §2): the two ways to link, only the chosen way's fields, the answers and refusals, where each request stands | QA-39 (gated); a wrong code, details that don't match and a second request: only if the tester makes the mistake. Covered by `backend/tests/Feature/Api/ParentLinkRequestTest.php` and `frontend/src/pages/parent/ParentStudents.test.jsx` |
| Parent: linked students and official subjects (`spec/roles/parent.md` §3–§6): a card per linked student with this semester's official subjects, final grades and status, the sidebar's list, a student's subjects by semester, one subject read-only term by term, Remove after a confirmation, a student who isn't linked | QA-49 (gated, reading); removing a link: none, the tester's link must stay. Covered by `backend/tests/Feature/Api/ParentPortalTest.php`, `frontend/src/pages/parent/ParentStudents.test.jsx` and `frontend/src/pages/parent/ParentStudent.test.jsx` |
| F26 What's new: the versions, the links to it | None: it's reading only, open to everyone. Covered by `frontend/src/pages/Changelog.test.jsx` |
| F27 Final grades, the grade review and past semesters: what shows while each term's grades are entered, under review and finalized, the course's final grade so far and under review, the closed sandbox, the two groups of tasks, the grade review of one term, read-only once finalized, the reopened note | QA-55, QA-56, QA-57 (gated); the final grade so far and a finalized term beside an open one QA-74, QA-75 (gated); a past semester: none, a tester's term stays in one semester. Covered by `backend/tests/Feature/Api/PastSemesterTest.php` |
| F28 Questions about a score: the form with the student's own score and evidence, one open question per task, its status, the reply | QA-54, QA-56 (gated); a PDF, three files and a file that's too big: only if the tester tries them. Covered by `frontend/src/features/term-records/components/ScoreQuestions.test.jsx` and `backend/tests/Feature/Api/ScoreQuestionsTest.php` |
| Professor: final grades and questions (`spec/roles/professor.md` §15, §16): each term's status and dates, its missing scores, release each term with a date, finalize it, reopen it with a reason, the history; the questions, their evidence, Acknowledge and Reply, the marked cell; a finalized term read-only, and once every term is finalized the class and its rule too | QA-54 to QA-57 (gated); one term released and finalized while the others stay open QA-74, QA-75 (gated); its read-only sheet, the settings it locks and a save refused for it: none. Covered by `frontend/src/features/professor/components/ClassRecord.test.jsx` and `frontend/src/pages/professor/ProfessorClassDetail.test.jsx`; questions stop the release: only if the tester skipped QA-54's second part. Covered by `frontend/e2e/semesterEnd.spec.js` and `backend/tests/Feature/Api/GradeStatusTest.php` and `TermGradeStatusTest.php` |
| F29 Simple view: turned on in Settings or when registering, kept after a reload; Home's next step and cards, My Subjects, adding a subject with a code or without one, My scores, adding an own task, My goal, the final grade, back to Standard with nothing lost | QA-58 to QA-62, QA-66; the final grade needs the professor role (QA-58); joining with a code, Remove, older subjects, Ask my teacher, a grade under review, attendance and changed scores: none, each is the Standard feature with other words. Covered by `frontend/src/pages/student/simple/*.test.jsx` and `frontend/e2e/simpleView.spec.js` |
| F30 Help page: each role's topics and questions, searching, no match, Show all questions; Simple view's six questions | QA-63 (student), QA-64 (professor and parent, gated), QA-62 (Simple view's) |
| Parent: the weekly email (`spec/roles/parent.md` §8): the student's answer when linking, the switch beside a linked parent, the parent's own switch, the email, stopping it without signing in | QA-39 (gated, the answer), QA-72; the email and its "Stop these emails": only a reviewer with the test inbox, and at most once a week. Covered by `backend/tests/Feature/Api/WeeklyEmailTest.php`, `frontend/src/features/settings/components/WeeklyEmail.test.jsx`, `frontend/src/pages/settings/Notifications.test.jsx` and `frontend/src/pages/StopEmails.test.jsx` |
| F31 Privacy Notice and consent: the box while registering, the notice and its page, a student under 18 waiting, the parent's email and page, agreeing, taking it back, the closed account | QA-1, QA-71; the box for a professor and a parent QA-16, QA-39 (gated); an account from before the notice, asking another parent, "I'm 18 now", a refused new account and the deletions: none, each needs an older account or a wait. Covered by `backend/tests/Feature/Api/PrivacyConsentTest.php`, `frontend/src/pages/auth/ConsentFirst.test.jsx` and `frontend/e2e/consent.spec.js` |
| F25 QA task panel: next task, steps, Done, Skip, parts, a task that opens the next day | Every task; parts QA-16, QA-20, QA-39, QA-49, QA-53 to QA-57, QA-64, QA-65, QA-73 to QA-75, QA-79, QA-81, QA-82 (gated); the next day QA-5 and every "Opens: the next day" |

## Workflows

| Workflow | Tasks |
| --- | --- |
| A new student's first day: account, details, rule, subjects | QA-1 to QA-4 |
| Recording a term day by day: a quiz, an activity, an exam | QA-5, QA-7, QA-12, QA-14, QA-19, QA-36, QA-43, QA-45 |
| Correcting a mistyped score | QA-15 |
| Changing a target, and planning for it | QA-18, QA-44 |
| Editing a rule a subject uses | QA-8 |
| A forgotten subject, then dropping it | QA-11, QA-35 |
| Checking what needs attention | QA-13, QA-35 |
| Moving a subject to another rule by deleting its rule | QA-34 |
| Closing the term and looking back | QA-46, QA-47 |
| Keeping the account safe: password and sessions | QA-40 |
| A parent's link, from the student's details to the student's Allow, and what the parent then sees | QA-38, QA-39, QA-49 (gated) |
| Joining a professor's class and seeing official scores | QA-16 (gated) |
| A professor's second section, then fixing its details | QA-17, QA-21 (gated) |
| A student invited to the wrong section, then the invitation cancelled | QA-22 (gated) |
| Midterm scores pasted from a spreadsheet | QA-23 (gated) |
| A whole class of 40 on one sheet: who passed, one student's grade worked out, every grade side by side | QA-24 (gated; needs qa:roster) |
| Unsaved changes thrown away: a refused cell, a task begun, Discard | QA-25 (gated) |
| Working faster on a computer: the next task in one go, a block filled, undone and redone, copied out, pasted by name, columns hidden and rows sorted, then thrown away | QA-26 (gated; needs qa:roster) |
| Tidying a term's tasks: a task renamed and another set to be deleted, both waiting for Save, the deletion undone and redone, then thrown away | QA-27 (gated) |
| The class record on a phone: full screen, a cell chosen without the keyboard and edited in the bar, then thrown away | QA-28 (gated) |
| A professor's correction, seen by the student | QA-20 (gated) |
| The end of a class: the last scores, a question about one, the grades checked, corrected, final, and reopened once | QA-53 to QA-57 (gated) |
| A new class's first score, seen from the news | QA-73 (gated) |
| A goal for the whole course: a target that follows it when a term becomes final, and one the student typed | QA-74, QA-75 (gated) |
| A student's grades kept in a spreadsheet | QA-76 |
| A professor moving from a spreadsheet: the rule, then the tasks and scores, then the attendance | QA-77, QA-79, QA-81 (gated) |
| A class record nobody else could read | QA-78 (gated) |
| The class record taken out to Excel, changed there and brought back, then thrown away | QA-80 (gated) |
| A file graded in another way than the class's rule | QA-82 (gated) |
| A term in the simpler view: turning it on, a short course added, its scores, a goal that's too far and one that isn't, and back | QA-58 to QA-62 |
| Starting in the simpler view from the first moment | QA-66 |
| Confirming an email: with a code while registering, later, and after correcting it | QA-67, QA-68, QA-69 |
| A student under 18: a parent agrees by email, then takes it back | QA-71 |
| A weekly email for a parent: the student agrees, the parent stops it and gets it back | QA-72 |
| Finding an answer without asking anyone | QA-63, QA-64 (gated) |
| The professor's and the parent's workspaces on a phone | QA-28, QA-65 (gated) |
| Links that go nowhere | QA-51 |
| Leaving CompUGrade | QA-52 |

## Controls

| Control | Tasks |
| --- | --- |
| Register and sign-in forms, Log Out | QA-1, QA-52, QA-66 (Standard or Simple), QA-67 (the email's code), QA-71 (Under 18) |
| The parent's page: I agree, I don't agree and its question; the waiting page: Send again, Use another email | QA-71 |
| Weekly email, beside a linked parent and in a parent's Notifications | QA-72 |
| Add subject form, its rule picker | QA-4, QA-11 |
| Subjects table: filter (Needs attention), search | QA-13, QA-35 |
| Semester picker | QA-13 |
| Term tabs and `?term=` | QA-5 onwards |
| Target grade box | QA-18 |
| Add custom task, score boxes | QA-5 onwards |
| Sandbox: target, expected %, upcoming tasks, draft scores; Whole course's goal and its button | QA-18, QA-44; the goal's button QA-74 (gated) |
| The bell and its updates, "Change to" and "Keep"; the menu beside the name (Settings, Help, Log out) | QA-13, QA-73 to QA-75 (gated); "Keep" and the menu: only if the tester uses them. Covered by `frontend/src/components/layout/Header.test.jsx` |
| History chart: term switch, subject chips, opening a point, the table view | QA-47 |
| Rules list: search, card thumbnails (bar, pie, table, remembered), duplicate, delete with a replacement | QA-9, QA-10, QA-34 |
| Rule editor: name, tags, schools, pill editor (type a %, drag, add, rename, split, delete), formula, pie and table views, save, the impact warning | QA-3, QA-8, QA-9, QA-10 |
| Remove subject (sidebar), with its confirmation | QA-35 |
| Sidebar: minimise, Ctrl/⌘+B, phone menu | QA-37, QA-65 (gated) |
| Help: the search, the topics, a question's answer, Show all questions | QA-63, QA-64 (gated) |
| "Confirm your email": Send code, the code, Wrong email? | QA-68, QA-69; what it says to a professor and a parent QA-70 (gated) |
| Settings' Display: Easier reading, Simple view | QA-37, QA-58, QA-62 |
| Simple view: its menu, Home's one button, Open, Add a subject, I don't have a code, Save my score, Add my own task, the goals and Another number, Try another goal | QA-58 to QA-61 |
| Settings: Account edit and photo, Parents and guardians (guardian details, link code, Allow, Decline, Remove), Security (password, sessions), Display, Download account data, Download your grades, Delete my account | QA-2, QA-6, QA-38, QA-39 (gated), QA-40, QA-37, QA-50, QA-76, QA-52 |
| Professor's classes: semester picker, New class form, class code (Copy, New code, Turn off), Class settings (Save changes, the rule-change question, Delete class) | QA-16, QA-17, QA-21 (gated) |
| Professor's Students tab: Add student, the missing-tasks list per student, Remove with its confirmation | QA-22 (gated) |
| Professor's Class record tab: the bar (⌃ and ⌄ to hide and show it, the class menu in full screen, Save <n> changes, Discard changes with its question, Undo, Redo, the chosen cell's field and its Changes, ⋯ with Find a student, Copy, Cut, Clear, Fill down, Fill right, Select to here and the Number of items choice, Keyboard shortcuts, Full screen), the sheet tabs at the bottom (each term and Summary, with the cells to fix), the status bar's messages, Count, Sum and Average, and the reason for a changed score, the title, items and score cells, the + columns, headings' menus (Edit details, Delete task, Restore task, Hide and Show, Fit to name, Reset width, sorting) and edges, a cell's right-click menu, paste | QA-16, QA-20, QA-23 to QA-28 (gated) |
| Make a rule from a file; Show where things are and its questions; "Made from <file>" in the rule editor | QA-77, QA-78, QA-82 (gated) |
| The class record's ⋯ menu: Import from a file (the file, each sheet's term, the conflicts with Back and Decide later, Put in the class record) and Download as Excel (which sheets, the privacy note) | QA-79 to QA-82 (gated) |
| Professor's Class settings: Grading (periods, level, Save grading), Course outcomes (Add an outcome, remove, Save outcomes), the change question | QA-29 (gated) |
| Attendance: Take attendance and its counts; on the class record, the + date column, the mark cells (P, L, A in the bar on a phone), Absences and Status, a date's menu with Delete session and Restore session; the student's Attendance card | QA-30 (gated) |
| Professor's Final grades tab: each term's Release for review with its date, Finalize and Reopen with its reason, a question's Acknowledge and Reply, its photo | QA-54 to QA-57 (gated) |
| Subject Detail's task menu: Ask about this score (details, the student's score, evidence), See your question; the grade review and its See | QA-54 to QA-56 (gated) |
| Parent's Students: Link a student (the way to link, Relationship and that way's fields, Link student or Send request), Requests | QA-39 (gated) |
| Parent's student cards and a student's subjects: the semester picker, View grades, the term buttons, Remove with its confirmation | QA-49 (gated) |
| QA panel: Next task, Show steps, Done, Skip, Next part | Every task; Next part in QA-16, QA-20, QA-39, QA-49, QA-53 to QA-57, QA-64, QA-65, QA-73 to QA-75, QA-79, QA-81, QA-82 (gated) |
