# T-JM-196 plan: a weekly email about new scores

**Goal:** a parent whose student agreed gets one email a week when there are new official scores, without
doing anything. Either side can stop it.

**Design:** [parent-workflow.md](parent-workflow.md) §6; the spec text is its §9.3. The owner approved both,
with F14's words and `SPEC.md` §6's line, on 2026-12-30.

**Rules that hold throughout:** the email never has a name, a subject or a grade. Nothing is chosen in
advance. Where the site can't send emails, nothing is asked and nothing is sent. The stop link's key
follows a `#`, so no server or log sees it.

## 1. What is stored (LOCK-data)

- One migration: `parent_links.weekly_email_agreed_at`, `parent_link_codes.weekly_email` (default false),
  `profiles.grades_emailed_at`. Links made before keep it empty: off

## 2. The student's choice

- `Http\Requests\ParentLink\WeeklyEmailChoiceRequest`: `weeklyEmail`, a boolean, required where the site can
  send emails ("Choose what this parent can get."); elsewhere it counts as no
- `POST /api/parent-link-codes` keeps it on the code, and using the code copies it to the link, with the time
  the student made the code. `POST /api/parent-links/{id}/allow` keeps it on the link
- `PATCH /api/parent-links/{id}`: its student, an approved link (409 otherwise). Turning on what is on keeps
  its time
- `ParentLinkResource`: `weeklyEmail` on an approved link, for both sides

## 3. Who gets the email, and when

- `App\Support\WeeklyEmail::due()`: a parent who is active, confirmed their email, agreed to the Privacy
  Notice and has their switch on, whose last weekly email is 7 days old or more, with an approved link whose
  active student agreed, and an official score first entered since that email, since they agreed, and within
  14 days
- The scores are the ones the portal opens on: this semester's official subjects. `Enrolment::scopeOfficialIn`
  is that query, shared with the portal
- A student whose own account waits for consent, or is closed, counts as not active here
- `send()`: at most 50 in any 24 hours, those waiting longest first. Each parent is marked before their email
  goes, with a check that nobody else marked them, and unmarked if it couldn't be sent. Three failures in a
  row end the run
- `app:email-parents`: from `docker/start.sh`, in the background, and scheduled daily

## 4. The email, and stopping it

- `WeeklyScoresMail`: "New scores in CompUGrade", with **See the scores** and **Stop these emails**
- The stop link: `/stop-emails#token=<parent's id>-<HMAC with the app's key>`. It needs no stored key and
  never stops working while the account exists
- `POST /api/parent-emails/stop`: turns the parent's switch off; 422 for a token that isn't right; 10 a
  minute per address

## 5. The screens

- `WeeklyEmailChoice` (features/settings): the two answers, above **Create a link** and above **Allow**
- `ParentLinks`: a **Weekly email** switch on each linked parent
- `LinkStudentForm`: tells the parent when the student chose the email
- `NotificationsSection` for a parent: the switch, and the linked students who haven't agreed
- `pages/StopEmails.jsx` at `/stop-emails`
- Whether the site can send emails: `GET /api/register/options`, as registering asks

## 6. Around it

- Help (both sides), QA (one new task, and QA-38, QA-39), the Behaviour Checklist, `AGENTS.md` facts
- The spec, §9.3, and its line in `SPEC.md` §11
- In the browser at 320, 375, 768, 1024 and 1440, with Easier reading; then a separate reviewer

## Cases to test on purpose

- no email: the student didn't agree, or stopped it; the parent stopped it; a link that waits, was declined or
  was removed; a deactivated parent or student; an unconfirmed email; no email key
- no email: a corrected score, a cleared score, the student's own score, a custom task, a class the student
  left, a class with no professor, last semester's class, a score from before the student agreed, a score
  older than 14 days
- one email for two students; none again within 7 days; one after 7 days only with a newer score
- the 51st parent waits, and is first the next day
- a failed email leaves the parent due; a run that starts while another works sends nobody twice
- the email's HTML and text hold no name, subject or grade
- a stop link with another parent's id, a changed key, a deleted account
