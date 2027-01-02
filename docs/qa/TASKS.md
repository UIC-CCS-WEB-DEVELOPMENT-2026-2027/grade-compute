# QA tasks

The QA task list (T-JM-46, T-JM-58; M18, changed by the owner on 2026-11-30). Testers get these
one at a time, in this order, on the QA task panel of the test site (T-JM-51). The tasks follow a
real term of about four weeks, day by day, so each one builds on the data the earlier ones made.
The format is in [`README.md`](README.md), and how to write a task in
[`WRITING_TASKS.md`](WRITING_TASKS.md); `qa:reset` and the panel read this file, so keep to them.
[`COVERAGE.md`](COVERAGE.md) maps every feature to the tasks that use it.

- **Goals** say what to reach, with which data, and never name a screen, button or menu.
- **Steps** are for a tester who is stuck. They say what to do, in order, never where to click.
- **Parts** split a task between the tester's accounts: each part says which one to continue
  with.
- **Roles** are the tester's own accounts, `<lastname>.<role>@qa.test`. Working with another
  tester is optional and never needed.
- **Starts from** is the checkpoint `qa:reset` restores for that task (`README.md`).
- **Opens: the next day** means the task waits until the day after the tester finished the one
  before it, in Manila time, as a real term would.
- **Expected result** is for the reviewer only. The panel never shows it.
- QA-77 to QA-82 use the Excel files in [`files/`](files/), and need Excel or Google Sheets on a
  computer. Their students are made up, except YOUR STUDENT, which the tester types over.
- A tester may skip any task. A task whose roles a tester doesn't test yet is passed over until
  those roles are added.
- QA-32, QA-33, QA-41 and QA-48 were removed with the administrator role (T-JM-117), and QA-42 with
  the notification switches (T-JM-192). Their numbers aren't used again.

## QA-1 · Create your student account

- Roles: student
- Starts from: start

### Goal

You can sign in to CompUGrade as a student with your QA student email (yourlastname.student@qa.test) and a password you chose. Use a made-up full name, not your real one. The made-up student is 18 or older.

### Steps

1. Open the test site.
2. Register a new account as a student who is 18 or older, with your QA student email, a made-up full name and a password of your own. Read what you're asked to agree to first.
3. Sign out, then sign in again with the same email and password.

### Expected result (reviewer only)

