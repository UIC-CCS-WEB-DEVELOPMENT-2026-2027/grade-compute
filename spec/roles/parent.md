# CompUGrade — Parent role `[BUILT]`

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11. Built: the student's side of §2 (T-JM-55), the
parent's side (T-JM-76) and the portal, §3 to §6 (T-JM-77).

A parent or guardian, linked to a student who has agreed to it, sees that student's official
grades, read-only (`SPEC.md` §1, §8). They can't change anything of the student's.

## 1. Account

- **Register** as Parent on the sign-in page (F1). The account is `active` at once: it shows
  nothing until a student has agreed to a link (§2).
- Signing in opens Students, `/parent` (`SPEC.md` §6). Until the parent's email is confirmed, "Link
  a student" shows "Confirm your email" (F1) instead of its form; students already linked stay
  (T-JM-177).
- **Settings** (`/settings`) works as for everyone else (F14). A parent's profile has no student
  number, program or year level.

## 2. Linking (owner decisions, CP3, 2026-11-29, and 2026-12-23) — `[BUILT]` (T-JM-55, T-JM-76, T-JM-115)

**Every link is approved by the student, and only by the student.** A parent starts it in one of
two ways, whichever suits them. A third way, by the student's name and student number, was removed
(T-JM-169, owner decision, 2026-12-25); links made with it stay, and a request still waiting can be
answered.

**The student's side.** In Settings, Account, "Parents and guardians", the student can:

- enter their guardian details: name, relationship (for example Mother, Guardian) and email, for
  each parent or guardian (the guardian details way uses them)
- press "Create a link". It shows, once, a QR code, the link with **Copy link**, and the link code (8
  letters and digits) for typing, with when they expire (48 hours later). All three are the same code:
  it works once, and a new one replaces it
- see each link and request: the parent's name and email, and whether it is waiting for them or
  linked

**The parent's side.** On `/parent`, a "Link a student" card starts with **How do you want to
link?**, a choice of two ways with the link code first. The fields under it follow the choice;
changing it keeps the relationship. All fields are required, and are checked in the browser with
the API's own messages:

| Way | Line | Fields |
| --- | --- | --- |
| **Link code** | "Ask the student to create a link in their CompUGrade settings. Open it, or type its code here." | **Relationship**, **Link code** |
| **Guardian details** | "Use the student's student number, and your name and email exactly as the student entered them in their guardian details." | **Relationship**, **Student number**, **Your full name**, **Your email** |

**A student's link** (`/link`) fills in the code. Someone signed out registers, with Parent already
chosen, or logs in, and then finds "Link a student" with the code in it. A signed-in parent goes
straight there. Any other account sees "This link is for a parent's account. Log out, then open it
again." The code stays in the browser: it follows the # in the address, so no server or log sees it.

- **A link code** that is wrong, expired or used: "This code isn't valid. Ask the student for a new
  one." A used code stops working.
- **Guardian details** that don't match: "These details don't match a student's guardian details.
  Ask the student to check their Settings."
- **After a decline** (T-JM-169, owner decision, 2026-12-25), the same parent can't send that student
  another request: "This student didn't approve your request. Ask them for a link code." A link code
  from the student still links at once.
- **Relationship** suggests "e.g. Mother, Guardian". Empty fields: "Relationship is required.",
  "Enter the link code.", "Student number is required.", "Full name is required.", "Email is
  required."; a wrong email: "Enter a valid email address."; anything too long: "Use
  &lt;n&gt; characters or fewer."
- **Send request** sends it (**Link student** with a link code). Once sent, the form empties and
  says "Linked. You can now follow this student's official grades." (a link code) or "Request sent.
  The student will check it." (guardian details). Refusals show under the form, and so do "You're
  already linked to this student, or waiting for them to confirm." and the five-a-minute limit's
  "Too many attempts. Try again in 45 seconds.", with the time left.
- **Requests** lists the parent's requests that aren't approved, newest first: "Student number
  &lt;number&gt;", as the parent typed it ("A student" for a request from before T-JM-169), "as
  &lt;relationship&gt;", and "Waiting for the student to confirm" or "Not approved" with "This
  request wasn't approved." and, when it has a note, "Note: &lt;note&gt;". The student's name shows
  only once they agree. A request the student declined stays in both lists and can't be removed. The
  list shows only when there is a request.

**Then:**

