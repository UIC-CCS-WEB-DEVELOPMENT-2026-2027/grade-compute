# CompUGrade — Specification, §3

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11.

## 3. Features

**Simple view** (F29) shows F2 to F5, F7 to F9, F12, F13, F27 and F28 in its own simpler
way. Those sections describe the Standard view.

### F1. Sign-in and registration — [BUILT]

- **Log in** through the API (`spec/api.md` §5.1), one sign-in page for every role, by email
  only, plus a password. A failed sign-in says "The email or password is incorrect.", whether or
  not the account exists. A demo-account hint is shown. A user who is already signed in is not
  redirected away from `/`. Opening the page starts waking a sleeping host (`spec/api.md` §6).
- **Confirming the email** (T-JM-177), where the site can send emails (`SPEC.md` §6). Creating an
  account then has three steps:
  1. **Email** ("We'll send a 6-digit code to it, to check that it's yours."), with **Send code**.
     An email with an account says "This email is already registered. Please log in."
  2. **Check your email:** the code, which works for 15 minutes, with **Confirm**, **Send again**
     and **Use another email**. It says to look in the spam folder.
  3. The rest of the account, below. A confirmed email shows "Confirmed" and can't be edited there.

  **Skip for now**, in steps 1 and 2, goes straight to step 3 ("Joining classes and linking with
  other people wait until you confirm it."). A wrong code says "This code isn't right. Check it and
  try again."; after five, "Too many wrong codes. Send a new one."; an old one, "This code has
  expired. Send a new one."
- **Confirm your email:** an account that skipped it sees this notice above its subjects (students,
  in both views) or its classes (professors), at the top of Settings, Account, and in place of each
  form that waits for it. It names what waits, and has **Send code**, then the code as in step 2.
  **Wrong email?** sends the code to another email, after the account's password; the account's email
  changes once that code is confirmed. Then "Your email is confirmed.", and what waited opens.
- **Register** as Student, Professor or Parent ("Choose Student, Professor or Parent."); the new
  account is active and signed in. Passwords are hashed on the server. The API's messages show
  under the fields, and the button shows that it's working while the request is on its way. A
  student also answers "How should your screens look?" (F29). A professor can type a **Professor
  code (optional)** ("Your school gives you this code. You can also add it later in Settings."); a
  wrong one shows "This professor code isn't right. Check it, or leave it empty." and creates no
  account (T-JM-171). A professor who skipped confirming their email sees "Have a professor code from
  your school? Confirm your email, then add the code in Settings." instead (T-JM-177). Everyone agrees
  to the Privacy Notice, and a student says whether they are 18 (F31).
- **Passwords:** at least 8 characters, with an uppercase letter, a number and a special character. At
  most 72 ("Use 72 characters or fewer."), because the server's hash reads no more. The most common
  ones, also with numbers or signs added, are refused: "This password is too common. Choose another
  one." Passwords set before T-JM-167 keep working.
- **Forgot password?** (T-JM-125), under Log In's password, asks for the email and has **Send
  link**. Then, whether or not an account exists: "If an account uses *email*, we sent a link to it.
  It works once, for 60 minutes. If you don't see it, check your spam folder.", with **Send again**
  and **Use another email**. Where the site can't send emails, it says so instead.
- **The link** opens `/reset-password`, "Choose a new password": the email, **New password**,
  **Confirm new password** and **Save new password**, with the password rules above. Then Log In says
  "Your password is changed. Log in with your new password." An old, used or incomplete link says
  "This link has expired or was already used.", with **Send a new link**.
- **Every role signs in** (T-JM-62): after registering or signing in, each role opens its own
  landing page (`SPEC.md` §6), or the address of its own it was sent away from, with its query.
  The coming-soon messages are gone.
- **Route guards:** every route except `/`, `/reset-password`, `/link`, `/stop-emails`, `/privacy`,
  `/consent` and `/changelog` needs a signed-in account of the route's role: `/student/…` a student, `/professor/…` a
  professor, `/parent…` a parent, and `/settings` and `/help` any of them. While the API is asked, the page's shape shows. Anyone not
  signed in is sent to `/`, and comes back to the same path and query after signing in; a 401 or
  419 from any request does the same (`spec/api.md` §4). A signed-in account of another role goes
  to its own landing page.
- **Choose a new password:** on every address, an account that `mustChangePassword` sees only
  "Choose a new password" ("A temporary password was set for your account. Choose a new one to
  continue."), with **Temporary password**, **New password** and **Confirm new
  password**, **Save new password** and **Log Out**. The browser checks them first ("Enter your
  temporary password.", F1's password rules, "Please confirm your password.", "Passwords do not
  match."); the API's "The current password is incorrect." shows under the temporary password.
  Once saved (`PUT /api/user/password`), the account opens as usual.
- **Try-it hero** (T-12): from 768 pixels wide, the sign-in page's hero is a card visitors can
  use without an account, with a **Student / Professor** switch (Student first). Each side keeps
  what was typed while the page is open; nothing is saved or sent to the API. From 1024 pixels
  wide, F29's preview takes the card's place while a student fills in a new account's details. The
  card comes back, with what was typed in it, on Log In or when Professor or Parent is chosen.
  - **Student:** three example criteria (Quizzes 30% · 88, Activities 20% · 92, Major exam
    50% · blank) and a target of 90, all editable. A blank score is a criterion still to come. It
    shows the grade so far (§4's weighted term grade over the criteria with a score) and the
    average needed on the blank ones to reach the target, rounded up to two decimals, or "Target
    already reached" or "Out of reach (needs over 100%)".
  - **Professor:** a small class record like `spec/roles/professor.md` §5: Student A, B and C;
    Quiz 1 and Quiz 2 (20 items each) under Quizzes 40%, and Exam (50 items) under Exam 60%; the
    Number of items row above the task names. Every score can be edited, and each student's term
    grade (worked out as in §4, "—" with no score) and "Passed" or "Failed" (passing grade 75)
    update as it's typed, with "Passed", "Failed" and "Pass rate" footer rows.
  - **Files:** `frontend/src/features/auth/components/{TryItHero,StudentTryIt,ProfessorTryIt}.jsx`,
    `frontend/src/features/auth/lib/tryIt.js`
- **Files:** `frontend/src/pages/auth/LoginRegister.jsx`, `frontend/src/features/auth/hooks/useAuthForm.js`, `frontend/src/features/auth/lib/accounts.js`, `frontend/src/features/auth/components/ChooseNewPassword.jsx`, `frontend/src/app/{RequireRole,RequireStudent}.jsx`, `frontend/src/app/roles.js`, `frontend/src/services/auth.js`, `frontend/src/hooks/useSession.js`, `frontend/src/features/auth/components/{RegisterEmailStep,AuthTextField}.jsx`, `frontend/src/components/{ConfirmEmailFirst,EmailCodeForm}.jsx`, `frontend/src/hooks/useNeedsEmail.js`, `frontend/src/pages/auth/ResetPassword.jsx`, `frontend/src/features/auth/components/ForgotPassword.jsx`

### F2. Student Hub (`/student/dashboard`) — [BUILT]

- current-semester badge, with the semester the API works out in Manila time
- **Your next step** (T-JM-190): one card above the grade history, with one thing to do and one button. It shows the first that applies, in Simple view's order (F29):

  | When | Says | Button |
  | --- | --- | --- |
  | No subjects | "Add your first subject." | Add subject |
  | A term's grade is under review (F27) | "Check your Midterm grade in &lt;code&gt;." With one period: "Check your final grade in &lt;code&gt;." | Open &lt;code&gt;, on that term |
  | A subject that isn't closed is below passing, the lowest first | "&lt;code&gt; is below passing. See what you need." | Open the sandbox (that subject's) |
  | No subject has a score | "Add your first score." | Open &lt;code&gt; |
  | Every subject is closed | "Every subject this semester is closed." | My Subjects |
  | Otherwise | "Plan the grade you want." | Target Grade Sandbox (its subject picker) |

  "Below passing" is the status in the subjects table, from the expected grade, so the card and the table always agree. Simple view uses the grade it shows instead (F29).
- all-subjects grade-history chart: term switch, starting on the last term that has a score in any of the subjects, subject chips, and clicking a point opens that task
- enrolled-subjects table for the current semester: filter, search, add subject. Each row shows code, name, professor ("Awaiting assignment" if there is none), official grade, expected grade and status
- Once a professor releases a term's grades, or the semester has passed, F27 says what changes here.
- **Files:** `frontend/src/pages/student/StudentDashboard.jsx`, `frontend/src/features/subjects/components/EnrolledSubjectsTable.jsx`, `frontend/src/features/history/components/AllSubjectsHistory.jsx`

### F2a. Recent Updates — [BUILT] (T-1)

What happened in the student's professors' classes in the last 14 days, newest first, at most 30.
The Dashboard's card shows the newest five, and the bell (F13) all of them. Each opens its subject
at that task, or at that term's grade.

| What happened | Says |
| --- | --- |
| A first official score | "New score in IT101: Quiz 1, 18 out of 20." Several in one class on one day are one update: "3 new scores in IT101: Quiz 1, Quiz 2 and Exam." |
| A changed official score | "Your score changed in IT101: Quiz 1, from 15 to 18." or "Your score was removed in IT101: Quiz 1." |
| A term's grades released | "Your Midterm grade in IT101 is ready to check." |
| A term's grades finalized | "Your Midterm grade in IT101 is final." With the last term: "Your Finals grade in IT101 is final, and so is your final grade." |
| A term's grades reopened | "Your professor reopened the Midterm grades in IT101." |
| The same for a whole class: one with one grading period, or a move from before terms had their own status | "Your final grade in IT101 is ready to check.", "Your final grade in IT101 is final." or "Your professor reopened the grades in IT101." |
| A question answered (F28) | "Your professor answered your question about Quiz 1 in IT101." |

**When a term's grade becomes final and the student has saved a goal** (F9), the update gives the grade and what they need now:

| When | Says after "Your Midterm grade in IT101 is final: 78%." |
| --- | --- |
| A target that follows the goal changed | "To reach 85%, you now need 98% in Finals. Your Finals target changed from 96% to 98%." |
| A target the student typed is too low | "To reach 85%, you now need 98% in Finals. Change your Finals target from 90% to 98%?", with **Change to 98%** and **Keep 90%** |
| No target has to change | "To reach 85%, you now need 98% in Finals." |
| The goal is already reached | "You've already reached 50%, whatever you score next." |
| The goal is out of reach | "85% is out of reach. The highest final grade you can still get is 82%." The targets stay |

- With two terms left, it says what each needs, as the sandbox does, and one answer covers both targets: "Change your Midterm target from 80% to 87.5% and your Finals target from 70% to 87.5%?", with **Change both** and **Keep both**.
- After the answer it says "Your Finals target changed from 90% to 98%." or "You kept 90% for Finals."
- Only the newest one says what is needed, and asks. When another term becomes final, the older update keeps only its grade. When this one is reopened, it says only "Your Midterm grade in IT101 is final."
- These are the sandbox's targets (F9). One typed on Subject Detail (F7) stays as it is.
- The browser does this from the updates, so a target stays as it is when the student doesn't open the app for 14 days.
- Without a saved goal it says only that the grade is final.
- Nothing is emailed.

The student's own changes aren't updates, a class the student left has none, and nothing is
emailed. With no updates, F23's "No updates yet". Simple view shows them only in the bell, and says
"teacher".

- **Files:** `frontend/src/features/updates/`, `frontend/src/pages/student/StudentDashboard.jsx`

### F3. My Subjects (`/student/subject`) — [BUILT]

- The same subjects table, with a semester picker listing the current semester and the others the
  student has subjects in (F27).
- Once a professor releases a term's grades, or the semester has passed, F27 says what changes here.
- **Join a professor's class** with its code, from Add subject (F4, T-JM-52).
- **The professor** (T-JM-171): on the class preview, an invitation, Subject Detail and the parent's
  screens, a professor's name has their email under it and, until they are verified, the badge **Not
  verified** ("CompUGrade hasn't confirmed that this person is a professor. If you don't know this
  email, ask your school."). Lists show the badge only. A professor's name the student typed for
  their own subject has neither.
- **Your own subject:** a subject the student added themselves (F4) has the badge "Your own
  subject" in the subjects table and on Subject Detail, and is fully usable. A subject in a
  professor's class has no badge. Nobody verifies a subject: joining the professor's class with
  its code links it (`spec/roles/professor.md` §6).
- **Files:** `frontend/src/pages/student/SubjectMenu.jsx`, `frontend/src/lib/subjects.js`, `frontend/src/services/enrolments.js`

### F4. Add subject — [BUILT]

- **Fields:** subject code, subject name, professor name, section, grading rule. The rule picker starts on the rule of the student's most recently added subject this semester. With none yet, it starts on "Choose a rule" and the student must choose: "Please choose a grading rule.", as in Simple view (F29).
- **Saved through the API** (`POST /api/enrolments`, `spec/api.md` §5.3); the rules come from
  `GET /api/rules`, and the form can't be sent until they have loaded.
- **Checks:** a code the student already has is refused within the same semester and academic
  year ("You already have a subject with that code this semester."), so a retake in a later
  semester is allowed (owner decision, CP3, 2026-11-29). A subject whose code and name both match
  an existing one is reused. The API's messages show under the fields.
- **What it creates:** a student-made class in the current semester, with 3 units and a target of
  90: the student's own subject (F3).
- **Join with a class code** (T-JM-52, T-JM-113): Add subject's second tab, "Join with a class code"
  (`spec/roles/professor.md` §3). The student types the code, in any case, and presses "Find
  class" (`GET /api/classes/join/{code}`), which shows the class it opens: subject, professor,
  section, semester and rule. With no subject of their own that semester, "Join class" joins
  (`POST /api/enrolments/join`). An empty code shows "Please enter your class code."; the API's
  "This code isn't valid. Ask your professor for a new one." and "You're already in this class."
  show under the code. Until the student's email is confirmed, the form shows "Confirm your email"
  (F1) instead of the code (T-JM-177).
- **Linking while joining** (T-JM-113), when the student has subjects of their own that semester:
  - **One has the same code:** the link is needed to join, so its preview shows at once.
  - **Otherwise** the form asks "Do you already track this class yourself?": "Yes" with the subject
    that has the same title, if there is one (chosen to start with), "Yes, another one" to pick any
    of their own subjects that semester, and "No, just join" (chosen when nothing is suggested).
  - Choosing a subject shows the preview of the link (`spec/roles/professor.md` §6), and "Link and
    join" confirms it.
- **Class invitations** (T-JM-161): a professor can invite a student by email
  (`spec/roles/professor.md` §3). The invitation shows above the subjects on the Dashboard and My
  Subjects: "&lt;Professor&gt; invited you to &lt;code&gt; &lt;name&gt;", with the professor's email,
  the section and the semester. **Review** opens the same class details as a class code does, with
  the same linking, then **Join class** or **Decline**. Declining asks "Decline this invitation?"
  ("Your professor isn't told. If you change your mind, use the class code or ask your professor.",
  **Keep it** or **Decline**). Until the student joins, they aren't in the class, and nobody else
  sees the invitation. A student whose email isn't confirmed sees "Confirm your email" (F1) here
  instead, and their invitations once it is (T-JM-177).
- **A parent's request** (`spec/roles/parent.md` §2) shows above the subjects on the Dashboard and My
  Subjects, in both views: "&lt;Name&gt; asks to see your official grades as your
  &lt;relationship&gt;.", with **Review**, which opens it in Settings. It goes once it is answered.
- **Joining again** (T-JM-161): a student who left a class (F5) joins it as before, and everything
  comes back: official scores (except one above a lowered maximum) and their history, questions,
  attendance, and the student's own scores, custom tasks, targets and plans. If they link another
  subject while joining again, its scores and targets replace the older ones. A student the
  professor removed sees "Your professor removed you from this class. Ask them to let you back in."
- **A class of a past semester** says before joining: "This semester has ended, so you can't leave
  this class after you join."
- **Files:** `frontend/src/features/subjects/components/{AddSubjectForm,JoinClassForm,LinkPreview}.jsx`, `frontend/src/features/subjects/lib/linkPreview.js`, `frontend/src/services/enrolments.js`, `frontend/src/lib/subjects.js` (`getInitialRuleId`)

### F5. Remove subject — [BUILT]

From the sidebar, after a confirmation dialog, through the API (`DELETE /api/enrolments/{id}`). A failed remove keeps the dialog open with the API's message.

- **The student's own subject** is deleted, with everything in it.
- **A professor's class** is left, not deleted (T-JM-161): "Leave &lt;code&gt;?" ("Your professor keeps your official scores, questions and attendance. If you join again, everything comes back, your own scores and targets too.", **Stay** or **Leave class**). The student and linked parents stop seeing the class at once. It can't be left once its semester has passed or every term is finalized (F27).
- The student's own subjects that used that professor's rule get the student's own copy of it (F10).
- **Files:** `frontend/src/components/layout/Sidebar.jsx`, `frontend/src/services/enrolments.js`

### F6. 3-state grading engine — [BUILT]

- Official (locked), self-reported and empty tasks are handled as described in §4.
- **"Empty"** means a recorded task with no official or self-reported score. Tasks that haven't been created yet are represented only by the sandbox's upcoming count (F9).
- **Official scores** are entered by the class's professor in the grid (`spec/roles/professor.md`
  §5, T-JM-67); the student sees each one at once, locked.
- **Files:** `frontend/src/lib/grades.js`, `frontend/src/features/term-records/components/CurrentTermRecords.jsx`

### F7. Subject Detail (`/student/subject/:subjectId`) — [BUILT]

- term tabs (`?term=`). Without `?term=` it opens on the last term that has a score, official or the student's own, or the first term. A score saved in another term doesn't move the student off the open one
- target grade input, per term
- official and expected gauges (F17)
- Current Term Records (F8)
- grade-history chart with the plan line
- link to the sandbox
- **Change rule** (T-JM-191), on the student's own subject while it is open (F27). The dialog lists the rules the student can use. Once one is chosen it shows:
  - each term's expected grade and the final one, now and with the new rule
  - each criterion that has tasks, and the criterion they move to. One with the same name is chosen to start with; for the others the student picks one, or "Don't count these"
  - how many tasks stop counting, if any

  **Change rule** saves it and **Cancel** changes nothing. No task or score is deleted: tasks that don't count stay saved, and the next Change rule lists them under "Not counted now". Targets and draft scores stay; upcoming counts and expected percentages start again, because they belong to the old criteria. A subject in a professor's class follows the professor's rule and has no button.
- **Tasks in a term the class doesn't show** (T-JM-147): the student chooses where each one goes (`spec/roles/professor.md` §6).
- target-reached celebration (F12)
- `?task=` scrolls to that task and highlights it
- Once a professor releases a term's grades, or the semester has passed, F27 says what changes here.
- the class's own semester and academic year above the title (AUDIT B7, fixed in T-JM-6)
- **Through the API:** the subject is `GET /api/enrolments/{id}` (the URL's id is the
  enrolment's). While it loads the page's shape shows; one that isn't the student's, or doesn't
  exist, shows F23's "This subject isn't available"; other failures show "couldn't load" with Try
  again. The target is saved with `PATCH .../terms/{term}`; it shows at once, goes back with the
  API's message if refused, and stays with the message if the API can't be reached.
- **Official score changes** (T-JM-54): a card below the grade history lists every change a
  professor made to the student's saved official scores in this subject, newest first
  (`GET /api/enrolments/{id}/score-changes`, `spec/roles/professor.md` §5): the task, the old and
  new score ("no score" for a cleared one), who made it, when (Manila time), and the reason if
  one was given. Entering a first score isn't a change. While it loads it shows its shape; with
  none, F23's "No score changes" ("When your professor changes one of your official scores, the
  change and its reason show here."); if it fails, "The score changes couldn't be loaded" with
  Try again.
- **Files:** `frontend/src/pages/student/SubjectDetail.jsx`, `frontend/src/features/subjects/components/ScoreChangeHistory.jsx`, `frontend/src/features/subjects/hooks/useSubjectDetail.js`, `frontend/src/features/history/components/SubjectGradeHistory.jsx`, `frontend/src/components/TermNavigation.jsx`, `frontend/src/lib/targets.js`, `frontend/src/lib/dom/focusTask.js`

### F8. Current Term Records — [BUILT]

- For each criterion of the subject's rule:
  - official scores are shown and locked
  - tasks without an official score accept a self-reported score
  - the student can add custom tasks: criterion, name, maximum score and, if they have it, their score. **Save** closes the form; **Save and add another** keeps it open on the same criterion, ready for the next name
  - an official breakdown is shown
- Once a professor releases a term's grades, or the semester has passed, F27 says what changes here.
- A student can ask the professor about a score from the task's **More** menu (F28).
- **Validation:** see §4. A score is a whole number, as the API takes it. A score that isn't allowed
  stays in its box with the message while the student corrects it. Leaving the box then saves
  nothing and brings back the saved score.
- **A lowered maximum** (T-JM-165, owner decision, 2026-12-25): when the professor lowers a task's
  maximum below the student's own score, the score stays in its box with "Your score is above the
  new maximum of &lt;max&gt;. Check it." It counts in no grade, chart or plan, and can't be included
  in a question (F28), until the student changes it. The professor isn't told.
- **Saving:** a score is saved with `PUT .../scores/{taskId}` when its box loses focus, and a
  custom task with `POST .../tasks` (its button shows that it's working). A score shows at once;
  if the API refuses it, it goes back to the saved one with the API's message, and if the API
  can't be reached what was typed stays, with Try again. A custom task added with a score is saved
  first, then its score. If only the score fails, the task shows with the score still in its box,
  the reason, and Try again.
- **Files:** `frontend/src/features/term-records/components/CurrentTermRecords.jsx`, `frontend/src/components/DraftInput.jsx`, `frontend/src/lib/scores.js`, `frontend/src/services/enrolments.js`

### F9. Target Grade Sandbox — [BUILT]

- **Where:** `/student/subject/:subjectId/sandbox`. The sidebar's "Target Grade Sandbox" button opens a subject picker that leads here. Without `?term=` it opens on the last open term that has a score, or the first open term. A term is open until its grades are released (F27).
- Once a professor releases a term's grades, or the semester has passed, F27 says what changes here.
- **What the student sets:** a sandbox target per term, the number of upcoming tasks (0–20) and an expected % for each criterion, and draft scores ("Try draft scores").
- **What it shows:** a result card (required score, reached, out of reach, complete or empty) and a plan chart.
- **Whole course** (T-JM-193), a section under the term's plan when the class has more than one term. "What final grade do you want?" starts on the rule's passing grade, and is saved for the subject once the student types one or uses it for a target. Each term shows its grade as "done" or "so far", or "No scores yet". Then one answer:

  | Result | Says |
  | --- | --- |
  | Needed | "You need an average of 86.25% in Midterm and Finals." With one term left: "You need 86.25% in Finals." If one of them can't reach it: "You need 80% in Midterm, the most you can still get there, and 96% in Finals." |
  | Already reached | "You've already reached 75%, whatever you score next." |
  | Out of reach | "75% is out of reach. The highest final grade you can still get is 72.4%." |
  | No terms left | "Every term is done. Your final grade is 84%." |

  **Use as my &lt;term&gt; target** sets the open term's sandbox target to the grade needed in that term. It doesn't show for a term that is done. Simple view leaves this section out.

  A term whose grades are released counts as done with its official grade (F27). Its draft scores and upcoming tasks don't count. One with no official grade says "No official grade" and is left out of the average.

  In a professor's class, a target set with that button **follows the goal**: it changes when the student changes the goal, and when a term's grade becomes final (F2a). It stays as it is while the goal is out of reach or already reached. A target the student types follows nothing. The page says which it is:

  | When | Says |
  | --- | --- |
  | Before the button is used | "Sets your Finals target to 96%, to reach your goal of 85% for the course. It changes by itself when a term's grade becomes final, and we'll tell you." |
  | The target follows the goal | "Your Finals target is 96%. It changes by itself to fit your goal of 85%." |
  | The student typed the target, and a goal is saved | "You set this target yourself, so it won't change by itself. We'll ask you first if you need a different one." |

  In the student's own subject, which has no final terms, it says only "Sets your Finals target to 96%, to reach your goal of 85% for the course." and then "Your Finals target is 96%."
- **Draft scores** are draft-only: stored apart from the real scores and used only inside the sandbox. See the note in §4. They are whole numbers, as the API takes them.
- **Saving:** every change shows at once and is sent with the others in one
  `PATCH .../terms/{term}` 600 ms after the last change ("Saving…"); changes still waiting are
  sent when the page closes. A save that can't reach the API keeps the plan on screen with Try
  again. A subject that isn't the student's shows "Sandbox unavailable". A new goal is sent at the
  same time, in `PATCH /api/enrolments/{id}`.
- **Files:** `frontend/src/lib/sandbox.js`, `frontend/src/features/sandbox/components/TargetGradeSandbox.jsx`, `frontend/src/features/sandbox/hooks/useTermPlanSaver.js`, `frontend/src/pages/student/TargetGradeSandboxPage.jsx`, `frontend/src/components/SandboxSubjectPicker.jsx`

### F10. Grade computation rules (dynamic syllabus computation) — [BUILT]

- **Rules list (`/student/rules`):** rule cards with a bar, pie or table thumbnail (the choice is remembered), search, duplicate, and delete with a replacement rule.
- **Rule editor (`/student/rules/new`, `/student/rules/:ruleId`):**
  - name, tags (Graduate or Undergraduate) and schools
  - pill editor: drag or type a %, add, split, rename and delete criteria, up to 3 levels and 8 criteria per level
  - formula, and a pie or table view
  - save, save as new, discard, duplicate, delete
  - an impact-warning dialog
  - **Grading settings** (T-JM-63): score conversion (None, Linear base with its base, or Table
    with its rows), "Add up each criterion's scores", empty tasks (Not counted or Counted as zero),
    rounding (None or To a whole number), the passing grade, a grade scale and descriptors, each
    table with Add row and a remove button per row. A rule that isn't being edited shows them as a
    summary. Each setting's error shows under it
- **Who writes rules:** the student creates and edits them, and so does a professor, on the same pages at `/professor/rules` (`spec/roles/professor.md` §4, T-JM-70), also from a class record file (`spec/roles/professor.md` §12). The effective multipliers are applied automatically (§4).
- **Built** (owner decision, 2026-11-11; T-JM-52, T-JM-65, T-JM-72):
  - A subject a professor creates uses that professor's rule.
  - A subject a student creates uses a rule the student makes.
  - If a student-made subject is later linked to a professor's class, the professor's rule and task list replace its own, and the student's scores merge into them (`spec/roles/professor.md` §6).
- **Through the API** (`spec/api.md` §5.5): rules belong to their creator, and template rules
  (with no owner) can be read and duplicated by everyone, so "At least one grade computation
  rule must exist" no longer applies. A rule's usage counts the user's classes, and deleting a
  rule moves classes to its replacement; subjects have no default rule
  (`spec/data-model.md` §5). A rule's name is at most 100 characters, and must not repeat the
  name of the student's own rules or a template's.
- **A rule that can't be read** (T-JM-162) shows a message in place of that subject's grades. Every
  other subject works as usual.
- **After leaving a professor's class** (T-JM-162), the student's own subjects that used that
  professor's rule get the student's own copy, named as Duplicate names it.
- **Rules the student can only duplicate:** a template or a professor's class rule has no Edit or
  Delete, and its page says "A template rule. Duplicate it to make your own version." or "Your
  professor's rule. Duplicate it to make your own version." The list's note reads "Before
  deleting a rule: If subjects use the rule, choose a replacement rule for them. Template rules
  can't be deleted, but you can duplicate them."
- **Saving:** an edit is sent with the `updatedAt` it was loaded with; if someone changed the
  rule since (409), the page shows "This rule was changed since you opened it. Here is the newer
  version; make your changes again." with the newer rule.
- **Files:** `frontend/src/lib/rules.js`, `frontend/src/pages/student/GradeRules.jsx`, `frontend/src/pages/student/RuleDetailPage.jsx`, `frontend/src/features/grade-rules/hooks/useRuleEditor.js`, `frontend/src/features/grade-rules/components/{PillEditor,PillLevel,RuleCard,RuleBar,RuleFormula,RuleHierarchyTable,RulePieChart,RuleLegend,DeleteRuleDialog,DeleteRuleButton,RuleDialog,RuleSubjectList,RuleWarning}.jsx`

### F11. Historical analytics — [PARTIAL]

- **Built:**
  - per subject and term, a line of the expected term grade after each task, with ghost points, the target-reached marker, the 75% passing line, the plan line and a table fallback
  - the all-subjects chart on the Dashboard
- **Missing:** semester-over-semester GPA growth, and trends across subject categories.
- **Files:** `frontend/src/lib/history.js`, `frontend/src/features/history/components/{AllSubjectsHistory,SubjectGradeHistory,HistoryCard}.jsx`, `frontend/src/components/history-chart/{HistoryChart,HistoryChartFrame,HistoryTable,HistoryLegend,HistoryEmpty,HistoryTooltip}.jsx`, `frontend/src/hooks/usePointHover.js`, `frontend/src/lib/dom/cssColor.js`

### F12. Target-reached celebration — [BUILT]

Behaviour is in §4. It differs from the project details (§10, D3). Once a term is released, it fires on that term's official grade only (F27). `frontend/src/features/subjects/hooks/useSubjectDetail.js`, `frontend/src/features/subjects/components/CelebrationDialog.jsx`, `frontend/src/lib/celebration.js`, `frontend/src/assets/congrats-voice.mp3`

### F13. Navigation: sidebar, header, footer — [BUILT]

- **Desktop sidebar:** collapsible to icons, with its toggle or Ctrl/⌘+B. The minimised state is remembered in `compugrade-sidebar-minimized`.
- **Widths:** the sidebar starts minimised from 768 to 1023px and expanded at 1024px and wider, and becomes a phone menu at 767px or less (owner-approved change).
- **Contents:** for a student, enrolled subjects by semester and the sandbox button
  (`frontend/src/components/layout/StudentMenu.jsx`), or Simple view's menu (F29). Each other role
  has its own menu (T-JM-62, `frontend/src/components/layout/RoleMenu.jsx`): a professor Classes and
  Grade Rules ("YOUR TEACHING"); a parent Students ("YOUR STUDENTS"). Settings, Help (F30) and
  Logout are everyone's.
- **Logging out** (T-JM-166): the account's data leaves the screen at once, with "Logging you out…".
  If the API can't be reached or fails, the screen says "You may still be signed in on this device.
  Try again before you leave it.", with **Try again**, and not that the user is logged out.
- **Header:** user initials.
  - **The bell** (T-2), for a student: opens Recent Updates (F2a). A dot, and "2 new" for screen readers, mark updates since the student last opened it, on any device.
  - **The menu beside the name** (T-2), for every role: Settings, Help and Log out.
- **Footer:** not shown on the Grade Rules pages. Links to What's new (F26).
- **Files:** `frontend/src/components/layout/{Sidebar,Header,PageFooter}.jsx`, `frontend/src/hooks/useSidebarState.js`, `frontend/src/components/layout/AppSidebarProvider.jsx`, `frontend/src/components/ui/sidebar.jsx`

### F14. Account settings (`/settings`) — [PARTIAL]

- **Built:** on the shared page shell (sidebar, header and footer), with the sections as tabs and a "Help & Resources" link to the Help page (F30) on every one. The account is the signed-in user's, kept by the API (`spec/api.md` §5.2); the page shows its shape while it loads, and "couldn't load" with Try again. Sections:
  - Profile (read-only; the username line shows only when there is one)
  - Account (edit details and photo; the email is the sign-in name and is read-only; one that isn't confirmed yet is confirmed or corrected in the notice above, F1, and until then **Allow**, **Create a link** and the professor code say to do that first, T-JM-177). A chosen JPG or PNG is cropped to its centred square and resized to 256 by 256 px (JPEG) before it is saved. One still over 300 KB is refused with "This photo is too large.", and a file that can't be read shows "That image couldn't be read. Try another file." (T-26)
  - Account, **Parents and guardians** (students only, T-JM-55; `spec/roles/parent.md` §2,
    `spec/api.md` §5.2 and §5.7), in three parts, each with its loading, empty and "couldn't
    load" states. It starts with "A parent sees your official grades only after you agree.":
    - **Links and requests:** each parent's name, email, relationship and a badge: "Waiting for
      you", "Linked" or "Not approved" (with its note, if there is one). A request waiting for the
      student says "*Name* asks to see your official grades as
      your *relationship*." with **Allow** and **Decline**; one that no longer waits shows the
      API's "This request isn't waiting for your answer." Any other link or request has
      **Remove**, after a confirmation. With none: "No parents linked yet".
    - **Link for a parent:** "Create a link" shows a QR code, the link with **Copy link**, and the code,
      once, with when they stop working (48 hours later) and "Anyone you give this to can follow your
      official grades. Give it only to your parent or guardian."; a new one replaces the old one.
    - **Guardian details:** name, relationship and email of each parent or guardian, added,
      changed or removed (after a confirmation). Empty fields and an email that isn't one are
      caught in the browser with the API's own messages ("Full name is required.", "Enter a
      valid email address."). With none: "No guardian details yet", with "Add a guardian".
  - A link to the Privacy Notice (F31), for every role
  - **I'm 18 now** (F31), for a student whose parent or guardian agreed
  - Account, **Verification** (professors only, T-JM-171): "Verified", or "Not verified" ("Students
    and parents see "Not verified" beside your name.") with **Professor code** and **Verify**. Saving
    a changed name while verified first asks "Change your name?" ("You'll be shown as not verified
    until you type the professor code again.", **Keep my name** or **Change name**)
  - Security: the password change is real (`PUT /api/user/password`, F1's rules) and signs out the other sessions; Login Activity lists the real sessions and signs them out. Two-factor sign-in and the simulated verification code aren't offered; two-factor is `[PLANNED]` until a real second factor exists
  - Notifications, for a parent only, where the site can send emails: one switch, "Weekly email about new scores", saved at once (`spec/roles/parent.md` §8). Students and professors have no such section (T-JM-192)
  - Display: the reading preferences (F21) and, for a student, Simple view (F29), saved at once
  - Account Actions: "Download account data" saves a JSON file of everything the account owns; for a student, "Download your grades" saves their scores and grades as a CSV file (below); "Delete my account" (students and parents, after typing their password) deletes it and signs out, and isn't offered to professors; a deleted student's scores go from every class, finalized ones too, and each of those classes shows its professor that an account was deleted, with the date and no name (T-JM-161); the confirmed Log Out signs out (AUDIT B1, fixed in T-JM-6)
- **Every role** (T-JM-62): Settings opens for every role. The Profile badge names the role
  (Student, Professor or Parent); the student ID, program and year level, in
  Profile and Account, are a student's only. Back goes to the role's landing page.
- **Download your grades** (students only, in both views; T-3, owner decision, 2027-01-02): "Save your
  scores and grades from every semester as a CSV file, for Excel or Google Sheets." **Download** saves
  `compugrade-grades.csv`, made in the browser, and says "Your grades were downloaded."
  - One row for each task the app shows, the current semester first, then the newest: Semester, Academic
    year, Subject code, Subject, Professor, Term, Criterion, Task, Added by (Professor or You), Highest
    score, Official score, Your score, Official term grade, Expected term grade. Grades have up to 2
    decimals and repeat on each of the term's rows; no score or grade is an empty cell.
  - A subject with no tasks has one row with its details. A subject whose rule can't be read (F10) has
    its scores and no grades.
  - Names with ñ and accents open correctly in Excel. A text that starts with =, +, - or @ gets an
    apostrophe in front, as copying from the class record does, so a spreadsheet never runs it as a
    formula.
  - With no subject in any semester: "You have no grades to download yet." If a semester can't be loaded,
    nothing is saved and the usual message shows.
  - The consent screen (F31), which also has "Download account data", doesn't offer it.
- **Files:** `frontend/src/pages/settings/GlobalSettings.jsx`, `frontend/src/features/settings/hooks/useGlobalSettings.js`, `frontend/src/features/settings/resizePhoto.js`, `frontend/src/services/profile.js`, `frontend/src/features/settings/components/{ProfileSection,AccountSection,SecuritySection,NotificationsSection,AccountActionsSection,GuardiansSection,ParentLinks,ParentLinkCode,GuardianDetails,ConfirmRemoveDialog}.jsx`

### F15. Stored-data upgrade — removed

The browser database and its schema upgrade were removed in T-JM-6: every record lives in the API's database (`spec/data-model.md` §5).

### F16. Personalised subject emoji and accent colour — [PLANNED]

### F17. Visual progress metaphor: gauges — [BUILT]

- **Decision:** the project details describe a progress bar. Owner decision (2026-11-11): progress is shown as a gauge.
- **Subject Detail:** two ring gauges, official and expected. Each is filled with the term grade, clamped to 0–100, and has a marker at the target.
- **Sandbox:** the same gauge.
- **Planned:** enhancements to the gauge after the clean-up job (§2).
- **Files:** `frontend/src/components/GradeGauge.jsx`, used by `frontend/src/pages/student/SubjectDetail.jsx` and `frontend/src/features/sandbox/components/TargetGradeSandbox.jsx`

### F18. Conversational sandbox copy — [PARTIAL]

The result messages are plain instructions, for example "Score at least {x} on each of your {n} tasks left this term." There is no encouraging phrasing like the example in the project details. `frontend/src/features/sandbox/components/TargetGradeSandbox.jsx` (`SandboxResult`)

### F19. Supportive mascot in empty states and predictions — [PLANNED]

### F20. Professor and parent workspaces — [BUILT]

Built in the role workflow (T-JM-62 to T-JM-79, `docs/archive/ROLES_WORKFLOW.md`): each role signs in to
its own workspace (F1, `SPEC.md` §6), described in `spec/roles/professor.md` and
`spec/roles/parent.md`. A class record can be imported from and downloaded as a file
(`spec/roles/professor.md` §12); importing attendance stays `[PLANNED]`. The administrator workspace
built with them was removed (T-JM-116, T-JM-117).

### F21. Accessibility and reading preferences — [PARTIAL]

- **Built:** a **Display** section in Settings, after Security, with one switch so far: **Easier reading**, off by default. Its description: "More space between letters, words and lines, and headings in the body font." The section's line: "Choose how text looks on every screen." Turned off, every screen looks exactly as it does without the feature.
- **Easier reading** changes every screen at once, without a reload:
  - letter spacing 0.12 and word spacing 0.16 times the font size, and line height at least 1.5 for the body, small and caption roles (the levels in WCAG 2.2 SC 1.4.12, Text Spacing)
  - headings, the title roles and the header's title get about half: letter spacing 0.05 and word spacing 0.08 times the font size (owner decision, 2026-12-01)
  - headings in General Sans instead of the condensed Khand, at the same sizes and weight
  - no screen scrolls sideways or clips text at 320, 375, 768, 1024 and 1440
- **Saved on the account** (`profiles.display_preferences`, `spec/api.md` §5.2), so it follows the student to every device. The switch saves at once. If the save fails, the switch goes back and shows the API's message (`spec/api.md` §4).
- **Before the first screen draws,** the app applies the copy this browser last saved (`compugrade-display`), the sign-in page included. Once the account loads, the account's value replaces that copy. Signing out keeps the copy, so the same person's sign-in page still reads the same way; another account that signs in replaces it. Delete my account removes it.
- **Planned** (`docs/archive/ACCESSIBILITY_PLAN.md` §2): further options, a dark theme among them, each decided with the owner before it is built.
- **Files:** `frontend/src/features/settings/components/DisplaySection.jsx`, `frontend/src/hooks/useDisplayPreferences.js`, `frontend/src/index.css` (`data-reading`), `frontend/src/app/main.jsx` (applies the saved copy)

### F22. When a screen fails — [BUILT]

- If a screen throws an error while it renders, the app shows "Something went wrong" and "This screen ran into a problem. Reload the page, or go back to the Dashboard." instead of a blank page, with the buttons **Reload** (reloads the page) and **Go to the Dashboard** (a full page load of `/student/dashboard`; a signed-out visitor is then sent to `/`). The error is logged to the console (wording: owner decision, CP3, 2026-11-29).
- Errors in event handlers and asynchronous code aren't caught.
- **Files:** `frontend/src/components/ErrorBoundary.jsx`, used in `frontend/src/app/main.jsx`

### F23. Empty states — [BUILT]

- Every empty list or screen says which case it is (nothing yet, nothing matches, or not found), says how it fills or what to do, and offers the next step as a button. No area is left blank, and none says "nothing here" while its data is still loading (NN/g, "Designing Empty States in Complex Applications").
- **One pattern:** a short title that states the fact, one sentence, and at most two buttons, built from shadcn's `Empty` (`frontend/src/components/EmptyState.jsx`). The text never blames the student ("You have no…") and has no exclamation marks. Button labels use the same words as the buttons they point to.
- **Wording** (owner decision, 2026-11-30):

| Where | Title | Description | Button | Status |
| --- | --- | --- | --- | --- |
| Dashboard, grade history, no subjects | No grade history yet | Each subject's &lt;term&gt; grade shows here after its first scored task. | Add subject | [BUILT] |
| Enrolled Subjects, no subjects | No subjects yet | Add the subjects you're taking this semester to track their grades. | Add subject | [BUILT] |
| Enrolled Subjects, no match | No subjects match | Try another search, or show all subjects. | Clear search / Show all subjects | [BUILT] |
| Enrolled Subjects, "Needs attention" empty | Nothing needs attention | Subjects below the 75% passing grade show here. | — | [BUILT] |
| Dashboard and the bell, Recent Updates (F2a) | No updates yet | New scores and final grades from your professors show here. | — | [BUILT] |
| My Subjects, a semester with no subjects | No subjects in &lt;semester&gt; | Add a subject for this semester to track its grades. | Add subject | [BUILT] |
| Current Term Records, a term with no tasks at all | No &lt;term&gt; tasks yet | Your professor's tasks show here when they're posted. You can also add your own. | Add custom task | [BUILT] |
| Subject Detail, subject not available | This subject isn't available | It may have been removed, or it belongs to another account. | Back to My Subjects | [BUILT] |
| Subject Detail, rule deleted | This subject's grading rule was deleted | Choose another rule for it on the Grade rules page. | Go to Grade rules | [BUILT] |
| Sandbox, a term with no tasks (a note above the plan) | — | No &lt;term&gt; tasks yet, so this plan assumes one task per criterion. Change it in step 2. | — | [BUILT] |
| Grade rules, no rules | No rules yet | A rule says how each part of your work adds up to your grade. | New rule | [BUILT] |
| Rule page, rule not available | This rule isn't available | It may have been deleted. | All rules | [BUILT] |
| Sidebar, My Subjects list, no subjects (a line in the list, open or minimised) | No subjects yet | — | Add subject (opens the add form on My Subjects) | [BUILT] |
| Sandbox subject picker, no subjects | No subjects yet | Add a subject to plan its target grade here. | Add subject (opens the add form on My Subjects) | [BUILT] |

- **Current Term Records:** a term with no tasks at all shows its message once. When only some criteria are empty, each empty criterion keeps its own line ("No AT records for Midterm yet.").
- **"Not available" rows** may become the "Not found" page (T-JM-21) if that task decides so.
- **"Couldn't load" — [BUILT]** (T-JM-6): title "&lt;Your subjects&gt; couldn't be loaded", description "Check your connection and try again.", using `spec/api.md` §4's message when it applies, and a **Try again** button (`frontend/src/components/LoadError.jsx`). Used for your account (the route guard), your subjects (Dashboard, My Subjects; a line in the sidebar's list), this subject, this sandbox, your rules, this rule and your settings. While data loads, each area shows its shape with shadcn's `Skeleton`, and "Starting the server… This can take up to a minute." after 5 seconds.

### F24. Not found page — [BUILT]

- An address that matches no screen shows "This page doesn't exist" and "The link may be wrong, or the page has moved." instead of quietly opening the login page. It offers one way back, to the signed-in user's landing page: **Go to the Dashboard** (a student), **Go to Classes** (a professor) or **Go to Students** (a parent); **Go to the login page** otherwise. Like the error screen (F22), it has no sidebar.
- Through the API (T-JM-6): when the API answers 404 for a record (`spec/api.md` §4), the same page says "This doesn't exist any more" and "It may have been deleted, or it belongs to another account.", with the same way back.
- Subject Detail and the rule pages keep their own "isn't available" empty states (F23), which point back to their lists.
- **Files:** `frontend/src/pages/NotFound.jsx`, and the `path="*"` route in `frontend/src/app/App.jsx`.

### F25. QA task panel (test site only) — [BUILT]

For QA testers on the test site (`SPEC.md` §2; M18, changed by the owner on 2026-11-30). Files:
`frontend/src/features/qa/components/QaTaskPanel.jsx`, `frontend/src/components/layout/Header.jsx`,
`frontend/src/services/qa.js`, `backend/app/Http/Controllers/QaTaskController.php`,
`backend/app/Support/Qa/QaProgress.php`.

- **Who sees it:** a signed-in account that belongs to a QA tester (`users.qa_tester_id`), on a
  front end built with `VITE_QA_PANEL=true`. Production's build leaves the panel's code out, and
  its API refuses every QA route (`spec/api.md` §5.9). Other accounts never see it.
- **Where:** a "QA task" button in the header opens the panel, a sheet from the right; on phones
  the button is an icon, still named "QA task". It is on every signed-in screen with the header
  (all but Subject Detail's "isn't available" state), and shows only once the API has answered
  that the account is a tester's.
- **One task at a time, in order.** With no task open, the panel says "Ask for your next task when
  you're ready." and offers **Next task**, which opens the next task in `docs/qa/TASKS.md`'s order
  that the tester hasn't done or skipped and whose roles they all test. When none is left: "You've
  finished every task. Thank you!"
- **The open task** shows its number and title, the goal, and the roles it uses ("Use your
  accounts: student, parent"). It gives no help with the interface: no links to screens, no
  highlights, no guided tour.
- **A task in parts** (T-JM-58), one that uses several of the tester's accounts, lists its parts,
  each with the account it needs ("As your professor: …"), under "Part 1 of 2", with the current
  one marked and the finished ones marked "(done)". When the signed-in account isn't the one the
  current part needs, it says "This part needs your professor account. You're signed in as your
  student." **Next part** moves on; the task stays open whichever account is signed in.
- **A task that opens the next day** (T-JM-58) waits until the day after the tester finished the
  task before it, in Manila time. Until then the panel says "Your next task opens on Thursday, 3
  December, the day after your last one, as in a real term." instead of offering Next task.
- **Show steps** reveals the steps for a tester who is stuck, and records that they were used. Once
  shown, they stay shown for that task.
- **Done** asks "What was hard, confusing or missing?" in a text box; the task is finished only
  with an answer (empty: "Tell us what was hard, confusing or missing."). **Skip** asks "Why are you
  skipping this task?" the same way (empty: "Tell us why you're skipping this task."). Either one
  closes the task and the panel offers **Next task** again.
- **Progress belongs to the tester**, not the account: whichever of their role accounts is signed
  in sees the same task. It is kept in the database (`qa_assignments`), never on the host's disk,
  so a redeploy loses nothing.
- **The expected result** of each task is for the reviewer only and never reaches the browser.
- **The owner reads progress** with `php artisan qa:report [tester]`: each tester's tasks, whether
  each was done or skipped, whether the steps were used, and the feedback.
- States: couldn't load ("Your QA task couldn't be loaded", with "Try again"), and each action's
  button shows that it's working and can't be pressed twice (`spec/api.md` §6). If another of
  the tester's accounts changed the task meanwhile (409), the panel reads the task again.

### F26. What's new (`/changelog`) — [BUILT]

- A public page, open signed in or not and without the sidebar, that lists every version of CompUGrade newest first: its number, date and a one-line summary, with its changes grouped as Added, Changed, Removed or Fixed in words for users. The newest version's changes are open and the others folded under **What changed**; the newest is marked **Latest**. `CHANGELOG.md` lists the same versions for developers, with pull-request links.
- One way back: **Back to CompUGrade** (the signed-in user's landing page) or **Go to the login page**.
- The page footer and the login page link to it as **What's new**.
- **Files:** `frontend/src/pages/Changelog.jsx`, `frontend/src/features/changelog/`, the `/changelog` route in `frontend/src/app/App.jsx`.

### F27. Final grades, the grade review and past semesters — [BUILT] (T-JM-121, T-JM-122, T-JM-210)

Each term of a professor's class moves from entering scores to **under review** to **finalized** on its
own (`spec/roles/professor.md` §15). A finalized term has its official grade. The final grade is the
average of the terms, and is final once every term is. A student's own subject never does this: it
always works as F7 to F9 say.

**What shows in a term, by its status**

| | Entering scores | Under review | Finalized |
| --- | --- | --- | --- |
| The term's grade | as F2 and F7 say | **Midterm grade, under review**, with "Check before &lt;date&gt;" if the professor set one | **Prelim grade**, with a lock |
| Expected grade, target and plan line | shown | hidden | hidden |
| Sandbox | open | closed | closed |
| The student's own scores and custom tasks | count toward the expected grade | shown, not counted | shown, not counted, read-only |
| Grade review | — | open | kept, folded under "Your grade review" |

- **One rule everywhere:** a term that is under review or finalized counts official scores only, and
  the other terms work as before. The Dashboard, My Subjects, Subject Detail, the history charts, the
  sandbox and the celebration (F12) follow it, so the expected grade of a subject has the official
  grades of its released terms and the expected grades of the others.
- **Subject Detail's term tabs** say "Under review" or "Finalized" beside the term's name.
- **The course**, on Subject Detail once a term is released: **Final grade so far** ("From your
  professor's official scores."), each term's grade and status, and "It's final once every term is."
  It becomes **Final grade, under review** once every term is released, and **Final grade**, with a
  lock, once every term is finalized. The status ("Passing", "Below passing") in the subjects table
  follows the expected grade until every term is released, then the official final grade. When the
  rule counts empty tasks as 0 and one of the professor's tasks has no score, it also says "Tasks with
  no score count as 0."
- **The sandbox page** of a released term says "The sandbox is closed for Prelim", with that term's
  official grade and a link to a term that is open. Once every term is released it says "The sandbox is
  closed for this subject", with a link back to it.
- **With one period**, the class's one term is the course: its grade is **Final grade, under review**
  and then **Final grade**, there is no separate course card, and no term is named.
- **Which tasks count.** While entering scores, each task's row says **Official**, **Your score** or
  **Your own task**. Once the term is released, Current Term Records has two groups:
  - **Official grade:** every task of the professor's, with its official score or "No score"
  - **Not in the official grade:** the student's own scores on the professor's tasks, and their
    custom tasks
- **Reopened:** when the professor reopened the term, Subject Detail says when and shows the
  professor's reason.

**The grade review** (T-JM-122), on Subject Detail. Only the student sees it.

- **It is about one term**, the one chosen.
- **The difference:** the term's official grade beside its grade "with your own scores", and where
  the points come from, in up to three parts that always add up (`spec/grading-rules.md` §4):
  **Official score differs from yours**, **No official score** and **Your own tasks**. A part of
  0.0 is left out.
- **"Check these before your grade is final":** each task of the term whose official score is missing
  or differs from the student's, the largest effect on the term's grade first, each with **See**, which
  goes to its row.
- **Changed since release:** the term's official score changes made after its release (F7).
- With nothing to check: "Your official grade matches your own scores. Nothing to check." With no
  official grade: "No official grade yet."

**Past semesters**

- **My Subjects** lists the current semester and every other one the student has subjects in, newest
  first. A past semester has no Add subject.
- **A subject in a professor's class** is read-only for the student once its semester has passed: no
  scores, custom tasks, targets, sandbox changes or Remove. One line says why: "This semester has
  ended, so this subject can't be changed." The professor isn't locked out by the date.
- **A finalized term** is read-only in the same way, in any semester: "Prelim is finalized, so it can't
  be changed." Once every term is, or with one period: "The grades of this subject are finalized, so it
  can't be changed."
- **The student's own subjects** stay editable after their semester.
- Until every term is finalized, a student can still join the class (F4). Until a term is finalized,
  they can ask about a score in it (F28). Both also after the semester. Deleting the account (F14) is
  always possible.

### F28. Questions about a score — [BUILT] (T-JM-123)

A student can ask their professor about one score, with evidence, at any time until the grades of the
score's term are finalized, also after the semester has passed (owner decisions, 2026-12-23 and
2026-12-31).

- **Where:** each of the professor's tasks has a **More** menu (⋯) at the end of its row, with **Ask
  about this score**. Custom tasks and the student's own subjects have none.
- **The form:**
  - **Details** (required, up to 1000 characters)
  - **Include my score (18/20)**, on to start with, shown only when the student has one for the task.
    The professor sees a copy of the score as it was when the question was sent. Turned off, the
    professor isn't told the student has one
  - **Evidence** (optional): up to 3 files, JPG, PNG or PDF, up to 1 MB each. Photos are made smaller
    in the browser first (at most 1600 px on the longest side and about 500 KB). Above it: "Check that
    the photo shows only your own work. Cover other students' names or scores."
- **Limits** (T-JM-168): a photo is at most 4096 pixels on each side, and one student's evidence files
  together at most 20 MB. A file's name is saved with only letters, digits, spaces and `. - _ ( )`,
  and with the ending of its real type.
- A photo the browser can't open: "This photo can't be opened. Save it as a JPG or PNG and try
  again." If sending fails, the details and the files stay.
- **One open question per task.** After the professor replies, the student can ask again. While there
  is a question, the menu has **See your question**, which shows the question, its files and the reply.
- **Its status** shows on the task's row: **Sent**, **Seen by your professor**, **Answered**, or
  **Closed when grades were finalized** for one that got no reply. If the term is reopened, a closed
  question can be answered again.
- **Who sees it:** the student and the class's professor, nobody else.
- **Kept:** the question and its reply as long as the task. The files are deleted one year after every
  term is finalized, or two years after they were sent if they never are (owner decision,
  2026-12-23). "Download account data" (F14) has the questions and the files' names.

### F29. Simple view — [BUILT] (T-JM-139 to T-JM-142)

A second way to see the student's screens, for younger students or anyone who wants less on the
screen. The usual screens are called **Standard**. Simple view changes what is shown, never how a
grade is worked out: the same record has the same teacher's grade in both.

**Turning it on**

- **The student chooses** (owner decision, 2026-12-24). Settings, Display has a second switch,
  **Simple view**, off by default: "Bigger text and simpler screens, one thing at a time." Only a
  student has it. It works together with Easier reading (F21).
- **Creating a student account** asks "How should your screens look?", with **Standard** (chosen) and
  **Simple**, and "You can change this anytime in Settings." A preview shows what each looks like
  (T-JM-183), with made-up subjects and grades:
  - **From 1024 pixels wide,** one large preview beside the form, in place of the try-it hero (F1),
    follows the choice. Standard shows the Student Hub, with its chart and subjects table. Simple
    shows Home, with the next step and a subject card.
  - **Below that,** each choice has its own small picture of the same screen, without words.
  - Each has a short line: "Charts and every detail" for Standard, "Bigger text, one thing at a
    time" for Simple. Screen readers hear it with each choice, at every width, and skip the pictures.
  - The previews are pictures: nothing in them can be clicked or focused.
- It is saved on the account, and applied before the first screen draws, as F21 says for Easier
  reading. A professor's or parent's screens ignore it.
- It changes the open screen at once, and the addresses are the same in both views. Nothing is
  deleted by switching: draft scores, expected percentages and the sandbox's target are there again
  in Standard.

**Every Simple screen** has one main task and one main button. Buttons have an icon and words. Text
is 16px or larger, with 14px only for small labels, and controls are at least 48px tall. Its short,
kind sentences may end in an exclamation mark, unlike F23's. The API's messages, Settings and
Standard screens it leads to (a deleted rule opens Grade Rules) keep their own wording.

| Standard says | Simple view says |
| --- | --- |
| Official grade | Teacher's grade |
| Expected grade | Grade with my scores |
| Target grade | My goal |
| Passing | Doing well |
| Below passing | Needs help |
| No grades yet | No scores yet |
| Professor | Teacher |

**The grade shown and its status.** A card shows the teacher's grade. With none, it shows the grade
with the student's own scores, but not once every term's grades are released (F27). The status is that
of the grade shown (owner decision, 2026-12-24), so it can differ from Standard's, which follows the
expected grade. "No scores yet" means there is no grade to show. If the rule has its own descriptors,
Subject Detail adds "Your school calls this &lt;descriptor&gt;." While scores are entered, the
teacher's grade shows only once the teacher has given a score, so a rule that counts empty tasks as
zero doesn't show a grade before there is one.

**Left out** (one switch away in Standard): charts, search, filters, weights, draft scores,
upcoming-task counts, and Grade Rules in the menu.

**Menu:** Home, My Subjects, My Goal, Settings, Help and Log out.

**Home** (`/student/dashboard`): "Hi, &lt;first name&gt;!", one next step, and a card for each subject
of the current semester with its grade, status and **Open**. The next step is the first that applies:

1. No subjects: "Add your first subject."
2. A term's grade is under review: "Check your Midterm grade in &lt;subject&gt;.", opening that term.
   With one period: "Check your grade in &lt;subject&gt;."
3. The grade shown is below passing in a subject that isn't closed, the lowest first:
   "&lt;Subject&gt; needs a little help."
4. No subject has a score: "Add your first score."
5. Every subject is closed: "You're all done for this semester!" It opens My Subjects.
6. Otherwise: "You're doing well! See what you need for your goal." It opens My Goal.

A class invitation or a parent's request (F4) shows above the next step; an invitation says "Your
teacher invited you to &lt;subject&gt;.", with **Look at it**. "Confirm your email" (F1) shows there instead until the email is confirmed.

**My Subjects** (`/student/subject`): the same cards, each with **More**, which holds Remove, or Leave
for a professor's class (F5).
"See older subjects" opens past semesters (F27).

- **Add a subject** asks "What is your class code?", then **Find my class** and **Join**, with F4's
  linking question and preview when they apply.
- **I don't have a code** opens a short form: subject name, code, teacher, section and "How is it
  graded?". It lists only the shared template rules, starting on the one the student used last.
  With none used before, the student must choose: "Please choose a grading rule." It adds "Not
  sure? Ask your teacher for a class code."

**Subject Detail** (`/student/subject/:subjectId`)

- Without `?term=` it opens on the last term that has a score, or the first term.
- A gauge shows the grade, with a marker at my goal. "Grade with my scores" is a small line, shown
  when it differs from the teacher's grade.
- **My scores:** tasks under their criterion's name. A teacher's score is locked, "From your
  teacher". The others have a box and **Save my score**, which answers "Score saved!". Leaving the
  box saves too (F8).
- **Ask my teacher** on a teacher's task is F28, with its form, evidence and statuses.
- **More** holds attendance, changed scores and adding an own task, with its score if they have it (F8).
- **A term under review:** "Your Midterm grade is ready to check" ("Your final grade is ready to
  check" with one period), the date if there is one, and each task to check: "Your teacher has 15. You
  wrote 18." or "Your teacher has no score. You wrote 18." Where the points come from is under More.
  **A finalized term:** "Prelim grade" ("Final grade" with one period) with a lock. A closed term or
  subject says why, as F27 does.
- **The course,** with more than one period and once a term is released: **Final grade so far**, the
  teacher's final grade with its status, "From your teacher's scores." and "It's final once every term
  is." Once every term is finalized it is **Final grade**, with a lock. When the rule counts empty
  tasks as 0 and one of the professor's tasks has no score, it also says "Tasks with no score count
  as 0."

**My Goal**, in three steps

1. `/student/goal`, "Which subject?", lists the subjects with a term whose sandbox is open, and opens
   the term the sandbox would (F9). In Standard this address opens My Subjects.
2. The sandbox's address asks "What grade do you want?": the rule's passing grade, 80, 85 and 90
   (none below passing), or **Another number** from 0 to 100.
3. The answer:

| Result | Says |
| --- | --- |
| Needed, 90 or less | "You need 88 or more out of 100 on your next 2 tasks." "You can do this!" |
| Needed, above 90 | The same first sentence, then "That's a big goal. You can try a smaller one too." |
| Already reached | "You already reached your goal!" |
| Can't be reached | "This goal is too far for this term. The highest you can get is 82." |
| No tasks left | "All your tasks have scores. Your grade is 84." |

The answer says "Saving your goal…", then "Your goal is saved."

- Each open task shows its own number, "Quiz 3: 18 out of 20." Numbers needed are rounded up, so
  scoring them always reaches the goal. The highest possible grade is rounded down.
- **My goal is Subject Detail's target** for the term (F7). The sandbox's own target is never read
  or changed.
- **The plan uses saved scores alone** (owner decision, 2026-12-24): draft scores, upcoming counts and
  expected percentages set in Standard are ignored, and kept.
- A criterion with no task yet counts as one, and the answer says so: "This counts 1 Exam your
  teacher hasn't added yet." In a subject the student added, it says "you haven't added yet".

**Help** (F30) shows about six short questions in place of the full page.

- **Files:** `frontend/src/app/StudentView.jsx`, `frontend/src/hooks/useSimpleView.js`,
  `frontend/src/lib/simpleView.js`, `frontend/src/features/simple-view/`,
  `frontend/src/pages/student/simple/`,
  `frontend/src/features/auth/components/{ViewPreview,ViewPicture}.jsx`

### F30. Help page (`/help`) — [BUILT] (T-JM-136)

- For a signed-in account of any role, from **Help** in the sidebar and from Settings' "Help &
  Resources" on every section. It replaces both Help pop-ups.
- It has a search box, topics, and questions that open to their answers. Each role sees its own:
  - **Student:** Subjects and tasks, Grades and targets, Account settings
  - **Professor:** Classes and students, Scores and final grades, Account settings
  - **Parent:** Linking a student, Reading grades, Account settings
- A search with no match says "No matching questions", with **Show all questions**.
- Answers describe only what the app does. A student's "Can I save my grades as a spreadsheet?" points to
  Download your grades (F14).
- **Files:** `frontend/src/pages/{Help,SimpleHelp}.jsx`, `frontend/src/features/help/`

### F31. Privacy Notice and consent — [BUILT] (T-JM-128)

- **`/privacy`** shows the Privacy Notice (`spec/privacy-notice.md`) to everyone, signed in or not.
- **Registering:** a box, not ticked in advance, "I have read the Privacy Notice and agree to it."
  Without it: "Read the Privacy Notice and tick this box to continue." A student first answers "How old
  are you?" with **18 or older** or **Under 18**; without an answer: "Choose one." Under 18, **Your
  parent's or guardian's email** takes the box's place. The student's own email isn't accepted: "Use
  your parent's or guardian's own email, not yours." Where the site can't send emails: "This site can't
  send emails, so it can't ask your parent or guardian."
- **Waiting:** every address shows "Waiting for your parent or guardian", with the email the link went
  to, until when it works, **Send again**, **Use another email**, Download account data, Delete my
  account and Log Out. It opens by itself once they agree, or with a reload.
- **The email** ("A student needs your agreement") has no name, because the student typed it.
- **`/consent`,** from the link, works without an account. It shows the student's name, a short version
  of the notice and the notice itself, and asks for **Your full name**, **Your relationship to the
  student** and the box "I am this student's parent or legal guardian, and I agree to the Privacy Notice
  for them." Then **I agree** or **I don't agree**, which asks once more. After agreeing, the same link
  shows when, with **Take back my agreement**. An old or used link: "This link doesn't work any more.
  Ask the student to send a new one."
- **After a refusal,** an account used before shows "Your parent or guardian didn't agree", the day it
  will be deleted, and **Ask again**.
- **An account made before this** shows "Before you continue" once, with the same questions as
  registering. Its records stay.
- **I'm 18 now** in Settings shows the notice and the box. Then the student's own agreement counts, and
  the parent's link stops working.
- A change to the notice that matters gets a new version, and everyone is asked again.
