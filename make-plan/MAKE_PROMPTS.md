# Make prompts

25 prompts, one page each, in order: student, professor, parent, administrator. Stop whenever the
credits run out; what's done is still usable ("When you stop", at the end).

## Before the first prompt: paste 4 files

By hand, in Make's **Files** tab, in this order. Start each copy from the file in
`make-plan/starter/`.

| Step | In Make | What to do |
| --- | --- | --- |
| 1 | `src/READY.md` | **New file.** Paste `starter/READY.md` (also below) |
| 2 | `src/v2/Shell.tsx` | **New file.** Paste `starter/Shell.tsx` |
| 3 | `src/v2/Preview.tsx` | **New file.** Paste `starter/Preview.tsx` |
| 4 | `src/main.tsx` | **Replace everything** with `starter/main.tsx` |

`Shell.tsx` is the sidebar, top bar and footer, in Make's own style with the app's real labels, so
no prompt has to make them. `Preview.tsx` adds a page picker at the bottom right: "Original pages",
or any v2 page. New pages show up in it by themselves.

**Check:** the picker shows, and "Original pages" looks the same as before.

### READY.md

````markdown
# v2 pages: rules and progress

## Rules for every v2 page

- Make one new file in `src/v2/pages/`. Don't change any other file except this one.
- Start the file with `export const pageName = '<Page> – v2'`, and export the page as the default.
  It then shows in the preview's page picker by itself.
- Wrap the page in `<Shell role="..." active="...">` from `src/v2/Shell.tsx`. It already has the
  sidebar, top bar, footer and page width. Don't make these again.
- Import `Icon`, `openPage`, `useMode` and `subjects` (sample data) from `Shell` too.
- Keep the visual style of `src/App.tsx`. Reuse its classes: `page-heading`, `card`, `card__header`,
  `primary-button`, `qa-button` (plain button), `period-tabs`, `filters`, `search`, `form-grid`,
  `toggle`, `empty-state`, `modal`. Don't use the class `table`: Tailwind changes it.
- Colors, text sizes, spacing and radius come only from the variables in `src/theme.css`.
- Use the labels in the prompt word for word. Sample data only. No new packages; draw charts as SVG.
- It must fit 375, 768, 1024 and 1440 wide without sideways scrolling.

## Junior layout (only when the prompt asks for it)

When `useMode()` is `'junior'`, show the junior layout instead. One main task per screen. Every
button has an icon and a label. Short, kind sentences. Use these words:

| Standard | Junior |
| --- | --- |
| Official grade | Teacher's grade |
| Expected grade | Grade with my scores |
| Target grade | My goal |
| Passing | Doing well |
| Below passing | Needs help |
| No grades yet | No scores yet |

## Ready pages
````

## Using the prompts

1. Paste **one prompt at a time**, exactly as written. Wait for it to finish.
2. Pick the new page in the page picker. On prompts 1 to 4, try **Junior** too.
3. Check that its line was added to `READY.md`. If not, add it by hand.
4. **Something wrong? Don't re-prompt Make.** Tell Claude the page and what's wrong. Claude can read
   the page and give you a fix to paste.

| # | Page | Role | Layouts |
| --- | --- | --- | --- |
| 1 | Dashboard – v2 | Student | Standard and junior |
| 2 | Subject Detail – v2 | Student | Standard and junior |
| 3 | Target Grade Sandbox – v2 | Student | Standard and junior |
| 4 | My Subjects – v2 | Student | Standard and junior |
| 5 | Settings – v2 | Student | Standard |
| 6 | Grade Rules – v2 | Student | Standard |
| 7 | Rule – v2 | Student | Standard |
| 8 | Help & Resources – v2 | Student | Standard |
| 9 | Log In – v2 | Everyone | Standard |
| 10 | Classes – v2 | Professor | Standard |
| 11 | Class Students – v2 | Professor | Standard |
| 12 | Class Record – v2 | Professor | Standard |
| 13 | Class Settings – v2 | Professor | Standard |
| 14 | Students – v2 | Parent | Standard |
| 15 | Student Grades – v2 | Parent | Standard |
| 16 | Admin Overview – v2 | Administrator | Standard |
| 17 | Admin Requests – v2 | Administrator | Standard |
| 18 | Admin Professors – v2 | Administrator | Standard |
| 19 | Admin Parent Links – v2 | Administrator | Standard |
| 20 | Admin Accounts – v2 | Administrator | Standard |
| 21 | Admin Account – v2 | Administrator | Standard |
| 22 | Admin Classes – v2 | Administrator | Standard |
| 23 | Admin Class – v2 | Administrator | Standard |
| 24 | Admin Subjects – v2 | Administrator | Standard |
| 25 | Admin Activity – v2 | Administrator | Standard |

