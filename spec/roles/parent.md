# CompUGrade — Parent role `[BUILT]`

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11. Built: the student's side of §2 (T-JM-55), the
parent's side (T-JM-76) and the portal, §3 to §6 (T-JM-77).

A parent or guardian, linked to a student once an administrator has checked the link against the
school's guardian record, sees that student's official grades, read-only (`SPEC.md` §1, §8). They
can't change anything of the student's.

## 1. Account

- **Register** as Parent on the sign-in page (F1). The account is `active` at once: it shows
  nothing until a link is approved (§2).
- Signing in opens Students, `/parent` (`SPEC.md` §6).
- **Settings** (`/settings`) works as for everyone else (F14). A parent's profile has no student
  number, program or year level.

## 2. Linking (owner decision, CP3, 2026-11-29) — `[BUILT]` (T-JM-55, T-JM-76)

**Every link is approved by an administrator** against the school's own guardian record
(`spec/roles/admin.md` §8), after the student has agreed to it (owner decision, 2026-11-29). A parent starts the request in one of three ways (the A/B variants).
Each parent is given one variant at random when they register, and keeps it. A parent account
made before the variants existed gets one the first time it signs in (T-JM-76).

**The student's side.** In Settings, Account, "Parents and guardians", the student can:

- enter their guardian details: name, relationship (for example Mother, Guardian) and email, for
  each parent or guardian (variant B uses them)
- press "Create a link code" (variant A). The code (8 letters and digits) is shown once, with when
  it expires (48 hours later). A new code replaces the old one
- see each link and request: the parent's name and email, and whether it is waiting for them,
  waiting for the school, or approved

**The parent's side.** In the portal, "Link a student", the parent gives their relationship to the
student and then, depending on their variant:

- **A, a link code:** the code the student gave them. If it's wrong or expired: "This code isn't
  valid. Ask the student for a new one." A used code stops working.
- **B, guardian details:** the student's student number, and their own name and email exactly as
  the student entered them. If they don't match the student's guardian details: "These details
  don't match a student's guardian details. Ask the student to check their Settings."
- **C, the student's name and number:** the student's full name and student number. The answer is
  always "Request sent. The student and the school will check it.", whether or not a student matches, so the
  form can't be used to find out who is a student.

**"Link a student" as built (T-JM-76).** On `/parent`, a "Link a student" card with the
variant's line and fields, all required, checked in the browser with the API's own messages:

| Variant | Line | Fields |
| --- | --- | --- |
| A | "Ask the student to create a link code in their CompUGrade settings and give it to you." | **Relationship**, **Link code** |
| B | "Use the student's student number, and your name and email exactly as the student entered them in their guardian details." | **Relationship**, **Student number**, **Your full name**, **Your email** |
| C | "Give the student's full name and student number. The student and the school check every request." | **Relationship**, **Student's full name**, **Student number** |

- **Relationship** suggests "e.g. Mother, Guardian". Empty fields: "Relationship is required.",
  "Enter the link code.", "Student number is required.", "Full name is required.", "Email is
  required."; a wrong email: "Enter a valid email address."; anything too long: "Use
  &lt;n&gt; characters or fewer."
- **Send request** sends it. Once sent, the form empties and says "Request sent. The school will
  check it." (A) or "Request sent. The student and the school will check it." (B and C). A's and
  B's refusals show under the form, word for word as above, and so do "You're already linked to
  this student, or waiting for the school to confirm." and the five-a-minute limit's "Too many
  attempts. Try again in a minute."
- **Requests** lists the parent's requests that aren't approved, newest first: the student's
  name, "as &lt;relationship&gt;", and "Waiting for the student to confirm",
  "Waiting for the school to confirm" or "Not approved" with "This request wasn't approved." and,
  when the school wrote one, "The school's note: &lt;note&gt;". The list shows only when there is
  a request.

**Then, for every variant:**

1. **The student agrees.** A request made with guardian details (B) or the student's name and
   number (C) first waits for the student, in Settings, "Parents and guardians": "*Name* asks to
   see your official grades as your *relationship*.", with **Allow** and **Decline**. The parent
   sees "Waiting for the student to confirm". A request made with a link code (A) skips this
   step: making the code and giving it to the parent is the student's agreement. **Decline** ends
   the request, and the parent sees "This request wasn't approved." Nothing tells the parent
   whether the student or the school said no.
2. The request then waits for an administrator, who checks it against the school's guardian
   record and approves or rejects it (with a note). The parent sees "Waiting for the school to
   confirm" until then.