1. **The student agrees.** Making a link code and giving it to the parent is the student's
   agreement, so a right code links at once. A request made with the guardian details waits for the
   student. A notice above their subjects, in both views, says so, with **Review**, which opens
   Settings, "Parents and guardians": "*Name* asks to see your official grades as your
   *relationship*.", with **Allow** and **Decline**. **Allow** links them at once. **Decline** ends
   the request, and the parent sees "This request wasn't approved."; only a link code works after that.
2. **Once linked**, the parent sees the student, and the student sees the parent under "Parents
   and guardians".
3. **Removing:** the student can remove a linked parent, and a parent can remove a linked student
   or their own request, each after a confirmation.

A student can have several linked parents, and a parent several linked students.

**Requests from before 2026-12-23.** Every request still waiting when the school's approval step was
removed became "Not approved", with the note "The school approval step was removed. Ask the student
for a new link."

## 3. Linked students (`/parent`) — `[BUILT]` (T-JM-77)

A card for each linked student: name, program section, and their official subjects for the
current semester with each subject's official final grade and status (owner decision, CP3, 2026-11-29). A parent
with no linked student sees how to link one (§2), and any waiting request.

The status is worked out from the official final grade, with the student's thresholds:
"Passing" at 75 or more, "Below passing" under 75, and "No grades yet" when there is none
(`spec/grading-rules.md` §4). The student's own status uses the expected grade;
in Simple view it uses the grade shown on the card (F29).

