# QA tasks

The QA task list (T-JM-46; M18, changed by the owner on 2026-11-30). Testers get these one at a
time, in this order, on the QA task panel of the test site (T-JM-51). The tasks follow a real
term, so each one builds on the data the earlier ones made. The format is in
[`README.md`](README.md); `qa:reset` and the panel read this file, so keep to it.

- **Goals** say what to reach, with which data, and never name a screen, button or menu.
- **Steps** are for a tester who is stuck. They say what to do, in order, never where to click.
- **Roles** are the tester's own accounts, `<lastname>.<role>@qa.test`. Working with another
  tester is optional and never needed.
- **Starts from** is the checkpoint `qa:reset` restores for that task (`README.md`).
- **Expected result** is for the reviewer only. The panel never shows it.
- A tester may skip any task. A task whose roles a tester doesn't test yet (today: anything but
  student) is passed over until those roles are added.

## QA-1 · Create your student account

- Roles: student
- Starts from: start

### Goal

You can sign in to CompUGrade as a student with your QA student email (yourlastname.student@qa.test) and a password you chose. Use a made-up full name, not your real one.

### Steps

1. Open the test site.
2. Register a new account as a student, with your QA student email, a made-up full name and a password of your own.
3. Sign out, then sign in again with the same email and password.

### Expected result (reviewer only)

The account exists with role student and status active, and belongs to the tester (`qa:report` lists it). Signing in works; a wrong password says "The email or password is incorrect." The new account's section is "New Student".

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

Two subjects in the current semester, each with status "No grades yet" and a verification request waiting for the school. QA201 uses My Lecture Rule; QA202 uses the template Standard IT Rule (70/30). Their default target is 90.

## QA-5 · Record your Prelim scores

- Roles: student
- Starts from: subjects

### Goal

Your Prelim scores are recorded. QA201: Quiz 1 18/20 and Quiz 2 16/20 (Quizzes), Activity 1 45/50 (Activities), Prelim Exam 76/100 (Exam). QA202: Essay 1 40/50 (AT), Workshop 1 9/10 (TLA), Prelim Exam 70/100 (Exam). Then find each subject's Prelim grade.

### Steps

1. Sign in as your student.
2. Open QA201 and its Prelim term.
3. Add each task with its name, criterion and maximum score, and enter your score for it.
4. Do the same for QA202.
5. Read the Prelim grade of each subject.

### Expected result (reviewer only)

QA201's Prelim grade is 82.9 (Quizzes 85%, Activities 90%, Exam 76%, weighted 30/30/40). QA202's is 79.1 (AT 80%, TLA 90%, Exam 70%, weighted 49/21/30). Both are self-reported (no official scores), and the list of subjects shows them as Passing with 82.9 and 79.1. A score above its maximum is refused with "Enter a score between 0 and <max>."

## QA-6 · Join your professor's class

- Roles: student, professor, admin
- Starts from: prelims

### Goal

Your professor account teaches QA203 Web Development, section BSIT-2A, graded by its own rule "Web Lab Rule" (Labs 60%, Exam 40%), with two Prelim tasks: Lab 1 out of 50 and Prelim Exam out of 100. Your student account is in that class, and it shows the official Prelim scores your professor gave it: Lab 1 42 and Prelim Exam 81.

### Steps

1. Register your professor account with your QA professor email.
2. As your administrator, approve your professor account.
3. As your professor, make the rule Web Lab Rule, then the class QA203 Web Development for section BSIT-2A with that rule.
4. As your professor, add the two Prelim tasks with their maximum scores.
5. Give your student the class's code, and join the class with it as your student.
6. As your professor, enter your student's official scores for both tasks.
7. As your student, find those official scores and the class's Prelim grade.

### Expected result (reviewer only)

The professor account is active after the administrator's approval (an activity log entry records it). The student's QA203 is a professor's class, verified, using Web Lab Rule, which the student can only duplicate. Both scores are official and locked for the student. The official Prelim grade is 82.8 (Labs 84%, Exam 81%).

## QA-7 · Plan for the Midterm

- Roles: student
- Starts from: prelims

### Goal

QA201's target grade for the Midterm is 88. You also know the percentage you need on the Midterm Exam to reach it, if you get 90% on the Midterm's quizzes and 90% on its activities.

### Steps

1. Sign in as your student.
2. Open QA201 and its Midterm term, and set the term's target grade to 88.
3. Try out what-if numbers for QA201's Midterm: expect 90% on quizzes and 90% on activities.
4. Read the percentage you would need on the exam.

### Expected result (reviewer only)

QA201's Midterm target is saved as 88 (Prelim and Finals keep 90). With 90% expected on Quizzes and Activities, the sandbox says 85% is needed on the Exam. The real scores don't change: the Prelim grade is still 82.9.