3. **Once approved**, the parent sees the student, and the student sees the parent under "Parents
   and guardians".
4. **Removing:** the student can remove a linked parent or a waiting request, and a parent can
   remove a linked student, each after a confirmation. An administrator can also remove a link
   (`spec/roles/admin.md` §8).

A student can have several linked parents, and a parent several linked students.

**The A/B test** compares the variants by the share of parents who send a request, how long it
takes, and the share of requests approved, from the request records only (each records its
variant). Every parent gets a variant at random, on the test site and in production alike, until
the owner ends the test and keeps one variant (owner decision, 2026-12-01; privacy review PR6).

## 3. Linked students (`/parent`) — `[BUILT]` (T-JM-77)

A card for each linked student: name, program section, and their official subjects for the
current semester with each subject's official final grade and status (owner decision, CP3, 2026-11-29). A parent
with no linked student sees how to link one (§2), and any waiting request.

The status is worked out from the official final grade, with the student's thresholds:
"Passing" at 75 or more, "Below passing" under 75, and "No grades yet" when there is none
(`spec/grading-rules.md` §4). The student's own status uses the expected grade.

- **A card for each linked student**, by name: the student's name (opening their subjects, §4),
  "&lt;section&gt; · your &lt;relationship&gt;" ("No section yet" without one), and their
  official subjects in the current semester ("&lt;Semester&gt; &lt;year&gt;"): each subject's
  code and name, its official final grade (one decimal, "—" with none) and status; the
  semester's name above them. With none:
  "No official subjects this semester" ("Subjects show here once the student is in their
  professors' classes."). Each card has its own loading and "couldn't load" state.
- **Remove** on each card opens "Remove the link with &lt;name&gt;?" ("You won't see their
  grades any more. To follow them again, send a new request."), with **Keep it** and **Remove
  link**; the link is deleted (`DELETE /api/parent-links/{id}`), and the student sees that it's
  gone.
- With no linked student: "No linked students yet" ("A student shows here once the school
  approves your link."). The requests and "Link a student" follow (§2).
- The sidebar lists the linked students under Students, each opening their subjects.

## 4. A student's subjects (`/parent/students/:studentId`) — `[BUILT]` (T-JM-77)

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
  official subject: code and name, "&lt;professor&gt; · &lt;section&gt;", its official final
  grade (one decimal) and status, and **View grades**. With none: "No official subjects in
  &lt;semester&gt;" ("Subjects show here once the student is in their professors' classes.").
- **A subject** (`?subject=<enrolmentId>&term=<term>`): "All subjects" replaces "All students"
  and goes back to the list; the title is "&lt;code&gt; &lt;name&gt;", with "&lt;professor&gt; ·
  &lt;section&gt; · &lt;semester&gt;". The class's own terms (`spec/roles/professor.md` §8) as
  buttons when it has more than one; "&lt;term&gt; grade" and "Final grade", two decimals, each
  with its status. Then each criterion of the rule, named with its parents ("Classwork · AT")
  and its share ("· 49%"), and its tasks in the term: the title and "&lt;score&gt; /
  &lt;max&gt;", or "No score yet". A criterion with no task in the term: "No tasks yet."
- A student who isn't linked to the parent (or whose link was removed, or isn't approved yet):
  "This student isn't available" ("The link may have been removed, or it isn't approved yet."),
  with **Back to Students**. A subject that isn't theirs: "This subject isn't available" ("It
  isn't one of the student's official subjects in this semester.").

## 5. What a parent can't do

- Change anything of the student's: scores, subjects, targets, rules or Settings.
- See self-reported scores, custom tasks, targets, the sandbox or expected grades (owner decision,
  CP3, 2026-11-29).
- See a student whose link an administrator hasn't approved.
- See a student's own subjects that aren't official yet (owner decision, CP3, 2026-11-29).

## 6. Screens

| Route | Screen |
| --- | --- |
| `/parent` | Linked students, and "Link a student" |
| `/parent/students/:studentId` | One student's subjects, and a subject's official grades |
| `/settings` | Settings (F14) |

Every screen follows `AGENTS.md` §7.

After signing in, a parent lands on `/parent`. The sidebar has Students (with the linked
students listed under it, T-JM-77) and Settings. Every list and screen follows F23's pattern,
with the wording in §2 to §4.

## 7. Not in this version

- email or SMS summaries and alerts when grades are posted or drop below a threshold
  (`SPEC.md` §8)
- messages to professors
- whether an adult student must also consent to a link (T-JM-27)
