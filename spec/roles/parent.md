# CompUGrade — Parent role `[PLANNED]`

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11. Not built yet: the portal is T-JM-11, after the
administrator's workspace (T-JM-10). The student's side of §2 is built (T-JM-55).

A parent or guardian, linked to a student once an administrator has checked the link against the
school's guardian record, sees that student's official grades, read-only (`SPEC.md` §1, §8). They
can't change anything of the student's.

## 1. Account

- **Register** as Parent on the sign-in page (F1). The account is `active` at once: it shows
  nothing until a link is approved (§2).
- Until the portal is built, signing in shows "Login verified. This workspace is not available
  yet." (`SPEC.md` §6).
- **Settings** (`/settings`) works as for everyone else (F14). A parent's profile has no student
  number, program or year level.

## 2. Linking (owner decision, CP3, 2026-11-29)

**Every link is approved by an administrator** against the school's own guardian record
(`spec/roles/admin.md` §8), after the student has agreed to it (owner decision, 2026-11-29). A parent starts the request in one of three ways (the A/B variants).
Each parent is given one variant at random when they register, and keeps it.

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

## 3. Linked students (`/parent`)

A card for each linked student: name, program section, and their official subjects for the
current semester with each subject's official final grade and status (owner decision, CP3, 2026-11-29). A parent
with no linked student sees how to link one (§2), and any waiting request.

The status is worked out from the official final grade, with the student's thresholds:
"Passing" at 75 or more, "Below passing" under 75, and "No grades yet" when there is none
(`spec/grading-rules.md` §4). The student's own status uses the expected grade.

## 4. A student's subjects (`/parent/students/:studentId`)

- A semester picker, and the student's official subjects for that semester (professors' classes
  only; owner decision, CP3, 2026-11-29): code, name, professor, section, official final grade and status.
- **A subject** opens, read-only:
  - term tabs (Prelim, Midterm, Finals), as on Subject Detail (F7)
  - the official term grade, and the official final grade
  - for each criterion of the class's rule, the professor's tasks with their official scores, or
    "No score yet"
- Grades are computed in the browser with `frontend/src/lib/grades.js`, from official scores only.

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
students listed under it) and Settings. Every list and screen follows F23's pattern; T-JM-11
writes the wording here through the protocol before it builds them.

## 7. Not in this version

- email or SMS summaries and alerts when grades are posted or drop below a threshold
  (`SPEC.md` §8)
- messages to professors
- whether an adult student must also consent to a link (T-JM-27)
