# Make vs. the app: gaps

Compared on 2026-12-09: the Make file "Redesign Ideas (Copy)" (`src/App.tsx`, `src/index.css`) and
this repo's `main`. Labels in quotes are exact. Items marked **M1** to **M12** exist only in Make and
need a keep-or-drop decision.

## Summary

- Make has **6 pages, all for students**. The app has 27 routes for 4 roles, plus a Not found page.
- **Every Make page shows a brand-new account with no subjects.** Nothing shows a filled-in table,
  chart or grade, so most of the missing work is the populated state.
- **The biggest missing page is Subject Detail**, where students see and enter scores.
- All six pages are branches inside one `App.tsx`. Make has no router and no page files.

| Make page | App route | Match |
| --- | --- | --- |
| Dashboard | `/student/dashboard` | Close; no data shown, one card missing |
| My Subjects | `/student/subject` | Partial; no subject rows, no requests card |
| Target Grade Sandbox | `/student/subject/:subjectId/sandbox` | Weak; only the "choose a subject" state |
| Grade Rules | `/student/rules` | Different purpose (see below) |
| Settings | `/settings` | Partial; 2 of 6 sections resemble the app's |
| Help & Resources | none (a small pop-up) | Make-only page |

## On every page: sidebar, top bar, footer

**Missing in Make**

- The subject list under My Subjects: each subject as "CODE - Name", with a remove button. Removing
  asks "Remove this subject?" with "No, keep it" and "Yes, remove it".
- Collapsing the sidebar to icons.
- Footer: "A clearer picture. A stronger semester." and "CompUGrade · Built for your potential. ·
  What's new". (The app leaves it off the Grade Rules pages.)
- Other roles' menus:
  - Professor ("YOUR TEACHING"): Classes, Grade Rules
  - Administrator ("ADMINISTRATION"): Overview, Professors, Requests, Classes, Parent links,
    Accounts, Subjects, Activity
  - Parent ("YOUR STUDENTS"): Students

**Only in Make:** none. The "QA task" button is real, but only on the test site, so leave it out of
the redesign.

**Wrong labels**

| Make | App |
| --- | --- |
| "CompuGrade." | "CompUGrade." (capital U) |
| "Student · New Student" | "Student · " and the program and section, or "Student · CompUGrade" |

## 1. Dashboard (`/student/dashboard`)

**Missing in Make**

- "Recent Updates" card: "The latest from your professors." Empty: "No updates yet" / "Your
  professors' posted grades will show here."