**No prompt needed:** a professor's Grade Rules and Rule pages, and every other role's Settings,
reuse the student pages. What's new, "This page doesn't exist" and the two sign-in notices (waiting
for approval, choose a new password) are simple enough to style in the app.

## Student prompts

### 1. Dashboard – v2

```text
Follow src/READY.md. Create "Dashboard – v2" as a new page in src/v2/pages/DashboardV2.tsx. Never modify the original Dashboard page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="student" active="DashboardV2">.

Copy the original Dashboard's layout, filled with the 4 sample subjects. Changes:
- The card title and text follow the tab: "Prelim Grade History", "Midterm Grade History", "Finals Grade History".
- Replace the empty chart with a line chart, one color per subject: filled dots are official, hollow dots are yours, dashed line is the target, dotted line is the 75% passing grade. Above it, "Hide all" and one chip per subject ("IT201 target 90%").
- Semester is a plain badge, not a button.
- Fill the table. Subject / Professor: code, name, professor. Official grade: "88.5%" with "Posted by professor", or "—" with "Not posted yet". Expected grade: "89.2%" with "With your scores", or "—" with "No scores yet". Status badge. Arrow that opens SubjectDetailV2.
- "Needs attention" shows a count of 1.
- Under the table: "Official grades are posted by your professors. Expected grades fill the gaps with your own scores." and "Passing grade: 75%".
- "Add subject" opens MySubjectsV2.
- New last card: "Recent Updates", "The latest from your professors." Empty: "No updates yet", "Your professors' posted grades will show here."

Junior layout (when useMode() is "junior"): one main task per screen, an icon and a label on every button, and the plainer words in READY.md. Shell already shows fewer menu items.
- Title "Hi, Lian!"
- One big card: "Your next step", "Ethics needs a little help.", button "Open Ethics".
- Then one large card per subject: name, teacher's grade, status, button "Open".
- No chart, table, search or filters.

Add this line to READY.md: - Dashboard – v2 | src/v2/pages/DashboardV2.tsx | /student/dashboard | standard + junior
```

### 2. Subject Detail – v2

```text
Follow src/READY.md. Create "Subject Detail – v2" as a new page in src/v2/pages/SubjectDetailV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="student" active="MySubjectsV2">.

Show these, top to bottom:
1. Term buttons Prelim, Midterm, Finals.
2. "FIRST SEMESTER · 2026–2027", title "IT201 - Data Structures", "Prof. Maria Santos · 3 units", button "Target grade sandbox" (opens SandboxV2).
3. Card: "Target grade" input (90 %) and two ring gauges, "Prelim official" 89% and "Prelim expected" 89%, each with a yellow marker at 90. Note: "2 official assessments recorded".
4. "Current Term Records": "Professor records stay locked. Your own entries stay private." Weights: 70% Classwork (70% AT + 30% TLA) + 30% Exam. Rows: AT 1 "45 / 50" and TLA 1 "17 / 20", both "Locked · Official"; AT 2 with a score box holding 46 of 50 and a "Self Reported" badge; "No Exam records for Prelim yet." Button "+ Add Custom Task". Fold-out "View Complete Official Grade Breakdown".
5. "Prelim Grade History" line chart, buttons "Hide plan" and "Plan in sandbox".
6. "Official score changes": AT 1, 43 → 45, Prof. Maria Santos, "Reason: Rechecked item 12".
7. "Attendance": "1 absence", badge "Active".

Junior layout (when useMode() is "junior"): one main task per screen, an icon and a label on every button, and the plainer words in READY.md. Shell already shows fewer menu items.
- Title "Data Structures". One big ring: teacher's grade 89%, with my goal 90%.
- Main task, "My scores": one card per task. AT 1 and TLA 1 have a lock icon and "From your teacher". AT 2 has a big score box and button "Save my score".
- Button "Plan my goal" (opens SandboxV2).
- No weights, chart, score changes or attendance.

Add this line to READY.md: - Subject Detail – v2 | src/v2/pages/SubjectDetailV2.tsx | /student/subject/:subjectId | standard + junior
```

### 3. Target Grade Sandbox – v2

