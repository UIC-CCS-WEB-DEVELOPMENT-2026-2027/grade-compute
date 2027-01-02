# CompUGrade — Behaviour Checklist

A manual click-through of every flow, for every role, with the result the app gives **today**: the
student experience on the API as of 2026-12-01 (after T-JM-57), and the professor's and
parent's workspaces (sections P and R, T-JM-79), the end of a semester (section S, T-JM-124), and
Simple view and the Help page (sections T and U, T-JM-143), and the Privacy Notice (section V,
T-JM-128). Sections A to M are the student's
**Standard** screens, with the look of T-JM-130 to T-JM-138. Section Q, the administrator's, went
with that role (T-JM-116). Walk through it before a release, and for
any flow a task touches. Behaviour changes only as a task describes; when one does, update the
item in the same pull request.

The wording quoted below is the app's own (`spec/features.md`, `spec/api.md` §4). Known bugs are
marked with their number from `docs/AUDIT.md` §12.

## Before you start

1. Start Laragon's MySQL, then in `backend/` run `php artisan migrate:fresh --seed` and
   `php artisan serve`, and in `frontend/` run `npm run dev`. Open `http://localhost:5173`.
2. The semester is worked out from today's date in Manila time, and the seed puts its classes in
   it. Where an item says First Semester 2026–2027, expect the semester you seeded in.
   A database seeded in an earlier semester keeps its classes there, and the rows that type a
   student's score in IT101 can't be walked. On your computer, seed it again. On the live site,
   which was seeded in First Semester 2026–2027, move IT101 instead: as Maria, pick that semester on
   Classes, open IT101, then Class settings, change Semester and Academic year, and Save changes.
   CS301 moves the same way; its attendance keeps the dates it has.
3. Unless an item or its section says otherwise, sign in as the demo student: `ysa@student.edu`,
   `password123`. The other roles' demo accounts, also with `password123`: the professor
   `maria@faculty.edu` and the parent `parent@compugrade.edu`.
