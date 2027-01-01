# A better parent workflow

**Status:** the owner approved the three parts, the choices in §8 and the spec text in §9 on 2026-12-30.
The spec text needs a second yes before it is written (`AGENTS.md` §2). The plan for the first part is
[`parent-workflow-plan.md`](parent-workflow-plan.md).

## 1. Why

A parent has to remember to sign in and look, linking takes both people several steps, and a running
grade is labelled "Final grade". A parent should link in a minute, read a grade correctly, and hear from
CompUGrade when there is something new.

**Not part of this:** attendance, targets and self-reported scores for parents (owner decision, CP3,
2026-11-29), texts (SMS), messages to professors (T-JM-36), advice on low grades (T-JM-39), a parent
account kept only on the device (T-JM-126), and notifications for students and professors.

**It would be a failure if** a parent got an email the student hadn't agreed to, an email showed a grade
or a name, or alerts used up the emails that confirmation codes and password links need.

## 2. What is wrong now

Checked in the code on `main`, 2026-12-30.

1. **"Final grade" from the first score.** The portal averages the terms scored so far and labels the
   result "Final grade" (`OfficialSubjectView.jsx`). The student sees "Posted by professor" until the
   release (`EnrolledSubjectsTable.jsx`).
2. **A silent zero.** When the class counts empty tasks as zero, the parent still reads "No score yet".
3. **Linking has gaps.** The code shows once and is passed on and typed by hand. With guardian details,
   the student must press Allow, but the request shows only in Settings.
4. **Nothing shows what is new.** The API sends `officialScoredAt`, and the portal doesn't use it.
5. **The Notifications switches do nothing.** They are saved and on by default, but no code reads them.

## 3. What the research says