```text
Follow src/READY.md. Create "Target Grade Sandbox – v2" as a new page in src/v2/pages/SandboxV2.tsx. Never modify the original Target Grade Sandbox page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="student" active="SandboxV2">.

Keep the original's blue "Plan freely. Your official grades stay untouched." banner, its "Subject" picker (set to IT201 - Data Structures) and the "How the sandbox works" tip. Remove the "Calculate required scores" button: results update as you type. Then:
- Term buttons Prelim, Midterm, Finals.
- Result card, the most noticeable thing on the page: "Your result · To reach 90% in Prelim", big "90.09%", "needed on each remaining task", "Classwork › TLA: 1 task", "Exam: 1 task", "Projected Prelim grade 90%".
- Step 1 "Set your Prelim target": input "Prelim target grade" 90 %, ring gauges "Prelim official" 89% and "Prelim expected" 89%.
- "Your plan on a chart": solid line so far, dotted line for the plan, dashed target.
- Step 2 "Tell us what is left": columns Criterion, Scored so far, Upcoming tasks, Expected %, You need. Rows: Classwork › AT, 91%, 0, Auto, Done. Classwork › TLA, 85%, 1, Auto, 90.09%. Exam, None yet, 1, Auto, 90.09%.
- Step 3 "Try draft scores (optional)": AT 1 45 / 50 official, TLA 1 17 / 20 official, AT 2 box 46 / 50.
- Fold-out "How this is calculated".

Junior layout (when useMode() is "junior"): one main task per screen, an icon and a label on every button, and the plainer words in READY.md. Shell already shows fewer menu items.
Three screens, one question each, with "Back":
1. "Which subject?" Big subject buttons.
2. "What grade do you want?" Big buttons 75, 80, 85, 90.
3. "You need 91 or more on your next 2 tasks." (75: 54, 80: 66, 85: 78.) "You can do this!" Button "Try another goal".
No charts or tables.

Add this line to READY.md: - Target Grade Sandbox – v2 | src/v2/pages/SandboxV2.tsx | /student/subject/:subjectId/sandbox | standard + junior
```

### 4. My Subjects – v2

```text
Follow src/READY.md. Create "My Subjects – v2" as a new page in src/v2/pages/MySubjectsV2.tsx. Never modify the original My Subjects page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="student" active="MySubjectsV2">.

Keep the original's three tiles (Total subjects 4, On target 1, Needs attention 1). Changes:
- Text under the title: "Your subjects, progress, and next step."
- Semester is a dropdown: First Semester, Second Semester, Summer · 2026–2027. Only First Semester can be chosen.
- New card above the table, "Requests awaiting verification": MATH201 Discrete Mathematics, badge "Link proposed", "Your professor has this subject in CompUGrade. Link it to see official scores?", buttons "Link it" and "Decline".
- Replace the empty state with the subjects table: Subject / Professor, Official grade, Expected grade, Status, and an arrow that opens SubjectDetailV2. Show the original's drawn picture only when a search finds nothing: "No subjects match", "Try another search, or show all subjects."
- "Add subject" opens a pop-up with two tabs. "Add it yourself": Subject code, Subject name, Professor, Program / section, Grading rule (dropdown), buttons "Add Subject" and "Cancel". "Join with a class code": Class code ("8 letters and digits."), button "Find class".

Junior layout (when useMode() is "junior"): one main task per screen, an icon and a label on every button, and the plainer words in READY.md. Shell already shows fewer menu items.
- One large card per subject: name, teacher, teacher's grade, status, button "Open".
- One button, "Add a subject". It asks only "What is your class code?", with buttons "Find my class" and "Cancel".
- No tiles, table, search, filters or semester dropdown.

Add this line to READY.md: - My Subjects – v2 | src/v2/pages/MySubjectsV2.tsx | /student/subject | standard + junior
```

### 5. Settings – v2

```text
Follow src/READY.md. Create "Settings – v2" as a new page in src/v2/pages/SettingsV2.tsx. Never modify the original Settings page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="student" active="SettingsV2">.

Keep the original's section links on the left, but show one section at a time. Remove "Changes save automatically". Sections:
- Profile (read-only): photo, name, badge "Student", Student ID, Program, Year level, Short bio.
- Account: "Choose photo", "Save photo"; fields Full name, Student ID, Program / Course, Year level, Short bio, Email address (read-only), Username; "Save changes". Below, "Parents and guardians": a request, "Rosa Dumangas asks to see your official grades as your Mother.", "Allow" and "Decline"; "Create a link code"; "Add a guardian".
- Security: "Change Password" with Current, New and Confirm password; "Login Activity" list with "Log Out All Other Sessions".
- Notifications, switches: Email notifications, Important system notifications, Assignment and grade notifications, Weekly progress summary.
- Display, switch: Easier reading, "More space between letters, words and lines, and headings in the body font."
- Academic preferences: Default grading period, Grade display.
- Account Actions: "Download account data" (Download), "Delete my account" (Delete), "Log out" (Log Out).

Add this line to READY.md: - Settings – v2 | src/v2/pages/SettingsV2.tsx | /settings | standard
```

