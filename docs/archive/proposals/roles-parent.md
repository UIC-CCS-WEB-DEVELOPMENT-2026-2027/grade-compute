# Draft: `spec/roles/parent.md`

**A draft, not the spec** (T-JM-16, 2026-11-28). It shows how `spec/roles/parent.md` would read once
approved. T-JM-1 writes it into the spec through the protocol in `AGENTS.md` §2. The portal is built
later, in T-JM-11. Shared rules are linked, not repeated: grading maths in
`spec/grading-rules.md` §4, tables in `spec/data-model.md` §5 (draft: [`data-model.md`](data-model.md)),
endpoints in `spec/api.md` (draft: [`api.md`](api.md)), access in `SPEC.md` §6 (draft:
[`scope.md`](scope.md)).

The data privacy review (T-JM-27) may change this draft, especially §2: it asks how a
parent–student link is verified. Its answer comes before the portal is built.

## Open questions

The text below follows the recommended answers, except where the owner chose another at CP3
(2026-11-29; [`README.md`](../../proposals/README.md)): R1 (replaced by M2) and R3.

**R1. How is a parent linked to a student?**
Recommended: **the student makes a link code in Settings and gives it to the parent**, who enters
it in their portal. A code works once and expires after 48 hours. The student sees every linked
parent and can remove one at any time.
Reason: most Phase 1 students are adults, so the link should need their consent, and making the
code is that consent. It needs no administrator and no email service. A parent can't link to a
student by guessing an email.
**CP3 answer (M2, M19): an administrator approves every link** against the school's own guardian
record, because a code or details the student controls don't stop a student, or a stranger the
student helps, from faking a parent account. How the parent starts the request is A/B tested with
three variants: a link code from the student, guardian details that must match the student's
Settings, or the student's name and number only. Every variant ends with the administrator.

**R2. What does a parent see?**
Recommended: **official data only:** each linked student's subjects, the official scores of the
professor's tasks, and the official term and final grades with their status. Never self-reported
scores, custom tasks, targets, the sandbox or expected grades (`SPEC.md` §6, open question S5).
Reason: official grades are what "a transparent window into their child's progress"
(`docs/project_details.md`) needs. The rest is the student's own planning space.

**R3. What does a parent see for a student-made subject?**
Recommended: **the subject is listed, with "No official scores yet: this subject isn't linked to
a professor's class."**
Reason: every score in a student-made subject is self-reported (F6), so showing grades there would
break R2. Listing the subject still tells the parent it exists.
**CP3 answer: it isn't listed** until it is official: a professor's class, which a student-made
subject becomes once an administrator links it and the student confirms
(`spec/roles/admin.md` §5).

**R4. Is the status a parent sees worked out the same way as the student's?**
Recommended: **no: from the official final grade**, with the same thresholds ("Passing" at 75 or
more, "Below passing" under 75, "No grades yet" when there is none; `spec/grading-rules.md` §4).
The student's own status uses the expected grade.
Reason: the expected grade includes self-reported scores, which the parent doesn't see.

---

# CompUGrade — Parent role [PLANNED]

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

## 2. Linking (open question R1, CP3 answer M2)

**Every link is approved by an administrator** against the school's own guardian record
(`spec/roles/admin.md` §8). A parent starts the request in one of three ways (the A/B variants).
Each parent is given one variant at random when they register, and keeps it.

**The student's side.** In Settings, Account, "Parents and guardians", the student can:

- enter their guardian details: name, relationship (for example Mother, Guardian) and email, for
  each parent or guardian (variant B uses them)
- press "Create a link code" (variant A). The code (8 letters and digits) is shown once, with when
  it expires (48 hours later). A new code replaces the old one
- see each link and request: the parent's name and email, and whether it is waiting or approved

**The parent's side.** In the portal, "Link a student", the parent gives their relationship to the
student and then, depending on their variant:

- **A, a link code:** the code the student gave them. If it's wrong or expired: "This code isn't
  valid. Ask the student for a new one." A used code stops working.
- **B, guardian details:** the student's student number, and their own name and email exactly as
  the student entered them. If they don't match the student's guardian details: "These details
  don't match a student's guardian details. Ask the student to check their Settings."
- **C, the student's name and number:** the student's full name and student number. The answer is
  always "Request sent. An administrator will check it.", whether or not a student matches, so the
  form can't be used to find out who is a student.

**Then, for every variant:**

1. The request waits for an administrator, who checks it against the school's guardian record
   and approves or rejects it (with a note). The parent sees "Waiting for the school to confirm"
   until then.
2. **Once approved**, the parent sees the student, and the student sees the parent under "Parents
   and guardians".
3. **Removing:** the student can remove a linked parent or a waiting request, and a parent can
   remove a linked student, each after a confirmation. An administrator can also remove a link
   (`spec/roles/admin.md` §8).

A student can have several linked parents, and a parent several linked students.

**The A/B test** compares the variants by the share of parents who send a request, how long it
takes, and the share of requests approved, from the request records only (each records its
variant). Whether parents must be told about the test, and asked first, is for the privacy review
(T-JM-27). When the test ends, the owner keeps one variant.

## 3. Linked students (`/parent`)

A card for each linked student: name, program section, and their official subjects for the
current semester with each subject's official final grade and status (open question R4). A parent
with no linked student sees how to link one (§2), and any waiting request.

## 4. A student's subjects (`/parent/students/:studentId`)

- A semester picker, and the student's official subjects for that semester (professors' classes
  only; open question R3): code, name, professor, section, official final grade and status.
- **A subject** opens, read-only:
  - term tabs (Prelim, Midterm, Finals), as on Subject Detail (F7)
  - the official term grade, and the official final grade
  - for each criterion of the class's rule, the professor's tasks with their official scores, or
    "No score yet"
- Grades are computed in the browser with `frontend/src/lib/grades.js`, from official scores only.

## 5. What a parent can't do

- Change anything of the student's: scores, subjects, targets, rules or Settings.
- See self-reported scores, custom tasks, targets, the sandbox or expected grades (open question
  R2).
- See a student whose link an administrator hasn't approved.
- See a student's own subjects that aren't official yet (open question R3).

## 6. Screens

| Route | Screen |
| --- | --- |
| `/parent` | Linked students, and "Link a student" |
| `/parent/students/:studentId` | One student's subjects, and a subject's official grades |
| `/settings` | Settings (F14) |

Every screen follows `AGENTS.md` §7.

## 7. Not in this version

- email or SMS summaries and alerts when grades are posted or drop below a threshold
  (`SPEC.md` §8)
- messages to professors
- whether an adult student must also consent to a link (T-JM-27)