The account exists with role student and status active, and belongs to the tester (`qa:report` lists it). Signing in works; a wrong password says "The email or password is incorrect." The new account's section is "New Student". Registering also asks "How should your screens look?": the tasks are written for Standard, which is already chosen. Simple works too (QA-58 to QA-61 use it), and Settings' Display switches back. Registering asks for the email first. A qa.test email gets no code: asking for one goes straight on, with "✓ Confirmed", and leaving it for later counts as confirmed too. It also asks "How old are you?" ("Choose one." when it's left out) and for the box "I have read the Privacy Notice and agree to it." ("Read the Privacy Notice and tick this box to continue."); the notice opens in a new tab, so nothing typed is lost. A student who chose Under 18 waits for a parent's agreement instead (QA-71): with a qa.test account that needs a reset to `start`.

## QA-2 · Complete your student details

- Roles: student
- Starts from: signed-up

### Goal

Your student account shows these details: student number 2026-99999, program BS Information Technology, year level 2nd Year, and section BSIT-2A.

### Steps

1. Sign in as your student.
2. Find where your own account details are kept.
3. Enter the student number, program, year level and section exactly as the goal gives them, and save.
4. Leave and come back to check that they were kept.

### Expected result (reviewer only)

The profile has student number 2026-99999, program BS Information Technology, year level 2nd Year and section BSIT-2A, and the header's line under the name says "Student · BSIT-2A".

## QA-3 · Set up your own grading rule

- Roles: student
- Starts from: profile

### Goal

You have your own grading rule named "My Lecture Rule", for undergraduates at University of the Immaculate Conception, made of three parts: Quizzes 30%, Activities 30% and Exam 40%.

### Steps

1. Sign in as your student.
2. Find the grading rules and start a new one.
3. Name it My Lecture Rule, mark it as Undergraduate, and add the school University of the Immaculate Conception.
4. Make three criteria at the top level, Quizzes, Activities and Exam, and set their shares to 30%, 30% and 40%.
5. Save it, and check that it is listed with your rules.

### Expected result (reviewer only)

A rule "My Lecture Rule" owned by the student, tagged Undergraduate, school University of the Immaculate Conception, with three leaf criteria Quizzes 0.3, Activities 0.3 and Exam 0.4. It can be edited (it isn't a template).

## QA-4 · Add this term's subjects

- Roles: student
- Starts from: rule

### Goal

This semester you are taking two subjects, both in section BSIT-2A: QA201 Data Structures with Prof. Ana Lim, graded by My Lecture Rule; and QA202 Technical Writing with Prof. Ben Cruz, graded by the template rule "Standard IT Rule (70/30)".

### Steps

1. Sign in as your student.
2. Add a subject with code QA201, name Data Structures, professor Prof. Ana Lim, section BSIT-2A and your rule My Lecture Rule.
3. Add a second subject with code QA202, name Technical Writing, professor Prof. Ben Cruz, section BSIT-2A and the rule Standard IT Rule (70/30).
4. Check that both are listed for this semester.

### Expected result (reviewer only)

Two subjects in the current semester, each marked "Your own subject", with status "No grades yet". QA201 uses My Lecture Rule; QA202 uses the template Standard IT Rule (70/30). Their default target is 90.

## QA-5 · Your first quiz

- Roles: student
- Starts from: subjects
- Opens: the next day

### Goal

Today you took QA201's first quiz: Quiz 1, under Quizzes, out of 20, and you scored 18. It is recorded, and you know QA201's grade so far.

### Steps

1. Sign in as your student.
2. Open QA201 and its Prelim term.
3. Add the quiz under Quizzes with its maximum score, and enter your score.
4. Read QA201's grade so far.

### Expected result (reviewer only)

QA201 has one Prelim task, Quiz 1 (Quizzes, 18/20), self-reported. Its Prelim grade is 90: only Quizzes has a score, so the grade so far is the quizzes' 90%. The list of subjects shows QA201 at 90, Passing; QA202 still has no grades.

## QA-6 · Put a face to your account

- Roles: student
- Starts from: quiz-1

### Goal

Your student account has a profile photo and a short bio, "Second-year IT student. Coffee first.". Use any picture that isn't of a real person, such as a drawing or a landscape.

### Steps

1. Sign in as your student.
2. Find where your own account details are kept.
3. Choose a picture for your photo and save it.
4. Write the bio and save it.
5. Leave and come back to check that both were kept.

### Expected result (reviewer only)

The profile has a photo (a 256 by 256 JPEG made from the chosen picture's centred square) and the bio. Settings' profile shows the photo instead of the initials. A file that isn't a picture says "That image couldn't be read. Try another file."

## QA-7 · Lab day

- Roles: student
- Starts from: quiz-1
- Opens: the next day

### Goal

Today you had two graded pieces of work, and both are recorded. QA202: Workshop 1, under TLA, 9 out of 10. QA201: Quiz 2, under Quizzes, 16 out of 20. You know each subject's grade so far.

### Steps

1. Sign in as your student.
2. Open QA202's Prelim term, add Workshop 1 under TLA with its maximum score, and enter your score.
3. Open QA201's Prelim term, add Quiz 2 under Quizzes, and enter your score.
4. Read each subject's grade so far.

### Expected result (reviewer only)

QA201's Prelim grade is 85 (Quizzes 90% and 80%, averaged). QA202's Prelim grade is 90 (only TLA is scored). Both are self-reported.

## QA-8 · The syllabus's real weights

- Roles: student
- Starts from: lab-day

### Goal

QA201's syllabus came out, and its weights differ from your guess: Quizzes 25%, Activities 35% and Exam 40%. My Lecture Rule now has these weights, and you know which of your subjects the change affects.

### Steps

1. Sign in as your student.
2. Open My Lecture Rule and change the shares to 25%, 35% and 40%.
3. Before you save, read which subjects the change affects.
4. Save it, then check QA201's grade so far.

### Expected result (reviewer only)

My Lecture Rule's leaves are Quizzes 0.25, Activities 0.35 and Exam 0.4. Before saving, the impact warning lists QA201 (the only subject using it). QA201's Prelim grade stays 85, because only quizzes are scored so far and the grade is renormalised over the criteria that have scores.

## QA-9 · A rule for Art Appreciation

- Roles: student
- Starts from: rule-weights
- Opens: the next day

### Goal

You have a rule named "Art Rule", made from your own copy of the template "Standard IT Rule (70/30)": Classwork 60% (still split into AT 70% and TLA 30%) and Art Project 40% (what was the Exam), with Art Project split in two equal halves, Sketchbook and Final Piece.

### Steps

1. Sign in as your student.
2. Find the template Standard IT Rule (70/30) and make your own copy of it.
3. Rename the copy to Art Rule.
4. Rename the Exam criterion to Art Project, and set Classwork to 60% and Art Project to 40%.
5. Split Art Project into two criteria, Sketchbook and Final Piece, at 50% each.
6. Save it, and check that the template itself didn't change.

### Expected result (reviewer only)

A rule "Art Rule" owned by the student, copied from the template, with leaves AT 0.42, TLA 0.18, Sketchbook 0.2 and Final Piece 0.2. The template Standard IT Rule (70/30) still has AT 0.49, TLA 0.21 and Exam 0.3, and offers only duplication. Names longer than 30 characters or repeated in one level are refused.

## QA-10 · Compare your rules

- Roles: student
- Starts from: art-rule

### Goal

You know which of your three rules (My Lecture Rule, Art Rule and the template Standard IT Rule (70/30)) gives a single deepest criterion the biggest share of the grade, and how big that share is.

### Steps

1. Sign in as your student.
2. Look at all the rules you can use, side by side.
3. Look at each rule's breakdown as a pie and as a table, and its formula.
4. Find the biggest single share among the deepest criteria.

### Expected result (reviewer only)

The template's AT has the biggest share, 49%. My Lecture Rule's biggest is Exam at 40%; Art Rule's is AT at 42%. The way the rules list draws its cards (bar, pie or table) is remembered after leaving and coming back. Nothing is changed.

## QA-11 · The subject you forgot

- Roles: student
- Starts from: art-rule

### Goal

You remembered a third subject this semester: QA204 Art Appreciation with Prof. Carla Diaz, section BSIT-2A, graded by Art Rule. It is listed with your other subjects. You also made sure CompUGrade won't let you add QA201 a second time this semester.

### Steps

1. Sign in as your student.
2. Add the subject QA204 Art Appreciation, professor Prof. Carla Diaz, section BSIT-2A, with Art Rule.
3. Try to add QA201 again, with any name, and read what CompUGrade says.
4. Check that you now have three subjects this semester.

### Expected result (reviewer only)

QA204 is a student-made subject in the current semester, using Art Rule, marked "Your own subject", with status "No grades yet". Adding QA201 again is refused with "You already have a subject with that code this semester."

## QA-12 · A busy day

- Roles: student
- Starts from: art-subject
- Opens: the next day

### Goal

Today three pieces of work came back, and all are recorded. QA202: Essay 1, under AT, 40 out of 50. QA201: Activity 1, under Activities, 45 out of 50. QA204: Reading Quiz 1, under AT, 12 out of 25. You know each subject's grade so far.

### Steps

1. Sign in as your student.
2. For each subject, open its Prelim term, add the task under its criterion with its maximum score, and enter your score.
3. Read each subject's grade so far.

### Expected result (reviewer only)

QA201's Prelim grade is 87.92 (87.9 in the list of subjects: Quizzes 85%, Activities 90%, weighted 25/35). QA202's is 83 (AT 80%, TLA 90%, weighted 49/21). QA204's is 48 (only AT is scored), Below passing.

## QA-13 · What needs attention

- Roles: student
- Starts from: week-1-work

### Goal

You know which of your subjects are below the passing grade right now, which of them you added yourself rather than joined from a professor's class, and whether your professors have posted anything.

### Steps

1. Sign in as your student.
2. Look at the subjects that need your attention.
3. Find out which subjects are your own and which are a professor's class.
4. Look for news from your professors.

### Expected result (reviewer only)

Only QA204 needs attention (48, Below passing; the passing grade is 75). All three subjects are marked "Your own subject": none is a professor's class yet. Recent Updates says "No updates yet", on the Dashboard and in the bell at the top, which has no dot. Nothing is changed.

## QA-14 · Prelim exam week

- Roles: student
- Starts from: week-1-work
- Opens: the next day

### Goal

You took two Prelim exams, and both are recorded: QA201's Prelim Exam, under Exam, 76 out of 100, and QA202's Prelim Exam, under Exam, 70 out of 100. You know each subject's Prelim grade.

### Steps

1. Sign in as your student.
2. Open QA201's Prelim term, add the Prelim Exam under Exam with its maximum score, and enter your score.
3. Do the same for QA202.
4. Read each subject's Prelim grade.

### Expected result (reviewer only)

QA201's Prelim grade is 83.15 (83.2 in the list of subjects: Quizzes 85%, Activities 90%, Exam 76%, weighted 25/35/40). QA202's is 79.1 (AT 80%, TLA 90%, Exam 70%, weighted 49/21/30). QA204 stays at 48. A score above its maximum is refused with "Enter a score between 0 and <max>."

## QA-15 · A mistyped score

- Roles: student
- Starts from: prelims
- Opens: the next day

### Goal

Looking at your QA201 Quiz 2 paper again, you got 18 out of 20, not 16. Your record says 18, and you know QA201's corrected Prelim grade.

### Steps

1. Sign in as your student.
2. Open QA201's Prelim term and find Quiz 2.
3. Change your score to 18.
4. Read QA201's Prelim grade again.

### Expected result (reviewer only)

Quiz 2 is 18/20. QA201's Prelim grade is 84.4 (Quizzes 90%, Activities 90%, Exam 76%). The history keeps Quiz 2 in its first place, because a score's first time is kept when it changes.

## QA-16 · Join your professor's class

- Roles: student, professor
- Starts from: prelims-fixed

### Goal

Your professor account teaches QA203 Web Development, section BSIT-2A, this semester, graded by its own rule "Web Lab Rule" (Labs 60%, Exam 40%), with two Prelim tasks: Lab 1 under Labs, out of 50, and Prelim Exam under Exam, out of 100. Your student account joined that class with its code, and shows the official Prelim scores your professor gave it: Lab 1 42 and Prelim Exam 81.

### Parts

1. As your professor: register your professor account with your QA professor email, make the rule, then the class with it, then its two Prelim tasks, and find the class's code.
2. As your student: join the class with its code. It isn't one of the subjects you already added.
3. As your professor: enter and save your student's official scores for both tasks.
4. As your student: find those official scores and the class's Prelim grade.

### Steps

1. Register as a professor with your QA professor email, and sign in.
2. Make your own rule Web Lab Rule with Labs 60% and Exam 40%.
3. Make the class QA203 Web Development for section BSIT-2A, this semester, 3 units, with Web Lab Rule.
4. In the class's Prelim record, add its two tasks: Lab 1 under Labs with 50 items, and Prelim Exam under Exam with 100 items.
5. Find the class's code and give it to your student.
6. As your student, add the subject by joining with the code, after checking the class it opens. You don't track this class yourself yet, so say so when asked.
7. As your professor, enter your student's scores, 42 for Lab 1 and 81 for Prelim Exam, and save.
8. As your student, open QA203 and find those official scores and its Prelim grade.

### Expected result (reviewer only)

The professor account is active as soon as it registers, and opens on its own classes. New class lists only their own rules, so Web Lab Rule comes first. The class is a professor's class, verified, 3 units, with an 8-character code shown with Copy on its Students tab; the class list shows it with "1 student" once the student joins. Finding the class with the code (any case) shows QA203 Web Development, the professor's name, BSIT-2A, this semester and Web Lab Rule, and asks "Do you already track this class yourself?", because the student has subjects of their own (QA201, QA202 and QA204): "Yes, another one" or "No, just join". With "No, just join" the student joins with Join class, and their own subjects stay as they were. ("Yes, another one" would merge a subject into QA203; if the tester chose it, that subject is gone and the later tasks need a reset.) The record opens in full screen (no sidebar or class heading; a menu named "QA203 · BSIT-2A" opens the class's parts). Each criterion's group ends with a narrow + column, whose tooltip names the task it adds ("Add Labs 1", "Add Exam 1"); its Number of items cell is chosen, and the title is typed over in its heading. The tasks and the scores are saved together by the record's one Save ("Save <n> changes", then "Saved."), whether in one save or two; first scores aren't changes, so no cell gets the mark for changes. The student's QA203 shows this semester above its title; both scores are official and locked; the official Prelim grade is 82.8 (Labs 84%, Exam 81%), 83 on the gauge and 82.8 in the list of subjects, Passing. Recent Updates, on the Dashboard and in the bell, says "2 new scores in QA203: Lab 1 and Prelim Exam." (in two updates if the tester saved them on two days). Web Lab Rule says "Your professor's rule. Duplicate it to make your own version." to the student, who can't edit it. Registering asks for the email first. A qa.test email gets no code: asking for one goes straight on, with "✓ Confirmed", and leaving it for later counts as confirmed too. A professor isn't asked their age, only to agree to the Privacy Notice.

## QA-17 · A second section

- Roles: professor
- Starts from: professor-class

### Goal

Your department split QA203 Web Development: this semester you also teach section BSIT-2B, 3 units, graded by your Web Lab Rule. Its students shouldn't join yet, so nobody can join it with a code for now. Your BSIT-2A class stays as it is.

### Steps

1. Sign in as your professor.
2. Make the class QA203 Web Development for section BSIT-2B, this semester, 3 units, with Web Lab Rule.
3. Find its class code, then stop anyone from joining with it.
4. Check that you now have two classes this semester, and that BSIT-2A still has its code.

### Expected result (reviewer only)

A second professor's class: QA203 Web Development, BSIT-2B, current semester, 3 units, Web Lab Rule, verified, join code null, no students. The subject QA203 Web Development is reused (one subjects row). The professor's class list for the semester shows both, BSIT-2A with 1 student and BSIT-2B with 0. A section left empty says "Please enter the section."; 11 units say "Units must be a whole number from 1 to 10."

## QA-18 · Plan for the Midterm

- Roles: student
- Starts from: second-section
- Opens: the next day

### Goal

QA201's target grade for the Midterm is 88. You also know the percentage you need on the Midterm Exam to reach it, if you get 90% on the Midterm's quizzes and 90% on its activities.

### Steps

1. Sign in as your student.
2. Open QA201 and its Midterm term, and set the term's target grade to 88.
3. Try out what-if numbers for QA201's Midterm: expect 90% on quizzes and 90% on activities.
4. Read the percentage you would need on the exam.

### Expected result (reviewer only)

QA201's Midterm target is saved as 88 (Prelim and Finals keep 90). With 90% expected on Quizzes and Activities, the sandbox says 85% is needed on the Exam (25% × 90 + 35% × 90 + 40% × 85 = 88). The real scores don't change: the Prelim grade is still 84.4. Under the plan, Whole course is another question, about the final grade: it starts on 75, the passing grade, and says "You need an average of 70.3% in Midterm and Finals." Reading it changes nothing. A target outside 0 to 100 shows "Enter a target grade from 0 to 100." and goes back to the saved one.

## QA-19 · Midterm quizzes and activities

- Roles: student
- Starts from: midterm-plan
- Opens: the next day

### Goal

This week's Midterm work is recorded. QA201: Quiz 3 19/20 and Quiz 4 17/20 (Quizzes), Activity 2 46/50 (Activities). QA202: Essay 2 43/50 (AT) and Workshop 2 8/10 (TLA). You know each subject's Midterm grade so far.

### Steps

1. Sign in as your student.
2. Open QA201's Midterm term, add each task under its criterion with its maximum score, and enter your score.
3. Do the same for QA202.
4. Read each subject's Midterm grade so far.

### Expected result (reviewer only)

QA201's Midterm grade so far is 91.17 (Quizzes 90%, Activities 92%, weighted 25/35). QA202's is 84.2 (AT 86%, TLA 80%). The final grades so far are 87.78 (87.8 in the list) and 81.65 (81.7 in the list).

## QA-20 · A corrected official score

- Roles: student, professor
- Starts from: midterm-work

### Goal

Your professor corrected your Lab 1 score in QA203 BSIT-2A from 42 to 45, with the reason "Rechecked against the rubric", and both accounts can see the record of that change: the old score, the new one, who changed it, when, and why.

### Parts

1. As your professor: correct your student's Lab 1 score in QA203 to 45, with the reason, and check the record of the change.
2. As your student: find the record of the change and QA203's Prelim grade.

### Steps

1. As your professor, open QA203 BSIT-2A's Prelim record.
2. Change your student's Lab 1 score to 45, give the reason Rechecked against the rubric, and save.
3. Find the record of changes to that score.
4. As your student, open QA203 and find the record of changes to your official scores.
5. Check the old score, the new score, who made the change, when and the reason, and QA203's Prelim grade.

### Expected result (reviewer only)

The reason is typed in the status bar under the sheet, in a field that shows once a saved score is changed ("Reason (optional)"; its name is "Reason for changing saved scores (optional)", up to 200 characters), before saving ("Save 1 change", in the bar above the sheet); the save says "Saved." in the status bar. Lab 1's cell then has a small mark in its corner; with it chosen, the bar above the sheet (and the cell's right-click menu) offers "Changes (1)", which lists "Changes to Lab 1 for <student>", newest first: "42 → 45, by <professor> on <date and time>: Rechecked against the rubric". The student's QA203 shows one change under "Official score changes": Lab 1, 42 → 45, by the professor, with the Manila date and time and the reason. Lab 1 stays official and locked at 45; its first score time is kept, so the history keeps its order. QA203's official Prelim grade becomes 86.4 (Labs 90%, Exam 81%). Recent Updates says "Your score changed in QA203: Lab 1, from 42 to 45.", and opening it leads to Lab 1.

## QA-21 · Fix a section's details

- Roles: professor
- Starts from: score-corrected
- Opens: the next day

### Goal

The registrar says QA203 BSIT-2B is a 2-unit class, and its students may now join: it has a class code again. You also know whether CompUGrade lets you delete BSIT-2A while your student is in it.

### Steps

1. Sign in as your professor.
2. Open QA203 BSIT-2B and change its units to 2.
3. Make a new class code for it.
4. Try to delete QA203 BSIT-2A, and read what CompUGrade says.

### Expected result (reviewer only)

QA203 BSIT-2B has 2 units and a new 8-character join code without look-alike characters (no 0, O, 1, I or L). Deleting BSIT-2A is refused with "Remove the students first, then delete the class.", and the class keeps its student and scores. A class with no students could be deleted after its confirmation.

## QA-22 · The wrong section

- Roles: professor
- Starts from: section-fixed

### Goal

You know who is in QA203 BSIT-2A, their official Prelim grade, and whether any of them has a task with no official score. You also invited your student to BSIT-2B by email by mistake, and cancelled the invitation, so BSIT-2B still has no students.

### Steps

1. Sign in as your professor.
2. Open QA203 BSIT-2A and look at its students, their grades and their missing tasks.
3. Try to invite your student to BSIT-2A by their email, and read what CompUGrade says.
4. Open QA203 BSIT-2B, invite your student by their email, then cancel the invitation.

### Expected result (reviewer only)

BSIT-2A lists one student, the tester's, with an official Prelim grade of 86.4 (Labs 90%, Exam 81%), the final grade so far 86.4, and 0 missing tasks; the class's missing tasks say every student has an official score for every task. Inviting them to BSIT-2A says "No invitations sent." and lists the email as skipped, already in this class. In BSIT-2B it says "1 invitation sent." and the email is under "Invitations waiting" until Cancel takes it out; BSIT-2B ends with no students and no invitations, and the student's BSIT-2A enrolment and scores are untouched. An email no student uses gets the same answer as one that a student uses.

## QA-23 · Midterm scores from a spreadsheet

- Roles: professor
- Starts from: section-fixed
- Opens: the next day

### Goal

QA203 BSIT-2A has two Midterm tasks: Lab 2 under Labs with 50 items, and Midterm Exam under Exam with 100 items. Your student's official Midterm scores, 47 and 88, came from your own spreadsheet (Excel, Google Sheets, or a plain text file): each was copied from there and pasted into CompUGrade, not typed. You also know how many students passed the Midterm and the pass rate.

### Steps

1. Sign in as your professor and open QA203 BSIT-2A's Midterm record.
2. Add the task Lab 2 under Labs with 40 items, then correct its number of items to 50.
3. Add the task Midterm Exam under Exam with 100 items.
4. Copy each score from your spreadsheet and paste it into your student's cell for that task.
5. Save, then read who passed the Midterm and the final grade so far.

### Expected result (reviewer only)

Two professor's tasks in Midterm, each numbered 1 in its criterion: Lab 2 (labs, 50 items after the correction) and Midterm Exam (exam, max 100). The student's official scores are 47 and 88; their official Midterm grade is 91.6 (Labs 94%, Exam 88%) and the final grade so far 89 (the mean of 86.4 and 91.6). The Midterm's footer rows ("Official grades only.") show Passed 1, Failed 0 and Pass rate 100% under the Midterm grade, and the Summary's the same under the final grade. A pasted value that isn't a score, such as 51 for Lab 2, is marked in red, with "Enter a score between 0 and 50." in its tooltip and, while the cell is chosen, in the status bar under the sheet (never inside the cell, so the row keeps its height); nothing is saved until it is fixed. A block of several cells pasted from a spreadsheet fills the cells to the right and below, one value per task (the + columns don't count); values past the last task or student aren't pasted, and the status bar says how many ("<n> values weren't pasted: the block runs past the last task or the last student.").

## QA-24 · The whole class on one sheet

- Roles: professor
- Starts from: professor-midterm
- Opens: the next day

### Goal

QA203 BSIT-2A now has its whole class: 40 more students the school added, from Adrian Mercado to Vincent Rivera, each with official Prelim scores. Without changing any score, you know how many of the class's 41 students passed the Prelim and the pass rate, Juan Dela Cruz's Prelim grade and how it was worked out, and every student's Prelim, Midterm and final grade side by side. The number of items now shows below the task names, as some of your sheets have it.

### Steps

1. Sign in as your professor and open QA203 BSIT-2A's class record.
2. On the Prelim, find Juan Dela Cruz's scores, what each counts for, and his Prelim grade.
3. Find how many students passed and failed the Prelim, and the pass rate.
4. Put the number of items below the task names.
5. Find every student's Prelim, Midterm and final grade together.

### Expected result (reviewer only)

The owner ran qa:roster for this tester first (docs/qa/SETUP.md §8); without it the class has only the tester's student, and the tester skips the task. The Prelim sheet lists 41 students by name, the tester's among them, with Lab 1 (50 items) under Labs and Prelim Exam (100) under Exam, each criterion's tasks followed by a narrow + column. The record opens in full screen; its sheet tabs (Prelim, Midterm, Finals, Summary) are at the bottom, and only the sheet scrolls, with the names and the header rows kept in view. Juan Dela Cruz has Lab 1 25 and Prelim Exam 40: 50 and 40 in the computed columns, Labs 50, Exam 40, and a Prelim grade of 46 (50 × 60% + 40 × 40%). Kristine Mendoza and Jerome Valdez have no Lab 1 score and Marco Morales no Prelim Exam score: their grade counts only the other criterion. Under "Official grades only.", the Prelim grade's footer shows Passed 11, Failed 30, Pass rate 26.8% (the tester's student, 86.4, passes). With no course outcomes yet the footer says "No course outcomes yet. Mark criteria as course outcomes in Class settings." where the Attainment row would be. "Below the task names", under Number of items in the bar's ⋯ menu, moves the Number of items row under the task row, and the choice stays in that browser. Selecting cells shows their Count, Sum and Average in the status bar. The Summary sheet shows each student's Prelim, Midterm and Finals grades and Final grade: Juan 46, —, —, 46; the tester's student 86.4, 91.6, —, 89 (the made-up students have no Midterm scores); its footer: Prelim 11 passed, 30 failed, 26.8%; Midterm 1, 0, 100%; Finals "no grades yet"; Final grade 11, 30, 26.8%. Save stays "Save 0 changes", disabled: nothing changed.

## QA-25 · Second thoughts

- Roles: professor
- Starts from: professor-midterm

### Goal

You tried giving your student 55 for Lab 2, which has 50 items, and saw what CompUGrade says. Then you started a Midterm quiz, Quiz 1 under Labs with 20 items and scores for your student and Juan Dela Cruz, and changed your mind: nothing of it was saved, and QA203 BSIT-2A's Midterm is as it was.

### Steps

1. Sign in as your professor and open QA203 BSIT-2A's Midterm.
2. Type 55 as your student's Lab 2 score, and try to save.
3. Add a new task, Quiz 1 under Labs with 20 items, then 18 for your student and 15 for Juan Dela Cruz.
4. Throw away everything you typed, confirming when asked.

### Expected result (reviewer only)

55 is marked in red as soon as it is entered (Enter, Tab or moving away), with "Enter a score between 0 and 50." in its tooltip and, while chosen, in the status bar, and the Midterm's sheet tab shows 1 cell to fix; saving says "Fix the marked cells, then save again. Nothing was saved." and nothing is sent. While Quiz 1 is typed, the computed columns count it at once: Juan's Midterm grade becomes 75 (Labs 75, his only Midterm score), and the tester's student's Labs the mean of Lab 2 and Quiz 1 (the 55 counts as no score while it's refused, so Labs is Quiz 1's 90 alone). Save counts each change: the 55, Quiz 1 and its two scores ("Save 4 changes"). Discard changes asks "Discard 4 unsaved changes?"; after it, Lab 2 shows 47 again, Quiz 1's column is gone (the + column stays after Lab 2), and "Save 0 changes" is disabled. Nothing changed in the class.

## QA-26 · Faster with the keyboard

- Roles: professor
- Starts from: professor-midterm

### Goal

Without saving anything, you tried what makes QA203 BSIT-2A's record quicker to fill in on a computer: you added the next Labs task in one go and gave it 10 items, gave everyone 8 on it by filling one score down, took that back and put it back, copied five of those scores into your own spreadsheet, pasted Juan Dela Cruz's 6 by his name from your spreadsheet, and found the students with the lowest Midterm grade first. Then you threw it all away, so the class is as it was.

### Steps

1. Sign in as your professor and open QA203 BSIT-2A's Midterm, on a computer.
2. Add the next task under Labs in one go, and set its number of items to 10.
3. Type 8 as the first student's score for it, then fill it down to every student.
4. Undo the fill, then redo it.
5. Select the first five students' scores for the new task and copy them into your spreadsheet.
6. In your spreadsheet, write two rows: Dela Cruz, Juan with 6, and Someone Else with 7. Copy both rows and paste them onto any student's name in CompUGrade.
7. Hide the Labs columns, sort the students by their Midterm grade, then show the Labs columns again.
8. Throw away everything you typed, confirming when asked.

### Expected result (reviewer only)

The owner ran qa:roster for this tester (docs/qa/SETUP.md §8), so the class has 41 students. The + column after Lab 2 ("Add Lab 3" in its tooltip; Lab 2 is the group's last task) adds Lab 3 with Lab 2's 50 items already in its Number of items cell, which is chosen; typing 10 replaces it, and Enter then moves to the first student's score. A cell is chosen first and typed into second: typing replaces it, Enter, F2 or a double-click edits it, Esc goes back. Ctrl+D (or Fill down, in the bar's ⋯ menu, or dragging the small square at the first 8's corner down to the last student) fills the column with 8: Save reads "Save 42 changes" (the task and 41 scores). Ctrl+Z (or Undo) leaves only the first 8 ("Save 2 changes"), one step per entered cell or fill, never per key; Ctrl+Y or Ctrl+Shift+Z (or Redo) puts the fill back. Ctrl+C (or Copy) puts five lines of 8 on the clipboard, which paste into a spreadsheet as five rows. Pasting the two rows onto a name puts Juan Dela Cruz's 6 in Lab 2, because a row pasted by name fills from the term's first task, and says "Not pasted, no single student matches: Someone Else."; Save then reads "Save 43 changes". Hiding Labs (from its heading's menu) leaves one narrow column ("Show the Labs columns"), kept in that browser; a block pasted or filled across it is refused: "This block reaches the hidden Labs columns. Show them first, then paste again, so each value lands on its own task." Sorting the Midterm grade lowest first (its heading's menu) puts Juan first at 46 (Labs: the mean of Lab 2's 12% and Lab 3's 80%), shown in the warning colour with "Below passing" for screen readers, then the 39 others at 80, then the tester's student at 87.4 (Labs the mean of 94 and 80, 87; Exam 88); the rows then stay in that order while scores change, and highest first reverses it. Closing or reloading the tab before discarding asks first (the browser's own question). Discard changes asks "Discard 43 unsaved changes?" and puts every cell back; nothing was saved.

## QA-27 · Tidy up the Midterm

- Roles: professor
- Starts from: professor-midterm

### Goal

In QA203 BSIT-2A's Midterm you renamed Lab 2 to "Lab 2 · Forms" with the description "Work in pairs", and set the Midterm Exam to be deleted. You saw what each would change, took the deletion back and put it back, then threw everything away, so the Midterm is as it was.

### Steps

1. Sign in as your professor and open QA203 BSIT-2A's Midterm.
2. Change Lab 2's details: the name Lab 2 · Forms and the description Work in pairs.
3. Delete the Midterm Exam, confirming when asked, and look at your student's Midterm grade.
4. Undo the deletion, then redo it.
5. Throw away everything you changed, confirming when asked.

### Expected result (reviewer only)

Nothing is sent until Save. Edit details opens the task form (Task name, Description (optional), Maximum score); its Done puts the new name and description on the sheet as one unsaved change, and Lab 2's heading reads "Lab 2 · Forms". Delete task asks "Delete Midterm Exam?" ("Its 1 official scores in QA203 BSIT-2A will be deleted too when you save.", Keep it or Delete task); the task stays on the sheet, struck through, "(deleted when you save)" for screen readers and "deleted when you save" in the bar when one of its cells is chosen, its cells read only, and left out of the computed columns: the student's Midterm grade becomes 94 (Lab 2 alone, 47/50). Save reads "Save 2 changes". Ctrl+Z (or Undo) brings the Midterm Exam back ("Save 1 change", the grade 91.6 again); Ctrl+Y (or Redo) marks it again; its own menu also offers Restore task. Discard changes asks "Discard 2 unsaved changes?" and puts both back: Lab 2 keeps its name, the Midterm Exam its 88, and "Save 0 changes" is disabled. The student sees no change.

## QA-28 · The Midterm on your phone

- Roles: professor
- Starts from: professor-midterm

### Goal

On your phone, you looked at QA203 BSIT-2A's Midterm, changed your student's Midterm Exam score from 88 to 90 and saw what it did to their Midterm grade, then threw the change away, so the Midterm is as it was.

### Steps

1. On your phone, sign in as your professor and open QA203 BSIT-2A's Midterm.
2. Choose your student's Midterm Exam score, then change it to 90.
3. Read your student's Midterm grade.
4. Throw the change away, confirming when asked.

### Expected result (reviewer only)

The class record opens in full screen on the phone: no sidebar, app header, back link or class heading, a menu named "QA203" for the class's parts, and the sheet tabs at the bottom; nothing scrolls sideways but the sheet. A first tap on a cell chooses it without opening the keyboard; tapping it again (or the field in the bar) edits it in the bar at the top, whose second row reads "<student> · Midterm Exam · out of 100" (cut short when it doesn't fit); Done (or the keyboard's Enter) keeps 90 and moves down. The Midterm grade becomes 92.4 (Labs 94% × 60% + Exam 90% × 40%) at once, and the reason field shows on its own line under the sheet tabs because a saved score changed. Save shows its count, 1. Discard changes, in the bar's ⋯ menu on a phone, asks "Discard 1 unsaved change?" and puts 88 back (91.6). With the 40 made-up students (qa:roster), the sheet shows about 8 students at a time on a 667px-tall phone, 7 while the reason field shows.

## QA-29 · Course outcomes

- Roles: professor
- Starts from: professor-midterm
- Opens: the next day

### Goal

QA203 BSIT-2A is a college class with two course outcomes: CO1 is its Labs (passing mark 75, target 70% of students) and CO2 is its Exam (passing mark 85, target 60%). You know which outcomes the class attained in the Midterm and for the course so far. Your BSIT-2B section, which has no students yet, is graded in three terms, Term 1 to Term 3.

### Steps

1. Sign in as your professor and open QA203 BSIT-2A's class settings.
2. Set its school level to college, and make the two course outcomes with their passing marks and targets.
3. Read each course outcome's attainment for the Midterm, and for the course.
4. Open QA203 BSIT-2B's class settings and set its grading periods to Term 1 to Term 3.

### Expected result (reviewer only)

QA203 BSIT-2A has school level college and two outcomes: CO1 on labs (75, 70%) and CO2 on exam (85, 60%). Saving them asks first, because the class has official scores ("Change how this class is graded?"). The Midterm's footer rows, under the Labs and Exam columns: CO1 1 at or above, 0 below, 100%, Attained (Labs 94); CO2 1 at or above, 0 below, 100%, Attained (Exam 88); the made-up students have no Midterm scores, so they don't count. The Summary's, for the course: CO1 Attained (the mean of 90 and 94, 92); CO2 Not attained (the mean of 81 and 88, 84.5, below 85: 0%). With the 40 made-up students in the class ("The whole class on one sheet"), the course figures count their Prelim too: CO1 11 at or above, 28 below, 28.2%, Not attained; CO2 3 at or above, 37 below, 7.5%, Not attained. QA203 BSIT-2B's grading periods are Term 1 to Term 3, saved without the question (no official scores). The student doesn't see the report.

## QA-30 · Taking attendance

- Roles: student, professor
- Starts from: class-outcomes

### Goal

QA203 BSIT-2A takes attendance, with the usual counts: an absence counts 1 and a late 0.5, a student is asked to consult after 3 absences and dropped after 6. It has two Midterm sessions, yesterday and today, on the Midterm of its class record: your student was present yesterday and late today. Your student can see their own attendance and status.

### Parts

1. As your professor: turn attendance on for QA203 BSIT-2A, add the two sessions to its Midterm and mark your student, in one save.
2. As your student: find your attendance in QA203 and your status.

### Steps

1. As your professor, open QA203 BSIT-2A's class settings and turn attendance on, keeping the usual counts.
2. In the Midterm of its class record, add today's session, then another, changing its date to yesterday.
3. Type your student's marks, P for yesterday and L for today, and save everything at once.
4. As your student, open QA203 and find your attendance.

### Expected result (reviewer only)

QA203 BSIT-2A's attendance settings are absentWeight 1, lateWeight 0.5, consultAfter 3, dropAfter 6, and the class has no Attendance tab: "Take attendance" says the sessions are on each term's sheet of the class record. Two class_sessions on yesterday's and today's dates (Manila), term midterm; the student's marks present and late, saved with the record's one save (then "Saved."). The + column after the dates adds today's session ("Add today, <date>"), and then the next meeting's; the new date shows in its heading and is changed there (F2 or a double-click). A new date starts with every student present, so Save counts the two sessions and a mark per student each: "Save 4 changes" with only the tester's student, "Save 84 changes" with the 40 made-up students too. The Midterm sheet shows an Attendance block after the computed columns: a column per session headed by its date ("Dec 1"), the student's marks as 0 (in muted text) and 0.5, then Absences 0.5 and Status Active; the Prelim sheet has only its + date column. The Summary sheet shows 0.5 and Active for the whole course. With the 40 made-up students in the class, they start present on both dates: 0 absences, Active. Typing anything but P, L, A, 0, 0.5 or 1 in a mark says "Type P, L or A (or 0, 0.5 or 1)." and nothing is saved until it's fixed. The student's Subject Detail for QA203 shows "0.5 absences", Active, "You're within the class's allowed absences.", and both sessions with Present and Late. QA203's official grades don't change. A second session on the same date says "This class already has a session on that date."

## QA-31 · A rule for next term

- Roles: professor
- Starts from: attendance
- Opens: the next day

### Goal

You're planning a 50/50 version of Web Lab Rule for next term: Labs 50% and Exam 50%. Before changing anything, you found out which of your classes Web Lab Rule's change would affect and how many students each has, and you kept Web Lab Rule as it is: the 50/50 version is a new rule of yours named "Web Lab Rule (50/50)".

### Steps

1. Sign in as your professor and open your grading rules.
2. Open Web Lab Rule and change Labs to 50% and Exam to 50%.
3. Try to save it, and read which classes it would change.
4. Save it as a new rule instead, and name the new rule Web Lab Rule (50/50).
5. Check that Web Lab Rule still has Labs 60% and Exam 40%.

### Expected result (reviewer only)

Saving the change to Web Lab Rule asks "Update this rule for every class?" and lists QA203 Web Development (BSIT-2A) with 1 student (41 with the 40 made-up students) and QA203 Web Development (BSIT-2B) with 0 students. "Save as new rule" makes a rule owned by the professor, copied from Web Lab Rule, with Labs 0.5 and Exam 0.5, named "Web Lab Rule (50/50)" after the rename (or "Web Lab Rule (Copy)" first). Web Lab Rule keeps 0.6 and 0.4, and QA203's grades don't change. The rule pages are at the professor's own addresses, and the templates can only be duplicated.

## QA-34 · Art Appreciation follows the standard rule

- Roles: student
- Starts from: lab-rule-copy
- Opens: the next day

### Goal

Prof. Diaz says QA204 follows the school's standard rule after all. Art Rule is gone, and QA204 is now graded by the template Standard IT Rule (70/30).

### Steps

1. Sign in as your student.
2. Find Art Rule and remove it.
3. When asked what its subject should use next, choose Standard IT Rule (70/30).
4. Check QA204's rule and grade.

### Expected result (reviewer only)

Art Rule no longer exists. QA204 uses Standard IT Rule (70/30), and its Prelim grade is still 48 (only AT is scored).

## QA-35 · Drop a subject

- Roles: student
- Starts from: art-rule-gone

### Goal

You dropped QA204 Art Appreciation, so it is no longer one of your subjects. QA201 and QA202 stay as they were.

### Steps

1. Sign in as your student.
2. Remove QA204 from your subjects, confirming when asked.
3. Check your list of subjects and the subjects needing attention.

### Expected result (reviewer only)

QA204 is gone, with its class; it no longer appears among the subjects needing attention, which is now empty ("Nothing needs attention"). QA201 and QA202 keep all their scores.

## QA-36 · Midterm exams

- Roles: student
- Starts from: dropped
- Opens: the next day

### Goal

Your Midterm exams are recorded: QA201's Midterm Exam 84/100 and QA202's Midterm Exam 75/100, both under Exam. You know whether QA201 reached its Midterm target.

### Steps

1. Sign in as your student.
2. Open QA201's Midterm term, add the Midterm Exam under Exam with its maximum score, and enter your score.
3. Do the same for QA202.
4. Compare QA201's Midterm grade with its target.

### Expected result (reviewer only)

QA201's Midterm grade is 88.3 (Quizzes 90%, Activities 92%, Exam 84%), at or above the target of 88, so the target counts as reached; if the subject was open when the last score went in, the celebration shows. QA202's Midterm grade is 81.44. The final grades so far are 86.35 (QA201, 86.3 in the list) and 80.27 (QA202, 80.3 in the list), both Passing.

## QA-37 · Easier reading, on your phone

- Roles: student
- Starts from: midterms

### Goal

CompUGrade's text is set to be easier to read on every device you use, and on your phone you can read QA202's Midterm grade and move between your subjects.

### Steps

1. Sign in as your student.
2. Find the reading preferences and turn on easier reading.
3. Open CompUGrade on your phone, or make the browser window as narrow as a phone.
4. Go to QA202, read its Midterm grade, then go to QA201.

### Expected result (reviewer only)

The profile's display preferences have reading "easier": more space between letters, words and lines, and headings in the body font, on every screen, without a reload. Simple view, beside it, stays off (QA-58 turns it on). On a phone-sized window nothing scrolls sideways and the navigation opens as a phone menu. QA202's Midterm grade is 81.44 (81 on the gauge).

## QA-38 · Your parent's details

- Roles: student
- Starts from: midterms
- Opens: the next day

### Goal

Your student account keeps the details of your parent: Rosa Villanueva, Mother, with your QA parent email (yourlastname.parent@qa.test). These are made-up details for your own parent account.

### Steps

1. Sign in as your student.
2. Find where your parents and guardians are kept.
3. Add Rosa Villanueva as your Mother, with your QA parent email.
4. Check that the details were kept.

### Expected result (reviewer only)

One guardian detail: Rosa Villanueva, Mother, the tester's parent email in lowercase. An empty name says "Full name is required."; a wrong email says "Enter a valid email address."

## QA-39 · Let a parent follow your grades

- Roles: student, parent
- Starts from: guardian

### Goal

Your parent account, registered as Rosa Villanueva, is linked to your student account as Mother, because your student agreed to it. Your parent can see your grades, and gets no emails about them. Each of your accounts shows the link.

### Parts

1. As your parent: register as Rosa Villanueva with your QA parent email, and ask to be linked to your student as Mother.
2. As your student: allow the request if you're asked, and check who follows your grades.
3. As your parent: find your linked student.

### Steps

1. Register your parent account as Rosa Villanueva with your QA parent email.
2. As your parent, ask to be linked to your student as Mother. There are two ways: a link your student makes, which also has a QR code and a code to type, or the guardian details the student gave. Choose one, and get what it asks for from your student account.
3. If your student is asked to allow the request, allow it. When you're asked what your parent can get, choose the answer without emails.
4. Check the link as your student and as your parent.

### Expected result (reviewer only)

The parent chose one of two ways and was asked only for its fields besides Relationship: Link code; or Guardian details (Student number, Your full name and Your email). The student makes the link in Settings, Account, Parents and guardians ("Create a link"): it shows once, as a QR code, a link and a code. Opened signed out, it shows Create Account with Parent chosen; once the parent is signed in, Students opens with the code filled in and only Relationship left to type. The code links at once ("Linked. You can now follow this student's official grades.") and stops working. Guardian details say "Request sent. The student will check it."; the parent sees "Student number" with the number they typed and "Waiting for the student to confirm" until the student's Allow, which links them. Until then the student's Dashboard and My Subjects show the request too, with Review. Before the link is made, or before Allow, the student is asked "What can this parent get?", with nothing chosen: "Grades, and a weekly email when there are new scores" or "Grades only" ("Choose what this parent can get." without an answer). With "Grades only" the parent isn't told about any emails, and the student's Weekly email switch beside the parent is off. A wrong or used code says "This code isn't valid. Ask the student for a new one."; details that don't match the student's say "These details don't match a student's guardian details. Ask the student to check their Settings."; a second request says "You're already linked to this student, or waiting for them to confirm." In the end: one parent link, its method the way the parent chose, status approved, decided by the student. The student sees the parent as "Linked"; the parent sees the student, with the student's section, instead of "No linked students yet". The parent sees only official subjects: QA201 and QA202 are the student's own, so they don't appear to the parent. Registering asks for the email first. A qa.test email gets no code: asking for one goes straight on, with "✓ Confirmed", and leaving it for later counts as confirmed too. A parent isn't asked their age, only to agree to the Privacy Notice.

## QA-40 · Keep your account safe

- Roles: student
- Starts from: parent-link
- Opens: the next day

### Goal

Your student account has a new password of your choosing, and it is signed in only where you are now: every other place it was signed in is signed out.

### Steps

1. Sign in as your student in two different browsers, or in a normal and a private window.
2. In one of them, change your password.
3. Check the other one.
4. See where your account is signed in, and sign out anywhere else.

### Expected result (reviewer only)

The password change needs the current password ("The current password is incorrect." otherwise) and the password rules. Afterwards the other browser is signed out and returns to the sign-in page on its next action; the sessions list shows only the current one. The old password no longer works.

## QA-43 · Finals quizzes and activities

- Roles: student
- Starts from: parent-link
- Opens: the next day

### Goal

This week's Finals work is recorded. QA201: Quiz 5 16/20 (Quizzes) and Activity 3 40/50 (Activities). QA202: Essay 3 45/50 (AT) and Workshop 3 10/10 (TLA). You know each subject's Finals grade so far.

### Steps

1. Sign in as your student.
2. Open QA201's Finals term, add each task under its criterion with its maximum score, and enter your score.
3. Do the same for QA202.
4. Read each subject's Finals grade so far.

### Expected result (reviewer only)

QA201's Finals grade so far is 80 (Quizzes 80%, Activities 80%). QA202's is 93 (AT 90%, TLA 100%).

## QA-44 · What if

- Roles: student
- Starts from: finals-work

### Goal

Before QA201's Final Exam you know two things: whether a Finals grade of 90 is still possible with the scores you have, and what you would need on the exam if your Quiz 5 had been 20 out of 20. Your real Quiz 5 score stays 16.

### Steps

1. Sign in as your student.
2. Plan QA201's Finals with a target of 90, and read whether it can be reached.
3. Without changing your real scores, try a draft score of 20 for Quiz 5.
4. Read the percentage you would need on the exam, then check that your real Quiz 5 is still 16.

### Expected result (reviewer only)

With the real scores, 90 is out of reach even with 100% on the exam (25% × 80 + 35% × 80 + 40% × 100 = 88). With a draft Quiz 5 of 20, the sandbox needs 92.5% on the exam. The draft is saved only in the sandbox (`draftScores`); Subject Detail and the list still use 16, and QA201's Finals grade so far is still 80. Whole course, under the plan, starts on 75: "You need 52.3% in Finals." with the real scores, and "You've already reached 75%, whatever you score next." with the draft.

## QA-45 · Final exams

- Roles: student
- Starts from: drafts
- Opens: the next day

### Goal

Your Final Exams are recorded: QA201's Final Exam 78/100 and QA202's Final Exam 68/100, both under Exam. You know each subject's Finals grade.

### Steps

1. Sign in as your student.
2. Open QA201's Finals term, add the Final Exam under Exam with its maximum score, and enter your score.
3. Do the same for QA202.
4. Read each subject's Finals grade.

### Expected result (reviewer only)

QA201's Finals grade is 79.2 (Quizzes 80%, Activities 80%, Exam 78%). QA202's is 85.5 (AT 90%, TLA 100%, Exam 68%).

## QA-46 · Close the term

- Roles: student
- Starts from: finals

### Goal

You know each subject's final grade for the term and whether you passed it.

### Steps

1. Sign in as your student.
2. Look at this semester's subjects.
3. For each subject, read its final grade and its status.

### Expected result (reviewer only)

QA201's final grade is 83.97 (shown as 84 in the list of subjects), the mean of 84.4, 88.3 and 79.2. QA202's is 82.01 (shown as 82), the mean of 79.1, 81.44 and 85.5. Both are Passing (75 or more).

## QA-47 · Look back at your term

- Roles: student
- Starts from: finals
- Opens: the next day

### Goal

You know in which term QA201's grade was highest, in which terms it reached its target, and which of your two subjects ended the Finals higher. You can also open any one of QA201's Finals tasks straight from its grade history.

### Steps

1. Sign in as your student.
2. Find how QA201's grade changed over the term, and compare each term's grade with that term's target.
3. Compare your subjects' Finals grades over the term.
4. Open one of QA201's Finals tasks from its point in the history.

### Expected result (reviewer only)

QA201's history shows Prelim 84.4, Midterm 88.3 and Finals 79.2: the Midterm is highest. Only the Midterm reached its target (88); Prelim and Finals kept the default target of 90 and didn't reach it. On the all-subjects history for Finals, QA202 (85.5) ends above QA201 (79.2). Opening a point goes to that task, highlighted, on its subject's Finals term.

## QA-49 · What your parent sees

- Roles: professor, parent
- Starts from: finals

### Goal

Your parent account, linked to your student as Mother, sees the same official QA203 grades your professor account gave your student, term by term, and nothing your student entered themselves: no QA201 or QA202, no self-reported scores, no targets.

### Parts

1. As your professor: read your student's official Prelim and Midterm grades in QA203 BSIT-2A.
2. As your parent: find your student's official subjects and QA203's grades, term by term, and check that they match.

### Steps

1. Sign in as your professor and find your student's official grades in QA203 BSIT-2A.
2. Sign in as your parent and find your linked student.
3. Find QA203 among your student's subjects this semester, and open its grades.
4. Look at the Prelim, the Midterm and the Finals, and compare them with what your professor gave.

### Expected result (reviewer only)

The parent sees one card for the student (their section, "your mother") with this semester's official subjects: only QA203 Web Development, 89% (the mean of 86.4 and 91.6), "Grade so far", Passing. Under them, "New scores" lists the scores entered in the last 14 days, at most five; with older scores only, it doesn't show. QA201 and QA202 are the student's own subjects and don't appear. The student's subjects list says the same, with "Prof. <professor's name> · BSIT-2A". QA203's grades, read-only: Prelim grade 86.4% (Labs 90%: Lab 1 45 / 50; Exam 81%: Prelim Exam 81 / 100), Midterm grade 91.6% (Lab 2 47 / 50, Midterm Exam 88 / 100), Finals "—" with "No grades yet" and "No tasks yet." under Labs 60% and Exam 40%; "Grade so far" 89%, which "can still change". Nothing can be typed or changed, and no self-reported score, custom task, target or plan shows. The professor's roster shows the same 86.4 and 91.6.

## QA-50 · Keep a copy of your records

- Roles: student
- Starts from: finals

### Goal

You have a file on your computer with everything your student account holds in CompUGrade.

### Steps

1. Sign in as your student.
2. Find where your account's data can be downloaded, and download it.
3. Open the file and look for QA201 and My Lecture Rule in it.

### Expected result (reviewer only)

A JSON file of everything the account owns: the profile, the rules (My Lecture Rule), the enrolments with their tasks, scores and term plans, the guardian details. Its records keep their database column names. No password or other account's data is in it.

## QA-51 · Links that go nowhere

- Roles: student
- Starts from: finals

### Goal

A classmate sent you two links on the test site. You know what CompUGrade shows for each, and you can get back to your own subjects from both. The first is the test site's address followed by /student/subject/1, a subject that isn't yours. The second is the test site's address followed by /student/grades.

### Steps

1. Sign in as your student.
2. Open the first link and read what it says.
3. Find your way back to your subjects.
4. Open the second link, read what it says, and find your way back again.

### Expected result (reviewer only)

The first shows "This subject isn't available" ("It may have been removed, or it belongs to another account.") with "Back to My Subjects", and no data of another account. The second shows "This page doesn't exist" ("The link may be wrong, or the page has moved.") with "Go to the Dashboard".

## QA-52 · Try leaving with a spare account

- Roles: student
- Starts from: finals

### Goal

You made a spare student account with a made-up email that isn't one of your QA emails (for example yourlastname.spare@example.com), deleted it yourself, and checked that it can no longer sign in. Your QA student account is untouched.

### Steps

1. Sign out, and register a spare student account with a made-up email, without asking for a code: nobody can read that inbox.
2. As the spare account, delete the account, confirming with its password.
3. Try to sign in with the spare account again.
4. Sign in as your student and check that your subjects are still there.

### Expected result (reviewer only)

The spare account and everything it owned are deleted; signing in with it says "The email or password is incorrect." A wrong password when deleting says "The current password is incorrect." The tester's QA accounts and data are unchanged. The spare account never belonged to the tester, so it had no QA task panel. The spare account is asked to confirm its email, which nothing in this task needs.

## QA-53 · Your professor's last scores

- Roles: student, professor
- Starts from: finals
- Opens: the next day

### Goal

QA203 BSIT-2A has its two Finals tasks: Lab 3 under Labs with 50 items, and Final Exam under Exam with 100 items. Your student noted their own count of Lab 3, 43, before your professor gave the official scores: Lab 3 40 and Final Exam 84. Your student knows QA203's official Finals grade.

### Parts

1. As your professor: add the two Finals tasks to QA203 BSIT-2A, without scores yet.
2. As your student: note your own score of 43 for Lab 3 in QA203.
3. As your professor: enter and save your student's official scores for both tasks.
4. As your student: find both official scores and QA203's Finals grade.

### Steps

1. As your professor, open QA203 BSIT-2A's Finals record, add Lab 3 under Labs with 50 items and Final Exam under Exam with 100 items, and save.
2. As your student, open QA203's Finals and enter 43 for Lab 3 as your own score.
3. As your professor, enter 40 for Lab 3 and 84 for Final Exam, and save.
4. As your student, open QA203's Finals again and read both scores and the official Finals grade.

### Expected result (reviewer only)

Two professor's tasks in Finals, Lab 3 (labs, 50) and Final Exam (exam, 100), with the student's official 40 and 84. Lab 3's row says 40 / 50, "Locked · Official": the official score takes the place of the student's own 43, which is kept and not lost. The official Finals grade is 81.6 (Labs 80%, Exam 84%), and the official final grade 86.53 (the mean of 86.4, 91.6 and 81.6). Recent Updates says "2 new scores in QA203: Lab 3 and Final Exam." A reload within half a minute may still show the scores from before; it's the browser's copy, and the next one is right.

## QA-54 · That score looks wrong

- Roles: student, professor
- Starts from: professor-finals

### Goal

Your student asked your professor about Lab 3's score in QA203, with the details "My paper says 43 out of 50. Could you check it?", their own score of 43, and one photo as evidence. Your professor opened the photo and told your student the question was read, without answering it yet. Your student can see that it was. For the photo, write "Lab 3: 43 / 50" on a blank paper and take a picture of it, with no names or faces in it.

### Parts

1. As your student: ask your professor about Lab 3's score, with the details, your own score and the photo.
2. As your professor: find the question, look at its photo, and let your student know you have read it.
3. As your student: check where your question stands.

### Steps

1. As your student, open QA203's Finals and find how to ask about Lab 3's score.
2. Write the details, keep your own score included, add the photo and send it.
3. As your professor, open QA203 BSIT-2A and find what your student asked.
4. Open the photo and compare it with the score you gave.
5. Mark the question as read. Don't reply yet.
6. As your student, look at Lab 3 again and read what it says about your question.

### Expected result (reviewer only)

Every professor's task has a menu with "Ask about this score"; QA201's and QA202's tasks, the student's own subjects, have none. The question has "Include my score (43/50)" on to start with, and above the evidence, "Check that the photo shows only your own work. Cover other students' names or scores." A phone's photo of any size is made smaller before it is sent; a file the browser can't open says "This photo can't be opened. Save it as a JPG or PNG and try again." Lab 3's row then says "Your question: Sent". The professor's Final grades shows one question marked "New", with the student's name, "Finals · Lab 3", the details, the student's own score 43 / 50 and the photo, which opens large; Lab 3's cell in the class record is marked too. After Acknowledge it says "Acknowledged", and the student's row says "Your question: Seen by your professor". The student can't send a second question about Lab 3 until this one has a reply.

## QA-55 · Check your grade before it's final

- Roles: student, professor
- Starts from: score-question
- Opens: the next day

### Goal

Your professor made QA203's Prelim and Midterm grades final, and let the class check the Finals, with a date one week from today to check them by. Your student knows their final grade as it stands, which score to check, and what their Finals grade would be with their own score.

### Parts

1. As your professor: make QA203 BSIT-2A's Prelim and Midterm grades final, then put the Finals up for your students to check, until one week from today. Don't make the Finals final yet.
2. As your student: read your final grade in QA203, find the score that differs from yours, and what it changes.

### Steps

1. As your professor, open QA203 BSIT-2A and find where its grades stand.
2. For the Prelim, then the Midterm, let your students check the grades, then make them final.
3. Let your students check the Finals, with the date one week from today.
4. As your student, open QA203 and read its final grade, and the date to check the Finals by.
5. Find which score differs from the one you entered, and what your Finals grade would be with yours.
6. Try to plan a target for QA203.

### Expected result (reviewer only)

The Prelim and the Midterm go from "Entering scores" to "Under review" to "Finalized", and the Finals to "Under review" with its dates, with five lines in the history. Before a term is put up for checking, the professor reads that students will see their official grade for that term instead of their expected one, that their sandbox for it closes, and that there is no way back to entering scores. If qa:roster's 40 students are still in the class, the professor is also told which scores are missing, as a warning only (for the Finals, "40 students have no score for Lab 3."). If the tester skipped reading the question in QA-54, the Prelim and Midterm still move, but the Finals say "Acknowledge 1 question from your students first." and stay as they are. The student's QA203 shows "Finals grade, under review": 81.6%, with "Check before <the date>", and "Final grade, under review": 86.53%, Passing, with Prelim 86.4% "Finalized", Midterm 91.6% "Finalized" and Finals 81.6% "Under review"; no expected grade, target or gauges. "Your grade review", on the Finals, goes from 85.2% with the student's own scores to the official 81.6%: "Official score differs from yours" −3.6. Its one task to check is Lab 3, "You entered 43 / 50 · Official score 40 / 50", "With your score, your Finals grade would be 85.2%." The Finals tasks are in two groups, "Official grade" and "Not in the official grade" (the student's own 43 for Lab 3). Planning isn't possible: "The sandbox is closed for this subject". Recent Updates has each move of the grades, the newest first: "Your Finals grade in QA203 is ready to check.", then the Midterm and the Prelim, each "is final." above its own "is ready to check." They say only that, because no goal is saved for QA203; if the tester saved one while planning, the newest one that is final also gives the grade, and what the goal needs as long as the Finals aren't final. QA201 and QA202 are unchanged.

## QA-56 · Final grades

- Roles: student, professor
- Starts from: under-review
- Opens: the next day

### Goal

Your professor found that Lab 3 was counted wrong: your student's official score is now 43, with the reason "Counted again", and your professor answered the question with "You're right, it's 43. I corrected it." Then your professor made the Finals final too, the last term. Both accounts know that nothing in QA203 can be changed any more, and your student knows their final grade.

### Parts

1. As your professor: correct Lab 3 to 43 with the reason, answer your student's question, then make QA203 BSIT-2A's Finals grades final.
2. As your student: read the answer, the correction and your final grade, and try to change something in QA203.
3. As your professor: try to change a score in QA203 BSIT-2A.

### Steps

1. As your professor, open QA203 BSIT-2A's Finals record, change Lab 3 to 43, give the reason Counted again, and save.
2. Find your student's question and answer it.
3. Make the Finals grades final.
4. As your student, open QA203 and read your final grade and the answer to your question.
5. Look for what changed since the Finals were put up for checking.
6. Look for a way to add a task or a score of your own to QA203, and compare it with QA201, without changing QA201.
7. As your professor, try to change Lab 3 once more.

### Expected result (reviewer only)

Before the Finals are made final, the professor reads "Every term is then final, so the final grade is too." The Finals then say "Finalized", with the date and a sixth line in the history, and the class says "Finalized". The student's QA203 shows "Final grade" with a lock: 87.73%, Passing (Finals 85.2%: Labs 86%, Exam 84%), and "The grades of this subject are finalized, so it can't be changed." Lab 3's row says "Your question: Answered", and its menu opens the question with the reply. "Your grade review" is folded; opened, it says "Your official grade matches your own scores. Nothing to check." and lists, under "Changed since release (1)", Lab 3 from 40 to 43 with the reason. Recent Updates says "Your Finals grade in QA203 is final, and so is your final grade.", "Your professor answered your question about Lab 3 in QA203." and "Your score changed in QA203: Lab 3, from 40 to 43." There is nothing to type in or add in QA203, for the student or the professor: the class record opens to read and copy only, and typing there says "The grades of this class are finalized. Reopen them to make changes.", as the class's settings do. The professor can't change Web Lab Rule either ("A finalized class uses this rule. Duplicate it to make changes."). QA201, the student's own subject, can still be changed. If the parent is linked (QA-39), they see 87.7% as "Final grade", marked "Finalized".

## QA-57 · One more correction

- Roles: student, professor
- Starts from: finalized
- Opens: the next day

### Goal

After the grades were final, your professor found that the Final Exam's bonus item was left out: your student's official score is now 86, and the Finals are final again. Your student saw that the Finals weren't final for a while, and why, in your professor's words: "The Final Exam's bonus item was left out."

### Parts

1. As your professor: open QA203 BSIT-2A's Finals grades for changes again, with the reason.
2. As your student: find out what happened to your final grade in QA203, and why.
3. As your professor: correct the Final Exam to 86, then make the Finals final again.
4. As your student: read your final grade.

### Steps

1. As your professor, find where QA203 BSIT-2A's Finals grades stand and make them changeable again, with the reason in the goal.
2. As your student, open QA203 and read what it says about your grades.
3. As your professor, change your student's Final Exam to 86 and save, then make the Finals final again.
4. As your student, open QA203 again and read its final grade.

### Expected result (reviewer only)

Reopening without a reason says "Give the reason. Your students see it." Reopened, the Finals are "Under review" again, without a date to check by, and so is the class, while the Prelim and the Midterm stay "Finalized"; the history shows the reason. The student's QA203 says "Finals grade, under review" and "Your professor reopened these grades on <date and time>", with the reason, and "Final grade, under review", 87.73%; Recent Updates says "Your professor reopened the Finals grades in QA203." After the correction and making the Finals final again, the final grade is 88% (the mean of 86.4, 91.6 and 86; Finals: Labs 86%, Exam 86%), with the lock. The history then has eight lines, newest first, the first four for the Finals: Under review to Finalized, Finalized to Under review with the reason, Under review to Finalized, and Entering scores to Under review. The Midterm's and the Prelim's two lines each follow.

## QA-58 · Less at once

- Roles: student
- Starts from: finalized
- Opens: the next day

### Goal

Your student account shows CompUGrade in its simpler view, with bigger words and less to look at, and still does when you leave and come back. In that view, on your phone, you know QA201's and QA202's grades so far, and the one thing CompUGrade suggests you do next.

### Steps

1. Sign in as your student on your phone, or make the browser window as narrow as a phone.
2. Find where you choose how CompUGrade looks, and turn on the simpler view.
3. Leave CompUGrade and come back, and check that it still looks that way.
4. Read what it suggests you do next, and the grades of Data Structures (QA201) and Technical Writing (QA202).

### Expected result (reviewer only)

Settings' Display has "Simple view" ("Bigger text and simpler screens, one thing at a time."); turning it on changes the open screen at once, and a reload keeps it, without the usual screens showing first. The menu has only Home, My Subjects, My Goal, Settings, Help and Log out. Home says "Hi, <first name>!" and, under "Your next step", "You're doing well! See what you need for your goal." with "Plan my goal". Its cards show a subject's name, not its code: Data Structures "Grade with my scores: 84%" and Technical Writing "Grade with my scores: 82%", both "Doing well". With the professor role, Web Development's card says "Teacher's grade: 88%" (87.7% after a reset, or if QA-57 was skipped), and opening it shows "Final grade" with a lock and nothing to type. The grades are the usual view's, 83.97 and 82.01, to one decimal. Home has no Recent Updates card: the bell at the top has them, and they say "teacher" where the usual view says "professor". Nothing scrolls sideways on a phone.

## QA-59 · A short course

- Roles: student
- Starts from: finalized

### Goal

In the simpler view, you added a short course you're taking this semester: Basic First Aid, code QA205, with Ms. Dina Flores, section BSIT-2A, graded by the template rule "Standard IT Rule (70/30)". You have no class code for it. You also know what CompUGrade says about a class code that doesn't work, ZZZZ2222.

### Steps

1. Sign in as your student. If CompUGrade isn't in its simpler view, turn it on.
2. Start adding a subject, try the class code ZZZZ2222, and read what CompUGrade says.
3. Say that you have no code, and fill in the course's details as the goal gives them.
4. Add it, and check that it is listed with your subjects.

### Expected result (reviewer only)

The code is asked for first ("What is your class code?"). ZZZZ2222 says "This code isn't valid. Ask your teacher for a new one."; an empty code says "Please enter your class code." After "I don't have a code", the form asks for the subject's name, code, teacher, section (already filled with the student's own) and "How is it graded?", which lists only the template rules: neither My Lecture Rule nor the professor's Web Lab Rule. In the end QA205 Basic First Aid is a subject of the student's own in the current semester, on the template, with no tasks, and its card says "No scores yet". Adding QA201 again would say "You already have a subject with that code this semester."

## QA-60 · First scores in the short course

- Roles: student
- Starts from: short-course

### Goal

In the simpler view, Basic First Aid's first two Prelim scores are recorded: Worksheet 1, under AT, 15 out of 20, and Practice 1, under TLA, 9 out of 10. You also tried 25 for Worksheet 1 and saw what CompUGrade says, and you know the subject's grade with your scores.

### Steps

1. Sign in as your student. If CompUGrade isn't in its simpler view, turn it on.
2. Open Basic First Aid, and add Worksheet 1 as a task of your own with its kind and highest score.
3. Enter 25 as its score and read what CompUGrade says, then enter 15 and save it.
4. Add Practice 1 the same way, and save its score.
5. Read the subject's grade.

### Expected result (reviewer only)

The subject opens on its Prelim. The task form asks "What kind of task is it?", "What is it called?" and "What is the highest score?". 25 says "Enter a score between 0 and 20." at the box, and isn't saved. Each saved score says "Score saved!". QA205 has two Prelim tasks, both self-reported and marked "My own task": Worksheet 1 (AT, 15/20) and Practice 1 (TLA, 9/10). The grade with the student's scores is 79.5% (AT 75%, TLA 90%, weighted 49/21), "Doing well", with "My goal: 90%" beside it. The task has no way to ask a teacher about its score, because the subject is the student's own.

## QA-61 · A goal you can reach

- Roles: student
- Starts from: short-course-work
- Opens: the next day

### Goal

In the simpler view, you found out whether a Prelim grade of 90 is still possible in Basic First Aid, and the highest grade you can still get. Then you set your goal there to 80, and you know the score you need on the exam to reach it.

### Steps

1. Sign in as your student. If CompUGrade isn't in its simpler view, turn it on.
2. Plan a goal of 90 for Basic First Aid's Prelim, and read the answer.
3. Try 85, and compare the answer.
4. Set the goal to 80, and read the score you need.

### Expected result (reviewer only)

"Which subject?" lists Data Structures, Technical Writing and Basic First Aid, but not Web Development, whose grades are final. The goals offered are 75, 80, 85 and 90, or another number. For 90: "This goal is too far for this term." and "The highest you can get is 85." For 85: "You need 98 or more out of 100 on your next task." and "That's a big goal. You can try a smaller one too." For 80: "You need 82 or more out of 100 on your next task." and "You can do this!" (49% × 75 + 21% × 90 + 30% × 82 = 80.25; numbers needed are rounded up). Each answer adds "This counts 1 Exam you haven't added yet." and "Your goal is saved." The last goal chosen stays: QA205's Prelim target is 80, and the subject says "My goal: 80%". A number outside 0 to 100 says "Enter a target grade from 0 to 100."

## QA-62 · Back to the usual view

- Roles: student
- Starts from: short-course-goal

### Goal

You found, in CompUGrade's own answers, how to leave the simpler view, and did it. Your student account is back in the usual view, and nothing was lost on the way: Basic First Aid's Prelim target is the 80 you chose, and QA201's Finals plan still has your draft score of 20 for Quiz 5, while your real score is still 16.

### Steps

1. Sign in as your student. If CompUGrade isn't in its simpler view, turn it on.
2. Look through CompUGrade's answers to common questions, and find how to go back to the other view.
3. Do what the answer says.
4. Open QA205's Prelim and read its target grade.
5. Open QA201's Finals and read your score for Quiz 5, then open its plan and read the draft score.

### Expected result (reviewer only)

In Simple view, Help has six short questions; "How do I go back to the other screens?" says "Open Settings, choose Display and turn off Simple view. Your scores and your goals stay." Turning it off changes the screen at once: the usual sidebar, table and charts are back. QA205's Prelim target is 80, and its expected Prelim grade is 79.5 (80% on the gauge) with no official one. QA201's Finals sandbox still has the draft 20 for Quiz 5, so with the Final Exam recorded it says 84.2% (25% × 100 + 35% × 80 + 40% × 78) and "No task is left to plan." Subject Detail still has 16/20, and the Finals grade is still 79.2. A tester who skipped QA-44, or removed the draft since, sees 16 in both.

## QA-63 · Ask CompUGrade first

- Roles: student
- Starts from: short-course-goal

### Goal

Without asking anyone, you found CompUGrade's own answers to three questions: whether the scores you try out while planning change your grades, how to sign out on another device, and what to do when a score from your professor looks wrong. You also know what CompUGrade says when no answer has the word you look for, such as zzz.

### Steps

1. Sign in as your student, in the usual view.
2. Find where CompUGrade answers common questions.
3. Find the first answer by looking through the subject it belongs to, and the other two by searching for a word.
4. Search for zzz and read what it says, then bring all the questions back.

### Expected result (reviewer only)

Help, in the sidebar, opens a page with a search and three topics: "Subjects and tasks", "Grades and targets" and "Account settings". The answers: "No. Draft scores stay in the Target Grade Sandbox. Your official and expected grades don't use them."; "Open Settings, then Security, and choose Login Activity. You can sign out one device, or all the others at once."; and, for the score that looks wrong, the More menu beside the professor's task, then "Ask about this score". A search looks in the questions and the answers, in any case, and says how many it found. A topic that is still chosen narrows the search too. zzz says "No matching questions", with "Show all questions". Nothing is changed.

## QA-64 · Answers for your professor and your parent

- Roles: professor, parent
- Starts from: short-course-goal

### Goal

Your professor and parent accounts each found an answer written for them, without asking anyone. Your professor knows what to do when a score is wrong after the grades were finalized. Your parent knows why a subject may have no grade yet, and which grades a parent can see.

### Parts

1. As your professor: find what to do about a wrong score after finalizing the grades.
2. As your parent: find why there may be no grade yet, and which grades you can see.

### Steps

1. Sign in as your professor and find where CompUGrade answers common questions.
2. Look for the question about finalized grades and a wrong score, and read its answer.
3. Sign in as your parent and find the same place.
4. Look for the questions about a grade that isn't there yet and about which grades you can see, and read their answers.

### Expected result (reviewer only)

Each role has its own topics and questions. The professor's are "Classes and students", "Scores and final grades" and "Account settings"; the answer is to choose Reopen for that term on the Final grades tab ("Reopen Prelim", for example), give a reason, which the students see, correct the score in the class record, then finalize again (what QA-57 did). The parent's are "Linking a student", "Reading grades" and "Account settings"; the answers: "The professor hasn't entered a score in that subject yet. A subject shows only once the student has joined the professor's class." and "Official grades only: scores that professors entered. Scores the student typed, their own tasks and their targets stay private." Neither sees the student's questions, and neither has Simple view in their settings. Nothing is changed.

## QA-65 · Your other accounts on your phone

- Roles: professor, parent
- Starts from: short-course-goal

### Goal

On your phone, without changing anything, your professor account found how many students QA203 BSIT-2A has and where its final grades stand, and your parent account found your student's final grade in QA203 and their score in the Final Exam. On the way you looked for anything cut off, overlapping or hard to read, to say in your feedback on this task.

### Parts

1. As your professor: on your phone, find your class's number of students and where its final grades stand.
2. As your parent: on your phone, find your student's final grade in QA203 and their Final Exam score.

### Steps

1. On your phone, sign in as your professor and find QA203 BSIT-2A among your classes.
2. Read how many students it has, then find where its final grades stand.
3. Sign in as your parent and find your student.
4. Open QA203's grades and read the final grade, then the Final Exam's score in the Finals.
5. If anything is cut off, overlaps or is hard to read, write where it is and what is wrong when you finish this task.

### Expected result (reviewer only)

On a phone, both open the navigation as a phone menu, and nothing scrolls sideways except the class record's sheet. The professor's BSIT-2A has 1 student, or 41 with the 40 made-up students (qa:roster), and its final grades are "Finalized". The parent sees QA203's "Final grade" at 88%, marked "Finalized", with the Final Exam at 86 / 100 in the Finals (87.7% in the list, 87.73% opened, and 84 / 100 after a reset, or if QA-57 was skipped). Text is 14px or larger except small labels, and what can be pressed is at least 44px tall. Nothing is changed.

## QA-66 · A simple start

- Roles: student
- Starts from: short-course-goal

### Goal

You made a spare student account that starts in the simpler view from its first moment, with a made-up email that isn't one of your QA emails (for example yourlastname.simple@example.com) and a made-up name. You know what CompUGrade suggests a new student does first. Then you deleted the spare account, and your QA student account is untouched.

### Steps

1. Sign out, and register a spare student account with a made-up email, choosing the simpler view as you do. Don't ask for a code: nobody can read that inbox.
2. Read what CompUGrade suggests you do first.
3. Delete the spare account, confirming with its password.
4. Sign in as your student and check that your subjects are still there.

### Expected result (reviewer only)

Registering as a student asks "How should your screens look?", with Standard chosen and Simple beside it, and "You can change this anytime in Settings."; registering as a professor or a parent doesn't ask. With Simple, the first screen is already Simple view's Home: "Hi, <first name>!", "Your next step" and "Add your first subject." with "Add a subject". Settings works the same in Simple view, so the account is deleted as in QA-52, and signing in with it says "The email or password is incorrect." The tester's own student account keeps its own view, the usual one after QA-62. The spare account never belonged to the tester, so it had no QA task panel. The spare account is asked to confirm its email, which nothing in this task needs.

## QA-67 · Prove it's your email

- Roles: student
- Starts from: short-course-goal
- Opens: the next day

### Goal

You made a spare student account with an email of your own that you can open, and proved it's yours while registering. Use a made-up name. If it's a Gmail address, add +qa67 before the @ (for example yourname+qa67@gmail.com), so it stays apart from your other accounts. On the way you know what CompUGrade says about a wrong code. Then you deleted the spare account.

### Steps

1. Sign out, and start registering a spare student account with your own email.
2. Have the code sent, and find the email. Look in your spam folder too.
3. Enter a wrong code once, and read what it says.
4. Enter the right code, then finish the account with a made-up name.
5. As the spare account, try to join a class with the code AAAA2222, and read what it says.
6. Delete the spare account, confirming with its password.

### Expected result (reviewer only)

The email comes from CompUGrade with the subject "Your CompUGrade code". It has a 6-digit code and says nothing about an account. The wrong code says "This code isn't right. Check it and try again." and the right one still works after it. The rest of the form shows the email with "✓ Confirmed", and it can't be changed there. The new account isn't asked to confirm anything, and joining with AAAA2222 says "This code isn't valid. Ask your professor for a new one.", so joining is open. The spare account is deleted. It never belonged to the tester, so it had no QA task panel.

## QA-68 · Confirm it later

- Roles: student
- Starts from: short-course-goal

### Goal

You made a spare student account with an email of your own, this time leaving the proof for later (with Gmail, add +qa68 before the @). You know what a student can and can't do until then: the spare account has a subject of its own, QA301 Spare Subject, but joining a class had to wait. Then you confirmed the email, joining opened, and you deleted the spare account.

### Steps

1. Sign out, and register a spare student account with your own email and a made-up name, without asking for a code.
2. Add your own subject QA301 Spare Subject, with any professor, section and rule.
3. Try to join a class with a code, and read what it says.
4. Confirm your email from there.
5. Try to join a class with the code AAAA2222.
6. Delete the spare account, confirming with its password.

### Expected result (reviewer only)

Registering says "Joining classes and linking with other people wait until you confirm it." The first thing above the student's subjects is "Confirm your email" ("You need it to join a class, see class invitations and link a parent. Your own subjects and grades work without it."). QA301 is added as usual. Where a class code would go, the same notice shows instead. After the code, it says "Your email is confirmed.", the class code can be typed without reloading, and AAAA2222 says "This code isn't valid. Ask your professor for a new one." The notice is gone everywhere. The spare account and QA301 are deleted.

## QA-69 · A typo in your email

- Roles: student
- Starts from: short-course-goal

### Goal

You made a spare student account with a mistyped email (yourlastname.typo@example.com), without asking for a code, then corrected it to an email of your own (with Gmail, add +qa69 before the @). You know which of the two signs in before and after you confirm it. Then you deleted the spare account.

### Steps

1. Sign out, and register a spare student account with the mistyped email and a made-up name. Don't ask for a code: nobody can read that inbox.
2. Say that the email is wrong, and correct it to your own. Try it with a wrong password once.
3. Before you enter the code, find which email your account details show.
4. Enter the code from your inbox.
5. Sign out, and try to sign in with the mistyped email, then with your own.
6. Delete the spare account, confirming with its password.

### Expected result (reviewer only)

A wrong password says "The current password is incorrect." and sends nothing. Until the code is entered, the account details still show yourlastname.typo@example.com. After it, "Your email is confirmed." shows, and the details show the tester's own email without reloading. Signing in with the mistyped one says "The email or password is incorrect."; their own email and the same password work. If the tester left the notice to look at the details, they may have to ask for another code. The spare account is deleted.

## QA-70 · New professors and parents confirm too

- Roles: professor, parent
- Starts from: short-course-goal

### Goal

You know what a new professor and a new parent have to wait with until they confirm their email. You made one spare account for each, with made-up emails (yourlastname.newprof@example.com and yourlastname.newparent@example.com) and made-up names, and never asked for a code. Your QA professor and parent accounts aren't asked to confirm anything.

### Parts

1. As your professor: check that your professor account isn't asked to confirm its email. Then sign out, register the spare professor, and try to make a class.
2. As your parent: check that your parent account isn't asked to confirm its email. Then sign out, register the spare parent, and try to link a student. Delete the spare parent when you're done.

### Steps

1. Sign in as your professor, look around your classes, then sign out.
2. Register the spare professor without asking for a code, and try to make a class. Read what it says.
3. Sign out, sign in as your parent, look at your linked student, then sign out.
4. Register the spare parent without asking for a code, and try to link a student. Read what it says.
5. Delete the spare parent, confirming with its password. A professor's account can't be deleted, so leave the spare professor.

### Expected result (reviewer only)

Neither QA account shows "Confirm your email": every qa.test email counts as confirmed. The spare professor sees it above their classes and in place of the new class's form: "You need it to create a class, invite students, make a new class code and use your school's professor code." If the test site has a professor code, registering says "Have a professor code from your school? Confirm your email, then add the code in Settings." The spare parent sees "You need it to link a student." in place of the form. No code was asked for, so no email went to example.com. The spare professor stays, with made-up data only; deleting isn't offered to professors.

## QA-71 · A student under 18

- Roles: student
- Starts from: short-course-goal

### Goal

You know how a student under 18 gets into CompUGrade, and what their parent is asked. You made a spare student account for someone under 18, with a made-up name and email (yourlastname.minor@example.com), and gave an email of your own as the parent's (with Gmail, add +qa71 before the @). As the parent, you agreed as Elena Villanueva, the Mother, and later took it back. Then you deleted the spare account.

### Steps

1. Sign out, and register the spare student account as someone under 18, with your own email as the parent's.
2. Read what the student can do while they wait.
3. Find the email the parent got. Look in your spam folder too. Open what it links to in another browser, or in a private window.
4. Read what the parent is asked, then agree as Elena Villanueva, the student's Mother.
5. Go back to the student, and check that their account is open. Find where it says that a parent agreed for them.
6. As the parent, open the email's link again, and take your agreement back.
7. As the student, read what happens to the account now.
8. Delete the spare account, confirming with its password.

### Expected result (reviewer only)

After "Under 18" the form asks for the parent's or guardian's email instead of the box. The account is made, but every address shows "Waiting for your parent or guardian", with the email it went to, the date the link stops working (14 days on), Send again and Use another email; downloading the data, deleting the account and logging out still work. The email's subject is "A student needs your agreement"; it names no student. Its link opens "A student needs your agreement" with the student's name, the notice in short and in full, and asks for a full name, a relationship and a box. After "I agree" it says "Thank you", and the student's account opens by itself within half a minute, or as soon as the tester comes back to it. Settings' Account says under Privacy "Your parent or guardian agreed to the Privacy Notice for you.", with "I'm 18 now" for later; it doesn't repeat the parent's name. The same link then says "Your agreement" and can take it back. After that the student sees "Your parent or guardian didn't agree", with the date the account is deleted, 30 days on, and can ask again. Deleting works from there with the password. The spare account never belonged to the tester, so it had no QA task panel. If the account was refused before anyone agreed, it is deleted at once and signing in says "The email or password is incorrect."

## QA-72 · An email when there are new scores

- Roles: student, parent
- Starts from: short-course-goal

### Goal

Your parent gets at most one email a week when you have new official scores, because your student agreed to it. Your parent knows how to stop these emails and get them back. In the end they are on for both of you.

### Parts

1. As your parent: find out whether you get an email when your student has new scores, and why.
2. As your student: let your parent get the weekly email.
3. As your parent: check that it is on now, stop the emails, then turn them on again.

### Steps

1. As your parent, find where you choose which emails you get. Read what it says about your student.
2. As your student, find who follows your grades, and let your parent get the weekly email.
3. As your parent, look at the same place again. What changed?
4. As your parent, turn the emails off, leave and come back to check that this was kept, then turn them on again.

### Expected result (reviewer only)

The parent's Settings has Notifications, with one switch, "Weekly email about new scores", which is on from the start; under it, "<the student's name> hasn't agreed to this email. Students turn it on in their own Settings, under Parents and guardians." The student's Settings, Account, Parents and guardians has a Weekly email switch beside the linked parent; it saves at once. After that the parent's line about the student is gone. The parent's switch saves at once, says Off, is still off after leaving, and is on again in the end. The student and a professor have no Notifications in Settings. The emails themselves never reach a qa.test address. A reviewer with the test inbox (`docs/qa/SETUP.md`) can find one there, at most one every 7 days and only after a new official score: "New scores in CompUGrade", with no name, subject or grade, "See the scores" and "Stop these emails", which asks "Stop the weekly emails?" without signing in.

## QA-73 · News from a new class

- Roles: student, professor
- Starts from: short-course-goal
- Opens: the next day

### Goal

Your professor account teaches one more class this semester, QA206 Mobile Development, section BSIT-2A, 3 units, graded by Web Lab Rule. Your student joined it with its code. Your professor then gave your student the first score: Lab 1, under Labs in the Prelim, 45 out of 50. Your student found out about it from the news CompUGrade showed, without looking through the subjects.

### Parts

1. As your professor: make the class with Web Lab Rule, and find its code.
2. As your student: join the class with its code. It isn't one of the subjects you already added.
3. As your professor: add Lab 1 to the Prelim and save your student's score.
4. As your student: find out what is new, then go from the news straight to the score.

### Steps

1. As your professor, make the class QA206 Mobile Development for section BSIT-2A, this semester, 3 units, with Web Lab Rule.
2. Find the class's code and give it to your student.
3. As your student, join the class with the code. You don't track it yourself yet, so say so when asked.
4. As your professor, add Lab 1 under Labs with 50 items to the class's Prelim, enter 45 for your student, and save.
5. As your student, look for a sign that something is new, and read the newest news. If it isn't there yet, wait half a minute and load CompUGrade again.
6. Open the news, and check that it brings you to the score.
7. Look for the same sign again. What changed?

### Expected result (reviewer only)

The bell at the top of every screen has a dot, and its name says how many updates are new. Opened, its first line is "New score in QA206: Lab 1, 45 out of 50.", with older news of QA203 from the last 14 days under it. The dot is gone once the list was opened, also on the student's other devices. The Dashboard's Recent Updates shows the newest five, this one first. Opening the update leads to QA206's Prelim, at Lab 1, which is marked and says 45 / 50, official and locked. The official Prelim grade so far is 90. The professor has no bell.

## QA-74 · A target that keeps up

- Roles: student, professor
- Starts from: news-class
- Opens: the next day

### Goal

Your student wants a final grade of 85 for the whole course in QA206, and uses what that needs as the Midterm's target. Then your professor gave the Prelim Exam, under Exam with 100 items, a score of 70 and made the Prelim grade final. Your student knows from the news what the final Prelim grade is, what the goal needs now, and what happened to the Midterm's target.

### Parts

1. As your student: plan a final grade of 85 for the whole course in QA206, and use what it needs as the Midterm's target.
2. As your professor: add the Prelim Exam with your student's score of 70, then make QA206's Prelim grade final. Leave the Midterm and the Finals open.
3. As your student: read the news about the Prelim, and check the Midterm's target.

### Steps

1. As your student, open QA206 and its Midterm, and find where you plan for a target grade.
2. Say that you want 85 for the whole course, and read what each term needs.
3. Use that grade as the Midterm's target, and read what it says about that target from now on.
4. As your professor, add Prelim Exam under Exam with 100 items to QA206's Prelim, enter 70 for your student, and save.
5. Let your students check the Prelim grades, then make them final.
6. As your student, read the newest news. If it isn't there yet, wait half a minute and load CompUGrade again.
7. Open QA206's Midterm plan again and read its target.

### Expected result (reviewer only)

Whole course starts on 75, the rule's passing grade. With 85 it says "You need an average of 85% in Prelim, Midterm, and Finals." Before the target is used: "Sets your Midterm target to 85%, to reach your goal of 85% for the course. It changes by itself when a term's grade becomes final, and we'll tell you." After: "Your Midterm target is 85%. It changes by itself to fit your goal of 85%." The final Prelim grade is 82% (Labs 90%, Exam 70%). The bell's first line is "Your Prelim grade in QA206 is final: 82%. To reach 85%, you now need an average of 86.5% in Midterm and Finals. Your Midterm target changed from 85% to 86.5%." Under it are "Your Prelim grade in QA206 is ready to check." and "New score in QA206: Prelim Exam, 70 out of 100." The Dashboard says the same. The plan's Midterm target is 86.5, and still is after a reload. The target grade on the subject itself, 90, is another one and stays. Nothing is emailed.

## QA-75 · Your own target, your own choice

- Roles: student, professor
- Starts from: course-goal
- Opens: the next day

### Goal

Your student set the Finals target of QA206's plan to 80 without using the goal for it. Then your professor gave two Midterm scores, Lab 2 45 out of 50 under Labs and Midterm Exam 85 out of 100 under Exam, and made the Midterm grade final. CompUGrade asked your student about the Finals target instead of changing it, and your student chose the grade that reaches the goal.

### Parts

1. As your student: set the target in QA206's Finals plan to 80 yourself.
2. As your professor: add the two Midterm tasks with your student's scores, then make QA206's Midterm grade final.
3. As your student: answer the question about your Finals target, so that you can still reach 85 for the course.

### Steps

1. As your student, open the plan for QA206's Finals, and set its target to 80. Read what it says about a target you set yourself.
2. As your professor, add Lab 2 under Labs with 50 items and Midterm Exam under Exam with 100 items to QA206's Midterm, enter 45 and 85 for your student, and save.
3. Let your students check the Midterm grades, then make them final.
4. As your student, read the newest news and what it asks you. If it isn't there yet, wait half a minute and load CompUGrade again.
5. Choose the target that reaches your goal.
6. Open the plan for QA206's Finals again and read its target.

### Expected result (reviewer only)

After 80 is typed, the plan says "You set this target yourself, so it won't change by itself. We'll ask you first if you need a different one." The final Midterm grade is 88% (Labs 90%, Exam 85%). The bell's first line is "Your Midterm grade in QA206 is final: 88%. To reach 85%, you now need 85% in Finals. Change your Finals target from 80% to 85%?", with "Change to 85%" and "Keep 80%". Until it is answered, the Finals target is still 80. After "Change to 85%" the question is replaced by "Your Finals target changed from 80% to 85%.", in the bell and on the Dashboard, and the plan's Finals target is 85, also after a reload. With "Keep 80%" it would say "You kept 80% for Finals." The Prelim's older update now says only "Your Prelim grade in QA206 is final: 82%." QA206's Finals are still open, and QA201, QA202, QA203 and QA205 are unchanged.

## QA-76 · Your grades in a spreadsheet

- Roles: student
- Starts from: goal-answered
- Opens: the next day

### Goal

Your student has a file with all their scores and grades, and it opens in Excel or Google Sheets. From the file alone, you know your student's score in QA201's Quiz 4 and the grade they expect in QA201's Finals.

### Steps

1. As your student, find where you can take a copy of your records with you.
2. Save the copy made for spreadsheets, not the one with everything in your account.
3. Open it in Excel or Google Sheets.
4. Look for QA201's Quiz 4 and for QA201's Finals.

### Expected result (reviewer only)

"Download your grades", in Settings under Account Actions, saves compugrade-grades.csv and says "Your grades were downloaded." The first row names 14 columns, from Semester to Expected term grade; then there is one row for each task: 22 for a tester with only the student role (QA201 11, QA202 9, QA205 2), and 32 with QA203's six and QA206's four. Quiz 4's row: Midterm, Quizzes, added by You, Highest score 20, Your score 17, and an empty Official score. Each of QA201's three Finals rows says 79.2 under Expected term grade (Quizzes 80%, Activities 80%, Exam 78%), with Official term grade empty: QA201 is the student's own subject. QA206's rows say Professor, and have the score under Official score. A professor and a parent don't have this download. "Download account data" is the other one (QA-50).

## QA-77 · A rule from your class record

- Roles: professor
- Starts from: goal-answered

### Goal

Your professor keeps a class record in a spreadsheet, qa-class-record.xlsx, and now has its grading rule in CompUGrade without typing the criteria: Quizzes 20%, Lab Exercises 40% and Term Exam 40%, saved as Skills Rule. You know whether CompUGrade gives the same grades as the file. The testers' files are at https://github.com/UIC-CCS-WEB-DEVELOPMENT-2026-2027/grade-compute/tree/main/docs/qa/files

### Steps

1. Save qa-class-record.xlsx from the address in the goal on your computer, and look at it in Excel or Google Sheets: its headings, and the formulas of its grades.
2. As your professor, find where you make grading rules, and make one from the file.
3. Compare what CompUGrade found with the file: the terms, the tasks, the students and the percentages. Read what it says about the grades.
4. Name the rule Skills Rule, and save it.

### Expected result (reviewer only)

"Make a rule from a file" on Grade Rules says under "Found in this file": "Prelim: 5 tasks, 4 students" and "Midterm: 3 tasks, 4 students". Continue opens the rule editor with "Made from qa-class-record.xlsx. It gives the same grades as your file.", Quizzes 20%, Lab Exercises 40% and Term Exam 40%, no score conversion, no rounding, a passing grade of 75, the words Failed from 0 and Passed from 75, and empty tasks counted as zero, because the file's formulas count them so. Nothing is saved before Create rule. Afterwards the professor's rules are Web Lab Rule, Web Lab Rule (50/50) and Skills Rule. The file never leaves the computer.

## QA-78 · A class record only you understand

- Roles: professor
- Starts from: file-rule

### Goal

Your professor also has an old class record that nobody else could read, qa-own-codes.xlsx: its students are codes, M1 to M6, its headings are in Filipino, and its grades are typed. Una is 20% of the grade and out of 25, Ikalawa is 30% and out of 40, Ikatlo is 50% and out of 50, and Marka is the grade. You showed CompUGrade where everything is, and you know for how many of the six students it then gives the file's grade. In the end no new rule is saved.

### Steps

1. Save qa-own-codes.xlsx from the address in QA-77's goal: https://github.com/UIC-CCS-WEB-DEVELOPMENT-2026-2027/grade-compute/tree/main/docs/qa/files
2. As your professor, start a rule from this file, as you did with the other one.
3. Answer what CompUGrade asks about the file, with what the goal says.
4. Read what it says about the grades, then leave without saving the rule.

### Expected result (reviewer only)

"Show where things are" opens by itself and asks seven things, one at a time: which column has the names (A), the first student (M1) and the last (M6), the row of highest scores ("There isn't one"), the columns of scores (B to D, chosen already), the highest score of each (25, 40 and 50), and the grade's column (E). Each answer is marked on the sheet in colour and in words. Then "Talaan: 3 tasks, 6 students", and Continue opens the rule editor with Una 20%, Ikalawa 30% and Ikatlo 50% and "Made from qa-own-codes.xlsx. Its grades are typed, not calculated, so the weights come from its headings. It gives the grade in your file for 6 of 6 students." With other highest scores the count is lower. Leaving without Create rule adds no rule.

## QA-79 · Bring your class record in

- Roles: student, professor
- Starts from: file-rule
- Opens: the next day

### Goal

Your professor account teaches QA207 Information Management, section BSIT-2A, this semester, 3 units, graded by Skills Rule, and your student is in it. Your professor first saved Quiz 1 in the Prelim, under Quizzes with 20 items, with 15 for your student. Then you brought in qa-class-record.xlsx, in which you had typed your student's name over YOUR STUDENT, with one letter wrong. CompUGrade asked about everything that didn't match, you kept the file's score for Quiz 1, and every score is saved. Your student knows both grades, and what happened to Quiz 1.

### Parts

1. As your professor: make the class with Skills Rule, and find its code.
2. As your student: join the class with its code. It isn't one of the subjects you already added.
3. As your professor: save Quiz 1 with 15 for your student, then bring in the file, answer what it asks, and save.
4. As your student: find your Prelim and Midterm grades in QA207, and what changed in Quiz 1.

### Steps

1. In your copy of qa-class-record.xlsx, type your student's name over YOUR STUDENT on the Prelim sheet, with one letter wrong, and save the file. In Google Sheets, download it as Microsoft Excel (.xlsx) afterwards.
2. As your professor, make the class QA207 Information Management for section BSIT-2A, this semester, 3 units, with Skills Rule, and find its code.
3. As your student, join the class with the code.
4. As your professor, add Quiz 1 under Quizzes with 20 items to the class's Prelim, enter 15 for your student, and save.
5. In the class record, look for a way to bring in a file, and give it your copy.
6. Read what it found, then answer each question: the student is yours, and Quiz 1 is what the file says.
7. Check the scores in the class record before you save them.
8. As your student, open QA207 and read the grades of both terms and the changes your professor made.

### Expected result (reviewer only)

The preview chooses Prelim and Midterm for the two sheets and says "1 already in your class, 7 new" for the tasks, "3 haven't joined, 1 needs your choice" for the students, and "This file has attendance, but this class doesn't take it. Turn it on in Class settings to import it." (QA-81 does). The first conflict asks who the misspelled student is; nothing is chosen in advance. With a name that is much further off, the row counts as a student who hasn't joined, and nothing is asked. Once the student is known, Quiz 1 asks "Keep 15" ("Prelim grade stays 86.9%") or "Use 17" ("Prelim grade becomes 87.9%"). At the end: "All 2 resolved.", "1 of 1 Prelim grades match your file.", the same for Midterm, and "This adds 8 scores and 7 new tasks." After Put in the class record everything is an unsaved change, and one Undo takes it all back; students see nothing before Save. The Prelim grade is 87.9 (Quizzes 87.5%, Lab Exercises 91%, Term Exam 85%) and the Midterm grade 84 (80%, 90%, 80%). The student's Subject Detail lists "Changed from 15 to 17" under Official score changes. Ramos, Salazar and Tan are made up and not in the class, so their scores are left out.

## QA-80 · Out to a spreadsheet and back

- Roles: professor
- Starts from: imported-scores

### Goal

Your professor has QA207's class record as an Excel file that works out the grades by itself. Brought back unchanged, it has nothing to add. Then you changed your student's Prelim Exam in the file from 51 to 54, and you know the new Prelim grade there and whether CompUGrade gets the same one. In the end you threw the change away, and QA207 is as it was.

### Steps

1. As your professor, open QA207's class record and take it out as an Excel file, with all terms.
2. Bring the same file back in, and read what it says.
3. Open the file in Excel or Google Sheets, and change your student's Prelim Exam to 54. What happens to the grade, and to the other sheets?
4. Save the file as .xlsx, and bring it back in. Use the file's score.
5. Compare the Prelim grade in the class record with the one in the file.
6. Throw the change away instead of saving it.

### Expected result (reviewer only)

Download as Excel, in the class record's ⋯ menu, asks which sheets (all terms and the Summary, or only the term shown) and warns that the file has students' names and grades. It saves "QA207 BSIT-2A Class Record.xlsx". Unchanged, the import says "Nothing to import: this file matches your class." In the file, 54 makes the Term Exam 90% and the Prelim grade 89.9 (it was 87.9), and the Summary's Prelim grade follows; it opens without a repair message. Importing it asks one thing, Keep 51 or Use 54, with the Prelim grade each gives, 87.9% and 89.9%. After Put in the class record the sheet shows 89.9 and one unsaved change, and Discard changes brings 51 and 87.9 back. Students never saw 54.

## QA-81 · Who was absent

- Roles: student, professor
- Starts from: imported-scores
- Opens: the next day

### Goal

QA207 takes attendance now, with the usual counts: an absence counts 1 and a late 0.5, a student is asked to consult after 3 absences and dropped after 6. Your professor brought in the same copy of qa-class-record.xlsx once more; this time only its dates and marks were new, and they are saved. In your school, E means excused, and counts as present. Your student knows how many absences they have in QA207, and on which days.

### Parts

1. As your professor: turn attendance on for QA207, bring in the file, answer what it asks, and save.
2. As your student: find your attendance in QA207.

### Steps

1. As your professor, turn attendance on for QA207, and keep the usual counts.
2. In the class record, bring in your copy of qa-class-record.xlsx, the one with your student's name.
3. Say again who the student is, then answer what E means.
4. Check the dates and marks of both terms, then save.
5. As your student, open QA207 and find your attendance.

### Expected result (reviewer only)

The preview says "8 already in your class" for the tasks, "Dates: 4 new" under Attendance, and asks about the misspelled student again: an answer is for one import. Then "What does E mean in this file?" with "1 cell has it, for" the student "on Jan 14.", and Present, Late, Absent or Leave these cells out. At the end: "This adds 4 dates and 4 attendance marks.", and no score. The marks are Absent on January 5, Present on January 7 (an empty cell on a day when somebody else has a mark), Late on January 12 and Present on January 14, 2027, so the Prelim has 1 absence and the Midterm 0.5. The student's QA207 shows "1.5 absences", Active, and the four days. No grade changes: 87.9 and 84. A class of a later school year also says to check the year in the file, and still imports the dates.

## QA-82 · A file your rule doesn't fit

- Roles: student, professor
- Starts from: imported-attendance
- Opens: the next day

### Goal

Your professor account also teaches QA208 Systems Analysis, section BSIT-2A, this semester, 3 units. You made the class with Web Lab Rule, and your student joined it. Then you brought in qa-case-record.xlsx, in which you had typed your student's name, spelled right, over YOUR STUDENT. The file is graded in another way than the class's rule, so on the way you made a new rule from it, Case Studies Rule, and the class uses that one now. The scores are saved, and your student's Prelim grade is the one in the file.

### Parts

1. As your professor: make the class with Web Lab Rule, and find its code.
2. As your student: join the class with its code. It isn't one of the subjects you already added.
3. As your professor: bring in the file, make the rule from it on the way, use it for the class, and save the scores.
4. As your student: compare your Prelim grade in QA208 with the file's.

### Steps

1. Save qa-case-record.xlsx from https://github.com/UIC-CCS-WEB-DEVELOPMENT-2026-2027/grade-compute/tree/main/docs/qa/files and type your student's name over YOUR STUDENT. In Google Sheets, download it as Microsoft Excel (.xlsx) afterwards.
2. As your professor, make the class QA208 Systems Analysis for section BSIT-2A, this semester, 3 units, with Web Lab Rule, and find its code.
3. As your student, join the class with the code.
4. As your professor, bring the file into the class record. Read what it says about the class's rule.
5. Make a rule from the file there, name it Case Studies Rule, and use it for the class.
6. Check that the grades match your file, put the scores in, and save.
7. As your student, open QA208 and read the Prelim grade.

### Expected result (reviewer only)

The preview says "It isn't clear where Participation and Case Studies go in your class's rule. You can choose that with the conflicts.", "0 of 1 Prelim grades match your file.", and offers Make a rule from this file. The rule editor opens with "Made from qa-case-record.xlsx. It gives the same grades as your file.": Participation 10%, Case Studies 50% and Term Exam 40%. After Create rule it asks "Use Case Studies Rule for QA208 BSIT-2A?", with "Your import goes on with the same file either way." Use this rule changes the class's rule at once; the import goes on without choosing the file again, now with "4 new" tasks, nothing to resolve, "1 of 1 Prelim grades match your file." and "This adds 4 scores and 4 new tasks." The Prelim grade is 81.8 (Participation 90%, Case Studies 80%, Term Exam 82%); the student's gauge shows 82%. With Keep the class's rule, the conflicts ask where the two groups' tasks go, and the grade differs from the file's. QA203, QA206 and QA207 keep their rules.