| Finding | Source |
| --- | --- |
| Texts to parents about missed work, absences and low grades cut course failures by 27% and raised attendance by 12%, in 22 US middle and high schools | [J-PAL's summary of Bergman and Chan](https://www.povertyactionlab.org/print/pdf/node/2353?lang=en) (read) |
| About 1% of parents joined such alerts through a standard sign-up, 8% through a simpler one, and 95% when enrolled automatically | [Bergman, Lasky-Fink and Rogers](https://www.hks.harvard.edu/publications/simplification-and-defaults-affect-adoption-and-impact-technology-decision-makers-do-0) (search summary) |
| Emailing grades to parents needs the student's consent, which names what is sent, to whom and how, and can be withdrawn. A minor's guardian consents too | [UP Diliman's data protection opinion 19-32](https://privacy.upd.edu.ph/wp-content/uploads/2020/05/DPO-Opinion-19-32-ParentGuardian-Notification-System.pdf) (read) |
| In the Philippines, "non-response or implied consent does not constitute valid consent", and withdrawing must be as easy as consenting | [ACCRALAW on NPC Circular 2023-04](https://accralaw.com/2024/01/12/navigating-the-privacy-landscape-a-closer-look-at-consent-guidelines-in-the-philippines/) (read; the circular itself was not) |

**Limits.** No study found covers parents of college students. The 27% came from texts that named the
problem; this email only says there is something new, so expect a smaller effect. The 95% counts parents
whose contact details the school already had; here a parent must first register and link.

## 4. Part 1: clearer grades

1. Until the professor releases the grades, the number is **Grade so far**, with "From the scores posted
   so far. It can still change." From the release it is **Final grade**, with today's "Under review" or
   "Final" badge.
2. Where the class counts empty tasks as zero: "No score yet. It counts as 0 until there is one."
3. Each subject on a student's card opens that subject.
4. Each card has **New scores**: the current semester's official scores first entered in the last 14
   days, newest first, at most five. Each opens its subject at its term. With none, the list isn't shown.

```
Ysa Ang  →
BSIT-2A · your mother        FIRST SEMESTER 2026–2027
IT101  Computer Systems Servicing        90.0  Passing  →
                                         Grade so far
New scores
IT101 · Midterm Exam            88 / 100    Dec 28  →
IT101 · Lab 2                    47 / 50    Dec 26  →
```

No API or database change. A corrected score isn't "new": its first date is kept.

## 5. Part 2: linking in one step

1. **The student** opens Settings, Parents and guardians, and chooses **Create a link**. It shows a QR
   code, the link with **Copy link**, and the 8-character code for typing. One code is behind all three,
   so today's rules stay: it works once, for 48 hours, and a new one replaces it.
2. **The parent** opens it:
   - signed out: registration with Parent chosen, or Log In. Then Students, with the code filled in
   - signed in as a parent: Students, with the code filled in
   - signed in as someone else: "This link is for a parent's account. Log out, then open it again."

   They type the relationship and press **Link student**.
3. **A waiting request** shows above the student's subjects, in both views, with **Review**, which opens
   it in Settings.

The code follows a `#` in the address (`/link#code=ABCD2345`), as in the password link, so no server or
log sees it. The tab keeps it in `sessionStorage` until it is used. The API doesn't change.

## 6. Part 3: the weekly email

**Automatic for the parent, a real choice for the student.**

1. **The student chooses while linking.** Creating a link, and pressing Allow, ask "What can this parent
   get?": **Grades, and a weekly email when there are new scores**, or **Grades only**. Neither is chosen
   in advance, and one is required. This is as close to automatic as the consent rules allow.
2. **The parent is enrolled at once** when the student chose the email, and is told so.
3. **The email** goes out at most once a week, for all of a parent's students together, only when there
   is a new score. Subject: "New scores in CompUGrade". Text: "New scores were posted for a student you
   follow. Sign in to see them.", with **See the scores** and **Stop these emails**. No name, subject or
   grade.
4. **Either side stops it.** The student has a switch beside each linked parent. The parent has one in
   Settings, Notifications, and the link in the email, which works without signing in. That link matters:
   a parent who can't stop the emails marks them as spam, which would hurt the confirmation codes too.
5. **Links made before this** start with the email off, because those students agreed only to the portal.
   The student can turn it on with the same switch.

**A parent is due when** their account is active, their email is confirmed, their switch is on, their
last email is 7 days old or more, and an active student who agreed has an official score first entered
since that email, since they agreed, and within 14 days. It uses the portal's own query, so an email
never points to something the parent can't see.

**When it runs.** The hosted service has no scheduler and sleeps, but `docker/start.sh` runs clean-up
commands each time it wakes. A new command, `app:email-parents`, runs there too, in the background, so
the start isn't slower. It is also scheduled daily for a host that has a scheduler. The email therefore
goes out when the service next wakes after it is due, not at a fixed hour.

**Limits.** At most 50 of these a day, those waiting longest first, because the email plan allows
[100 a day](https://resend.com/docs/knowledge-base/what-is-resend-pricing) for everything. That is about
350 parents a week. Each parent is marked before sending, so two runs can't email them twice, and the
mark is undone if the email surely didn't go out. If the email service doesn't answer in time, the
email may still arrive, so the mark stays and the parent waits a week. Without an email key nothing is sent and the choice isn't offered.
Emails to demo and QA accounts go to the test inbox, as every email does (T-JM-182).

**Stored data (LOCK-data), one migration:**

| Column | Type | Use |
| --- | --- | --- |
| `parent_links.weekly_email_agreed_at` | timestamp, null | When the student agreed; null is off. It is also the record of consent |
| `parent_link_codes.weekly_email` | boolean, default false | The student's choice, copied to the link when the code is used |
| `profiles.grades_emailed_at` | timestamp, null | The parent's last weekly email |

The parent's own switch is the existing `profiles.grade_notifications`, which is on by default.

## 7. Approaches

**The weekly email's consent**

| | What it is | For | Against |
| --- | --- | --- | --- |
| **A. A required choice (recommended)** | The student picks one of two answers while linking | A clear yes; nobody misses it | One more tap |
| B. On unless turned off | Every link gets the email | Nearest to the study's 95% | Implied consent, which isn't valid |
| C. A switch in Settings | Off until someone finds it | Simplest | The 1% case |

**When the email is sent**

| | What it is | For | Against |
| --- | --- | --- | --- |
| **A. When the service wakes (recommended)** | One more command in `start.sh` | No new service or secret; the pattern exists | No fixed hour |
| B. GitHub Actions on a schedule | It calls the API with a secret | A fixed hour | A public repository's schedules [stop after 60 days without activity](https://docs.github.com/en/actions/reference/usage-limits-billing-and-administration); a new secret and endpoint |
| C. A paid Render plan | Laravel's own scheduler | The usual way | A monthly cost |

## 8. The owner's decisions, 2026-12-30

1. **The QR package:** `qrcode.react` 4.2.0 (ISC licence, no dependencies of its own, supports React 19),
   loaded only once a link is made.
2. **The board tasks** (§10) are on the board.
3. **The spec text** (§9): first approval.

My calls, to check while reading: the 14 days and five scores in Part 1; 48 hours kept in Part 2; 50 a
day, 7 days, and no email about a changed score or a released grade in Part 3.

**Left open elsewhere:** consent for students under 18 is T-JM-128, and should be settled before younger
students' parents use the weekly email. The three Notifications switches still do nothing for students
and professors; T-JM-192 takes them away, and Part 3 comes after it.

## 9. Spec text

Each part's text is written with its task, and its status becomes `[BUILT]` there. In the same edit,
`SPEC.md` §11 gets one dated line per part.

### 9.1 Part 1 — `spec/roles/parent.md`

**§3, the card.** Before:

> each subject's code and name, its official final grade (one decimal, "—" with none) and status; the
> semester's name above them.

After:

> each subject's code and name, its official grade (one decimal, "—" with none) and status; the
> semester's name above them. The grade says "Grade so far" until the professor releases the class's
> grades, then "Final grade". Each subject opens its page (§4).

**§3, a new bullet after it:**

> - **New scores** on each card: the official scores first entered in the last 14 days in the current
>   semester, newest first, at most five: "&lt;code&gt; · &lt;task&gt;", "&lt;score&gt; / &lt;max&gt;"
>   and the date. Each opens its subject at its term. With none, the list isn't shown. A corrected score
>   isn't new.

**§4, "As built".** Before:

> its official final grade (one decimal) and status, and **View grades**.

After:

> its official grade (one decimal), called "Grade so far" or "Final grade" as on the card (§3), its
> status, and **View grades**.

**§4, "A subject".** Before:

> "&lt;term&gt; grade" and "Final grade", two decimals, each with its status.

After:

> "&lt;term&gt; grade" and the overall grade, two decimals, each with its status. The overall grade is
> "Grade so far" ("From the scores posted so far. It can still change.") until the professor releases
> the class's grades, then "Final grade".

**§4, the same bullet.** Before:

> the title and "&lt;score&gt; / &lt;max&gt;", or "No score yet".

After:

> the title and "&lt;score&gt; / &lt;max&gt;", or "No score yet". Where the class counts empty tasks as
> zero: "No score yet. It counts as 0 until there is one."

### 9.2 Part 2 — `spec/roles/parent.md` §2, `spec/features.md`, `SPEC.md`

**`parent.md` §2, the student's side.** Before:

> - press "Create a link code". The code (8 letters and digits) is shown once, with when
>   it expires (48 hours later). A new code replaces the old one

After:

> - press "Create a link". It shows, once, a QR code, the link with **Copy link**, and the link code (8
>   letters and digits) for typing, with when they expire (48 hours later). All three are the same code:
>   it works once, and a new one replaces it

**`parent.md` §2, the parent's side, a new paragraph after the table:**

> **A student's link** (`/link`) fills in the code. Someone signed out registers, with Parent already
> chosen, or logs in, and then finds "Link a student" with the code in it. A signed-in parent goes
> straight there. Any other account sees "This link is for a parent's account. Log out, then open it
> again." The code stays in the browser: it follows the # in the address, so no server or log sees it.

**`parent.md` §2, "Then", step 1.** Before:

> A request made with the guardian details waits for the student, in Settings, "Parents and guardians":

After:

> A request made with the guardian details waits for the student. A notice above their subjects, in both
> views, says so, with **Review**, which opens Settings, "Parents and guardians":

**`parent.md` §6, a new row:** `/link` — A student's link; opens registration, Log In or Students

**`features.md` F1, route guards.** Before: "every route except `/`, `/reset-password` and `/changelog`
needs a signed-in account". After: "every route except `/`, `/reset-password`, `/link` and `/changelog`
needs a signed-in account".

**`features.md` F14, Link code.** Before:

> - **Link code:** "Create a link code" shows the new code once, with when it stops working
>   (48 hours later) and "Anyone you give this code to can follow your official grades. Give it
>   only to your parent or guardian."; a new code replaces the old one.

After:

> - **Link for a parent:** "Create a link" shows a QR code, the link with **Copy link**, and the code,
>   once, with when they stop working (48 hours later) and "Anyone you give this to can follow your
>   official grades. Give it only to your parent or guardian."; a new one replaces the old one.

**`features.md` F4, a new bullet after Class invitations:**

> - **A parent's request** (`spec/roles/parent.md` §2) shows above the subjects on the Dashboard and My
>   Subjects, in both views: "&lt;Name&gt; asks to see your official grades as your
>   &lt;relationship&gt;.", with **Review**, which opens it in Settings. It goes once it is answered.

**`features.md` F29, Home.** Before: "A class invitation (F4) shows above the next step:". After: "A class
invitation or a parent's request (F4) shows above the next step; an invitation says".

### 9.3 Part 3 — `spec/roles/parent.md`, `spec/features.md`, `spec/api.md`, `spec/data-model.md`, `SPEC.md`

**`parent.md`, a new §8, "Weekly email":**

> Where the site can send emails (`SPEC.md` §6), a parent gets one email a week when there are new
> official scores, if the student agreed.
>
> - **The student decides** when creating a link and when pressing **Allow**: "What can this parent
>   get?", with **Grades, and a weekly email when there are new scores** and **Grades only**. Neither is
>   chosen in advance; without an answer: "Choose what this parent can get." Later, a **Weekly email**
>   switch beside each linked parent changes it. Links made before this start with it off.
> - **The parent** gets the emails without doing anything, and is told when linking: "We'll email you
>   once a week when there are new scores. You can turn this off in Settings." Settings, Notifications
>   has one switch, "Weekly email about new scores", and names any linked student who hasn't agreed.
> - **The email:** "New scores in CompUGrade": "New scores were posted for a student you follow. Sign in
>   to see them.", with **See the scores** and **Stop these emails**. It never has a name, a subject or a
>   grade. One email covers all of a parent's students.
> - **Stop these emails** opens `/stop-emails`, which works without signing in and asks once: "Stop the
>   weekly emails?", with **Stop them**. Then: "You won't get these emails any more. You can turn them on
>   again in Settings."
> - **When:** at most once every 7 days, when an official score was first entered since the last email
>   and since the student agreed, within the last 14 days. A corrected score or a released grade sends
>   nothing. A deactivated student or parent, an unconfirmed email and a removed link send nothing.
> - At most 50 are sent a day on a site; the parents who waited longest are first.

**`parent.md` §6, a new row:** `/stop-emails` — Stops the weekly email, without signing in

**`parent.md` §7.** Before:

> - email or SMS summaries and alerts when grades are posted or drop below a threshold
>   (`SPEC.md` §8)

After:

> - texts (SMS), and alerts when a grade drops below a threshold (`SPEC.md` §8)

**`features.md` F14, Notifications.** Before: "Notifications (toggles, saved at once)". After:
"Notifications (toggles, saved at once). A parent has one, "Weekly email about new scores"
(`spec/roles/parent.md` §8)".

**`features.md` F1, route guards:** `/stop-emails` joins the pages that need no signed-in account.

**`api.md` §5.7**

- `POST /api/parent-link-codes` accepts `weeklyEmail` (boolean, required where the site can send
  emails). 422: "Choose what this parent can get."
- `POST /api/parent-links/{id}/allow` accepts the same.
- `GET /api/parent-links` returns `weeklyEmail` for an approved link, to both sides.
- New: `PATCH /api/parent-links/{id}` | the link's student | `weeklyEmail` | the link | 404; 409 if it
  isn't approved
- New: `POST /api/parent-emails/stop` | anyone | `token`, from the email | 204 | 422: "This link doesn't
  work. Turn the emails off in Settings."

**`api.md` §3, a new limit:** 10 a minute per IP address | `POST /api/parent-emails/stop`

**`data-model.md` §5:** the three columns in §6 of this proposal, each in its table.

**`SPEC.md` §8.** Before:

> - **Parent alerts:** email or SMS summaries and threshold alerts (the parent portal itself is planned in §2).

After:

> - **Parent alerts:** texts (SMS) and threshold alerts. The weekly email is built
>   (`spec/roles/parent.md` §8).

**`SPEC.md` §6, the access table, Parent links.** Before, for the student: "read, create a link code,
allow or decline, remove". After: "read, create a link code, allow or decline, choose the weekly email,
remove".

## 10. Tasks

In this order, each its own branch and pull request. T-JM-196 also comes after T-JM-192.

| Task | Areas | Locks |
| --- | --- | --- |
| **T-JM-194 · Parents read grades correctly** (§4) | parent; help; tooling (`frontend/e2e/`); docs/qa/; SPEC.md, spec/ | LOCK-spec |
| **T-JM-195 · A parent links from one link or QR code** (§5) | parent; settings; auth; app; subjects; simple-view; help; `frontend/package.json`; tooling (`frontend/e2e/`); docs/qa/; AGENTS.md §4; SPEC.md, spec/ | LOCK-spec, LOCK-deps |
| **T-JM-196 · A weekly email about new scores** (§6) | parent; settings; auth; app; help; backend-api; backend-data; backend-config (`backend/docker/start.sh`, `backend/routes/console.php`); docs/qa/; SPEC.md, spec/ | LOCK-spec, LOCK-data |

**Done when**, for each: its part works as described here; its Help answers and QA tasks match; Pest and
Vitest cover it; its screens are checked at 375, 768, 1024 and 1440; every check in `AGENTS.md` §8
passes.

**T-JM-196 also tests that** no email goes out without the student's agreement, after either side turns
it off, twice in 7 days, past the daily limit, or with a name or a grade in it; and that one real email
is checked on the test site.