### 6. Grade Rules – v2

```text
Follow src/READY.md. Create "Grade Rules – v2" as a new page in src/v2/pages/GradeRulesV2.tsx. Never modify the original Grade Rules page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="student" active="GradeRulesV2" footer={false}>.

This replaces the original's content with a list of rules. No banner, guide cards, semester button or subject picker.
- Title "Grade computation rules", text "How each part of your work adds up to your grade.", button "+ New rule" (opens RuleV2).
- Search box "Search by name, tag, or school". "Preview" switch: Bar, Pie, Table.
- Note: "Before deleting a rule: If subjects use the rule, choose a replacement rule for them. Template rules can't be deleted, but you can duplicate them."
- Cards, 3 across on desktop. Each has a picture of its weights (bar, pie or table, following the switch), name, tag, formula, "Used by", button "Duplicate". Clicking a card opens RuleV2.
  1. Standard IT Rule (70/30), Undergraduate, 70% Classwork + 30% Exam, "Used by 2 subjects". A template, so no Delete.
  2. Lecture Rule (60/40), Undergraduate, 60% Classwork + 40% Exam, "Used by 1 subject". Has Delete.
  3. Project Rule, Graduate, 50% Project + 30% Paper + 20% Exam, "Not used by any subject". Has Delete.

Add this line to READY.md: - Grade Rules – v2 | src/v2/pages/GradeRulesV2.tsx | /student/rules | standard
```

### 7. Rule – v2

```text
Follow src/READY.md. Create "Rule – v2" as a new page in src/v2/pages/RuleV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="student" active="GradeRulesV2" footer={false}>.

One grading rule, with a view mode and an edit mode. Show view mode first.
- "← All rules" (opens GradeRulesV2), title "Lecture Rule (60/40)", "Used by GE105.", buttons "Edit", "Duplicate", "Delete".
- One card with four sections:
  1. Details: Rule name; Tags (Undergraduate, Graduate); Schools that use this rule.
  2. Criteria: Classwork 60% (Quizzes 50%, Activities 50%) and Exam 40%, with the formula under it.
  3. Grading settings: Score conversion None, Empty tasks Not counted, Rounding None, Passing grade 75, Grade scale None.
  4. Breakdown: switch "Pie chart" / "Table".
- "Edit" makes Details and Grading settings into fields, and Criteria into one horizontal bar split by weight, with a % box, rename, split and delete for each part, and "Add a criterion". The bottom bar then shows "You have unsaved changes.", "Discard changes", "Save as new rule", "Save changes".

Add this line to READY.md: - Rule – v2 | src/v2/pages/RuleV2.tsx | /student/rules/:ruleId | standard
```

### 8. Help & Resources – v2

```text
Follow src/READY.md. Create "Help & Resources – v2" as a new page in src/v2/pages/HelpV2.tsx. Never modify the original Help & Resources page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="student" active="HelpV2">.

Keep the original's blue search banner and three topic cards. Changes:
- Remove the dark "Still need help?" card. The questions card takes the full width.
- Each topic card's button reads "Show questions" and filters the questions.
- Each question opens to its answer:
  - "How is my official grade calculated?" Only your professor's scores count, using your subject's grading rule.
  - "How do I add a subject and its grade rules?" Open My Subjects and choose Add subject. Pick a grading rule, or join with your professor's class code.
  - "Does the Target Grade Sandbox change my grades?" No. It's a private planning space.
  - "How do I record a scored task?" Open the subject and type your score under Current Term Records. Official scores are locked.

Add this line to READY.md: - Help & Resources – v2 | src/v2/pages/HelpV2.tsx | pop-up today; new page | standard
```

### 9. Log In – v2