- **A card for each linked student**, by name: the student's name (opening their subjects, §4),
  "&lt;section&gt; · your &lt;relationship&gt;" ("No section yet" without one), and their
  official subjects in the current semester ("&lt;Semester&gt; &lt;year&gt;"): each subject's
  code and name, its official grade (one decimal, "—" with none) and status; the
  semester's name above them. The grade says "Grade so far" until the professor has released every
  term's grades, then "Final grade". Each subject opens its page (§4). With none:
  "No official subjects this semester" ("Subjects show here once the student is in their
  professors' classes."). Each card has its own loading and "couldn't load" state.
- **New scores** on each card: the official scores first entered in the last 14 days in the current
  semester, newest first, at most five: "&lt;code&gt; · &lt;task&gt;", "&lt;score&gt; / &lt;max&gt;"
  and the date. Each opens its subject at its term. With none, the list isn't shown. A corrected score
  isn't new.
- **Remove** on each card opens "Remove the link with &lt;name&gt;?" ("You won't see their
  grades any more. To follow them again, send a new request."), with **Keep it** and **Remove
  link**; the link is deleted (`DELETE /api/parent-links/{id}`), and the student sees that it's
  gone.
- With no linked student: "No linked students yet" ("A student shows here once they agree to your
  link."). The requests and "Link a student" follow (§2).
- The sidebar lists the linked students under Students, each opening their subjects.

## 4. A student's subjects (`/parent/students/:studentId`) — `[BUILT]` (T-JM-77)

- Beside each professor's name: their email, and "Not verified" until they are (F3, T-JM-171).
- A semester picker, and the student's official subjects for that semester (professors' classes
  only; owner decision, CP3, 2026-11-29): code, name, professor, section, official final grade and status.
- **A subject** opens, read-only:
  - term tabs (Prelim, Midterm, Finals), as on Subject Detail (F7)
  - the official term grade, and the official final grade
  - for each criterion of the class's rule, the professor's tasks with their official scores, or
    "No score yet"
- Grades are computed in the browser with `frontend/src/lib/grades.js`, from official scores only.
- **As built:** "All students" goes back to `/parent`. The title is the student's name, with
  "&lt;section&gt; · your &lt;relationship&gt;". **Semester** lists last academic year's
  semesters and this one's (`?semester=first-2026-2027`), the current one by default. Each
  official subject: code and name, "&lt;professor&gt; · &lt;section&gt;", its official
  grade (one decimal), called "Grade so far" or "Final grade" as on the card (§3), its status, and
  **View grades**. With none: "No official subjects in
  &lt;semester&gt;" ("Subjects show here once the student is in their professors' classes.").
- **A subject** (`?subject=<enrolmentId>&term=<term>`): "All subjects" replaces "All students"
  and goes back to the list; the title is "&lt;code&gt; &lt;name&gt;", with "&lt;professor&gt; ·
  &lt;section&gt; · &lt;semester&gt;". The class's own terms (`spec/roles/professor.md` §8) as
  buttons when it has more than one; "&lt;term&gt; grade" and the overall grade, two decimals, each
  with its status. The overall grade is "Grade so far" ("From the scores posted so far. It can still
  change.") until the professor has released every term's grades, then "Final grade". Then each criterion
  of the rule, named with its parents ("Classwork · AT")
  and its share ("· 49%"), and its tasks in the term: the title and "&lt;score&gt; /
  &lt;max&gt;", or "No score yet". Where the class counts empty tasks as zero: "No score yet. It
  counts as 0 until there is one." A criterion with no task in the term: "No tasks yet."
- **Under review or finalized** `[BUILT]` (T-JM-121, T-JM-210): once the professor releases a term's
  grades (`spec/roles/professor.md` §15), that term's grade has a badge, "Under review" or
  "Finalized". The official final grade has one once every term is released: here, in the list and on
  the student's card (§3). The student can still ask about a score while its term says "Under review",
  so the grade may change.
- **A deactivated student** (T-JM-161): here and on the student's card (§3), "This student's account is
  deactivated, so their grades aren't shown." The link stays, and the grades come back when the
  account is active again.
- A student who isn't linked to the parent (or whose link was removed, or isn't approved yet):
  "This student isn't available" ("The link may have been removed, or it isn't approved yet."),
  with **Back to Students**. A subject that isn't theirs: "This subject isn't available" ("It
  isn't one of the student's official subjects in this semester.").

## 5. What a parent can't do

- Change anything of the student's: scores, subjects, targets, rules or Settings.
- See self-reported scores, custom tasks, targets, the sandbox or expected grades (owner decision,
  CP3, 2026-11-29).
- See a student who hasn't agreed to the link.
- See the student's grade review, their questions about a score, or the reason a professor reopened
  the grades (F27, F28).
- See a student's own subjects that aren't official yet (owner decision, CP3, 2026-11-29).

## 6. Screens

| Route | Screen |
| --- | --- |
| `/parent` | Linked students, and "Link a student" |
| `/parent/students/:studentId` | One student's subjects, and a subject's official grades |
| `/link` | A student's link; opens registration, Log In or Students |
| `/stop-emails` | Stops the weekly email, without signing in |
| `/settings` | Settings (F14) |
| `/help` | Help (F30) |

Every screen follows `AGENTS.md` §7.

After signing in, a parent lands on `/parent`. The sidebar has Students (with the linked
students listed under it, T-JM-77), Settings and Help. Every list and screen follows F23's pattern,
with the wording in §2 to §4.

## 7. Not in this version

- texts (SMS), and alerts when a grade drops below a threshold (`SPEC.md` §8)
- messages to professors
- a parent account kept only on the device, with no registration (T-JM-126)

## 8. Weekly email — `[BUILT]` (T-JM-196)

Where the site can send emails (`SPEC.md` §6), a parent gets one email a week when there are new
official scores, if the student agreed.

- **The student decides** when creating a link and when pressing **Allow**: "What can this parent
  get?", with **Grades, and a weekly email when there are new scores** and **Grades only**. Neither is
  chosen in advance; without an answer: "Choose what this parent can get." Later, a **Weekly email**
  switch beside each linked parent changes it. Links made before this start with it off.
- **The parent** gets the emails without doing anything, and is told when linking: "We'll email you
  once a week when there are new scores. You can turn this off in Settings." Settings, Notifications
  has one switch, "Weekly email about new scores", names any linked student who hasn't agreed, and
  says when the parent still has to confirm their email.
- **The email:** "New scores in CompUGrade": "New scores were posted for a student you follow. Sign in
  to see them.", with **See the scores** and **Stop these emails**. It never has a name, a subject or a
  grade. One email covers all of a parent's students.
- **Stop these emails** opens `/stop-emails`, which works without signing in and asks once: "Stop the
  weekly emails?", with **Stop them**. Then: "You won't get these emails any more. You can turn them on
  again in Settings."
- **When:** at most once every 7 days, when an official score in the current semester was first entered
  since the last email and since the student agreed, within the last 14 days. A corrected score or a
  released grade sends nothing. A deactivated student or parent, an unconfirmed email and a removed
  link send nothing.
- At most 50 are sent a day on a site; the parents who waited longest are first.