## QA-8 · Record your Midterm scores

- Roles: student
- Starts from: midterm-plan

### Goal

Your Midterm scores are recorded. QA201: Quiz 3 19/20 and Quiz 4 17/20 (Quizzes), Activity 2 46/50 (Activities), Midterm Exam 84/100 (Exam). QA202: Essay 2 43/50 (AT), Workshop 2 8/10 (TLA), Midterm Exam 75/100 (Exam). Then find out whether QA201 reached its Midterm target.

### Steps

1. Sign in as your student.
2. Open QA201 and its Midterm term, add each task with its criterion and maximum score, and enter your score.
3. Do the same for QA202.
4. Compare QA201's Midterm grade with its target.

### Expected result (reviewer only)

QA201's Midterm grade is 88.2 (Quizzes 90%, Activities 92%, Exam 84%), at or above the target of 88, so the target counts as reached; if the subject was open when the last score went in, the celebration shows. QA202's Midterm grade is 81.44. The final grades so far are 85.55 (QA201) and 80.27 (QA202), both Passing.

## QA-9 · A corrected official score

- Roles: student, professor
- Starts from: professor-class

### Goal

Your professor corrected your Lab 1 score in QA203 from 42 to 45, with the reason "Rechecked against the rubric", and your student account can see that change: the old score, the new one, who changed it, when, and why.

### Steps

1. As your professor, change your student's official Lab 1 score in QA203 to 45, giving the reason.
2. As your student, open QA203 and find the record of changes to your official scores.
3. Check the old score, the new score, who made the change, when and the reason.

### Expected result (reviewer only)

The student sees one change: Lab 1, 42 to 45, by the professor, with the time and the reason "Rechecked against the rubric". QA203's official Prelim grade becomes 86.4 (Labs 90%, Exam 81%).

## QA-10 · Let a parent follow your grades

- Roles: student, parent, admin
- Starts from: midterms

### Goal

Your parent account is linked to your student account as Mother: your student agreed to it, and your administrator approved it. Each of your accounts shows the link.

### Steps

1. Register your parent account with your QA parent email.
2. As your parent, ask to be linked to your student as Mother. The site asks for one of three things: a link code from the student, the guardian details the student gave, or the student's name and number. Get whatever it asks for from your student account.
3. If your student is asked to allow the request, allow it.
4. As your administrator, check the request and approve it.
5. Check the link as your student and as your parent.

### Expected result (reviewer only)

One parent link, method code, details or name_number (the parent's variant), status approved, approved by the tester's administrator, with an activity log entry. A details or name_number request waited for the student's Allow first; a code request did not. The student sees the parent as "Linked"; the parent sees the student. The parent sees only official subjects: QA201 and QA202 are student-made, so they don't appear to the parent.

## QA-11 · Record your Finals scores

- Roles: student
- Starts from: midterms

### Goal

Your Finals scores are recorded. QA201: Quiz 5 16/20 (Quizzes), Activity 3 40/50 (Activities), Final Exam 78/100 (Exam). QA202: Essay 3 45/50 (AT), Workshop 3 10/10 (TLA), Final Exam 68/100 (Exam).

### Steps

1. Sign in as your student.
2. Open QA201 and its Finals term, add each task with its criterion and maximum score, and enter your score.
3. Do the same for QA202.
4. Read each subject's Finals grade.

### Expected result (reviewer only)

QA201's Finals grade is 79.2 (Quizzes 80%, Activities 80%, Exam 78%). QA202's is 85.5 (AT 90%, TLA 100%, Exam 68%).

## QA-12 · Close the term

- Roles: student
- Starts from: finals

### Goal

You know each subject's final grade for the term and whether you passed it.

### Steps

1. Sign in as your student.
2. Look at this semester's subjects.
3. For each subject, read its final grade and its status.

### Expected result (reviewer only)

QA201's final grade is 83.43 (shown as 83.4 in the list of subjects), the mean of 82.9, 88.2 and 79.2. QA202's is 82.01 (shown as 82), the mean of 79.1, 81.44 and 85.5. Both are Passing (75 or more).

## QA-13 · Look back at your term

- Roles: student
- Starts from: finals

### Goal

You know in which term QA201's grade was highest, and in which terms it reached its target.

### Steps

1. Sign in as your student.
2. Find how QA201's grade changed over the term.
3. Compare each term's grade with that term's target.

### Expected result (reviewer only)

QA201's history shows Prelim 82.9, Midterm 88.2 and Finals 79.2: the Midterm is highest. Only the Midterm reached its target (88); Prelim and Finals kept the default target of 90 and didn't reach it.
