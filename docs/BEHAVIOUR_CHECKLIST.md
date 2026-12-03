# CompUGrade — Behaviour Checklist

A manual click-through of every flow, for every role, with the result the app gives **today**: the
student experience on the API as of 2026-12-01 (after T-JM-57), and the professor's,
administrator's and parent's workspaces (sections P to R, T-JM-79). Walk through it before a release, and for
any flow a task touches. Behaviour changes only as a task describes; when one does, update the
item in the same pull request.

The wording quoted below is the app's own (`spec/features.md`, `spec/api.md` §4). Known bugs are
marked with their number from `docs/AUDIT.md` §12.

## Before you start

1. Start Laragon's MySQL, then in `backend/` run `php artisan migrate:fresh --seed` and
   `php artisan serve`, and in `frontend/` run `npm run dev`. Open `http://localhost:5173`.
2. The semester is worked out from today's date in Manila time. The seed classes are in **First
   Semester 2026–2027** (August to December 2026); on other dates they belong to an earlier
   semester and the current one starts empty.
3. Unless an item or its section says otherwise, sign in as the demo student: `ysa@student.edu`,
   `password123`. The other roles' demo accounts, also with `password123`: the professor
   `maria@faculty.edu`, the administrator `admin@compugrade.edu` and the parent
   `parent@compugrade.edu`.