```text
Follow src/READY.md. Create "Log In – v2" as a new page in src/v2/pages/LoginV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Don't use Shell on this page.

No sidebar or top bar. Two halves on desktop, only the form on phones.
- Left half: CompUGrade logo, "Calculate grades and achieve grade targets", "Track your progress · Simulate your targets · Learn with confidence", and a small try-it card with a Student / Professor switch. Student: Quizzes 30% 88, Activities 20% 92, Major exam 50% blank, target 90, result "You need 90.4% on your major exam". Professor: Students A to C with Quiz 1, Quiz 2, Exam, grade, Passed or Failed.
- Right half, tabs "Log In" and "Create Account":
  - Log In: "Welcome back.", "Your grades, goals, and next steps are waiting.", Email, Password with a show/hide button, "Log In" (opens DashboardV2).
  - Create Account: "Create your account.", choose Student, Professor or Parent; Full name, Email, Password, Confirm password; checklist: At least 8 characters, Special character, Uppercase letter, Number; "Create account".
- Bottom: "What's new · © 2026 CompUGrade".

Add this line to READY.md: - Log In – v2 | src/v2/pages/LoginV2.tsx | / | standard
```

## Professor prompts

### 10. Classes – v2

```text
Follow src/READY.md. Create "Classes – v2" as a new page in src/v2/pages/ClassesV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="professor" active="ClassesV2">.

- Small heading "YOUR TEACHING", title "Classes", text "Your classes, with their students, tasks and official scores.", a Semester dropdown and button "New class".
- One row per class, opening ClassStudentsV2: "IT201 · BSIT-2A", Data Structures, Standard IT Rule (70/30), 38 students. "IT201 · BSIT-2B", same subject and rule, 41 students. "IT305 · BSIT-3A", Information Security, Lecture Rule (60/40), 35 students.
- "New class" opens a pop-up, "Students join it with its class code. It needs no check by the school.": Subject code, Subject name, Section, Semester, Academic year, Units (3), Grading rule; "Create class" and "Cancel".

Add this line to READY.md: - Classes – v2 | src/v2/pages/ClassesV2.tsx | /professor/classes | standard
```

### 11. Class Students – v2

```text
Follow src/READY.md. Create "Class Students – v2" as a new page in src/v2/pages/ClassStudentsV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="professor" active="ClassesV2">.

- Top: "← All classes" (opens ClassesV2), title "IT201 · BSIT-2A", "Data Structures · First Semester 2026–2027 · 3 units · Standard IT Rule (70/30)". Tabs Students, Class record, Class settings (open ClassStudentsV2, ClassRecordV2, ClassSettingsV2).
- "Class code" card: "Students join this class with this code, from Add subject." Code K7M2QX9P, buttons "Copy", "New code", "Turn off".
- "Add a student by email": Email field, "Add student".
- One card per student: name, email, section; official Prelim, Midterm, Finals and Final grades; "2 missing" (opens a list of tasks); "Remove". Show Ana Cruz 91.2, Ben Ramos 84.5, Carla Uy 73.8.
- "Missing tasks" card: "Prelim · AT · AT 2", "2 students: Ben Ramos, Carla Uy".

Add this line to READY.md: - Class Students – v2 | src/v2/pages/ClassStudentsV2.tsx | /professor/classes/:classId?tab=students | standard
```

### 12. Class Record – v2

```text
Follow src/READY.md. Create "Class Record – v2" as a new page in src/v2/pages/ClassRecordV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="professor" active="ClassesV2" footer={false}>.

- Top: "← All classes" (opens ClassesV2), title "IT201 · BSIT-2A", "Data Structures · First Semester 2026–2027 · 3 units · Standard IT Rule (70/30)". Tabs Students, Class record, Class settings (open ClassStudentsV2, ClassRecordV2, ClassSettingsV2).
A spreadsheet that fills the space below the tabs. Only the sheet scrolls, with the header rows and the name column staying in view.
- Toolbar, one row: "Save 2 changes", "Reason (optional)" box, then icon buttons Discard changes, Undo, Redo, Copy, Clear, Fill down, Fill right, Keyboard shortcuts, View, Full screen.
- Cell bar: "Ana Cruz · AT 2 · out of 50" and the value 46.
- Sheet, 8 students. Header rows: criteria (Classwork › AT, Classwork › TLA, Exam), Number of items, task names. Scores: AT 1 (50), AT 2 (50), TLA 1 (20), Exam 1 (100), with a narrow "+" column after each group. Then grey read-only columns AT %, TLA %, Exam %, Prelim grade. Then a green-tinted Attendance block: Dec 2, Dec 4, +, Absences, Status (Active, Consult, Drop).
- Footer rows: Passed, Failed, Pass rate.
- Grades below 75 have a coral tint. Unsaved cells have a corner mark.
- Bottom bar: sheet tabs Prelim, Midterm, Finals, Summary; right side "Count 3 · Sum 131 · Average 43.7".

Add this line to READY.md: - Class Record – v2 | src/v2/pages/ClassRecordV2.tsx | /professor/classes/:classId?tab=scores | standard
```