- The grade history chart with data:
  - "Show all" / "Hide all" and one chip per subject (code, then "target 90%", "target reached" or
    "no scores")
  - one line per subject (filled dot: official, hollow dot: the student's own), a dashed target line
    and a dotted passing line
  - legend: "Grade so far (filled dot: official, hollow: yours)", "Target, in the subject's color",
    "Passing grade", "Target reached"
  - the same data as a table
- Subject rows. Each has initials, code, name and professor ("Awaiting assignment" if none), then:
  - Official: a grade and "Posted by professor", or "—" and "Not posted yet"
  - Expected: a grade and "With your scores", or "—" and "No scores yet"
  - Status: "Passing", "Below passing" or "No grades yet"
  - an arrow that opens the subject
- The count badge on "Needs attention".
- The table's note: "Official grades are posted by your professors. Expected grades fill the gaps
  with your own scores." and "Passing grade: 75%".
- The Add subject form (see section 7). Make's pop-up is a placeholder.
- The "Add subject" button inside the empty table.

**Only in Make:** none.

**Wrong labels and behaviour**

| Make | App |
| --- | --- |
| Title stays "Prelim Grade History" on every tab | Follows the tab: "Midterm Grade History" |
| Semester looks like a button | A plain badge; nothing to click |
| "Add your first subject to begin tracking grades." | "Add the subjects you're taking this semester to track their grades." |

## 2. My Subjects (`/student/subject`)

**Missing in Make**

- The subjects table and its rows (as on the Dashboard). Make shows only an empty state.
- "Requests awaiting verification" card, above the table, with a badge per subject:
  - "Link proposed": "Your professor has this subject in CompUGrade. Link it to see official
    scores?" with "Link it" and "Decline"
  - "Waiting": "Waiting for the school to match it with your professor's class. You can use it
    meanwhile."
  - "Not verified": "The school couldn't verify this subject. You can keep using it."
- A working semester picker: First Semester, Second Semester, Summer. Only the current one can be
  chosen.
- The Add subject form (section 7).

**Only in Make**

- **M1** Three summary tiles: "Total subjects", "On target", "Needs attention". The app already has
  the data for all three.
- **M2** The drawn empty-state illustration (also on Grade Rules).

**Wrong labels**

| Make | App |
| --- | --- |
| "Manage your classes, grades, and target scores in one place." | "Your subjects, progress, and next step." |
| "Subjects registered for the current semester." | "Your subjects for First Semester, 2026–2027." |
| "Your subject list is empty" | "No subjects in First Semester 2026–2027" |
| "Add your first subject" | "Add subject" |

## 3. Target Grade Sandbox (`/student/subject/:subjectId/sandbox`)

In the app, the sidebar opens a pop-up ("Which subject do you want to plan?"), then that subject's
sandbox. Make has only a page for choosing the subject, so nearly all of the sandbox is missing.

**Missing in Make**

- "Back", the rule name above the title, the subject as the title, and Prelim / Midterm / Finals
  with "Private planning space. Official records stay untouched."
- The result card, "Your result · To reach 90% in Prelim", in four looks: a score needed ("needed
  on each remaining task"), "Reached", "Out of reach", or nothing to plan yet.
- Step 1 "Set your Prelim target": "Prelim target grade" and two ring gauges, "Prelim official" and
  "Prelim expected".
- "Your plan on a chart".
- Step 2 "Tell us what is left": a table with "Criterion", "Scored so far", "Upcoming tasks",
  "Expected %" and "You need".
- Step 3 "Try draft scores (optional)": a score box per task; official scores are locked.
- "How this is calculated", which opens and closes.

**Only in Make**

- **M3** Choosing the subject on the page itself, instead of in a pop-up.
- **M4** The "Plan freely. Your official grades stay untouched." banner and the "How the sandbox
  works" tip. The app says both in smaller text.
- **M5** The "Calculate required scores" button. The app has no button: results update as you type.

**Wrong labels**

| Make | App |
| --- | --- |
| Steps "Choose a subject", "Set your target grade" | "Set your Prelim target", "Tell us what is left", "Try draft scores (optional)" |
| "Your grade plan" | "Your result" |
| "Required score" | "You need" |
| "Current grade" | "Official" and "Expected", always two separate grades |

## 4. Grade Rules (`/student/rules`)

**The two pages do different jobs.** Make's is read-only: pick a subject, see "the rules provided by
your professor". The app's is a list of rule cards that students create, edit, duplicate and delete.

**Missing in Make**

- "+ New rule", the search box "Search by name, tag, or school", and "Preview": Bar, Pie or Table.
- The rule cards: a bar, pie or table picture, name, tags (Graduate, Undergraduate), "Used at …", the
  formula, "Used by 2 subjects" or "Not used by any subject", "Duplicate", and "Delete" on the
  student's own rules.
- The note "Before deleting a rule: If subjects use the rule, choose a replacement rule for them.
  Template rules can't be deleted, but you can duplicate them."
- The rule page and editor (two more routes; see the last section).

**Only in Make**

- **M6** The read-only "Subject Grade Rules" view: pick a subject, then see Prelim, Midterm and
  Finals with a weight each. In the app the three terms count equally, so separate weights would be
  wrong.
- **M7** The yellow "Know exactly how your grade is calculated" banner and the three guide cards.

**Wrong labels**

| Make | App |
| --- | --- |
| Page title "Grade Rules" | "Grade computation rules" (the sidebar does say "Grade Rules") |
| "Understand how every task contributes to your final grade." | "How each part of your work adds up to your grade." |
| Semester button | Not on this page |

## 5. Settings (`/settings`)

The app's sections are **Profile, Account, Security, Notifications, Display, Account Actions**.
Make's are General, Notifications, Academic preferences, Account & privacy, all on one page.

**Missing in Make**

- "Back" and the small heading "YOUR ACCOUNT".
- **Profile** (read-only): photo, name, role badge, Student ID, Program, Year level, Short bio.
- **Account**: "Choose photo", "Save photo", and the fields Student ID, Program / Course, Year level,
  Short bio and Username.
- **Parents and guardians** (inside Account): links and requests with "Allow", "Decline" or "Remove";
  "Create a link code"; guardian details.
- **Security**: change password, Login Activity.
- **Display**: "Easier reading" switch.
- **Account Actions**: "Download account data", "Delete my account", "Log out".

**Only in Make**

- **M8** Section links down the left side, instead of tabs across the top.
- **M9** "Weekly progress summary" switch. Not built; needs back-end work.
- **M10** "Academic preferences": Default grading period, Grade display. Not built; needs back-end
  work.

**Wrong labels**

| Make | App |
| --- | --- |
| "First name" and "Last name" | One field, "Full name" |
| Editable "Email address" | Read-only: it's the sign-in name |
| "Save profile" | "Save changes" |
| "Changes save automatically" | True for switches only; Account has "Save changes" |
| "Grade and task updates" | "Assignment and grade notifications", plus "Email notifications" and "Important system notifications" |

## 6. Help & Resources (no route)

In the app this is a small pop-up with one "Getting started" paragraph.

**Only in Make**

- **M11** The help page: search box, three guide topics and four questions. No articles or answers
  are written yet.
- **M12** "Contact support" and "Typical reply within 1–2 business days". There is no support team or
  help desk, so this promises something that doesn't exist.

## 7. Add subject (a form, not a route)

Opens on the Dashboard and My Subjects. Make's pop-up is only placeholder text. The app has two tabs:

- **"Add it yourself"**, titled "New Subject Request": Subject code, Subject name, Professor,
  Program / section, Grading rule, with "Add Subject" and "Cancel".
- **"Join with a class code"**, titled "Join a Professor's Class": Class code ("8 letters and
  digits."), "Find class", a preview of the class, then "Join class" (or "Link and join").

## Routes with no Make page

| Role | Route | Screen |
| --- | --- | --- |
| Student | `/student/subject/:subjectId` | **Subject Detail**: terms, target, gauges, scores, history, attendance |
| Student | `/student/rules/new` | New rule |
| Student | `/student/rules/:ruleId` | Rule page and editor |
| Everyone | `/` | Log In and Create Account |
| Everyone | `/changelog` | What's new |
| Everyone | any other address | "This page doesn't exist" |
| Professor | `/professor/classes` | Classes |
| Professor | `/professor/classes/:classId` | One class: Students, Class record, Class settings |
| Professor | `/professor/rules`, `/new`, `/:ruleId` | The same rule pages as a student's |
| Administrator | `/admin` | Overview |
| Administrator | `/admin/professors` | Professors |
| Administrator | `/admin/requests` | Requests |
| Administrator | `/admin/accounts`, `/admin/accounts/:userId` | Accounts; one account |
| Administrator | `/admin/classes`, `/admin/classes/:classId` | Classes; one class |
| Administrator | `/admin/subjects` | Subjects |
| Administrator | `/admin/parent-links` | Parent links |
| Administrator | `/admin/activity` | Activity |
| Parent | `/parent` | Students, "Link a student" |
| Parent | `/parent/students/:studentId` | One student's official grades |

## Before any of this is built in the app

None of these block the Make work.

- **Junior layouts conflict with the spec.** `SPEC.md` §2 says a school level changes settings,
  "never the app's screens". Building them needs a spec change first.
- **Make's text is too small for the app's rules.** Most of it is 7 to 12px; `AGENTS.md` §7 sets 14px
  as the minimum, or 12px for captions.
- **Make's fonts differ.** Make uses DM Sans and Manrope; the app uses Khand and General Sans.
- **The Logout button is hard to read.** Its dark red on coral is about 2.8:1; WCAG AA needs 4.5:1.

## Decisions (Checkpoint 1, 2026-12-09)

- **Keep:** M1, M2 (My Subjects tiles and pictures), M3, M4 (sandbox subject picker, banner and tip),
  M8 (Settings side links), M9 (weekly summary switch), M10 (Academic preferences), M11 (Help page).
- **Drop:** M5 (Calculate button), M6 (rules by subject), M7 (Grade Rules banner), M12 (Contact
  support).
- **Junior layouts:** Dashboard, My Subjects, Subject Detail, Target Grade Sandbox.
- **Scope:** every role, until the Make credits run out, in this order: student, professor, parent,
  administrator. Later sessions must cope with some pages not being done.
- **New features are front end only for now.** What they need behind them goes on the board.

### To add to the board

Not added yet: `docs/BOARD.md` changes only when the owner asks, on its own branch.

| Feature | What's needed |
| --- | --- |
| M9 Weekly progress summary | Save the switch; send the summary. Notifications are approved, but their spec isn't written |
| M10 Academic preferences | Save the default grading period and grade display, then use them on the screens |
| M11 Help page | A route, and the guides and answers written |
| Junior mode | Change `SPEC.md` §2 first; decide who gets it and how it's turned on |