4. Seed data:
   - **IT101 Computer Systems Servicing**: Prof. Maria Santos's class (section BSIT-2A), using her
     copy of the template, "Prof. Santos's IT Rule (70/30)": Classwork 70% (AT 70%, TLA 30%) and
     Exam 30%. Prelim has AT 1 (official 18/20), AT 2 (Ysa's custom task, self-reported 45/50),
     TLA 1 and the Prelim Exam (both empty). The target is 90.
   - **GE101 Purposive Communication**: Ysa's own subject (Prof. John Doe, BSIT-2B), on the
     template "Standard IT Rule (70/30)", with a verification request waiting for the school.
   - A parent, Liza Ang (`parent@compugrade.edu`), linked to Ysa as Mother.
   - **The demo roster**, only after `php artisan app:demo-roster` (not part of `--seed`):
     Maria's CS301 Systems Analysis and Design, BSCS-3A, with 40 made-up students, Prelim
     scores and attendance, and Midterm tasks with no scores, to try the class record with a
     full class. `--fresh` makes it again.
5. Reset to the seed (`php artisan migrate:fresh --seed`) between areas when an item depends on
   the starting data. Items marked **(setup)** need records the seed doesn't have; the end-to-end
   tests make them with `php artisan tinker` (`frontend/e2e/testData.js`).

Write **Pass** or **Fail** (with a note) next to each item.

---

## A. Sign-in and registration (`/`)

| # | Do | Expect |
| --- | --- | --- |
| A1 | Log in with `ysa@student.edu` / `password123` | Goes to `/student/dashboard`. The header says "Welcome back, Ysa!" |
| A2 | Log out, then log in with `YSA@student.edu` / `password123` | Same as A1: the email ignores case |
| A3 | Log in with an empty email or password | "Email is required." / "Password is required." under the field, and focus goes to the first error |
| A4 | Log in with `nobody@x.edu`, then with `ysa@student.edu` and a wrong password | Both say "The email or password is incorrect.", so the page doesn't tell whether an account exists |
| A5 | The demo hint below the form | "Demo student: ysa@student.edu", "Password: password123" |
| A6 | Create Account: submit it empty | "Full name is required.", "Email is required.", "Password is required.", "Please confirm your password." |
| A7 | Create Account with a bad email, a short password, a password with no uppercase, number or special character, and a confirmation that doesn't match | "Enter a valid email address." / "Use at least 8 characters." / "Include an uppercase letter, a number, and a special character." / "Passwords do not match." |
| A8 | Create Account with `ysa@student.edu` | "This email is already registered. Please log in." |
| A9 | Create a **Student** account with valid details | Signed in and sent to `/student/dashboard`, with no subjects |
| A10 | Create a **Professor** account | "Professor account created. Your workspace is coming soon." Not signed in |
| A11 | Create a **Parent** account | "Parent account created. This workspace is not available yet." Not signed in |
| A12 | Log in as `maria@faculty.edu` / `password123` | "Login verified. The Professor Workspace is coming soon." Not signed in |
| A13 | Log in as `admin@compugrade.edu` or `parent@compugrade.edu` / `password123` | "Login verified. This workspace is not available yet." Not signed in |
| A14 | Signed out, open `/student/rules` | Sent to `/`. After logging in, lands on `/student/rules` |
| A15 | Signed out, open IT101's Subject Detail with `?term=midterm`, then log in | Lands on the same address, with Midterm selected |
| A16 | Open an unknown address such as `/nope` | "This page doesn't exist", "The link may be wrong, or the page has moved.", and Go to the login page (or Go to the Dashboard when signed in). No sidebar |
| A17 | While signed in, open `/` | The login page is shown. No redirect away |
| A18 | Show / hide the password (eye button) | The password toggles between hidden and visible |
| A19 | Ten or more failed sign-ins for one email within a minute | From the sixth: "Too many attempts. Try again in a minute." (5 a minute per email) |

## B. Navigation, sidebar and header

| # | Do | Expect |
| --- | --- | --- |
| B1 | Click Dashboard, My Subjects, Grade Rules and Settings in the sidebar | Each opens its page: `/student/dashboard`, `/student/subject`, `/student/rules`, `/settings` |
| B2 | At 1440 wide, click the minimise toggle, then reload | The sidebar becomes icon-only and stays minimised after the reload (`compugrade-sidebar-minimized` = `"1"`) |
| B3 | Clear `compugrade-sidebar-minimized` and reload at 768 wide, then at 1024 | Starts minimised at 768 (tablets, 768–1023) and expanded at 1024 and wider. Below 768 it is the phone menu |
| B4 | At 375 wide, tap ☰ in the header | The sidebar slides in as a menu. Escape or a tap on the backdrop closes it |
| B5 | Expanded sidebar: click the My Subjects chevron | Lists IT101 and GE101. Clicking one opens its Subject Detail |
| B6 | Minimised sidebar: click My Subjects | A pop-out lists the subjects. Escape or a click outside closes it |
| B7 | Click Help & Resources | A Help popup opens. Its close button and the backdrop close it. The text mentions a CSV export, which doesn't exist yet (B13, T-3) |
| B8 | Click Target Grade Sandbox | The subject picker lists each subject. Choosing one opens its sandbox. On a subject's page, that subject is marked "Viewing now" |
| B9 | Sandbox picker with no subjects (a new student) | "No subjects yet", "Add a subject to plan its target grade here.", and Add subject, which opens the add form on My Subjects |
| B10 | Click Logout | Goes to `/` and signs out. Opening `/student/dashboard` then sends you to `/` |
| B11 | Header bell and profile chevron | Nothing happens (B13, T-2) |
| B12 | Footer | Shown on the Dashboard, My Subjects, Subject Detail, the Sandbox and Settings. Not on the Grade Rules pages, or on Subject Detail's "isn't available" state |
| B13 | Stop the API, then open a page | "CompUGrade can't be reached" (or "You're offline"), with Try again. Start it again and press Try again: the page loads |

## C. Dashboard (`/student/dashboard`)

| # | Do | Expect |
| --- | --- | --- |
| C1 | Open the Dashboard | "Student Overview", the badge "First Semester · 2026–2027", the Prelim Grade History chart, Enrolled Subjects (2) and Recent Updates |
| C2 | Chart: switch Prelim / Midterm / Finals | The title and lines change to that term. IT101 has points only in Prelim |
| C3 | Chart: click the IT101 chip, then "Hide all" | The chip hides or shows IT101's line. "Hide all" hides every line |
| C4 | Chart: click a point | Opens IT101's Subject Detail on Prelim, scrolls to that task, highlights it, and removes `task` from the address |
| C5 | Chart: "Show as a table" | The same data appears as a table |
| C6 | Enrolled Subjects | IT101 (Prof. Maria Santos, official 90%, expected 90%, "Passing") and GE101 (Prof. John Doe, no grades, "No grades yet") |
| C7 | Click a row (or its arrow) | Opens that subject's Subject Detail |
| C8 | "Needs attention" filter | Only subjects below 75. With the seed data: "Nothing needs attention", "Subjects below the 75% passing grade show here." |
| C9 | Search "maria", "it101" and "zzz" | Matches the code, the name or the professor. "zzz": "No subjects match", with Clear search |
| C10 | Recent Updates | "No updates yet", "Your professors' posted grades will show here." (F2a; a real feed is T-1) |
| C11 | A new student with no subjects | Grade history: "No grade history yet". Enrolled Subjects: "No subjects yet", with Add subject |

## D. My Subjects (`/student/subject`)

| # | Do | Expect |
| --- | --- | --- |
| D1 | Open My Subjects | The same subjects table, plus a semester picker set to "First Semester · 2026–2027" |
| D2 | Open the semester picker | The other semesters of the academic year are listed but disabled |
| D3 | Add a subject (see E) | It appears here, in the current semester |
| D4 | "Requests awaiting verification" | A card lists GE101 with "Waiting": "Waiting for the school to match it with your professor's class. You can use it meanwhile." A subject you add appears there too |
| D5 | **(setup)** An administrator proposes linking GE101 to a professor's class | The card shows "Link proposed" first: "Your professor has this subject in CompUGrade. Link it to see official scores?", what linking changes, **Link it** and **Decline** |
| D6 | **(setup)** Link it | GE101 is replaced by the professor's class, with its rule and official scores; your own tasks stay as custom tasks. The request leaves the card |
| D7 | **(setup)** Decline | The request goes back to "Waiting" |
| D8 | **(setup)** A rejected request | "Not verified": "The school couldn't verify this subject. You can keep using it.", with the school's note |

## E. Add a subject, or join a class (Dashboard or My Subjects)

| # | Do | Expect |
| --- | --- | --- |
| E1 | Click "+ Add subject" | The form opens, on the "Add subject" tab. Program / section is filled with the student's section. The rule picker starts on the rule of the most recently added subject |
| E2 | Clear all fields and click Add Subject | "Please enter your subject code.", "… subject name.", "… professor.", "… program / section." Focus goes to the first empty field |
| E3 | Code `it101` | "You already have a subject with that code this semester." |
| E4 | A valid new subject (code `cs201`, name, professor, section, rule) | The form closes. The row appears with the code in upper case, no grades, "No grades yet", and a "Waiting" request. It appears in the sidebar list |
| E5 | Open the new subject | Its Subject Detail works. Prelim says "No Prelim tasks yet", with Add custom task |
| E6 | Cancel | The form closes and nothing is added |
| E7 | "Join with a class code" tab: Find class with the code empty | "Please enter your class code." |
| E8 | Find class with a wrong code | "This code isn't valid. Ask your professor for a new one." |
| E9 | **(setup)** Find class with a professor's class code, then Join class | The class is shown first (subject, professor, section, semester, rule). Joining adds it with the professor's tasks and official scores, locked |
| E10 | **(setup)** The same, when you already added a subject with that code this semester | It lists what linking changes, and the button reads "Link and join" |
| E11 | Find class with IT101's code (Ysa is already in it) | "You're already in this class." |

## F. Remove a subject (sidebar)

| # | Do | Expect |
| --- | --- | --- |
| F1 | Expanded sidebar, My Subjects list: click the delete icon next to a subject | The "Remove this subject?" dialog opens |
| F2 | Cancel, Escape, or click the backdrop | The dialog closes and the subject stays |
| F3 | Confirm | The subject leaves every list. For your own subject, its verification request goes too |
| F4 | Remove the subject whose page is open | Goes to `/student/dashboard` |

## G. Subject Detail (IT101)

| # | Do | Expect |
| --- | --- | --- |
| G1 | Open the page | Prelim selected. "FIRST SEMESTER · 2026–2027" (the class's own semester). Title "IT101 - Computer Systems Servicing". Prof. Maria Santos, "3 units" |
| G2 | Term tabs | The address gets `?term=midterm` (and so on), and the gauges, records and chart follow |
| G3 | Gauges (Prelim) | Official 90%, expected 90%, each with a target marker at 90. The aria label has 2 decimals ("Official grade: 90.00 percent") |
| G4 | Target: type 85 and press Enter (or blur) | Saved for this term only. The marker moves. Midterm still shows 90 |
| G5 | Target: type 150, -1, or clear it, then blur | Not saved: "Enter a target grade from 0 to 100." The box goes back to the saved value |
| G6 | Target: type, then press Escape | The draft is thrown away |
| G7 | "1 official assessment recorded" | Counts the tasks with an official score, excluding custom tasks |
| G8 | Celebration: set the target to 95, then to 85 | "TARGET ACHIEVED", "Congratulations!", "Both your official and expected grades reached the target!" Audio plays and confetti falls. It closes on ×, on a backdrop click, or by itself after 6 seconds |
| G9 | With the target at 95, enter TLA 1 = 100 and Prelim Exam = 100 | After the Exam score: "Your expected grade reached the target!" (it also fires on the expected grade, B17) |
| G10 | Opening the page with the target already reached | No celebration |
| G11 | "Target grade sandbox" link | Opens the sandbox on the same term |
| G12 | Grade history: "Hide plan" / "Plan in sandbox", and click a point | The plan line hides and shows. "Plan in sandbox" opens the sandbox. A point click scrolls to its task |
| G13 | Open a subject that isn't yours, or doesn't exist (change the number in the address) | "This subject isn't available", "It may have been removed, or it belongs to another account.", Back to My Subjects |
| G14 | "Official score changes" card | "No score changes", "When your professor changes one of your official scores, the change and its reason show here." |
| G15 | **(setup)** A professor changes AT 1 from 18 to 19 with a reason | The card lists it, newest first: the task, 18 → 19, who, when (Manila time) and the reason |

## H. Current Term Records (on Subject Detail)

| # | Do | Expect |
| --- | --- | --- |
| H1 | Weight summary | "70% Classwork (70% AT + 30% TLA)" + "30% Exam (Prelim tasks)" |
| H2 | AT 1 - Chapter 4 Quiz | "18 / 20", "Locked · Official". No input |
| H3 | TLA 1: type 55, then blur | Saved as the self-reported score. The expected gauge and chart update. Nothing is saved while typing |
| H4 | Type 101, -1, abc or 0100 into a /100 task | The keystroke is rejected. "Enter a score between 0 and 100." The box is marked invalid |
| H5 | AT 2 (/50): type 50.5 | Rejected: scores are whole numbers. "Enter a score between 0 and 50." |
| H6 | Clear AT 2 and blur | The score is cleared. The expected grade changes |
| H7 | "+ Add Custom Task": submit empty, then name it without a max score, then type "2.5" in max score | "Please enter a task name." / "Please enter a whole-number maximum score greater than zero." The max score box only accepts digits |
| H8 | Add "Recitation", max 25, criterion AT | It appears under Classwork › AT with the "Custom Addition" tag. The form closes. It counts in the expected grade only |
| H9 | Cancel in the add-task form | The form closes and its fields clear |
| H10 | "View Complete Official Grade Breakdown" | Lists the professor's tasks per criterion with "Recorded by professor" / "Awaiting professor score" and "… of term grade" |
| H11 | On GE101 (your own rule), change the rule so a criterion with tasks is deleted, then reopen | "N task(s) from criteria that are no longer in this subject's grading rule … hidden and not counted." |

## I. Target Grade Sandbox (IT101, Prelim)

| # | Do | Expect |
| --- | --- | --- |
| I1 | Open the page | "Back" link, term tabs, and the result card: "Your result · To reach 90% in Prelim", "90%", "needed on each remaining task", then the criteria and "Projected Prelim grade" |
| I2 | Set the target to 99 | "Out of reach": "Even 100% on every remaining task gives …% . Try a lower target, or add upcoming tasks if there are more." |
| I3 | Set the target to 40 | "Reached": "You reach 40% even with 0% on the remaining tasks." |
| I4 | Give every remaining criterion an expected % | No task is left to plan: the headline is the projected grade |
| I5 | Target: type 120 and blur | "Enter a target grade from 0 to 100." The box goes back to the saved target |
| I6 | Upcoming tasks: type 3 for AT | The result and the "You need" column update. Values are rounded and kept within 0–20. "Saving…" shows, then the change is kept after a reload |
| I7 | Upcoming tasks: clear the box | It shows 0 at once and can't be left empty (B16) |
| I8 | Expected %: type 130, then clear it | Kept as 100. Cleared, it goes back to "Auto" |
| I9 | Draft scores (step 3): type 75 on TLA 1, then clear AT 2 | Drafts feed only the sandbox's result, gauge and plan chart. On Subject Detail, TLA 1 is still empty and AT 2 still 45 |
| I10 | Draft score 101 on a /100 task | Not kept: "Enter a score between 0 and 100." |
| I11 | Draft placeholders | The grey number is the raw score that matches the result |
| I12 | Official tasks in step 3 | Shown as "18 / 20 official", locked |
| I13 | Chart and "How this is calculated" | The plan chart shows the dotted plan line. The details section expands and collapses |
| I14 | A sandbox for a subject that isn't yours | "Sandbox unavailable", "This subject is not available for your account." |

## J. Grade Rules (`/student/rules`)

| # | Do | Expect |
| --- | --- | --- |
| J1 | Open Grade Rules | "Standard IT Rule (70/30)" (a template) and "Prof. Santos's IT Rule (70/30)" (IT101's rule), each with its thumbnail, tag, school and formula. The note: "Before deleting a rule: If subjects use the rule, choose a replacement rule for them. Template rules can't be deleted, but you can duplicate them." |
| J2 | Thumbnail: bar / pie / table, then reload | The cards switch view, and the choice is remembered (`compugrade_rule_thumbnail`) |
| J3 | Search "70/30", "undergraduate", "immaculate", "zzz" | Matches the name, tags and schools. "zzz": "No rules match …" |
| J4 | Duplicate the template | Opens the copy, named "Standard IT Rule (70/30) (Copy)", which is yours to edit |
| J5 | Your copy, used by no subject: Delete | "No subjects use this rule. Deleting it can't be undone." After confirming: "Deleted <name>." |
| J6 | A rule of yours that GE101 uses: Delete | The dialog lists the subject and asks for a replacement rule; it warns when the replacement lacks some criteria. "Delete rule" moves the subject to the replacement |
| J7 | "+ New rule" | Opens `/student/rules/new` |

## K. Rule editor

| # | Do | Expect |
| --- | --- | --- |
| K1 | Open the template | View only: "A template rule. Duplicate it to make your own version." No Edit or Delete |
| K2 | Open "Prof. Santos's IT Rule (70/30)" | View only: "Your professor's rule. Duplicate it to make your own version." |
| K3 | Open your copy | Name, tags, schools, pills, formula "Grade = 0.49 × AT + 0.21 × TLA + 0.30 × Exam", pie chart. Buttons: Edit, Duplicate, Delete |
| K4 | Pie / Table switch | Shows the breakdown as a pie or a table |
| K5 | Edit, then type 60 in Classwork's % box | Classwork 60%, Exam 40%. The formula updates. "You have unsaved changes." |
| K6 | Type 0.5 or 99.5 for Classwork | "Classwork must be at least 1%." / "Classwork can be at most 99.00%. Exam must keep at least 1%." |
| K7 | Drag the handle between two criteria | The split follows the pointer in whole percents and stops at 1% |
| K8 | Add (+), Rename (pencil), Split, Delete (×) | Add takes half of the last criterion. Rename rejects duplicates in the same level. Split adds "SubCriteria 1" at 100%. Delete gives the share to the left neighbour |
| K9 | Delete a criterion that has subcriteria | Confirm: "Delete <name> and all of its subcriteria?" |
| K10 | Limits | At most 8 criteria per level and 3 levels. The buttons show the reason in their tooltip |
| K11 | Save changes on a rule a subject uses | "Update this rule for every subject?" listing the subject. Cancel / Save as new rule / Update anyway. "Update anyway" saves: "Changes saved.", and grades are recalculated |
| K12 | Save changes on a copy no subject uses | "Save changes to this copy?" with "Saving updates this copy only. The original rule will stay unchanged." |
| K13 | "Save as new rule" | A new rule opens: "Your changes were successfully saved as a new rule." It gets a "(Copy)" name if the name didn't change |
| K14 | Discard changes / Cancel editing | Back to the saved rule: "Changes discarded." |
| K15 | Empty name, or a name one of your rules or a template uses | Field errors, plus "Fix the highlighted fields, then save again." |
| K16 | **(setup)** Save after the rule was changed in another tab | "This rule was changed since you opened it. Here is the newer version; make your changes again." |
| K17 | Open a rule address that doesn't exist | "This rule isn't available", "It may have been deleted.", All rules |

## L. Settings (`/settings`)

| # | Do | Expect |
| --- | --- | --- |
| L1 | Open Settings | The page shell (sidebar, header, footer), the "Settings" heading, and tabs for Profile, Account, Security, Notifications, Display and Account Actions |
| L2 | Profile | Read-only details from the account |
| L3 | Account: change a field and save | "Account details updated." Kept after a reload. The email is read-only (it's the sign-in name) |
| L4 | Account: upload a GIF, then a PNG | "Please choose a JPG, JPEG, or PNG image." The PNG is cropped to a square: "Profile picture saved." |
| L5 | Account: a photo still over 300 KB after resizing, or a file that isn't an image | "This photo is too large." / "That image couldn't be read. Try another file." |
| L6 | Security › Password: wrong current password, then a new one breaking the password rules or not matching | "The current password is incorrect." / F1's password messages / "Passwords do not match." |
| L7 | Security › Password: a valid change | "Your password was changed successfully.", and your other sessions are signed out |
| L8 | Security › Login Activity | Lists your real sessions (browser, device, last active, this one marked). Signing out one, or all the others, removes them |
| L9 | Security › Two-factor | Not offered: marked as planned |
| L10 | Notifications: toggle, then reload | Saved at once; kept after the reload |
| L11 | Display: turn Easier reading on, then reload | Wider letter, word and line spacing everywhere (headings about half as much). Kept after the reload, and applied before the first screen draws |
| L12 | Account Actions: Download account data | A JSON file of everything the account owns |
| L13 | Account Actions: Delete my account (type the password) | The account and its data are deleted and you're signed out. A wrong password: "The current password is incorrect." |
| L14 | Account Actions: Log Out (confirm) | Signed out, back on `/` |
| L15 | Settings' "Help & Resources" | Opens only from Security (B2) |

## M. Parents and guardians (Settings › Account)

| # | Do | Expect |
| --- | --- | --- |
| M1 | Open the section as Ysa | Links and requests: Liza Ang, Mother, "Linked", with Remove. Guardian details: Liza Ang's, with change and remove |
| M2 | Create a link code | The code shows once, with when it stops working (48 hours later). A new one replaces it |
| M3 | Add a guardian with empty fields, then a bad email | "Full name is required." … / "Enter a valid email address." |
| M4 | Add, change, then remove a guardian (confirm) | Each shows at once and is kept after a reload |
| M5 | Remove the link to Liza Ang (confirm) | The link goes; "No parents linked yet" |
| M6 | **(setup)** A parent's request waiting for you | "<Name> asks to see your official grades as your <relationship>.", with Allow and Decline. Allow: "Waiting for the school". Decline: "Not approved" |
| M7 | **(setup)** Allow a request that no longer waits | "This request isn't waiting for your answer." |

## N. QA panel (test site build only)

Only in a front end built with `VITE_QA_PANEL=true` (the test site, or
`VITE_QA_PANEL=true npm run dev`), for an account `<lastname>.<role>@qa.test` of a tester
`QaSeeder` added, with the tasks loaded (`docs/qa/SETUP.md`).

| # | Do | Expect |
| --- | --- | --- |
| N1 | Sign in as a QA tester's student | A "QA task" button in the header (an icon on phones) opens the panel: "Ask for your next task when you're ready." and Next task |
| N2 | Next task, then Show steps | The task's number, title, goal and "Use your accounts: student". The steps show only after Show steps |
| N3 | Done with nothing typed, then with feedback | "Tell us what was hard, confusing or missing." Then the task closes and Next task shows again |
| N4 | Skip with nothing typed, then with a reason | "Tell us why you're skipping this task." Then the task closes |
| N5 | Sign in as an account that isn't a tester's, or open production | No "QA task" button |

## O. While the server sleeps, and errors

| # | Do | Expect |
| --- | --- | --- |
| O1 | On the hosted site, open it after it has been idle | The page's shape shows, then "Starting the server… This can take up to a minute." until it answers |
| O2 | Sign in, then end the session on the server (or wait out 120 minutes idle) and act | "Your session has ended. Sign in again to continue." on the sign-in page; after signing in, back to the same page |
| O3 | Any screen whose data fails to load | "<Your subjects> couldn't be loaded" with the reason and Try again |
| O4 | A page crashes | The error screen (F22), with a way back |

## P. Professor (`/professor/…`)

Sign in as the demo professor: `maria@faculty.edu`, `password123` (Prof. Maria Santos). The
end-to-end tests for this section are `frontend/e2e/professor.spec.js`.

| # | Do | Expect |
| --- | --- | --- |
| P1 | Log in as Maria | Lands on `/professor/classes`: "Classes", the Semester picker on First Semester 2026–2027, and IT101 · BSIT-2A, Computer Systems Servicing, Prof. Santos's IT Rule (70/30), "1 student". The sidebar lists "IT101 BSIT-2A" under Classes |
| P2 | Open another role's address, such as `/student/dashboard` or `/admin` | Back to `/professor/classes` |
| P3 | New class, with every field empty | "Please enter the subject code." (and the subject name and the section) under the fields; nothing is made |
| P4 | New class: code e2e301, any name, section BSIT-3C, 3 units, the rule | Opens the new class, its code in capitals. Students tab: "Class code" with an 8-character code and Copy |
| P5 | Copy, New code, then Turn off | "Code copied."; another code; then "Joining is off. Make a new code to let students join again." |
| P6 | IT101, Students tab | Ysa Ang's card: her email and BSIT-2A, the official Prelim, Midterm, Finals and Final grades (1 decimal), and "&lt;n&gt; missing" |
| P7 | Press Ysa's missing count | Each task with no official score: "&lt;term&gt; · &lt;criterion&gt; · &lt;task&gt;". The class's Missing tasks card lists them by task, with the students |
| P8 | Add a student by email: an email nobody uses, then `ysa@student.edu` | "No student account uses this email." / "This student is already in this class." |
| P9 | **(setup)** Remove a student from a class you made (confirm) | "Remove &lt;name&gt; from &lt;code&gt; &lt;section&gt;?" with Keep them and Remove student; the card goes, then "No students yet" |
| P10 | IT101, Class record tab | It opens in full screen (no sidebar, header, back link, class heading or tabs; "IT101 · BSIT-2A" opens the class's parts; Esc or Full screen leaves it, and the choice is kept), on the latest term with a task (Prelim). From the top: the one-row toolbar, the cell bar ("Choose a cell"), the sheet, and the status bar with the sheet tabs Prelim, Midterm, Finals and Summary. The Prelim sheet: Ysa Ang's row; the group row (Classwork over AT and TLA, then Exam) in each criterion's colour; the task row (AT 1, TLA 1, Prelim Exam, each group ending in a narrow + column); the Number of items row above it; then the computed columns on a grey tint (each task's percentage, each criterion's grade, "Prelim grade") and the footer rows "Passed", "Failed" and "Pass rate" under "Official grades only." Only the sheet scrolls |
| P11 | Exam's + column ("Add Exam 1"), then type over its name with nothing; Save | A new "Exam 1" task with its Number of items cell chosen; "Please enter a task name." / "Please enter a whole-number maximum score greater than zero." on the marked cells (in their tooltip, and in the status bar when chosen); "Fix the marked cells, then save again. Nothing was saved." |
| P12 | Choose Ysa's AT 1 cell (20 items), type 25, Enter | The cell is marked in red, its message "Enter a score between 0 and 20." in its tooltip and the status bar, not in the cell (the row keeps its height); the Prelim sheet tab shows the refused cell; Save says "Fix the marked cells, then save again. Nothing was saved." |
| P13 | **(setup)** Copy two scores on two lines from a spreadsheet, choose the first score cell of a task and paste, in a class with two students | The cells below fill in; a value that isn't a score is marked; nothing is saved until it's fixed; a block too big says how many values weren't pasted |
| P14 | Change AT 1 to 19 (the computed columns change once it's entered), type a reason beside Save, Save 1 change | "Saved." The cell has a small mark in its corner; with it chosen, the cell bar's "Changes (1)" lists "18 → 19, by Prof. Maria Santos on &lt;date and time&gt;: &lt;reason&gt;". Ysa sees 19 locked on Subject Detail, and the change under Official score changes |
| P15 | Arrow keys, Tab, Enter, F2, Esc, Home, End and Ctrl+/ in the sheet; then View, Number of items: Below the task names, and reload | Arrows move cell by cell, the computed columns included (typing there says "This column is worked out from the scores."); Tab skips them; typing replaces a cell, Enter or F2 edits it, Esc goes back; Ctrl+/ lists every key; the Number of items row moves under the task names and stays there after the reload |
| P16 | The Summary sheet; a grade heading's menu, Sort highest first | Ysa's Prelim, Midterm, Finals and final grades, with the footer rows for each; the rows sort once; a grade below passing is on the warning tint with "Below passing" for screen readers |
| P17 | Type a score, then Discard changes; then type one and close the tab | "Discard 1 unsaved change?" with Keep them and Discard changes, and the cell goes back; closing asks first (the browser's own question) |
| P18 | Class settings: Grading periods Term 1 to Term 3, School level College, Save grading | IT101 has official scores, so it asks "Change how this class is graded?" first; Change it: "Changes saved." The class record's sheet tabs and Ysa's Subject Detail show Term 1 to Term 3 |
| P19 | Course outcomes: Add an outcome, then Save outcomes | "Changes saved."; on the class record, the outcome's attainment shows in the footer rows under its column, and on the Summary sheet for the course |
| P20 | Attendance: Take attendance, keep the counts, Save attendance | "Changes saved."; there is no Attendance tab: each term's sheet has an Attendance block after the computed columns, on a green tint (a + date column, Absences and Status) |
| P21 | Term 1 sheet: the + date column ("Add today, &lt;date&gt;"), type L in Ysa's cell, Save | Ysa's cell shows 0.5 (a new date starts everyone present, shown muted); "Saved."; Absences 0.5, Status Active. The Summary sheet shows the course's absences and status; Ysa's Subject Detail shows her Attendance card |
| P22 | Choose a score, Shift with the arrow keys to select a block, Ctrl+C, and paste into a spreadsheet; then Ctrl+D, Ctrl+Z and Ctrl+Y | The status bar shows the block's Count, Sum and Average; the block pastes as rows and columns; Ctrl+D fills the block down from its top cell; Ctrl+Z undoes it and Ctrl+Y puts it back |
| P23 | TLA's + column ("Add TLA 2" in its tooltip) | A "TLA 2" column, its Number of items cell chosen with TLA 1's maximum; Enter moves to the first student's score |
| P23a | A task's menu: Edit details (rename it), then Delete task on another, Ctrl+Z, Ctrl+Y, Discard changes | Nothing is saved yet: the new name shows at once, the deleted task is struck through ("Deleted when you save", its cells read only, left out of the grades), "Save 2 changes"; Ctrl+Z brings the task back and Ctrl+Y marks it again; Restore task in its menu does the same; Discard puts both back |
| P23b | **(setup)** On a phone (375 wide, touch): open the class record, tap a score, tap it again | Full screen, the toolbar on one row; the first tap chooses the cell without the keyboard; the second edits it in the cell bar, with Done; on a mark, P, L, A and Clear |
| P24 | **(setup)** On CS301 BSCS-3A (`php artisan app:demo-roster`), Midterm: paste "Dela Cruz, Juan" and a score, then a name nobody has, onto any student's name | Juan Dela Cruz's first score column takes the score; "Not pasted, no single student matches: &lt;name&gt;." |
| P25 | On CS301's Prelim: the Prelim grade heading's menu, Sort lowest first, then change a low score; CO1's menu, Hide the CO1 columns, and reload | The rows sort once by the grade and stay put while the score changes; grades below passing are on the warning tint, Consult beside its word, Drop on the destructive colour; CO1's columns become one narrow column, still collapsed after the reload; pasting a block across it is refused: "This block reaches the hidden CO1 columns. Show them first, then paste again, so each value lands on its own task." |
| P26 | Class details: choose another rule, Save changes | "Change this class's rule?", with Keep the rule and Change rule |
| P27 | Delete this class, on IT101 | "Remove the students first, then delete the class." |
| P28 | Grade Rules (`/professor/rules`): change Prof. Santos's IT Rule and save | "Update this rule for every class?" listing IT101 with "1 student", with Save as new rule and Update anyway |
| P29 | **(setup)** Register as a professor, then sign in | Only "Waiting for approval" ("Your professor account is waiting for an administrator's approval.") with Log Out, on every address, until an administrator approves it |

## Q. Administrator (`/admin…`)

Sign in as the demo administrator: `admin@compugrade.edu`, `password123`. The end-to-end tests
for this section are `frontend/e2e/admin.spec.js`.

| # | Do | Expect |
| --- | --- | --- |
| Q1 | Log in | Lands on `/admin`, "Overview". Waiting for you: Professors waiting for approval 0, Verification requests waiting 1, Parent link requests waiting 0. Accounts by role: 1 each. Each count links to its page |
| Q2 | Professors | "No professors waiting" ("New professor accounts wait here for your approval.") |
| Q3 | **(setup)** A professor who registered: Approve; another: Reject (confirm) | "&lt;name&gt; can now use the professor workspace." / "Reject &lt;name&gt;?", with Keep waiting and Reject account; the rejected one's sign-in says "This account is deactivated. Contact your school's administrator." |
| Q4 | Requests | Ysa Ang's GE101 Purposive Communication, BSIT-2B, Prof. John Doe, "Waiting", with Link to a class and Reject |
| Q5 | Link to a class, on GE101 | "Link to a professor's class", searching GE101: "No professor's class matches "GE101". A request whose class isn't in CompUGrade yet stays waiting." Search IT101: IT101 · BSIT-2A · Prof. Maria Santos. Propose link with none chosen: "Choose a class."; with IT101: "This student is already in that class." |
| Q6 | Reject GE101 with an empty note, then with a note | "Write a note for the student."; then the request is "Not verified" with the note, and Ysa's My Subjects shows it with the school's note |
| Q7 | Accounts: search "ysa", Role Student; open Ysa Ang | Her email, role, status, registration date and BSIT-2A, and Parent links: Liza Ang, Mother, Approved |
| Q8 | Deactivate Ysa (confirm), then Reactivate (confirm) | "Deactivate Ysa Ang?"; her sign-in says "This account is deactivated. Contact your school's administrator."; after Reactivate she signs in |
| Q9 | Temporary password for Ysa: "short", then a valid one | F1's password messages; then "They must choose a new password when they next sign in." Ysa's next sign-in shows only "Choose a new password" |
| Q10 | Your own account | No Deactivate |
| Q11 | New administrator with `admin@compugrade.edu` | "An account already uses this email." |
| Q12 | Classes: Kind Student-made; then open IT101 | GE101 marked "Student-made". IT101: subject, section, semester, Prof. Maria Santos and the rule, and "Students (1)": Ysa Ang, with no scores or grades |
| Q13 | Subjects: Edit IT101 to GE101 / Purposive Communication | "A subject with this code and name already exists."; a real edit says "Saved &lt;code&gt; &lt;name&gt;." and shows on every class of the subject |
| Q14 | Parent links, Show Waiting for approval | "No parent link requests" ("A request shows here once the student has agreed to it."); Show All lists Liza Ang, Mother, Approved |
| Q15 | **(setup)** A waiting parent link: Approve; another: Reject with a note | "&lt;parent&gt; can now follow &lt;student&gt;'s official grades." / "&lt;parent&gt;'s request was rejected." |
| Q16 | Ysa's account: Remove the link with Liza Ang (confirm) | "The link with Liza Ang was removed."; Liza's `/parent` says "No linked students yet" |
| Q17 | Activity | Each action above, newest first, with its administrator and Manila date and time. Filters: Administrator, Action, From and To (an end before the start: "The end date must be on or after the start date.") |

## R. Parent (`/parent…`)

Sign in as the demo parent: `parent@compugrade.edu`, `password123` (Liza Ang, linked to Ysa as
Mother; her link variant is guardian details). The end-to-end tests for this section are
`frontend/e2e/parent.spec.js`.

| # | Do | Expect |
| --- | --- | --- |
| R1 | Log in | Lands on `/parent`, "Students". Ysa Ang's card: "BSIT-2A · your mother", First Semester 2026–2027: IT101 Computer Systems Servicing, 90%, Passing. GE101 is Ysa's own subject and doesn't show. The sidebar lists Ysa Ang under Students |
| R2 | Link a student, with empty fields | Only Relationship, Student number, Your full name and Your email; "Relationship is required." and the others' messages |
| R3 | Link a student: Mother, 2026-0004, a name Ysa didn't enter, any email | "These details don't match a student's guardian details. Ask the student to check their Settings." |
| R4 | Link a student: Mother, 2026-0004, Liza Ang, `parent@compugrade.edu` | "You're already linked to this student, or waiting for the school to confirm." |
| R5 | Open Ysa Ang | `/parent/students/<id>`: the Semester picker (last academic year's and this one's), IT101 with "Prof. Maria Santos · BSIT-2A", 90%, Passing, and View grades |
| R6 | View grades for IT101 | "IT101 Computer Systems Servicing", Prelim, Midterm and Finals; "Prelim grade" and "Final grade" 90%, Passing. Classwork · AT · 49%: AT 1 18 / 20; TLA 1 and Prelim Exam "No score yet". Ysa's own AT 2 and her self-reported scores don't show, and nothing can be typed |
| R7 | Choose Second Semester 2025–2026 | "No official subjects in Second Semester 2025–2026" |
| R8 | Open `/parent/students/999999` | "This student isn't available" ("The link may have been removed, or it isn't approved yet.") with Back to Students |
| R9 | Remove the link with Ysa Ang (confirm) | "Remove the link with Ysa Ang?", with Keep it and Remove link; then "No linked students yet", and Ysa's Settings no longer lists Liza |
| R10 | **(setup)** A parent whose variant is a link code, with a student's code | Only Relationship and Link code. A wrong code: "This code isn't valid. Ask the student for a new one."; the right one: "Request sent. The school will check it.", and Requests: "Waiting for the school to confirm" |
| R11 | Open another role's address, such as `/student/dashboard` | Back to `/parent` |