### 13. Class Settings – v2

```text
Follow src/READY.md. Create "Class Settings – v2" as a new page in src/v2/pages/ClassSettingsV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="professor" active="ClassesV2">.

- Top: "← All classes" (opens ClassesV2), title "IT201 · BSIT-2A", "Data Structures · First Semester 2026–2027 · 3 units · Standard IT Rule (70/30)". Tabs Students, Class record, Class settings (open ClassStudentsV2, ClassRecordV2, ClassSettingsV2).
Cards, top to bottom:
1. "Class details": Subject code, Subject name, Section, Semester, Academic year, Units, Grading rule; "Save changes".
2. "Grading": Grading periods (Prelim, Midterm and Finals / One period for the whole course / Term 1 to Term 3), School level (Not set, College, Senior high, Junior high, Elementary); "Save grading".
3. "Course outcomes": rows with Name (CO1), Criterion (AT), Passing mark (75), Target (% of students) (70) and a remove button; "Add an outcome", "Save outcomes".
4. "Attendance": switch "Take attendance"; An absence counts (1), A late counts (0.5), Consult after (absences) (3), Drop after (absences) (6); "Save attendance".
5. "Delete this class": "Only a class with no students can be deleted.", "Delete class".

Add this line to READY.md: - Class Settings – v2 | src/v2/pages/ClassSettingsV2.tsx | /professor/classes/:classId?tab=settings | standard
```

## Parent prompts

### 14. Students – v2

```text
Follow src/READY.md. Create "Students – v2" as a new page in src/v2/pages/ParentStudentsV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="parent" active="ParentStudentsV2">.

- Small heading "YOUR STUDENTS", title "Students".
- One card per linked student. "Lian Dumangas" (opens ParentStudentV2), "BSIT-2A · your Mother", "First Semester 2026–2027", then each official subject with its final grade and status: IT201 Data Structures 88.5% Passing, IT202 Web Development 2 92% Passing, GE105 Ethics 72.4% Below passing. Button "Remove".
- "Requests" card: "Mia Dumangas, as Mother", "Waiting for the school to confirm".
- "Link a student" card: "Ask the student to create a link code in their CompUGrade settings and give it to you." Fields Relationship ("e.g. Mother, Guardian") and Link code; "Send request".

Add this line to READY.md: - Students – v2 | src/v2/pages/ParentStudentsV2.tsx | /parent | standard
```

### 15. Student Grades – v2

```text
Follow src/READY.md. Create "Student Grades – v2" as a new page in src/v2/pages/ParentStudentV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="parent" active="ParentStudentsV2">.

Read-only, in two views.
- List view: "← All students" (opens ParentStudentsV2), title "Lian Dumangas", "BSIT-2A · your Mother", a Semester dropdown, then each subject: IT201 Data Structures, "Prof. Maria Santos · BSIT-2A", 88.5%, Passing, "View grades". Also IT202 (92%, Passing) and GE105 (72.4%, Below passing).
- "View grades" shows one subject: "← All subjects", title "IT201 Data Structures", buttons Prelim, Midterm, Finals, two big grades "Prelim grade 88.5%" and "Final grade 88.5%" with status, then each criterion with its share and scores: Classwork · AT 49% (AT 1 45 / 50, AT 2 "No score yet"), Classwork · TLA 21% (TLA 1 17 / 20), Exam 30% ("No tasks yet.").
Show official grades only: no targets, expected grades or sandbox.

Add this line to READY.md: - Student Grades – v2 | src/v2/pages/ParentStudentV2.tsx | /parent/students/:studentId | standard
```

## Administrator prompts

### 16. Admin Overview – v2

```text
Follow src/READY.md. Create "Admin Overview – v2" as a new page in src/v2/pages/AdminOverviewV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="admin" active="AdminOverviewV2">.

- Small heading "ADMINISTRATION", title "Overview", text "What waits for you, and CompUGrade's accounts."
- "Waiting for you", three large count cards: Professors 2, Requests 3, Parent links 1. Each opens its page (AdminProfessorsV2, AdminRequestsV2, AdminParentLinksV2).
- "Accounts by role", four smaller cards opening AdminAccountsV2: Students 412, Professors 28, Administrators 3, Parents 96.
No grades anywhere: administrators can't see them.

Add this line to READY.md: - Admin Overview – v2 | src/v2/pages/AdminOverviewV2.tsx | /admin | standard
```