4. Seed data:
   - **IT101 Computer Systems Servicing**: Prof. Maria Santos's class (section BSIT-2A), using her
     copy of the template, "Prof. Santos's IT Rule (70/30)": Classwork 70% (AT 70%, TLA 30%) and
     Exam 30%. Prelim has AT 1 (official 18/20), AT 2 (Ysa's custom task, self-reported 45/50),
     TLA 1 and the Prelim Exam (both empty). The target is 90.
   - **GE101 Purposive Communication**: Ysa's own subject (Prof. John Doe, BSIT-2B), on the
     template "Standard IT Rule (70/30)".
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
| A6 | Create Account: submit it empty | "Full name is required.", "Email is required.", "Password is required.", "Please confirm your password.", and for a student "Choose one." under "How old are you?". Once the rest is right, "Read the Privacy Notice and tick this box to continue." |
| A7 | Create Account with a bad email, a short password, a password over 72 characters, one with no uppercase, number or special character, a common one (`Password123!`), and a confirmation that doesn't match | "Enter a valid email address." / "Use at least 8 characters." / "Use 72 characters or fewer." / "Include an uppercase letter, a number, and a special character." / "This password is too common. Choose another one." / "Passwords do not match." |
| A8 | Create Account with `ysa@student.edu` | "This email is already registered. Please log in." |
| A9 | Create a **Student** account with valid details, 18 or older, with the box ticked | "How should your screens look?" offers Standard (chosen) and Simple, with "You can change this anytime in Settings." With Standard: signed in and sent to `/student/dashboard`, with no subjects. With Simple: see T2. The question isn't asked of a professor or parent |
| A10 | Create a **Professor** account, with the box for the Privacy Notice ticked | Signed in and sent to `/professor/classes`, with no classes. No approval is needed |
| A11 | Create a **Parent** account, with the box ticked | Signed in and sent to `/parent`: "No linked students yet" |
| A12 | Log in as `maria@faculty.edu` / `password123` | Goes to `/professor/classes` |
| A13 | Log in as `parent@compugrade.edu` / `password123` | Goes to `/parent` |
| A14 | Signed out, open `/student/rules` | Sent to `/`. After logging in, lands on `/student/rules` |
| A15 | Signed out, open IT101's Subject Detail with `?term=midterm`, then log in | Lands on the same address, with Midterm selected |
| A16 | Open an unknown address such as `/nope` | "This page doesn't exist", "The link may be wrong, or the page has moved.", and Go to the login page (or Go to the Dashboard when signed in). No sidebar |
| A17 | While signed in, open `/` | The login page is shown. No redirect away |
| A18 | Show / hide the password (eye button) | The password toggles between hidden and visible |
| A19 | Ten or more failed sign-ins for one email within a minute | From the sixth: "Too many attempts. Try again in" and the time left, e.g. "45 seconds." (5 a minute per email from one address; 20 every 15 minutes from any address) |

## B. Navigation, sidebar and header

| # | Do | Expect |
| --- | --- | --- |
| B1 | Click Dashboard, My Subjects, Grade Rules, Settings and Help in the sidebar | Each opens its page: `/student/dashboard`, `/student/subject`, `/student/rules`, `/settings`, `/help` |
| B2 | At 1440 wide, click the minimise toggle, then reload | The sidebar becomes icon-only and stays minimised after the reload (`compugrade-sidebar-minimized` = `"1"`) |
| B3 | Clear `compugrade-sidebar-minimized` and reload at 768 wide, then at 1024 | Starts minimised at 768 (tablets, 768–1023) and expanded at 1024 and wider. Below 768 it is the phone menu |
| B4 | At 375 wide, tap ☰ in the header | The sidebar slides in as a menu. Escape or a tap on the backdrop closes it |
| B5 | Expanded sidebar: click the My Subjects chevron | Lists IT101 and GE101. Clicking one opens its Subject Detail |
| B6 | Minimised sidebar: click My Subjects | A pop-out lists the subjects. Escape or a click outside closes it |
| B7 | Click Help in the sidebar | Opens the Help page, `/help` (section U). There is no Help popup any more |
| B8 | Click Target Grade Sandbox | The subject picker lists each subject. Choosing one opens its sandbox. On a subject's page, that subject is marked "Viewing now" |
| B9 | Sandbox picker with no subjects (a new student) | "No subjects yet", "Add a subject to plan its target grade here.", and Add subject, which opens the add form on My Subjects |
| B10 | Click Logout | Goes to `/` and signs out. Opening `/student/dashboard` then sends you to `/` |
| B11 | As a student whose professor just gave a score or released a term, look at the header's bell, then click it | A dot on the bell ("Recent Updates, 1 new" for screen readers). It opens all of Recent Updates, the dot goes, and it stays gone on another device. A professor and a parent have no bell |
| B11a | In the bell, click an update | It closes and opens the subject at that task or that term, also when that subject is already open |
| B11b | At 768 or wider, click the arrow beside your name, as each role | Settings, Help and Log out. At 375 there is no arrow: the ☰ menu has them |
| B11c | At 768 wide, in Simple view and then in Standard with the sidebar open, read the header; again with Easier reading | The whole greeting, also with a long first name, and nothing touches it. Your name isn't beside your initials while the sidebar leaves too little room; minimise the sidebar and it is back. No sideways scroll |
| B12 | Footer | Shown on the Dashboard, My Subjects, Subject Detail, the Sandbox, Settings and Help. Not on the Grade Rules pages, or on Subject Detail's "isn't available" state |
| B13 | Stop the API, then open a page | "CompUGrade can't be reached" (or "You're offline"), with Try again. Start it again and press Try again: the page loads |

## C. Dashboard (`/student/dashboard`)

| # | Do | Expect |
| --- | --- | --- |
| C1 | Open the Dashboard | "Student Overview", the badge "First Semester · 2026–2027", Your next step, the Prelim Grade History chart (it starts on the last term with a score in any subject), Enrolled Subjects (2) and Recent Updates |
| C1a | Your next step, above the chart | "Plan the grade you want.", and Target Grade Sandbox asks which subject. With IT101 below 75% expected: "IT101 is below passing. See what you need.", and Open the sandbox opens IT101's. A new student: "Add your first subject.", and Add subject opens the form; then "Add your first score." with Open <code> |
| C2 | Chart: switch Prelim / Midterm / Finals | The title and lines change to that term. IT101 has points only in Prelim |
| C3 | Chart: click the IT101 chip, then "Hide all" | The chip hides or shows IT101's line. "Hide all" hides every line |
| C4 | Chart: click a point | Opens IT101's Subject Detail on Prelim, scrolls to that task, highlights it, and removes `task` from the address |
| C5 | Chart: "Show as a table" | The same data appears as a table |
| C6 | Enrolled Subjects | IT101 (Prof. Maria Santos, official 90%, expected 90%, "Passing") and GE101 (Prof. John Doe, no grades, "No grades yet") |
| C7 | Click a row (or its arrow) | Opens that subject's Subject Detail |
| C8 | "Needs attention" filter | Only subjects below 75. With the seed data: "Nothing needs attention", "Subjects below the 75% passing grade show here." |
| C9 | Search "maria", "it101" and "zzz" | Matches the code, the name or the professor. "zzz": "No subjects match", with Clear search |
| C10 | Recent Updates, as a student with no news in the last 14 days | "No updates yet", "New scores and final grades from your professors show here." (F2a) |
| C10a | Recent Updates, after the professor gives three scores on one day, changes one, and releases, finalizes and reopens Midterm | The newest five of: "3 new scores in IT101: Quiz 1, Quiz 2 and Exam.", "Your score changed in IT101: Quiz 1, from 15 to 18.", "Your Midterm grade in IT101 is ready to check.", "Your Midterm grade in IT101 is final." and "Your professor reopened the Midterm grades in IT101.". Each opens the subject there |
| C10b | In IT101's sandbox, type 85 under Whole course, then "Use as my Midterm target". On the Finals tab, type 60 as the target. The professor finalizes Prelim. Open the Dashboard (after 30 seconds, or in a new tab) | "Your Prelim grade in IT101 is final: …%. To reach 85%, you now need …", then "Your Midterm target changed from …% to …%." if the number moved, and "Change your Finals target from 60% to …%?" with **Change to …%** and **Keep 60%**, here and in the bell. After the answer: "Your Finals target changed from 60% to …%." or "You kept 60% for Finals." Both are the same in the sandbox and after a reload. When Midterm becomes final too, this update keeps only its grade |
| C11 | A new student with no subjects | Grade history: "No grade history yet". Enrolled Subjects: "No subjects yet", with Add subject |

## D. My Subjects (`/student/subject`)

| # | Do | Expect |
| --- | --- | --- |
| D1 | Open My Subjects | The same subjects table, plus a semester picker set to "First Semester · 2026–2027" |
| D2 | Open the semester picker | This semester, and every other one you have subjects in, newest first. A past semester has no Add subject, and a professor's class in it is read-only ("This semester has ended, so this subject can't be changed.") |
| D3 | Add a subject (see E) | It appears here, in the current semester |
| D4 | GE101 and IT101 in the table | GE101 is marked "Your own subject", as is a subject you add; IT101, a professor's class, isn't. Subject Detail shows the same badge |

## E. Add a subject, or join a class (Dashboard or My Subjects)

| # | Do | Expect |
| --- | --- | --- |
| E1 | Click "+ Add subject" | The form opens, on the "Add subject" tab. Program / section is filled with the student's section. The rule picker starts on the rule of the most recently added subject |
| E2 | Clear all fields and click Add Subject | "Please enter your subject code.", "… subject name.", "… professor.", "… program / section." Focus goes to the first empty field |
| E3 | Code `it101` | "You already have a subject with that code this semester." |
| E4 | A valid new subject (code `cs201`, name, professor, section, rule) | The form closes. The row appears with the code in upper case, no grades, "No grades yet" and "Your own subject". It appears in the sidebar list |
| E5 | Open the new subject | Its Subject Detail works. Prelim says "No Prelim tasks yet", with Add custom task |
| E6 | Cancel | The form closes and nothing is added |
| E7 | "Join with a class code" tab: Find class with the code empty | "Please enter your class code." |
| E8 | Find class with a wrong code | "This code isn't valid. Ask your professor for a new one." |
| E9 | **(setup)** Find class with a professor's class code | The class is shown first (subject, professor, section, semester, rule). With subjects of your own this semester, and none with its code, it asks "Do you already track this class yourself?": the one with the same title (if any), "Yes, another one" or "No, just join". No, just join, then Join class: it's added with the professor's tasks and official scores, locked |
| E10 | **(setup)** The same, when you already added a subject with that code this semester | "You already added &lt;code&gt; yourself this semester, so joining links it to this class." "Link &lt;code&gt; to &lt;professor&gt;'s class" lists the tasks that merge ("Merged (n)"), each task with no match ("Not matched (n)": Keep as my own task, Pair with one of the professor's, or Remove), and what else changes. Link and join: merged and paired tasks show once, with the official score, or your own score until the professor gives one; kept tasks stay as custom tasks; your own subject is gone |
| E10a | **(setup)** The same, but the professor adds a task before you press Link and join | Nothing is saved, and the preview shows the class as it is now |
| E10b | **(setup)** The same, with a class that has Term 1 to Term 3, or one grading period | "Merged" names the professor's tasks by the class's terms ("Term 1", "Whole course"); your own tasks keep Prelim, Midterm and Finals |
| E10c | **(setup)** The same, with a class that has one grading period and your own tasks in Midterm or Finals | Each of those asks "This class has one grading period. Where should this task go?" with nothing chosen: Move it to Whole course, It's the same as my professor's task (with the tasks to pick from), Remove it, each saying what happens to your score. Link and join before every answer: "Choose where each task goes first.", and the focus goes to the first one left |
| E10d | **(setup)** Open a subject in a class with one grading period that has your own tasks in Midterm or Finals, in Standard and in Simple view | "This class has one grading period." asks where each one goes, as in E10c. **Save** saves them all ("Saved."), and a moved task shows and counts in the one period. Without Save nothing changes. Once the grades are finalized it doesn't ask |
| E11 | Find class with IT101's code (Ysa is already in it) | "You're already in this class." |

## F. Remove a subject (sidebar)

| # | Do | Expect |
| --- | --- | --- |
| F1 | Expanded sidebar, My Subjects list: click the delete icon next to a subject | The "Remove this subject?" dialog opens |
| F2 | Cancel, Escape, or click the backdrop | The dialog closes and the subject stays |
| F3 | Confirm | The subject leaves every list. The professor's class itself stays |
| F4 | Remove the subject whose page is open | Goes to `/student/dashboard` |

## G. Subject Detail (IT101)

| # | Do | Expect |
| --- | --- | --- |
| G1 | Open the page | Prelim selected: without `?term=` it opens on the last term with a score, or the first. "FIRST SEMESTER · 2026–2027" (the class's own semester). Title "IT101 - Computer Systems Servicing". Prof. Maria Santos, "3 units" |
| G2 | Term tabs | The address gets `?term=midterm` (and so on), and the gauges, records and chart follow |
| G2a | In Midterm, add a custom task and its score. Open the Dashboard, then IT101, then its sandbox from the sidebar | The chart, Subject Detail and the sandbox each open on Midterm. Clear that score: the page stays on Midterm |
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
| G16 | Your own subject (GE101, with a task and a score added): "Change rule", then another rule | Each criterion with tasks starts on the new rule's criterion of the same name; for the others you choose one, or "Don't count these". A table shows each term's expected grade and the final one, now and with the new rule, and "1 task stops counting." shows if one does. Change rule without choosing: "Choose where these tasks go." |
| G17 | Change rule, then open the dialog again | The scores are kept under the new criteria. Tasks that don't count are under "Not counted now" and can be moved back. Targets and draft scores stay; the sandbox's upcoming tasks and expected percentages start again. No celebration shows |
| G18 | Change rule: Cancel. Then IT101 | Nothing changes. IT101 is a professor's class, so it has no Change rule button |
| G19 | **(setup)** A class whose rule is TLA 30% and Exam 70%, with a base of 40, empty tasks counted as 0 and whole grades, and the scores 4 of 20 and 19 of 20 | The term's grade is 84, never 83, here, in the professor's class record and on the parent's page (the exact grade is 83.5) |

## H. Current Term Records (on Subject Detail)

| # | Do | Expect |
| --- | --- | --- |
| H1 | Weight summary | "70% Classwork (70% AT + 30% TLA)" + "30% Exam (Prelim tasks)" |
| H2 | AT 1 - Chapter 4 Quiz | "18 / 20", "Locked · Official". No input |
| H3 | TLA 1: type 55, then blur | Saved as the self-reported score. The expected gauge and chart update. Nothing is saved while typing |
| H4 | Type 101, -1, abc or 0100 into a /100 task | What was typed stays in the box, marked invalid: "Enter a score between 0 and 100." Leaving the box saves nothing (not the 10 of 101 either) and brings the saved score back |
| H5 | AT 2 (/50): type 50.5 | Refused the same way: scores are whole numbers. "Enter a score between 0 and 50." |
| H6 | Clear AT 2 and blur | The score is cleared. The expected grade changes |
| H7 | "+ Add Custom Task": submit empty, then name it without a max score, then type "2.5" in max score | "Please enter a task name." / "Please enter a whole-number maximum score greater than zero." The max score box only accepts digits. With max 25, "26" or "12.5" as your score: "Enter a score between 0 and 25.", and nothing is saved |
| H8 | Add "Recitation", max 25, criterion AT, no score, and Save | It appears under Classwork › AT with the "Custom Addition" tag. The form closes. It counts in the expected grade only |
| H8a | Add "Seatwork 1", max 20, your score 15, and Save and add another. Then "Seatwork 2" the same way, and Save | Each task shows with its score, and the expected grade follows. After the first the form stays open on the same criterion, empty, with the focus in the name; Save closes it |
| H9 | Cancel in the add-task form | The form closes and its fields clear |
| H10 | "View Complete Official Grade Breakdown" | Lists the professor's tasks per criterion with "Recorded by professor" / "Awaiting professor score" and "… of term grade" |
| H11 | On GE101 (your own rule), change the rule so a criterion with tasks is deleted, then reopen | "N task(s) from criteria that are no longer in this subject's grading rule … hidden and not counted." |
| H12 | Go offline (the browser's developer tools, Network), type 55 on TLA 1 and 40 on AT 2, then go online again | Each keeps its number and has its own message, with the task's name, and its own Try again. They stay while other scores are typed and saved, or another term is opened. Try again saves that task's score only |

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
| I15 | Whole course, under step 3 | "What final grade do you want?" starts on 75, the rule's passing grade. Each term says its grade and "done" or "so far", or "No scores yet". Then "You need an average of …% in Prelim, Midterm, and Finals." |
| I16 | Whole course: type 60, 99 and 120, each with Enter | The answer follows the goal: needed, "You've already reached …" or "… is out of reach. The highest final grade you can still get is …%." 120: "Enter a final grade from 0 to 100." and the last goal comes back. After a reload the last goal is still there |
| I17 | Whole course: "Use as my Prelim target" | Under the button, before: "Sets your Prelim target to …%, to reach your goal of …% for the course. It changes by itself when a term's grade becomes final, and we'll tell you." After: the Prelim target and the result card take the grade needed, and "Your Prelim target is …%. It changes by itself to fit your goal of …%." Another goal changes it too. It is kept after a reload. Type another target: "You set this target yourself, so it won't change by itself. We'll ask you first if you need a different one.", and a new goal leaves it. In a subject the student added, it says only what the button sets, then "Your Prelim target is …%." The button isn't there for a term that is done. With scores so low that Midterm can't reach the average: "You need …% in Midterm, the most you can still get there, and …% in Finals.", and the button sets each term's own number |
| I18 | The sandbox of a class with one term | No Whole course section |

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
| L1 | Open Settings | The page shell (sidebar, header, footer), the "Settings" heading, and tabs for Profile, Account, Security, Display and Account Actions |
| L2 | Profile | Read-only details from the account |
| L3 | Account: change a field and save | "Account details updated." Kept after a reload. The email is read-only (it's the sign-in name) |
| L4 | Account: upload a GIF, then a PNG | "Please choose a JPG, JPEG, or PNG image." The PNG is cropped to a square: "Profile picture saved." |
| L5 | Account: a photo still over 300 KB after resizing, or a file that isn't an image | "This photo is too large." / "That image couldn't be read. Try another file." |
| L6 | Security › Password: wrong current password, then a new one that is the same as the current one, breaks the password rules or doesn't match | "The current password is incorrect." / "Choose a password that is different from the current one." / F1's password messages / "Passwords do not match." |
| L7 | Security › Password: a valid change | "Your password was changed successfully.", and your other sessions are signed out |
| L8 | Security › Login Activity | Lists your real sessions (browser, device, last active, this one marked). Signing out one, or all the others, removes them |
| L9 | Security › Two-factor | Not offered: marked as planned |
| L11 | Display: turn Easier reading on, then reload | Wider letter, word and line spacing everywhere (headings about half as much). Kept after the reload, and applied before the first screen draws |
| L11a | Display: turn Simple view on, then off (students only) | The open screen changes at once, and the choice is kept after a reload (section T). A professor or parent sees only Easier reading |
| L11b | As a parent, where the site can send emails: Notifications | "Weekly email about new scores", on at first; it saves at once and is kept after a reload. Linked students who haven't agreed are named under it. A student, a professor, and a parent on a site without emails have no Notifications |
| L12 | Account Actions: Download account data | A JSON file of everything the account owns |
| L12a | Account Actions: Download your grades (students only, in Standard and in Simple view). Open the file in Excel | "Your grades were downloaded.", and `compugrade-grades.csv` has one row for each task of every semester, IT101's AT 1 with 18 of 20 among them. Names with ñ are right, and no text runs as a formula. A student with no subject: "You have no grades to download yet." A professor, a parent and the consent screen don't have it |
| L13 | Account Actions: Delete my account (type the password) | The account and its data are deleted and you're signed out. A wrong password: "The current password is incorrect." |
| L14 | Account Actions: Log Out (confirm) | Signed out, back on `/` |
| L15 | "Help & Resources", from every section | Opens `/help` |

## M. Parents and guardians (Settings › Account)

| # | Do | Expect |
| --- | --- | --- |
| M1 | Open the section as Ysa | Links and requests: Liza Ang, Mother, "Linked", with Remove. Guardian details: Liza Ang's, with change and remove |
| M2 | Create a link, then Copy link | A QR code, the link and the code to type show once, with when they stop working (48 hours later). "Link copied." Create a new link replaces them. Where the site can send emails, "What can this parent get?" comes first, with nothing chosen: without an answer, "Choose what this parent can get.", and the next link asks again |
| M3 | Add a guardian with empty fields, then a bad email | "Full name is required." … / "Enter a valid email address." |
| M4 | Add, change, then remove a guardian (confirm) | Each shows at once and is kept after a reload |
| M5 | Remove the link to Liza Ang (confirm) | The link goes; "No parents linked yet" |
| M6 | **(setup)** A parent's request waiting for you | "<Name> asks to see your official grades as your <relationship>.", with Allow and Decline. Allow asks "What can this parent get?" first, where the site can send emails, then "Linked" at once. Decline: "Not approved", with no Remove. Until you answer, the request also shows above your subjects on the Dashboard and My Subjects, in both views, with Review, which opens this section |
| M7 | **(setup)** Allow a request that no longer waits | "This request isn't waiting for your answer." |
| M8 | Where the site can send emails: turn Weekly email on beside a linked parent, reload, then off | Saved at once and kept |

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
| P2 | Open another role's address, such as `/student/dashboard` or `/parent` | Back to `/professor/classes` |
| P3 | New class, with every field empty | "Please enter the subject code." (and the subject name and the section) under the fields; nothing is made |
| P4 | New class: code e2e301, any name, section BSIT-3C, 3 units, the rule | Opens the new class, its code in capitals. Students tab: "Class code" with an 8-character code and Copy |
| P5 | Copy, New code, then Turn off | "Code copied."; another code; then "Joining is off. Make a new code to let students join again." |
| P6 | IT101, Students tab | Ysa Ang's card: her email and BSIT-2A, the official Prelim, Midterm, Finals and Final grades (1 decimal), and "&lt;n&gt; missing" |
| P6a | On IT101, rest the mouse on the open tab (Students), then on another one | The open tab stays white text on blue; the other turns light with blue text |
| P7 | Press Ysa's missing count | Each task with no official score: "&lt;term&gt; · &lt;criterion&gt; · &lt;task&gt;". The class's Missing tasks card lists them by task, with the students |
| P8 | Invite students by email: paste an email nobody uses and `ysa@student.edu` on two lines, Send 2 invitations | "1 invitation sent."; Ysa's email is listed as skipped, already in this class; the other is under "Invitations waiting" with "Waiting for the student" and the date, until Cancel |
| P9 | **(setup)** Remove a student from a class you made (confirm) | "Remove &lt;name&gt; from &lt;code&gt; &lt;section&gt;?" with Keep them and Remove student; the card goes, then "No students yet"; the student is under "No longer in this class" with See records and Allow to rejoin |
| P10 | IT101, Class record tab | It opens in full screen (no sidebar, header, back link, class heading or tabs; "IT101 · BSIT-2A" opens the class's parts; Esc or Full screen leaves it, and the choice is kept), on the latest term with a task (Prelim). From the top: the bar on one row (⌃, the class's menu, Save, Discard changes, Undo, Redo, the chosen cell's field ("Choose a cell"), ⋯, Keyboard shortcuts and Full screen), the sheet, and the status bar with the sheet tabs Prelim, Midterm, Finals and Summary. The Prelim sheet: Ysa Ang's row; the group row (Classwork over AT and TLA, then Exam), each with a line under it in its criterion's colour; the task row (AT 1, TLA 1, Prelim Exam, each group ending in a narrow + column); the Number of items row above it; then the computed columns on a grey tint (each task's percentage, each criterion's grade, "Prelim grade") and the footer rows "Passed", "Failed" and "Pass rate" under "Official grades only." Only the sheet scrolls |
| P11 | Exam's + column ("Add Prelim Exam 2"), then type over its name with nothing; Save | A new "Prelim Exam 2" task with its Number of items cell chosen; "Please enter a task name." / "Please enter a whole-number maximum score greater than zero." on the marked cells (in their tooltip, and in the status bar when chosen); "Fix the marked cells, then save again. Nothing was saved." |
| P12 | Choose Ysa's AT 1 cell (20 items), type 25, Enter | The cell is marked in red, its message "Enter a score between 0 and 20." in its tooltip and the status bar, not in the cell (the row keeps its height); the Prelim sheet tab shows the refused cell; Save says "Fix the marked cells, then save again. Nothing was saved." |
| P13 | **(setup)** Copy two scores on two lines from a spreadsheet, choose the first score cell of a task and paste, in a class with two students | The cells below fill in; a value that isn't a score is marked; nothing is saved until it's fixed; a block too big says how many values weren't pasted |
| P14 | Change AT 1 to 19 (the computed columns change once it's entered), type a reason in the status bar under the sheet, Save 1 change | "Saved." The cell has a small mark in its corner; with it chosen, "Changes (1)" in the bar above the sheet lists "18 → 19, by Prof. Maria Santos on &lt;date and time&gt;: &lt;reason&gt;". Ysa sees 19 locked on Subject Detail, and the change under Official score changes |
| P15 | Arrow keys, Tab, Enter, F2, Esc, Home, End and Ctrl+/ in the sheet; then ⋯ in the bar, Number of items: Below the task names, and reload | Arrows move cell by cell, the computed columns included (typing there says "This column is worked out from the scores."); Tab skips them; typing replaces a cell, Enter or F2 edits it, Esc goes back; Ctrl+/ lists every key; the Number of items row moves under the task names and stays there after the reload |
| P16 | The Summary sheet; a grade heading's menu, Sort highest first | Ysa's Prelim, Midterm, Finals and final grades, with the footer rows for each; the rows sort once; a grade below passing is on the warning tint with "Below passing" for screen readers |
| P17 | Type a score, then Discard changes; then type one and close the tab | "Discard 1 unsaved change?" with Keep them and Discard changes, and the cell goes back; closing asks first (the browser's own question) |
| P18 | Class settings: Grading periods Term 1 to Term 3, School level College, Save grading | IT101 has official scores, so it asks "Change how this class is graded?" first; Change it: "Changes saved." The class record's sheet tabs and Ysa's Subject Detail show Term 1 to Term 3 |
| P19 | Course outcomes: Add an outcome, then Save outcomes | "Changes saved."; on the class record, the outcome's attainment shows in the footer rows under its column, and on the Summary sheet for the course |
| P20 | Attendance: Take attendance, keep the counts, Save attendance | "Changes saved."; there is no Attendance tab: each term's sheet has an Attendance block after the computed columns (a + date column, Absences and Status) |
| P21 | Term 1 sheet: the + date column ("Add today, &lt;date&gt;"), type L in Ysa's cell, Save | Ysa's cell shows 0.5 (a new date starts everyone present, shown muted); "Saved."; Absences 0.5, Status Active. The Summary sheet shows the course's absences and status; Ysa's Subject Detail shows her Attendance card |
| P22 | Choose a score, Shift with the arrow keys to select a block, Ctrl+C, and paste into a spreadsheet; then Ctrl+D, Ctrl+Z and Ctrl+Y | The status bar shows the block's Count, Sum and Average; the block pastes as rows and columns; Ctrl+D fills the block down from its top cell; Ctrl+Z undoes it and Ctrl+Y puts it back |
| P23 | TLA's + column ("Add TLA 2" in its tooltip) | A "TLA 2" column, its Number of items cell chosen with TLA 1's maximum; type another, or press Enter to edit it; Enter then moves to the first student's score |
| P23a | A task's menu: Edit details (rename it), then Delete task on another, Ctrl+Z, Ctrl+Y, Discard changes | Nothing is saved yet: the new name shows at once, the deleted task is struck through ("Deleted when you save", its cells read only, left out of the grades), "Save 2 changes"; Ctrl+Z brings the task back and Ctrl+Y marks it again; Restore task in its menu does the same; Discard puts both back |
| P23b | **(setup)** On a phone (375 wide, touch): open the class record, tap a score, tap it again | Full screen, the bar's buttons on one row and the chosen cell with its field on a second; the first tap chooses the cell without the keyboard; the second edits it in the bar, with Done; on a mark, P, L, A and Clear. Discard changes and Redo are in ⋯. ⌃ hides only the buttons: the cell's row stays |
| P24 | **(setup)** On CS301 BSCS-3A (`php artisan app:demo-roster`), Midterm: paste "Dela Cruz, Juan" and a score, then a name nobody has, onto any student's name | Juan Dela Cruz's first score column takes the score; "Not pasted, no single student matches: &lt;name&gt;." |
| P25 | On CS301's Prelim: the Prelim grade heading's menu, Sort lowest first, then change a low score; CO1's menu, Hide the CO1 columns, and reload | The rows sort once by the grade and stay put while the score changes; grades below passing are on the warning tint, Consult beside its word, Drop on the destructive colour; CO1's columns become one narrow column, still collapsed after the reload; pasting a block across it is refused: "This block reaches the hidden CO1 columns. Show them first, then paste again, so each value lands on its own task." |
| P25a | On CS301's Prelim: press ⌃ at the bar's far left (or Ctrl+Shift+F), type a score, reload without saving, then press ⌄ | The bar goes and the sheet takes its room; ⌄ is at the same spot, beside "Student", with Save next to it while something is unsaved. After the reload, which asks first, the bar is still hidden; ⌄ brings it back |
| P25b | On CS301's Prelim: Ctrl+F (or ⋯, Find a student), type "dela", press Enter, then Esc; then find "zzz" | "1 of 2" on Hannah Dela Rosa, then "2 of 2" on Juan Dela Cruz; Esc closes the field with Juan's cell chosen, in the same column as before. "No student matches." for the second |
| P25c | On CS301's Prelim: choose a score, Ctrl+X, Ctrl+Z; then drag the small square at the cell's corner two rows down, Ctrl+Z | Cut clears the score ("Save 1 change") and can be pasted elsewhere; the square fills the two cells under it with the same score, as one step; each Ctrl+Z puts everything back |
| P25d | On CS301's Prelim: drag the right edge of TLA.1's heading, reload, then its menu, Reset width | The column keeps its new width after the reload, and nothing is unsaved; Reset width puts it back. Double-clicking the edge, or Fit to name, fits it to its name |
| P26 | Class details: choose another rule, Save changes | "Change this class's rule?", with Keep the rule and Change rule |
| P27 | Delete this class, on IT101 | "Remove the students first, then delete the class." |
| P28 | Grade Rules (`/professor/rules`): change Prof. Santos's IT Rule and save | "Update this rule for every class?" listing IT101 with "1 student", with Save as new rule and Update anyway |
| P29 | Register as a professor | Signed in at once, on "Classes" with none yet; New class works |
| P30 | **(setup)** With a professor code set in the API (`PROFESSOR_CODE`): register as a professor with a wrong code, then with none, then (another account) with the right one | Wrong: a message under the code, and no account. None: signed in, Settings › Account › Verification says "Not verified". Right: "Verified" |
| P31 | **(setup)** Settings › Account › Verification: type the code; then change your name | "Verified"; then a question says the new name needs the code again, with a way to keep the old name |
| P32 | As a student or parent, look at a class of a professor who isn't verified: the class found by its code, an invitation, the subject and the parent's page | The professor's email with "Not verified"; none of it on a subject the student added |
| P33 | **(setup)** Finalize Prelim on IT101's Final grades tab (section S). Class settings | Under Grading rule, "Prelim is finalized, so this class's rule can't be changed. Reopen it first.", and the rule can't be chosen; under Grading periods, "Prelim is finalized, so the grading periods can't be changed. Reopen it first."; "Prelim is finalized, so this class can't be deleted. Reopen it first." with Delete class greyed out. The other details, the school level and the course outcomes can still be saved. With an attendance date on Prelim, the Attendance card is greyed out too: "Prelim is finalized, so the attendance settings can't be changed. Reopen it first." |
| P34 | **(setup)** The same class: Class record, Prelim sheet. Type a number in a score cell, paste, press Delete and Ctrl+D, and press a + column | The Prelim tab has a lock. Nothing changes and Save stays greyed out; typing, or pressing a + column, says "Prelim is finalized. Reopen it to make changes." The other sheets work as usual |
| P35 | **(setup)** IT101 with Prelim under review and a Midterm task saved. Type a score on Prelim and one on Midterm, don't save; in another tab, finalize Prelim; back in the record, Save 2 changes | Nothing is saved: "Prelim is finalized, so nothing was saved. Discard its changes or reopen it, then save again.", and the Prelim tab is marked. Discard Prelim changes asks "Discard your Prelim changes?" ("Your 1 unsaved change in Prelim is removed, and Undo can't bring it back. Your changes in other terms stay."), with Keep them; then "Prelim changes discarded.", the Midterm score is still unsaved, and Ctrl+Z undoes only that one |
| P36 | **(setup)** A class with attendance on and a saved date: open its Class record in two tabs. In the first, change a student's mark and save. In the second, without reloading, change the same mark to another one and a second student's mark, then Save 2 changes | Nothing is saved: "Some scores or attendance were changed elsewhere. Nothing was saved; check them and save again." The first mark shows what the other tab saved, marked "This was changed since you opened it"; the second change is still there, and saving again saves it |
| P37 | Grade Rules, Make a rule from a file: choose a picture, then `frontend/src/test/files/old.xls`, then `locked.xlsx` in the same folder | Under the button: "This file couldn't be opened. Check that it's an .xlsx file."; "This is an older Excel file. Open it and save it as .xlsx, then try again."; "This file is locked with a password. Remove the password, then try again." No Continue button |
| P38 | The same, with `masters.xlsx` in that folder, then Continue | "Found in this file", "Master's: 11 tasks, 8 students". The rule editor opens with "Made from masters.xlsx. It gives the same grades as your file.": TLA 30%, Assessment Tasks 40% in four outcomes, two exams 15% each, base 40, rounded, a passing grade of 85, the 1.0 to 2.0 scale. "Shortened from your file." is under Teaching-Learning Activities. Nothing is saved until Create rule |
| P39 | The same, with `college.xlsx`: Continue, name the rule and Create rule; then choose the same file again | First "Prelim: 15 tasks, 8 students", the same for Midterm and Finals, and "Not used: Summary."; the rule opens with base 40 and empty tasks counted as zero. The second time: "&lt;your rule&gt; already gives the same grades as this file.", with Open it and Make a new one |
| P40 | **(setup)** The same, with a class record of your own in another layout | What was found is listed by sheet, and what it isn't sure of is said. In the editor, each setting the file doesn't show says "Not in your file. Check this." |
| P41 | Grade Rules, Make a rule from a file: choose `frontend/src/test/files/codes.xlsx`. Answer with a click or the arrow keys and Enter: M1, Next, Next, Next, There isn't one, Next, Use 100 for every task, Next, the first cell under Marka, Next, Use it there too | "Show where things are" opens by itself. Each answer is marked on the sheet in colour and in words ("Names", "Score", "Grade", "First", "Last"), and said under it ("Column A", "Row 2: M1"). Then "Una: 3 tasks, 12 students" and the same for Ikalawa, and Continue opens a rule with Una 20%, Ikalawa 30% and Ikatlo 50% |
| P42 | The same with `college.xlsx`, then Something wrong? Show where things are; press Back and change an answer; close it with Escape | Each question starts from what was found. Back keeps the answers. After Escape the list is as it was, and the keyboard is on the button that opened it |
| P43 | Class record, type a score, then ⋯, Import from a file | "Save or discard your changes first.", with Save, Discard changes and Cancel. Cancel keeps the score; after Discard changes the import opens |
| P44 | **(setup)** A class that uses a copy of "College, outcomes-based (CO1–CO3)", with students named Andrea Abadd, Ben Bautista and Carlo Cruz, and a Prelim task TLA.1 (10 items, under CO1, TLA) where Ben has 4: import `frontend/src/test/files/college.xlsx` | Prelim, Midterm and Finals are chosen, "Not used: Summary.", "1 already in your class, 44 new", "2 matched, 5 haven't joined, 1 needs your choice". Under the list: "2 conflicts need your choice: 1 student and 1 score." Nothing is in the class record yet |
| P45 | Go on with Resolve 2 conflicts | "Students · Conflict 1 of 1 · 0 left after this" asks about "Abad, Andrea", then the score asks Keep 4 or Use 9 with the Prelim grade each gives. Nothing is chosen at first, and Next waits for a choice. Closing asks "Leave the import?". At the end: "All 2 resolved.", the grades that match your file, and Change beside each choice |
| P46 | Put in the class record, then Undo, Redo and Save | The record says how many scores and tasks were imported, every one unsaved. One Undo takes them all back. After Save the students see their scores. Importing the file again asks only about Andrea's name, then says "There is nothing new to import from this file." |
| P47 | **(setup)** A new class with "Standard IT Rule (70/30)" copied as its rule and no tasks: Import from a file, `frontend/src/test/files/masters.xlsx`, choose Prelim for its sheet, then Make a rule from this file | The rule editor opens with "Made from masters.xlsx…" and "Check the rule, then create it to go on with your import into …". Back to the import, and the browser's Back button, return to the import with the file and the term as they were |
| P48 | Go on: name the rule, Create rule, then Use this rule | "Use … for …?" comes up over the import. Afterwards the class has the rule, the file wasn't chosen again, and the grades match your file. With Keep the class's rule nothing in the class changes |
| P49 | In a class with official scores, change to another rule that has none of its criteria, then import a file with the same task names | The question warns that the grades of its students will be worked out with the new rule. The import names the tasks that aren't shown, leaves them alone and numbers its own on from them |
| P50 | Finalize a term, then import a file the class's rule has no place for | No Make a rule from this file; it says "… is finalized, so this class's rule can't be changed. Reopen it first." |
| P51 | Class record, type a score, then ⋯, Download as Excel | The question which sheets (all terms and the Summary, or only the term shown), "This file has your students' names and grades. Keep it somewhere safe.", and "You have 1 unsaved change. The file has only what is saved." with Save and download, Download without them and Cancel |
| P52 | Save and download, then open the file in Excel or Google Sheets | The record says "Saved", then "Downloaded … Class Record.xlsx." The file opens with no repair message, with a sheet per term and the Summary, and the grades are the record's. Changing a score in it changes the student's grades, the counts under the students and the Summary |
| P53 | Import the file, unchanged, into the same class | "Nothing to import: this file matches your class." With a score changed in the file, it asks which of the two to keep |
| P54 | ⋯, Download as Excel on the Summary sheet, in a class with one period, and in a past semester | On the Summary and with one period it doesn't ask which sheets. In a past semester ⋯ has Download as Excel too, and Import from a file only while a term can be changed |
| P55 | **(setup)** The class from P44, with Take attendance on in Class settings: import `frontend/src/test/files/college.xlsx` again | The preview has an Attendance part with the new dates and marks, and See all attendance lists who was late or absent. After Put in the class record and Save, the Absences column counts them, each student sees their own, and no grade changes |
| P56 | In your own copy of that file, type 2 in one mark's cell and 12/2 as text over another date, then import it | After the scores, it asks which day 12/2 is, then "What does 2 mean in this file?" once for the whole file, then about each mark that differs from the saved one. Each can be left out |
| P57 | Import the file into a class that doesn't take attendance | "This file has attendance, but this class doesn't take it. Turn it on in Class settings to import it." The scores still come in |

## R. Parent (`/parent…`)

Sign in as the demo parent: `parent@compugrade.edu`, `password123` (Liza Ang, linked to Ysa as
Mother). The end-to-end tests for this section are `frontend/e2e/parent.spec.js`.

| # | Do | Expect |
| --- | --- | --- |
| R1 | Log in | Lands on `/parent`, "Students". Ysa Ang's card: "BSIT-2A · your mother", First Semester 2026–2027: IT101 Computer Systems Servicing, 90%, "Grade so far", Passing; pressing it opens R6. "New scores" lists the official scores entered in the last 14 days, at most five, and isn't there without one. GE101 is Ysa's own subject and doesn't show. The sidebar lists Ysa Ang under Students |
| R2 | Link a student: each of "How do you want to link?", with empty fields | Link code: Relationship and Link code. Guardian details: Relationship, Student number, Your full name and Your email. Only these two ways. "Relationship is required." and the others' messages |
| R3 | Guardian details: Mother, 2026-0004, a name Ysa didn't enter, any email | "These details don't match a student's guardian details. Ask the student to check their Settings." |
| R4 | Guardian details: Mother, 2026-0004, Liza Ang, `parent@compugrade.edu` | "You're already linked to this student, or waiting for them to confirm." |
| R5 | Open Ysa Ang | `/parent/students/<id>`: the Semester picker (last academic year's and this one's), IT101 with "Prof. Maria Santos · BSIT-2A", 90%, "Grade so far", Passing, and View grades |
| R6 | View grades for IT101 | "IT101 Computer Systems Servicing", Prelim, Midterm and Finals; "Prelim grade" and "Grade so far" 90%, Passing; "From the scores posted so far. It can still change." Classwork · AT · 49%: AT 1 18 / 20; TLA 1 and Prelim Exam "No score yet". Ysa's own AT 2 and her self-reported scores don't show, and nothing can be typed |
| R7 | Choose Second Semester 2025–2026 | "No official subjects in Second Semester 2025–2026" |
| R8 | Open `/parent/students/999999` | "This student isn't available" ("The link may have been removed, or it isn't approved yet.") with Back to Students |
| R9 | Remove the link with Ysa Ang (confirm) | "Remove the link with Ysa Ang?", with Keep it and Remove link; then "No linked students yet", and Ysa's Settings no longer lists Liza |
| R10 | **(setup)** Link code, with a code a student made; then the guardian details | A wrong code: "This code isn't valid. Ask the student for a new one."; the right one: "Linked. You can now follow this student's official grades." Guardian details: "Request sent. The student will check it.", and Requests: "Student number" with what you typed, not the student's name, and "Waiting for the student to confirm" until the student's Allow. After a Decline: "Not approved", and another request says "This student didn't approve your request. Ask them for a link code."; a link code still links |
| R11 | Open another role's address, such as `/student/dashboard` | Back to `/parent` |
| R12 | **(setup)** Open a link a student made, signed out, then as the parent, then as a student | Signed out: Create Account with Parent chosen; after registering or logging in, "Link a student" has the code filled in and focus is in Relationship. As the parent: the same at once. The address no longer shows the code. As a student or professor: "This link is for a parent's account." |
| R13 | **(setup)** Where the site can send emails: Link code, with a code made with the weekly email, then one with grades only | The first adds "We'll email you once a week when there are new scores. You can turn this off in Settings." (not if you turned it off before); the second doesn't |
| R14 | **(setup)** The weekly email: with the email on for both sides and a new official score, run `php artisan app:email-parents` twice | One email, "New scores in CompUGrade", with no name, subject or grade; none the second time, nor for 7 days. A corrected score alone sends nothing |
| R15 | **(setup)** Open "Stop these emails" from that email, signed out | `/stop-emails`, without the key in the address: "Stop the weekly emails?" Nothing changes until Stop them; then "You won't get these emails any more. You can turn them on again in Settings.", and Settings shows the switch off. After a reload it asks for the email's link again |

## S. The end of a semester (professor and student)

Both sides of one class: `maria@faculty.edu` in one browser and `ysa@student.edu` in another, on
IT101. It changes the seed data, so reset it afterwards. A page loaded again within half a minute
may still show what it read before. The end-to-end test for this section is
`frontend/e2e/semesterEnd.spec.js`.

| # | Do | Expect |
| --- | --- | --- |
| S1 | Ysa: IT101, Prelim, type 55 in TLA 1. Then the ⋯ menu of TLA 1, Ask about this score, and send it with Details empty | "Tell your professor what to check.", and nothing is sent |
| S2 | Write the details, keep "Include my score (55/100)" on, add a photo and send | The dialog closes; TLA 1's row says "Your question: Sent". Its menu has See your question, and no second question can be sent. AT 2, Ysa's own task, and GE101's tasks have no menu |
| S3 | Add a file that isn't a photo or a PDF, or a photo the browser can't open | The file is refused in words, and the details and the other files stay |
| S4 | Maria: IT101, Final grades | The class and each of Prelim, Midterm and Finals say "Entering scores". Each term has its own button ("Release Prelim for review" and so on) and its missing scores (Midterm and Finals: "No official scores yet."). The question is marked "New" with Ysa's score and photo (it opens large) |
| S4a | **(setup)** A question about a Midterm task, then Class settings, Grading periods "One period for the whole course". Maria: Final grades | The question says "Midterm · &lt;task&gt;", not "Whole course" |
| S5 | Maria: Release Prelim for review before acknowledging | "Acknowledge 1 question from your students first." |
| S6 | Maria: Acknowledge, then Release Prelim for review with a date before today, then with one next week | "Choose today or a later date."; then Prelim is "Under review" with the date, and History has one line, "Prelim: Entering scores → Under review". The class still says "Entering scores". The dialog lists Prelim's missing scores as a warning |
| S7 | Ysa: IT101 | "Prelim grade, under review", 90%, "Check before &lt;date&gt;", with no target, gauges or expected grade, and only the Prelim tab says "Under review". Under the grade review and above the records, "Final grade so far" with each term's grade and status, and "It's final once every term is." "Your grade review": 79.5% with her own scores, "No official score" +10.5, "Official Prelim grade" 90%, and TLA 1 to check ("With your score, your Prelim grade would be …"), with See going to its row. The tasks are in "Official grade" and "Not in the official grade". The row says "Seen by your professor" |
| S8 | Ysa: IT101's sandbox, Prelim tab | "The sandbox is closed for Prelim", "Your official Prelim grade is 90%.", and Plan Midterm |
| S9 | Maria: give TLA 1 a score of 60 in the class record and save, Reply to the question, then Finalize Prelim | The reply shows as "Answered"; Prelim is "Finalized", with Reopen Prelim. The class still says "Entering scores". For what Prelim locks, see P33 and P34 |
| S10 | Ysa: IT101 | "Prelim grade" with a lock and 81% (AT 90%, TLA 60%), and "Final grade so far" 81% above the records; "Prelim is finalized, so it can't be changed."; nothing to type or add in Prelim; "Your grade review" folded; the reply in See your question |
| S11 | Liza (`parent@compugrade.edu`): IT101, Prelim | "Prelim grade" is marked "Finalized" (and "Under review" before that). The course's grade is "Grade so far" with no mark, here, on the Students page and in the list. No question, grade review, review date or reason shows |
| S12 | Maria: Reopen Prelim with no reason, then with one | "Give the reason. Your students see it."; then Prelim is "Under review" with no review date, with the reason in History and on Ysa's IT101, under the Prelim grade: "Your professor reopened these grades on &lt;date and time&gt;" |
| S12a | Maria: Finalize Prelim again, then release and finalize Midterm and Finals. Ysa: IT101 | Releasing a term with no official score warns "Midterm has no official scores, so it won't count in the final grade." (and the same for Finals). The last Finalize adds "Every term is then final, so the final grade is too." The class is "Finalized"; its settings show as values and every sheet of the record is read-only: "The grades of this class are finalized. Reopen them to make changes." Ysa: "Final grade" with a lock, and "The grades of this subject are finalized, so it can't be changed." |

### One term at a time (T-JM-210)

Start from the seed again. Release Prelim on Maria's Final grades tab for S13, and finalize it there
for S18.

| # | Do | Expect |
| --- | --- | --- |
| S13 | **(setup)** Release Prelim. Ysa: IT101 | The Prelim tab says "Under review"; "Prelim grade, under review" in place of the target and gauges. Midterm and Finals show their target, gauges and expected grade as before. On every tab, above the records, "Final grade so far", "From your professor's official scores.", each term's grade with Prelim's status, and "It's final once every term is." |
| S13a | **(setup)** As Maria, set the class's rule to count empty tasks as 0, with a task of hers that has no score for Ysa. Ysa: IT101, with Simple view off and then on | "Final grade so far" also says "Tasks with no score count as 0.", and its grade is the same in both. With a rule that skips empty tasks, or once every task has a score, the sentence is gone |
| S14 | Ysa: the Dashboard and My Subjects | Your next step: "Check your Prelim grade in IT101.", and Open IT101 opens Prelim. IT101's expected grade has Prelim's official grade and the other terms' expected ones, and its status follows it. The Prelim chart draws official scores only |
| S15 | Ysa: IT101's sandbox without `?term=`, then its Prelim tab | It opens on an open term. Prelim: "The sandbox is closed for Prelim", with "Your official Prelim grade is …%." and a button that plans an open term. Whole course, on an open term: Prelim is "… done" |
| S16 | Ysa, Simple view on: My Goal, IT101, then open its address with `?term=prelim` | It is listed and opens on an open term. Prelim: "Your teacher's Prelim grade is …." with "Plan &lt;term&gt;" |
| S17 | Ysa, Simple view on: IT101, Prelim; then Midterm, and Add my own task there | Prelim: "Your Prelim grade is ready to check". AT 1 is locked; her own scores on AT 2, TLA 1 and Prelim Exam can still be typed and saved, and don't change the Prelim grade. Midterm: the added task's score can be typed and saved. "Final grade so far" shows on both, above My scores |
| S18 | **(setup)** Finalize Prelim. Ysa: IT101, Prelim, with Simple view on and then off. Then Liza: IT101 | Ysa, in both views: "Prelim grade" with a lock, the tab says "Finalized", "Prelim is finalized, so it can't be changed." and the other terms stay open. In Simple view Prelim has no box and no "Save my score": its scores are locked. Liza: "Prelim grade" is marked "Finalized", the other terms' grades have no mark, and the course's is "Grade so far" with none |
| S19 | From the seed again, Maria: IT101, Class settings, Grading periods "One period for the whole course", Save grading, Change it. Then Release for review, and after checking, Finalize grades | No Prelim, Midterm or Finals name on Ysa's IT101 (its one period is "Whole course"): "Final grade, under review", then "Final grade" with a lock, with no course card. Its sandbox says "The sandbox is closed for this subject". Liza: "Whole course grade" has no mark; "Final grade" is marked "Under review", then "Finalized" |

## T. Simple view (student)

The same student, `ysa@student.edu`, on the seed data. The end-to-end test for this section is
`frontend/e2e/simpleView.spec.js`. Do T1 first, and T17 at the end. Try it at 375 wide too: one
column, big buttons, and nothing to scroll sideways.

| # | Do | Expect |
| --- | --- | --- |
| T1 | Settings › Display: turn Simple view on, then reload | Bigger text at once, and the menu becomes Home, My Subjects, My Goal, Settings, Help and Log out. Kept after the reload, with no flash of the Standard screens |
| T2 | Register a student with "Simple" chosen | Home opens in Simple view: "Your next step", "Add your first subject." |
| T3 | Home | "Hi, Ysa!", one next step with one button, and a card for IT101 (Teacher's grade 90%, "Doing well") and GE101 ("No scores yet"), each with Open |
| T4 | My Subjects: More on a card | Remove, with the same confirmation as in Standard (F2). With a past semester **(setup)**, "See older subjects" opens it; the demo student has none |
| T5 | Add a subject: press Find my class with nothing typed, then type `ZZZZ2222` | "Please enter your class code." / "This code isn't valid. Ask your teacher for a new one." |
| T6 | I don't have a code: press Add my subject with nothing filled in, then fill it in | A message at each empty box, and "Please choose a grading rule." on a first subject. Only template rules are listed. The subject then shows among the cards |
| T7 | Open IT101 with no `?term=` | The last term with a score (Prelim): the gauge at 90% with a marker at My goal, "Teacher's grade", then My scores |
| T8 | My scores: AT 1, then type 80 in TLA 1 and press Save my score | AT 1 is locked, "From your teacher". TLA 1: "Score saved!" once, and "Grade with my scores" shows when it differs from the teacher's grade. Kept after a reload |
| T9 | Type `abc`, or a score over the maximum | A message at the box, and nothing wrong is saved |
| T10 | Ask my teacher on AT 1 or TLA 1 | The same form, evidence and statuses as S1 to S3. AT 2, Ysa's own task, doesn't have it |
| T11 | More | Attendance, changed scores and Add my own task, which also takes your score, if you have it. A task added there shows in My scores, with that score. Save and add another keeps the form open |
| T12 | My Goal: choose IT101, then 85, then Another number | "What grade do you want?" offers 75, 80, 85 and 90. The answer is one sentence with the number needed, and each task still open shows its own number ("18 out of 20"). "Your goal is saved." |
| T13 | Turn Simple view off and open IT101 | The target is the goal chosen in T12. The sandbox's own target, draft scores and expected percentages are as they were |
| T14 | **(setup)** Type the score of S1 in TLA 1. As Maria, release Prelim (with a review date), Midterm and Finals. Open the subject from Home, then choose Prelim. Then Maria finalizes all three | Home: "Check your Finals grade in Computer Systems Servicing." (the latest term under review), and its button opens Finals: "Your Finals grade is ready to check". Prelim: "Your Prelim grade is ready to check" with the date and TLA 1 to check, and "Final grade so far". Once finalized: "Prelim grade" and "Final grade" with locks, and nothing to type. My Goal doesn't list the subject |
| T15 | Help | About six short questions instead of the full page |
| T16 | Sign out, then sign in as `maria@faculty.edu` in the same browser | The usual professor's screens and text size |
| T17 | As Ysa again: Settings › Display, turn Simple view off. Then open `/student/goal` | The Standard screens are back. `/student/goal` opens My Subjects |

## U. Help (`/help`, every role)

| # | Do | Expect |
| --- | --- | --- |
| U1 | Open Help from the sidebar as the student, the professor and the parent | Each sees its own three topics: Subjects and tasks, Grades and targets, Account settings / Classes and students, Scores and final grades, Account settings / Linking a student, Reading grades, Account settings |
| U2 | Choose a topic, then a question | The topic's questions show, and the question opens to its answer |
| U3 | Search "target" (student), "attendance" (professor) or "code" (parent), then "zzz" | Only matching questions. "zzz": "No matching questions", with Show all questions |
| U4 | Signed out, open `/help` | Sent to `/`; after logging in, lands on `/help` |

## V. Privacy Notice and consent (every role)

The seed accounts have agreed already. V3 and V4 need an account from before the notice
**(setup)**: in `php artisan tinker`, set its `privacy_accepted_at` to null. The parent's email is
only sent where the site can send emails (`RESEND_API_KEY`); with `MAIL_MAILER=log` as well, it
lands in `backend/storage/logs/laravel.log`.

| # | Do | Expect |
| --- | --- | --- |
| V1 | Signed out, choose Privacy Notice under the login form; open `/privacy` signed in too | The whole notice, for everyone, with a way back |
| V2 | Create Account: choose the notice in "I have read the Privacy Notice and agree to it." | It opens in a new tab. What was typed is still there |
| V3 | Log in with an account that hasn't agreed, and open any address | "Before you continue", with the notice in short and in full. A student is asked "How old are you?" too. Your account still offers Download, Delete and Log Out (not Delete for a professor) |
| V4 | There, tick the box and choose Continue | The address you asked for opens. It isn't asked again |
| V5 | Create a student account with **Under 18** and a parent's email | "Waiting for your parent or guardian", with that email, the date the link stops working and the date the account is deleted if they don't agree. No other screen opens. The email "A student needs your agreement" arrives and names nobody |
| V6 | Create Account with Under 18 and the student's own email as the parent's | "Use your parent's or guardian's own email, not yours." |
| V7 | Where the site can't send emails, choose Under 18 | "This site can't send emails, so it can't ask your parent or guardian." |
| V8 | Send again, then Use another email | "We sent a new link. The old one doesn't work any more.", then the new email in place of the old one |
| V9 | Open the emailed link in another browser | "A student needs your agreement" with the student's name. The address becomes `/consent`, without the key |
| V10 | Choose I agree with nothing filled in | A message under the name, the relationship and the box |
| V11 | Fill them in and choose I agree | "Thank you". The student's account opens by itself within half a minute, or on coming back to its tab |
| V12 | Open the same link again and take the agreement back (confirm) | "Your answer is saved". The student sees "Your parent or guardian didn't agree", with the date the account is deleted (30 days on), and can ask again. Asking keeps that date, and only an agreement cancels it |
| V13 | Choose I don't agree for an account that was never used | The new account is deleted at once |
| V14 | Open a used, old or made-up link, then reload the page of a link that works | "This link doesn't work any more. Ask the student to send a new one.", then "Open the link in our email again. This page needs it." |
| V15 | As a student whose parent agreed: Settings › Account › Privacy, I'm 18 now | They agree themselves, and the parent's link stops working |