### 17. Admin Requests – v2

```text
Follow src/READY.md. Create "Admin Requests – v2" as a new page in src/v2/pages/AdminRequestsV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="admin" active="AdminRequestsV2">.

- Small heading "ADMINISTRATION", title "Requests", text "Subjects students added themselves, waiting to be linked to their professor's class."
- Dropdown "Show": All, waiting ones first / Waiting / Link proposed / Linked / Not verified.
- One row per request: subject, student, section, professor the student typed, date, status badge. A waiting one has "Link to a class" and "Reject". Show 2 waiting, 1 Link proposed, 1 Not verified with its note.
- "Link to a class" opens a pop-up, "Link to a professor's class": search box, classes to choose from, "Propose link".
- "Reject" opens a pop-up with "Note for the student" (0 / 200) and "Reject request".
- Page buttons at the bottom: Previous, Next.

Add this line to READY.md: - Admin Requests – v2 | src/v2/pages/AdminRequestsV2.tsx | /admin/requests | standard
```

### 18. Admin Professors – v2

```text
Follow src/READY.md. Create "Admin Professors – v2" as a new page in src/v2/pages/AdminProfessorsV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="admin" active="AdminProfessorsV2">.

Use the same row list and page buttons as "Admin Requests – v2" if it exists.
- Small heading "ADMINISTRATION", title "Professors", text "Professor accounts waiting for your approval."
- One row per account: name, email, date registered, "Approve" and "Reject". Show 2.
- "Reject" asks "Reject Jose Reyes?", with "Keep waiting" and "Reject account".

Add this line to READY.md: - Admin Professors – v2 | src/v2/pages/AdminProfessorsV2.tsx | /admin/professors | standard
```

### 19. Admin Parent Links – v2

```text
Follow src/READY.md. Create "Admin Parent Links – v2" as a new page in src/v2/pages/AdminParentLinksV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="admin" active="AdminParentLinksV2">.

Use the same row list and page buttons as "Admin Requests – v2" if it exists.
- Small heading "ADMINISTRATION", title "Parent links", text "Check each request against the school's guardian record before you approve it."
- Dropdown "Show": All, waiting ones first / Waiting for approval / Approved / Rejected.
- One row per request: "Rosa Dumangas, Mother", email, "asked Dec 2 with a link code", "For Lian Dumangas · 2024-00123 · BSIT-2A". Waiting ones have "Approve" and "Reject". Show 1 waiting, 1 Approved, 1 Rejected with its note.
- "Reject" opens a pop-up with "Note for the parent" (0 / 200).

Add this line to READY.md: - Admin Parent Links – v2 | src/v2/pages/AdminParentLinksV2.tsx | /admin/parent-links | standard
```

### 20. Admin Accounts – v2

```text
Follow src/READY.md. Create "Admin Accounts – v2" as a new page in src/v2/pages/AdminAccountsV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="admin" active="AdminAccountsV2">.

Use the same row list and page buttons as "Admin Requests – v2" if it exists.
- Small heading "ADMINISTRATION", title "Accounts", text "Every account in CompUGrade.", button "New administrator".
- Filters: "Name or email" with "Search"; Role (Every role, Student, Professor, Administrator, Parent); Status (Every status, Active, Waiting for approval, Deactivated).
- One row per account, opening AdminAccountV2: name, email, role, section, date registered, and a badge unless active. Show 6, one Deactivated.
- "New administrator" opens a pop-up: Name, Email, Temporary password.

Add this line to READY.md: - Admin Accounts – v2 | src/v2/pages/AdminAccountsV2.tsx | /admin/accounts | standard
```

### 21. Admin Account – v2

```text
Follow src/READY.md. Create "Admin Account – v2" as a new page in src/v2/pages/AdminAccountV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="admin" active="AdminAccountsV2">.

- "← Accounts" (opens AdminAccountsV2), small heading "ACCOUNT", title "Lian Dumangas", text "What an administrator sees of this account."
- Details card: Email, Role, Status, Registered, Section. Buttons "Deactivate" and "Temporary password".
- "Parent links" card: Rosa Dumangas, Mother, Dec 2, "Approved", "Remove".
- "Deactivate" asks "Deactivate Lian Dumangas?", "They are signed out everywhere, and signing in says the account is deactivated."

Add this line to READY.md: - Admin Account – v2 | src/v2/pages/AdminAccountV2.tsx | /admin/accounts/:userId | standard
```

### 22. Admin Classes – v2

```text
Follow src/READY.md. Create "Admin Classes – v2" as a new page in src/v2/pages/AdminClassesV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="admin" active="AdminClassesV2">.

Use the same row list and page buttons as "Admin Requests – v2" if it exists.
- Small heading "ADMINISTRATION", title "Classes", text "Every class in CompUGrade, professors' and student-made."
- Filters: "Code, section or professor" with "Search"; Semester (Every semester); Kind (Every class, Professors', Student-made).
- One row per class, opening AdminClassV2: code, section, professor, subject name, semester, student count, badge "Student-made" where it applies. Show 5.

Add this line to READY.md: - Admin Classes – v2 | src/v2/pages/AdminClassesV2.tsx | /admin/classes | standard
```

### 23. Admin Class – v2

```text
Follow src/READY.md. Create "Admin Class – v2" as a new page in src/v2/pages/AdminClassV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="admin" active="AdminClassesV2">.

- "← Classes" (opens AdminClassesV2), small heading "CLASS", title "IT201 · BSIT-2A", text "Its students. Scores and grades stay with the professor and the students."
- Details card: Subject, Section, Semester, Professor, Rule.
- "Students (5)" card: name, email and section, each opening AdminAccountV2. No scores or grades.

Add this line to READY.md: - Admin Class – v2 | src/v2/pages/AdminClassV2.tsx | /admin/classes/:classId | standard
```

### 24. Admin Subjects – v2

```text
Follow src/READY.md. Create "Admin Subjects – v2" as a new page in src/v2/pages/AdminSubjectsV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="admin" active="AdminSubjectsV2">.

Use the same row list and page buttons as "Admin Requests – v2" if it exists.
- Small heading "ADMINISTRATION", title "Subjects", text "The subject codes and names every class uses."
- Filter: "Code or name" with "Search".
- One row per subject: code, name, "3 classes", "Edit". Show 6.
- "Edit" opens a pop-up, "Edit IT201", "The change shows on all 3 of its classes.": Subject code, Subject name, "Save subject".

Add this line to READY.md: - Admin Subjects – v2 | src/v2/pages/AdminSubjectsV2.tsx | /admin/subjects | standard
```

### 25. Admin Activity – v2

```text
Follow src/READY.md. Create "Admin Activity – v2" as a new page in src/v2/pages/AdminActivityV2.tsx. Never modify any existing page.
Keep the visual style exactly, and use the theme variables.
Wrap it in <Shell role="admin" active="AdminActivityV2">.

Use the same row list and page buttons as "Admin Requests – v2" if it exists.
- Small heading "ADMINISTRATION", title "Activity", text "Every administrator action, newest first. Entries can't be changed, and are deleted after two years."
- Filters: Administrator, Action, From, To.
- One row per entry, read-only: summary ("Approved the professor account of Jose Reyes."), action name, administrator, date and time. Show 6.

Add this line to READY.md: - Admin Activity – v2 | src/v2/pages/AdminActivityV2.tsx | /admin/activity | standard
```

## When you stop

`READY.md` lists what's done, so any session can carry on from it. A page that isn't in it is built
from the closest page that is:

| Page not done | Build it from |
| --- | --- |
| Any student page | Dashboard – v2 |
| Rule, Help & Resources | Grade Rules – v2, or Make's original Help page |
| Log In | The app's login page, with the theme's colors and fonts |
| Classes, Students, Student Grades | My Subjects – v2 |
| Class Students, Class Settings | Settings – v2 |
| Class Record | The app's class record as it is, with the theme's colors |
| Any administrator page | Admin Requests – v2, or My Subjects – v2 |

### To carry on with Claude later

```text
Carry on with the Figma Make redesign. Read make-plan/MAKE_GAPS.md (decisions) and the end of
make-plan/MAKE_PROMPTS.md. Then read src/READY.md and the pages it lists from this Make file, read
only: https://www.figma.com/make/IOgXdUhbeCSKquZ6tJEfvw/
Pages listed in READY.md are final. For the rest, use the "Page not done" table; don't wait for them.
Tell me what's ready and what isn't, by role, then ask me what to do next. Don't change the app's
code yet.
```
