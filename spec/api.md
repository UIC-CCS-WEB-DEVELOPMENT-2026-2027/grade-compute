# CompUGrade — API

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11. Sign-in, the student endpoints (§5.1 to §5.5, and the
student's side of §5.7) and the QA routes (§5.9) are built (T-JM-4, T-JM-5, T-JM-51), and the
React app uses them (T-JM-6).
The professor and parent endpoints are built too (T-JM-62 to T-JM-77, the role workflow), and the
role workspaces use them.

The Laravel API in `backend/` is the only way the React app reads or writes data. Endpoints are
in `backend/routes/api.php`.

## 1. Basics

- **Address:** every endpoint is under `/api` on the app's own site. Locally, the Vite dev server
  forwards `/api` and `/sanctum` to `http://127.0.0.1:8000`; hosted, Vercel rewrites them to the API
  on Render. The browser only ever talks to one site, as Sanctum's cookies need.
- **Format:** JSON in and out, with camelCase keys (owner decision, CP3, 2026-11-29). Dates are ISO 8601 in UTC
  (`2026-11-28T04:00:00.000000Z`); the app shows them in Manila time (`spec/data-model.md` §5).
- **Signing in** uses Sanctum's SPA cookie authentication, not tokens:
  1. The app calls `GET /sanctum/csrf-cookie` once, which sets the `XSRF-TOKEN` cookie.
  2. It signs in with `POST /api/login`. Laravel keeps the session in a cookie.
  3. Axios sends the cookies (`withCredentials`) and copies `XSRF-TOKEN` into the `X-XSRF-TOKEN`
     header (`withXSRFToken`) on every request.
  - `bootstrap/app.php` calls `$middleware->statefulApi()`, and `SANCTUM_STATEFUL_DOMAINS` lists
    `localhost:5173` and the hosted domain.
  - A session lasts 120 minutes without activity (`SESSION_LIFETIME`), or until sign-out. There is no
    longer "remember me" sign-in (T-JM-167).
  - Signing in, registering and resetting a password work only from the app's own site; any other
    request gets 403, and nothing is saved (T-JM-167).
- **Responses:** one record is `{ "data": { … } }`; a list is `{ "data": [ … ] }`. Lists have no
  pages: each holds one user's own data. Create answers 201,
  and delete 204 with no body.
- **Ids** are numbers (`spec/data-model.md` §5).
- **Size:** a request is at most 5 MB (413). A list longer than its endpoint allows is refused before its
  items are checked (T-JM-168).
- **Other sites** can't read the API's answers: it allows no other origin (T-JM-168).

## 2. Who may call what

Every endpoint goes through these checks, in order:

1. **Signed in** (`auth:sanctum`), except the guest endpoints in §5.1. Otherwise 401.
2. **Account status:** an account that `mustChangePassword` can call only
   `GET /api/user`, `PUT /api/user/password` and `POST /api/logout`; anything else gets 403 with
   "Choose a new password to continue." A `deactivated` account can't sign in. An account without
   consent (`SPEC.md` §6) can call only `GET /api/user`, `POST /api/logout`,
   `POST /api/user/consent`, `GET /api/user/export`, `DELETE /api/user` and `PUT /api/user/password`;
   anything else gets 403 with "Agree to the Privacy Notice to continue."
3. **Role:** each endpoint below names the roles that may call it. Another role gets 403.
4. **Confirmed email** (T-JM-177): the endpoints that connect an account to other people need one;
   without it, 403 with "Confirm your email to do this." They are `POST /api/user/verification`,
   `POST /api/parent-link-codes`, `POST /api/parent-links`, `POST /api/parent-links/{id}/allow`,
   `GET /api/classes/join/{code}`, `POST /api/enrolments/join`, every `/api/invitations` endpoint,
   `POST /api/classes`, `POST /api/classes/{id}/join-code` and `POST /api/classes/{id}/invitations`.
5. **The record:** a Laravel policy checks that this user may use this record (`SPEC.md` §6).
   - A record the caller isn't allowed to see answers **404**, as if it didn't exist, so ids can't
     be used to find out what exists. Another student's enrolment is a 404.
   - A record the caller can see but not change answers **403**. A student changing their
     professor's rule gets a 403.

## 3. Rate limits

Too many requests answer 429 with a `Retry-After` header.

| Limit | Applies to |
| --- | --- |
| 5 a minute per email and IP address, and 20 every 15 minutes per email from any address | `POST /api/login` |
| 100 wrong tries every 15 minutes per IP address (T-JM-167) | `POST /api/login` |
| 5 a minute and 20 every 15 minutes per email, for a browser that has signed in to that account before, instead of the two limits above (T-JM-176) | `POST /api/login` |
| 5 a minute, and 20 wrong professor codes a day, per IP address | `POST /api/register` |
| 5 a minute per user, counted together with `PUT /api/user/password` (T-JM-167) | `DELETE /api/user`, `POST /api/user/email-code` (T-JM-177) |
| 10 a minute, and 50 codes sent a day, per IP address (T-JM-177) | `POST /api/register/email-code` |
| 3 codes sent every 15 minutes and 10 a day per email, for each of the two (T-JM-177) | `POST /api/register/email-code`, `POST /api/user/email-code` |
| 5 wrong tries per code (T-JM-177) | `POST /api/register/email-code/check`, `POST /api/user/email-code/check` |
| 3 every 15 minutes and 10 a day per email, and 10 a minute and 50 a day per IP address, whether or not an account exists (T-JM-125) | `POST /api/forgot-password` |
| 10 a minute per IP address (T-JM-125) | `POST /api/reset-password` |
| 3 every 15 minutes and 10 a day, per account and per parent's email, and 50 a day per IP address (T-JM-128) | the emails to a parent or guardian |
| 10 a minute per IP address (T-JM-128) | every `/api/consent` endpoint |
| 10 a minute per IP address (T-JM-196) | `POST /api/parent-emails/stop` |
| 5 a minute per user | `PUT /api/user/password`, `POST /api/parent-links`, `GET /api/classes/join/{code}`, `POST /api/enrolments/join` |
| 10 a minute per user, and 500 invitations a day | `POST /api/classes/{id}/invitations` (T-JM-161) |
| 5 a minute and 20 a day per user | `POST /api/user/verification` (T-JM-171) |
| 10 a minute per user | `POST /api/enrolments/{id}/tasks/{taskId}/questions` `[BUILT]` (T-JM-123) |
| 60 a minute per user | everything else (Laravel's `api` limiter) |

A try is counted before it is checked, so tries sent at the same moment can't pass a limit. The answers
of `POST /api/login` don't say how many tries are left (T-JM-167).

Signing in leaves a signed, HttpOnly cookie that marks the browser as known for that account for 180
days. It signs nobody in. Other browsers' tries don't count toward a known browser's limit.

The IP address is the visitor's, as Vercel reports it. The hosted API answers only requests that came
through Vercel, except `GET /up`; any other gets 403. It doesn't start without the secret that shows
this (T-JM-167).

## 4. Errors

Every error uses Laravel's format (owner decision, CP3, 2026-11-29). What the user sees, by status (the wording
of `docs/archive/LARAVEL_PLAN.md` §7, plus the API's own cases):

| Status | When | Body | What the user sees |
| --- | --- | --- | --- |
| no answer | Offline, or the API is down | — | "You're offline" or "CompUGrade can't be reached", with "Try again". What they typed stays in the form |
| no answer yet | The host is waking up (§6) | — | "Starting the server… This can take up to a minute." |
| 401, 419 | Not signed in, or the session or its CSRF token expired | `message` | The sign-in page, then back to the same page and query (`?term=`, `?task=`). Where a message shows: "Your session has ended. Sign in again to continue." |
| 403 | Not allowed (§2) | `message` | "You don't have access to this", or the status message in §2 |
| 404 | No such record, or not the caller's (§2) | `message` | "This doesn't exist any more", with a way back (T-JM-21's page) |
| 409 | Changed by someone else since it was loaded (the saves in §5 that send `updatedAt`) | `message`, `current` | "This was changed since you opened it", with the newer data |
| 413 | The request is larger than 5 MB (T-JM-168) | `message` | "This is too large to send. Send less at once." |
| 422 | Invalid input, also a value of the wrong kind or text that can't be read (T-JM-168) | `message`, `errors` | Each field's message under the field |
| 429 | Too many attempts (§3) | `message` | "Too many attempts. Try again in 45 seconds." or "… in 12 minutes.", from `Retry-After`; "… in a minute." when the answer has none |
| 500 | A fault in the API | `message` only | "Something went wrong on our side. Try again.", with "Try again". The details go to Laravel's log, never to the screen (`APP_DEBUG=false`) |
| 503 | An email couldn't be sent (T-JM-177) | `message` | "We can't send more emails today. Try again tomorrow." or "The email couldn't be sent. Try again in a few minutes." |

**Field messages (422)** use the wording the browser's checks use today (`frontend/src/lib/scores.js`,
`rules.js`, `targets.js`, `frontend/src/features/auth/lib/accounts.js`), so a message reads the same
whether the browser or the server caught it. The browser keeps its own checks, so most mistakes
are caught before a request is sent.

## 5. Endpoints

"Accepts" lists the body fields (or query, for `GET`). Every write also gets the errors in §2 and
§4 that apply (401, 403, 404, 429, 500); the "Errors" column lists the specific ones.

### 5.1 Sign-in and account

| Method and path | Who | Accepts | Returns | Errors |
| --- | --- | --- | --- | --- |
| `GET /sanctum/csrf-cookie` | anyone | — | 204, sets `XSRF-TOKEN` | — |
| `GET /up` | anyone | — | 200 (Laravel's health check) | — |
| `POST /api/register` | guest | `name`, `email`, `password`, `passwordConfirmation`, `role` (`student`, `professor` or `parent`); `displayPreferences`, optional, as in §5.2 (T-JM-142); `professorCode`, optional, for a professor (T-JM-171); `privacyAccepted`, `isMinor` (students) and `parentEmail` (a student under 18) (T-JM-128) | 201, the user, `active` and signed in | 422: F1's and F31's messages; the role message becomes "Choose Student, Professor or Parent."; `professorCode`: "This professor code isn't right. Check it, or leave it empty.", or "Confirm your email first. You can add this code later in Settings." (T-JM-177) |
| `GET /api/register/options` | anyone | — | `{professorCode, emailCode}`: whether the site has a professor code (T-JM-171), and whether it confirms emails (T-JM-177) | — |
| `POST /api/register/email-code` | guest | `email` | `{email, confirmed}`: a code was sent, or `confirmed` when the email needs none (T-JM-177) | 404 when the site sends no emails; 422: F1's email messages; 503 (§4) |
| `POST /api/register/email-code/check` | the browser that asked for the code | `code` | `{email, confirmed: true}`. The session remembers it, and `POST /api/register` with that email makes a confirmed account (T-JM-177) | 404 as above; 422: F1's code messages |
| `POST /api/user/email-code` | signed in, email not confirmed | nothing, or `email` and `currentPassword` to correct a wrong email | `{email, confirmed: false}`: a code was sent there (T-JM-177) | 404 and 503 as above; 409: "Your email is already confirmed."; 422: "Another account uses this email.", "Password is required.", "The current password is incorrect." |
| `POST /api/user/email-code/check` | signed in, email not confirmed | `code` | the user, now confirmed, with the corrected email if there was one (T-JM-177) | 404 and 409 as above; 422: F1's code messages, "Another account uses this email." |
| `POST /api/login` | guest | `email`, `password` | 200, the user | 422: "The email or password is incorrect."; 403: "This account is deactivated. Contact your school." |
| `POST /api/forgot-password` | guest | `email` | `{email}`, whether or not an account uses it, before the link is sent (T-JM-125) | 404 when the site sends no emails; 422: "Email is required.", "Enter a valid email address." |
| `POST /api/reset-password` | guest | `email`, `token`, `password`, `passwordConfirmation` | 204. Every session of the account is signed out, `mustChangePassword` is cleared and the email is confirmed (T-JM-125) | 422: `token`: "This link has expired or was already used."; F1's password rules |
| `POST /api/logout` | signed in | — | 204 | — |
| `GET /api/user` | signed in, any status | — | the user: `id`, `name`, `email`, `emailConfirmed` (true when nothing waits for it, T-JM-177), `role`, `status`, `mustChangePassword`, `hasPhoto`, and for a professor `isVerified` and `canVerify` (the site has a code). Also `consent` (`given`, `needed`, `waiting` or `refused`), `isMinor` and, while it waits, `parentEmail` and `consentUntil`. While it waits or after a refusal, also `deletedOn`, if a day is set for deleting the account (T-JM-128) | — |
| `POST /api/user/consent` | signed in | `privacyAccepted`, `isMinor` (students), `parentEmail` (a student under 18) | the user. For a student under 18, the link was sent (T-JM-128) | 409: "You can use CompUGrade already.", "Your parent or guardian has to agree first." or "This account is about to be deleted."; 422: F31's messages; 503 (§4) |
| `POST /api/consent/check` | anyone | `token` | the student's name, and when a parent or guardian agreed, if they did (T-JM-128) | 422: "This link doesn't work any more. Ask the student to send a new one." |
| `POST /api/consent/agree` | anyone | `token`, `name`, `relationship`, `accepted` | 204 (T-JM-128) | 422: the same, "Full name is required.", "Relationship is required." and the box's message |
| `POST /api/consent/refuse` | anyone | `token` | 204. Also takes an agreement back (T-JM-128) | 422: the same |
| `POST /api/user/verification` | professor | `professorCode` | the user, now verified (T-JM-171) | 404 when the site has no code; 422: "This professor code isn't right." |
| `GET /api/semesters/current` | signed in | — | `semester`, `academicYear`, worked out in Manila time | — |

### 5.2 Settings (F14)

| Method and path | Who | Accepts | Returns | Errors |
| --- | --- | --- | --- | --- |
| `GET /api/profile` | signed in | — | the profile (`spec/data-model.md` §5), the notification toggles and `displayPreferences` | — |
| `PATCH /api/profile` | signed in | any of `name`, `username`, `phone`, `studentNumber`, `program`, `yearLevel`, `programSection`, `bio`, `emailNotifications`, `systemNotifications`, `gradeNotifications`, `displayPreferences` (an object; each key given replaces its saved value, the others stay: `reading`, and `view` (T-JM-139)) | the profile | 422: lengths (§5 tables); `username` taken: "This username is taken."; `displayPreferences` with an unknown key or value: "This display setting isn't available." |
| `PUT /api/profile/photo` | signed in | `photo`: a data URL (JPEG, PNG or WebP), at most 300 KB | the profile | 422: "That image couldn't be read. Try another file." or "This photo is too large." |
| `GET /api/profile/photo` | signed in | — | `{ "data": { "photo": "<data URL>" } }` | 404 if there is none |
| `DELETE /api/profile/photo` | signed in | — | 204 | — |
| `PUT /api/user/password` | signed in, any status | `currentPassword`, `password`, `passwordConfirmation` | 204. Every other session is signed out, the current one gets a new id, and `mustChangePassword` is cleared | 422: "The current password is incorrect."; "Choose a password that is different from the current one." (T-JM-167); F1's password rules |
| `GET /api/sessions` | signed in | — | each session's `id` (a SHA-256 hash of the session id, never the id itself), `browser`, `device`, `lastActiveAt`, `current` | — |
| `DELETE /api/sessions/{id}` | signed in | — | 204, that session signed out | 404 |
| `DELETE /api/sessions` | signed in | — | 204, every other session signed out | — |
| `GET /api/user/export` | signed in | — | a JSON file of everything the account owns; its records keep their database column names | — |
| `DELETE /api/user` | student, parent | `password` | 204, the account and everything it owns deleted | 422: "The current password is incorrect." |
| `GET /api/guardians` | student | — | the student's guardian details (`spec/roles/parent.md` §2) | — |
| `POST /api/guardians` | student | `name`, `relationship`, `email` | 201, the guardian details | 422: lengths; an email that isn't one |
| `PATCH /api/guardians/{id}` | its student | any of the fields above | the guardian details | 404; 422 |
| `DELETE /api/guardians/{id}` | its student | — | 204 | 404 |

### 5.3 Subjects and enrolments (student)

| Method and path | Who | Accepts | Returns | Errors |
| --- | --- | --- | --- | --- |
| `GET /api/enrolments` | student | `semester`, `academicYear` (default: the current ones) | the student's enrolments, each as a full record in the shape `frontend/src/lib/` reads today (`grades.{term}.{criterionKey}` holds the task list, each task with its `officialScore` and `studentReportedScore`; `targetGradeSandbox` holds the targets and term plans) with its class (subject code and name, professor, section, semester, units, grading periods, `isProfessorsClass`) and rule | — |
| `GET /api/enrolments/{id}` | its student | — | one record | 404 |
| `POST /api/enrolments` | student | `subjectCode`, `subjectName`, `professorName`, `programSection`, `computationRuleId` | 201. A student-made class in the current semester (3 units, target 90) and its enrolment (F4) | 422: "You already have a subject with that code this semester." (the check is per semester and academic year, so a retake is allowed); a rule the student can't use |
| `GET /api/classes/join/{code}` | student | — | the professor's class: subject, professor, section, semester, rule name, `gradingPeriods`; its `tasks`, each `{id, term, title, criterionName, maxScore}`; and `ownSubjects`, the student's own subjects in the same semester, each `{enrolmentId, subjectCode, subjectName, reason, ruleFrom, draftScoresDropped, tasks}`, where `reason` is `code`, `title` or null (`spec/roles/professor.md` §6) and each task is `{id, term, title, score, maxScore, matchId, countsIfKept}`, `matchId` being the professor's task it matches, or null | 404: "This code isn't valid. Ask your professor for a new one." (also when the professor's account is deactivated); 403: "Your professor removed you from this class. Ask them to let you back in."; 409: "You're already in this class." The answer also has `semesterEnded` and `wasInClass` (T-JM-161) |
| `POST /api/enrolments/join` | student | `joinCode`; to link, also `linkEnrolmentId` and `outcomes`, one per task of the student's own subject: `{ownTaskId, action, taskId}`, `action` being `pair` (with the professor's `taskId`), `keep`, `remove` or, only for a task in a term the class doesn't show, `move`. Such a task can't be kept. | 201, the new record | 404, 409 as above; 422: "Confirm the link to join this class." when a same-code subject exists and `linkEnrolmentId` is missing; 422 (`outcomes`): "The tasks changed since you opened this. Look at the link again." when the outcomes don't fit both classes' tasks as they are now |
| `DELETE /api/enrolments/{id}` | its student | — | 204 (F5). A student-made class with no other student goes too. In a professor's class the enrolment is ended, not deleted, and joining again answers the same enrolment (T-JM-161) | 404 |
| `GET /api/invitations` | student | — | the invitations waiting for the student's email, newest first, each `{id, subjectCode, subjectName, professorName, professorEmail, programSection, semester, academicYear, sentAt}`. None from a finalized class or a deactivated professor | — |
| `GET /api/invitations/{id}` | the invited student | — | the class, as `GET /api/classes/join/{code}` answers it | 404; 409 as above |
| `POST /api/invitations/{id}/accept` | the invited student | `linkEnrolmentId` and `outcomes`, as in `POST /api/enrolments/join` | 201, the record; the invitation is deleted | as `POST /api/enrolments/join` |
| `POST /api/invitations/{id}/decline` | the invited student | — | 204. The professor's list doesn't change | 404 |
| `GET /api/updates` | student | — | `{updates: [{kind, at, enrolmentId, subjectCode, gradingPeriods, term, tasks: [{id, title, score, maxScore}], from, to}], unseen}`: the last 14 days in the student's professors' classes, newest first, at most 30. `kind` is `new_scores`, `changed_score`, `released`, `finalized`, `reopened` or `answered`. `term` is null for a move of the whole class. A `finalized` one has `courseFinal`: whether the class's last term became final with it. Every move has its `changeId` | — |
| `POST /api/updates/seen` | student | — | 204. The updates so far count as seen | — |

An enrolment that has ended (T-JM-161) is in no answer of the API, except the class's former
students (§5.6).

Wherever a student or parent gets a professor's name (§5.3, §5.7), `professorEmail` and
`professorVerified` come with it. Both are null for a student's own subject (T-JM-171).

Joining with a link runs in one database transaction: either the whole link happens, or nothing
changes.

### 5.4 Tasks, scores, targets and the sandbox (student)

| Method and path | Who | Accepts | Returns | Errors |
| --- | --- | --- | --- | --- |
| `POST /api/enrolments/{id}/tasks` | its student | `term`, `criterionKey`, `title`, `maxScore` | 201, the custom task | 422: "Please enter a whole-number maximum score greater than zero."; a `criterionKey` that isn't a leaf of the class's rule |
| `POST /api/enrolments/{id}/hidden-tasks` | its student | `outcomes`, one for each of the student's own tasks in a term the class doesn't show: `{ownTaskId, action, taskId}`, `action` being `move`, `pair` or `remove` | the record, all are saved or none | 403 when the subject is closed (§5.10); 422 (`outcomes`): "The tasks changed since you opened this. Look at them again." |
| `GET /api/enrolments/{id}/score-changes` | its student | — | the history of the official scores in this enrolment: each change's task, old and new score, who made it, when, and the reason | 404 |
| `PUT /api/enrolments/{id}/scores/{taskId}` | its student | `studentReportedScore`: a whole number as digits in text, or null or "" to clear | the score, with `studentScoredAt` set as `withStudentScore` does today | 422: the score-entry messages (`spec/grading-rules.md` §4); "This task has an official score." |
| `PATCH /api/enrolments/{id}` | its student | any of `desiredFinalGrade`, `courseGoal` | the record | 422: "Enter a target grade from 0 to 100."; "Enter a final grade from 0 to 100." |
| `PATCH /api/enrolments/{id}/rule` | its student | `computationRuleId`; `moves`: `{criterionKey: newCriterionKey or null}`, one for each criterion that has tasks (null: not counted) | the record. The rule and the tasks change together or not at all (T-JM-191) | 403: "Your professor chooses this class's rule."; 403 when the subject is closed (§5.10); 422: a rule the student can't use; 422 (`moves`): "The tasks changed since you opened this. Look at the change again." |
| `PATCH /api/enrolments/{id}/terms/{term}` | its student | any of `desiredFinalGrade`, `sandboxDesiredFinalGrade` (it turns `followsGoal` off unless that is sent too), `followsGoal`, `goalChange`, `criteria` (`{leafId: {upcoming, expected}}`), `draftScores` (`{taskId: text}`) | the term plan. Only the fields sent change. In `criteria`, only the leaves of the class's rule are kept (T-JM-168). A `goalChange` whose `answer` is `followed` is saved only while the target still follows the goal and is still its `from`; otherwise the plan comes back unchanged | 422: targets 0–100; `upcoming` a whole number 0–20; `expected` 0–100 or null; draft scores only for this enrolment's tasks |
| `GET /api/enrolments/{id}/attendance` | its student | — | `{settings, sessions: [{heldOn, status}]}`; `settings` null and no sessions when the class doesn't take attendance (T-JM-69) | 404 |

### 5.5 Rules (F10)

| Method and path | Who | Accepts | Returns | Errors |
| --- | --- | --- | --- | --- |
| `GET /api/rules` | student, professor | — | the rules the user can use: their own, the templates, and (for a student) their classes' rules. Each has `isTemplate`, `canEdit` and its usage (the user's classes that use it, each `{classId, subjectCode, subjectName, programSection, studentCount}`) | — |
| `GET /api/rules/{id}` | who can see it | — | the rule | 404 |
| `POST /api/rules` | student, professor | `ruleName`, `tags`, `schools`, `criteria`, `effectiveMultipliers`, and `settings` (optional; an object, or null for none) | 201, the rule, owned by the caller, with its `settings` (every default filled in, or null) | 422: the rule editor's messages (`spec/grading-rules.md` §4, rule maths and rule settings), a setting's under `settings.<name>`; multipliers that don't match the tree's leaves or don't add up to 1; "Add 20 schools or fewer." |
| `PUT /api/rules/{id}` | its owner | the same, and `updatedAt` | the rule | 403 for a rule the caller can read but doesn't own; 409; 422 |
| `POST /api/rules/{id}/duplicate` | who can see it | — | 201, the copy, owned by the caller and named as `getCopyName` does | 404 |
| `DELETE /api/rules/{id}` | its owner | `replacementRuleId` when the rule is in use | 204. Classes using it move to the replacement | 403; 422: "Choose the rule these subjects will use next." or "Choose a different rule that still exists." |

"At least one grade computation rule must exist" no longer applies: the template rules always do.

Every rule the API returns, here and as an enrolment's `rule` (§5.3), has its `settings`, or null
for today's behaviour (T-JM-63).

### 5.6 Classes, tasks and official scores (professor)

The classes and their join codes are built (T-JM-65). A class is `{id, subjectCode, subjectName,
programSection, semester, academicYear, units, status, joinCode, studentCount, rule,
updatedAt}`; `rule` is the whole rule (§5.5). `POST /api/classes/{id}/join-code` answers the
class with its new code. The 422 messages are `spec/roles/professor.md` §2's; a `PATCH` whose
`updatedAt` is out of date answers 409 with `message` "This class was changed since you opened
it." and `current`, the class now. Another professor's class is a 404 on every route.

| Method and path | Who | Accepts | Returns | Errors |
| --- | --- | --- | --- | --- |
| `GET /api/classes` | professor | `semester`, `academicYear` | the professor's classes, with student counts | — |
| `POST /api/classes` | professor | `subjectCode`, `subjectName`, `programSection`, `semester`, `academicYear`, `units`, `computationRuleId`, and optionally `gradingPeriods`, `schoolLevel`, `courseOutcomes` | 201, the class with its join code, `gradingPeriods`, `schoolLevel`, `courseOutcomes` and `officialScoreCount` | 422: a rule that isn't the professor's; `units` 1–10; `spec/roles/professor.md` §8–§9's messages |
| `GET /api/classes/{id}` | its professor | — | the class, its rule and its tasks | 404 |
| `PATCH /api/classes/{id}` | its professor | any of the fields above, `attendance` (the settings, or null to turn it off), and `updatedAt` | the class, with `attendance` | 409; 422 |
| `DELETE /api/classes/{id}` | its professor | — | 204 | 422: "Remove the students first, then delete the class." |
| `POST /api/classes/{id}/join-code` | its professor | — | a new join code; the old one stops working | — |
| `DELETE /api/classes/{id}/join-code` | its professor | — | 204, joining turned off | — |
| `GET /api/classes/{id}/students` | its professor | — | the roster, by name: each `{id (the enrolment), studentId, name, email, programSection, grades}`, where `grades` has the class's tasks in the enrolment shape of §5.3 with official fields only (`officialScore`, `officialScoredAt`, and `scoreUpdatedAt`, when the official score last changed, for the grid's saves), never a self-reported score or anything that shows there is one, a custom task, a target or a plan. The browser works out each student's missing tasks from it (`spec/roles/professor.md` §3) | 404 for another professor's class |
| `GET /api/classes/{id}/invitations` | its professor | — | the invitations not accepted yet, newest first, each `{id, email, sentAt}`. A declined one is still in the list | 404 |
| `POST /api/classes/{id}/invitations` | its professor | `emails`: 1 to 100, in any case | 201, `sent`: the new invitations, and `skipped`: each `{email, reason}`, `reason` being `in_class` (only for an email the roster shows), `invited` or `invalid`. The answer is the same whether or not a student has an email (T-JM-161) | 422: "Enter at least one email." or "Send 100 emails or fewer at a time."; 429: "You can send 40 more invitations today.", and none is sent |
| `DELETE /api/classes/{id}/invitations` | its professor | — | 204, every waiting invitation cancelled | 404 |
| `DELETE /api/classes/{id}/invitations/{invitationId}` | its professor | — | 204 | 404 |
| `DELETE /api/classes/{id}/students/{studentId}` | its professor | — | 204. The enrolment is ended; what the professor recorded is kept (T-JM-161) | 404 |
| `GET /api/classes/{id}/former-students` | its professor | — | `students`: each student who left or was removed, as a roster entry with `endedAt`, `endedBy` (`student`, `professor` or `allowed`), `scoreChanges` and `attendance`; and `deletedAccounts`: the dates on which a student's account was deleted | 404 |
| `POST /api/classes/{id}/former-students/{studentId}/allow` | its professor | — | the entry; the class code works for that student again | 404 |
| `POST /api/classes/{id}/tasks` | its professor | `term`, `criterionKey`, `title`, `description`, `maxScore` | 201, the task, numbered next in its criterion | 422 |
| `PATCH /api/tasks/{id}` | its class's professor | any of `title`, `description`, `maxScore`, and `updatedAt` | the task | 409; 422: "Some scores are higher than this maximum." (official scores of students in the class only, T-JM-165, T-JM-175) |
| `DELETE /api/tasks/{id}` | its class's professor | — | 204, with its scores | 404 |
| `PUT /api/classes/{id}/official-scores` | its professor | `entries`: up to 500 of `{taskId, enrolmentId, officialScore, updatedAt, reason}`, where `officialScore` is digits as text or null, `updatedAt` is the score's as loaded (the roster's `scoreUpdatedAt`, null for none) and `reason` is optional (up to 200 characters) | 200, the saved cells, each `{taskId, enrolmentId, officialScore, updatedAt}`. All entries are saved in one transaction, or none, and each change to a saved score writes a `score_changes` row in the same transaction (`spec/roles/professor.md` §5) | 409 with `current`, each entry's cell as it is now, when its official score changed since it was loaded (the student's own score doesn't count); 422 with `errors["entries.3.officialScore"]`: "Enter a score between 0 and &lt;max&gt;." or "This score is not in this class." |
| `PUT /api/classes/{id}/record` | its professor | `tasks`: new and changed tasks, each `{id, key, term, criterionKey, title, description, maxScore, updatedAt}` (`id` and `updatedAt` null and a browser-made `key` for a new one; `description` optional, up to 255 characters, null or empty to clear); `deletedTasks`: saved tasks to delete with their scores, each `{id, updatedAt}`, up to one per task of the class (an id that isn't the class's, such as one deleted elsewhere, is skipped); `scores`: `{taskId, enrolmentId, officialScore, updatedAt}` as in `official-scores`, where `taskId` may be a new task's `key`, with no fixed limit: up to one per student and task of the class, the save's new tasks included, so a whole sheet saves at once (owner decision, 2026-12-03); `sessions`: new sessions, each `{key, term, heldOn}`; `deletedSessions`: saved sessions to delete with their marks, each `{id}`, up to one per session of the class (an id that isn't the class's is skipped); `marks`: `{sessionId, enrolmentId, status}`, where `sessionId` may be a new session's `key`, up to one per student and session of the class, the save's new sessions included; each mark also takes `was`, its status when the page loaded, or null; a mark that is now neither `was` nor the new status is a 409, with the newer marks in `current.marks`; a mark sent without `was` isn't checked, for pages opened before the update; `reason` (optional, up to 200 characters) | 200: the saved tasks (each new one with its `key`), scores, sessions and marks, and the ids in `deletedTasks` and `deletedSessions` that were deleted. Everything is saved in one transaction, or nothing: the deletions first, so a new session may take a deleted session's date; a deleted task's scores and their `score_changes` go with it; each change to a saved score writes a `score_changes` row in the same transaction (`spec/roles/professor.md` §5) | 409 with `current: {tasks, scores}`, each changed or deleted task and each changed score as it is now; 422 with errors by path (`tasks.2.maxScore`, `tasks.3.description`, `scores.3.officialScore`, `sessions.0.heldOn`, `sessions.1.key`, `marks.4.status`, `marks.5.sessionId`, `marks.6.enrolmentId`) in the words of `spec/roles/professor.md` §5 and §10 ("Give each new session its own key.", "This session is not in this class.", "This student is not in this class.", "Use 255 characters or fewer."), "This task is deleted in this save." under `tasks.N.id` or `scores.N.taskId` for a task `deletedTasks` also has, "This session is deleted in this save." under `marks.N.sessionId`, under `scores` "There are more scores than this class's sheet holds.", under `marks` "There are more marks than this class's sheet holds.", under `deletedTasks` "There are more tasks to delete than this class has.", under `deletedSessions` "There are more sessions to delete than this class has.", under a repeated entry "This task is in this save twice.", "This score is in this save twice." or "This mark is in this save twice." (T-JM-163), and "Turn attendance on in Class settings first." under `sessions` (or `deletedSessions`, or `marks` when the save has neither) while attendance is off |
| `GET /api/classes/{id}/score-changes` | its professor | `taskId`, `enrolmentId` (optional filters) | the history of the class's official score changes, newest first: `taskId`, `taskTitle`, `enrolmentId`, `studentName`, `oldScore`, `newScore`, `changedBy`, `changedAt`, `reason` | 404 for another professor's class |
| `GET /api/classes/{id}/attendance` | its professor | — | the sessions, oldest first, each `{id, term, heldOn, marks: {enrolmentId: status}}` | 404 |
| `POST /api/classes/{id}/sessions` | its professor | `heldOn` (`YYYY-MM-DD`), `term` (one of the class's terms) | 201, the session | 422: "Choose the date of the session.", "This class already has a session on that date.", "Choose one of the class's terms." or "Turn attendance on in Class settings first." |
| `DELETE /api/class-sessions/{id}` | its class's professor | — | 204, with its marks | 404 |
| `PUT /api/class-sessions/{id}/marks` | its class's professor | `marks`: up to 500 of `{enrolmentId, status}`, `status` `present`, `late`, `absent` or null to clear; each mark also takes `was`, its status when the page loaded, or null; a mark that is now neither `was` nor the new status is a 409, with the newer marks in `current.marks`; a mark sent without `was` isn't checked, for pages opened before the update | the session, all marks saved in one transaction | 422: "This student is not in this class.", "Choose present, late or absent." |

A class also has `scoredTasks`, how many tasks of each term have an official score, for example
`{prelim: 3, midterm: 2, finals: 0}` (T-JM-164). A new task in a term the class doesn't show is a 422:
"Choose one of the class's terms."

Tasks are built (T-JM-67): `GET /api/classes/{id}` includes the class's `tasks`, each `{id, term,
criterionKey, sequenceNumber, title, description, maxScore, updatedAt}`; `POST
/api/classes/{id}/tasks` numbers the task next in its term and criterion; the task form's 422
messages are `spec/roles/professor.md` §5's; a `PATCH /api/tasks/{id}` with an old `updatedAt`
answers 409 with `current`. A student's own task is a 404 to these routes.

A new or renamed task with the name of another of the class's tasks in the same term is a 422 on `title`
(`tasks.N.title` in `PUT /api/classes/{id}/record`): "Another task this term is already named
&lt;title&gt;." (T-JM-199). `POST /api/classes/{id}/tasks`, `PATCH /api/tasks/{id}` and the record's
save all check it, inside the save's lock, against the tasks as the save leaves them, and compare names
as `spec/roles/professor.md` §5 does.

### 5.7 Parent links and the parent portal

| Method and path | Who | Accepts | Returns | Errors |
| --- | --- | --- | --- | --- |
| `POST /api/parent-link-codes` | student | `weeklyEmail` (boolean, required where the site can send emails, T-JM-196) | 201, `code` and `expiresAt`. The code is shown once and replaces any earlier one | 422: "Choose what this parent can get." |
| `GET /api/parent-links` | student, parent | — | the user's links and requests, each with its `status` (`waiting_for_student`, `approved`, `rejected`) and, when rejected, its note, if any: for a student, the parents' names and emails; for a parent, an approved link's student with `id`, name and section, and for any other request only `typedStudentNumber`, or null for one made before T-JM-169. An approved link also has `weeklyEmail`, for both sides (T-JM-196) | — |
| `POST /api/parent-links` | parent | `relationship`, `method`, and that method's fields (`spec/roles/parent.md` §2): `code`: `code`; `details`: `studentNumber`, `name`, `email`. Another method's fields are ignored | `code`: 201, the link, `approved`; the code stops working. `details`: 201, the request, `waiting_for_student`. A student is matched among active students by their student number and a guardian detail with the same name (ignoring case) and email. A request the student declined is replaced only by a `code` link; one rejected when the school's approval step was removed is replaced by any new request (T-JM-169) | 422: "Choose how to link." (`method`); the field messages of `spec/roles/parent.md` §2; 422 (`code`): "This code isn't valid. Ask the student for a new one." (wrong, expired or used); 422 (`details`): "These details don't match a student's guardian details. Ask the student to check their Settings."; 409: "You're already linked to this student, or waiting for them to confirm."; `details`, 409: "This student didn't approve your request. Ask them for a link code." (T-JM-169); 429 after five a minute |
| `POST /api/parent-links/{id}/allow` | the link's student | `weeklyEmail`, as for a link code (T-JM-196) | the link, now `approved` | 404; 409 if it isn't waiting for the student; 422: "Choose what this parent can get." |
| `POST /api/parent-links/{id}/decline` | the link's student | — | the request, now `rejected` | 404; 409 as above |
| `PATCH /api/parent-links/{id}` (T-JM-196) | the link's student | `weeklyEmail` | the link | 404; 409 if it isn't approved |
| `POST /api/parent-emails/stop` (T-JM-196) | anyone | `token`, from the email | 204 | 422: "This link doesn't work. Turn the emails off in Settings." |
| `DELETE /api/parent-links/{id}` | the link's student or parent | — | 204, the link or the waiting request removed | 404; 403 for a request the student declined (T-JM-169) |
| `GET /api/parent/students/{studentId}/enrolments` | a parent with an approved link to the student | `semester`, `academicYear` (the current semester by default) | the student's enrolments in professors' classes that semester, official data only: `id`, `class` (`id`, `subjectCode`, `subjectName`, `professorName`, `programSection`, `semester`, `academicYear`, `units`, `gradingPeriods`), `rule` (`ruleName`, `criteria`, `effectiveMultipliers`, `settings`) and `grades` (by term and criterion, the class's tasks: `id`, `type`, `sequenceNumber`, `title`, `maxScore`, `officialScore`, `officialScoredAt`). No custom tasks, self-reported scores, targets or term plans (`spec/roles/parent.md`) | 404 if not linked, or the link isn't approved; 403: "This student's account is deactivated, so their grades aren't shown." (T-JM-161); 422: "Choose first, second or summer." or "Write the academic year as 2026-2027." |

### 5.8 Administrator (removed)

Removed with the administrator role (owner decision, 2026-12-23). The account and subject actions
that remain are server commands (`SPEC.md` §6).

### 5.9 QA (test site only)

For the QA task panel (F25). Every route here answers **404** when `APP_ENV=production`, and for
any account that doesn't belong to a QA tester (`users.qa_tester_id`), so production has no QA
routes to find. Each answers the tester's state: `task` (the open task, or null), `remaining`
(the tasks still to do that the tester's roles allow) and `opensAt` (with no task open, when the
next task opens if it waits for the next day; otherwise null). A task has `key` (`QA-1`),
`title`, `goal`, `roles`, `stepsShown`, and `steps` once shown; a task in parts also has `parts`
(each `{role, text}`) and `part`, the one the tester is on (from 1). The expected result is never
sent.

| Method and path | Accepts | Returns | Errors |
| --- | --- | --- | --- |
| `GET /api/qa/task` | — | the state | — |
| `POST /api/qa/task/next` | — | the state, with the next task in order open; `task` stays null when none is left | 409: "Finish or skip your current task first."; "Your next task opens on Thursday, 3 December." while it waits for the next day (Manila time) |
| `POST /api/qa/task/part` | — | the state, with the open task on its next part | 409: "This is the task's last part."; "Ask for a task first." |
| `POST /api/qa/task/steps` | — | the state, with `steps`. Records when the steps were first shown | 409: "Ask for a task first." |
| `POST /api/qa/task/done` | `feedback` (up to 2000 characters) | the state, with `task` null | 422: "Tell us what was hard, confusing or missing."; 409 as above |
| `POST /api/qa/task/skip` | `reason` (up to 2000 characters) | the state, with `task` null | 422: "Tell us why you're skipping this task."; 409 as above |

### 5.10 Final grades, past semesters and questions — `[BUILT]` (T-JM-120, T-JM-121, T-JM-123)

**Final grades** (`spec/roles/professor.md` §15). Each of these answers the class's grades: `{status,
releasedAt, reviewUntil, finalizedAt, missingScores: [{taskId, title, term, count}], history: [{term,
from, to, reason, changedBy, changedAt}], unacknowledgedQuestions, unansweredQuestions, terms: [{term,
status, releasedAt, reviewUntil, finalizedAt, missingScores, hasScores, unacknowledgedQuestions,
unansweredQuestions}]}`. `status` is `entering`, `under_review` or `finalized`. `terms` has the terms
the class shows, in order; the fields outside it are about the class as a whole. `hasScores` is false
when nobody has an official score that counts in the term. A `term` in `history` is null for a move of
the whole class.

| Method and path | Who | Accepts | Errors |
| --- | --- | --- | --- |
| `GET /api/classes/{id}/grades` | its professor | — | 404 |
| `POST /api/classes/{id}/grades/{term}/release` | its professor | `reviewUntil` (`YYYY-MM-DD`, optional) | 409: "This class's grades have already moved on."; 422: "Choose today or a later date."; 422 (`term`): "Choose one of the class's terms."; 422 (`questions`): "Acknowledge 2 questions from your students first.", about that term's questions |
| `POST /api/classes/{id}/grades/{term}/finalize` | its professor | — | 409 and 422 (`term`, `questions`) as above |
| `POST /api/classes/{id}/grades/{term}/reopen` | its professor | `reason` (1 to 200 characters) | 409 and 422 (`term`) as above; 422 |

- **A finalized term refuses every write by its professor** in §5.6 to its tasks, official scores,
  sessions, marks and questions, with 403 "Prelim is finalized. Reopen it to make changes." and
  `terms`, the finalized ones among those the write touches (`["prelim"]`). Nothing is changed, also
  when the write touches other terms. A save already on its way when the term is finalized is refused
  too.
- **Once every term is finalized**, every write by its professor in §5.6 is refused with 403 "The
  grades of this class are finalized. Reopen them to make changes."
- **While any term is finalized**, `PATCH /api/classes/{id}` answers 422 when it changes the rule or
  the grading periods, and when it changes the attendance settings while a finalized term has a
  session. `DELETE /api/classes/{id}` answers 422 too. The words are in `spec/roles/professor.md` §15.
  The same value sent again isn't a change.
- `POST /api/enrolments/join` and `POST /api/invitations/{id}/accept` answer 403 "The grades of this
  class are finalized, so it can't be joined."
- `PUT` and `DELETE /api/rules/{id}` answer 422 "A finalized class uses this rule. Duplicate it to make
  changes." from the first finalized term of a class that uses it. A rule has `isLocked`, and a
  professor's class has `gradeStatus` and `termGrades` (below).

**What the student and the parent read**

- An enrolment (§5.3) has `canEdit`, and its `class` has `gradeStatus`, `releasedAt`, `reviewUntil`,
  `finalizedAt` and `reopened` (`{at, reason}` of the last reopening, or null) for the class as a
  whole, and `termGrades`, the same five for each term the class shows: `{prelim: {gradeStatus,
  releasedAt, reviewUntil, finalizedAt, reopened}, …}`. A parent's enrolment (§5.7) has `gradeStatus`,
  and `termGrades` with each term's `gradeStatus` only.
- `canEdit` is about the subject: false once every term is finalized or the semester has passed.
- `GET /api/enrolments/semesters` (student): `[{semester, academicYear, isCurrent}]`, the current one
  first, then the others the student has subjects in, newest first.
- With `canEdit` false, the student's writes in §5.4, and `DELETE /api/enrolments/{id}`, answer 403:
  "This semester has ended, so this subject can't be changed." or "The grades of this subject are
  finalized, so it can't be changed." With `canEdit` true, a write to a score, a custom task or a
  term's plan in a finalized term answers 403 "Prelim is finalized, so it can't be changed."

**Questions about a score** (F28, `spec/roles/professor.md` §16). A question is `{id, taskId,
enrolmentId, studentName (for the professor only), details, includedScore, status, reply, repliedAt,
createdAt, files: [{id, name, type, size}]}`, `status` being `sent`, `seen`, `answered` or `closed`.

| Method and path | Who | Accepts | Returns | Errors |
| --- | --- | --- | --- | --- |
| `GET /api/enrolments/{id}/questions` | its student | — | their questions, newest first | 404 |
| `POST /api/enrolments/{id}/tasks/{taskId}/questions` | its student | `details` (1 to 1000 characters), `includeScore`, `files`: up to 3 of `{name, dataUrl}` | 201, the question | 403 once the task's term is finalized; 404 for a custom task, the student's own subject or another class's task; 409: "You already have a question about this score."; 422: "Use a JPG, PNG or PDF of up to 1 MB." (the file's content is checked, not only its name), "Use a photo of up to 4096 pixels on each side." or "Your evidence files have reached 20 MB. Send this question without a file." (T-JM-168) |
| `GET /api/classes/{id}/questions` | its professor | — | the class's questions, those not acknowledged first | 404 |
| `POST /api/score-questions/{id}/acknowledge` | the class's professor | — | the question; the first time is kept | 403 once the task's term is finalized; 404 |
| `POST /api/score-questions/{id}/reply` | the class's professor | `reply` (1 to 1000 characters) | the question, acknowledged too | 403 once the task's term is finalized; 404; 409 "You already replied to this question." with `current`, the question as it is now; 422 |
| `GET /api/score-question-files/{id}` | the student who asked, the class's professor | — | `{name, dataUrl}` | 404 for anyone else |

## 6. How the React app calls the API

All of this lives in `frontend/src/services/`; no component calls Axios itself.

- **One Axios instance** (`frontend/src/services/api.js`): `baseURL: "/api"`, `withCredentials:
  true`, `withXSRFToken: true`, `timeout` 20 seconds (90 seconds while the host is waking up, below).
  It calls `GET /sanctum/csrf-cookie` before the first write.
- **A sleeping host.** The free host sleeps after a while without traffic and can take up to a
  minute to wake. The app sends `GET /sanctum/csrf-cookie` as soon as the sign-in page opens, to
  wake it early: unlike `/up`, `/sanctum` reaches the API through the Vite proxy and the hosted
  rewrites, and sign-in needs the cookie anyway.
  If a request has had no answer after 5 seconds, its screen shows "Starting the server… This
  can take up to a minute." in its status area, and the request waits up to 90 seconds.
- **A request is cancelled when its screen closes.** Each screen's reads pass an `AbortController`
  signal (Axios `signal`) and abort it when the component unmounts or its inputs change, so a slow
  answer never lands on a screen that has moved on. A cancelled request shows nothing.
- **A form can't be submitted twice.** While a write is on its way, its button is disabled and
  shows that it's working, and pressing Enter again does nothing. The button comes back when the
  answer arrives, whatever it is.
- **Reads are shared and reused, to stay inside §3's limits.** Screens that read the same thing
  at once share one request, which is cancelled only when no open screen needs it. An answer is
  reused for 30 seconds, and is also kept in the tab's `sessionStorage` for the account that read
  it, so a reload only asks who is signed in. It is deleted there after those 30 seconds (T-JM-166,
  owner decision, 2026-12-25). Every write clears the reuse; signing out, another account, or
  closing the tab forgets the kept answers at once. A page reloaded while a write was on its way
  uses none of the kept answers, and reads once more after 3 seconds, when the write has been saved.
- **Tabs share one sign-in.** When another tab signs in with another account, this tab asks who is
  signed in and shows that account's pages, so nothing is saved to the wrong one. Every request also
  names the account its tab shows (`X-Account-Id`); when another one is signed in, the API saves
  nothing and answers 409 "Another account is signed in on this browser. Nothing was saved.", and
  the tab then shows that account (T-JM-166). An answer about who is signed in that arrives after a
  newer sign-in is ignored. Signing out
  isn't passed on: a tab with unsaved work keeps it, and is sent to sign in at its next request.
- **A save reads again only what it changed** (T-JM-127). Each write names the records it
  changed, and only the open screens that show them read again: at once after the first save, then
  at most once every 5 seconds while more saves follow, and once more after the last. The screen that
  saved shows the API's answer at once. A write that names nothing refreshes every open screen.
  A screen that can't refresh keeps its data and says "This page may be out of date.", with **Try
  again**.
- **The sandbox saves together.** It changes on every keystroke, so its changes are sent in one
  `PATCH .../terms/{term}` 600 ms after the last one, and anything still waiting is sent when the
  page closes. A new goal for the course is sent at the same time, in `PATCH enrolments/{id}`.
- **Network errors can be retried.**
  - Reads (`GET`) are retried automatically, once, after a network error or a 502, 503 or 504.
  - Writes are never retried automatically, because a write that reached the server and lost its
    answer could be made twice. The screen keeps what the user typed and offers "Try again".
- **Expired session (401, 419):** the app goes to the sign-in page with the current path and query
  (`?term=`, `?task=`), and returns there after signing in.
- **Loading** follows T-JM-6's convention: shadcn's `Skeleton` where the layout's shape is known
  (tables, cards, charts), and a pending button or spinner for actions.
- **Messages** come from one helper in `frontend/src/services/` (T-JM-6), which turns the statuses
  in §4 into their wording, so every screen words the same error the same way. It also keeps the
  API's own message (never a 500's), for a form whose 404 or 409 can mean more than one thing,
  such as joining a class (T-JM-52).
- **Grades** are still computed in the browser with `frontend/src/lib/`, from the records the API
  returns (§5.3).

**Which endpoints each student screen uses:**

| Screen | Reads | Writes |
| --- | --- | --- |
| Sign-in (F1) | `/up`, `register/options` | `register/email-code`, `register/email-code/check`, `register`, `login`, `forgot-password` |
| Choose a new password (`/reset-password`, F1) | — | `reset-password` |
| Confirm your email (F1) | — | `user/email-code`, `user/email-code/check` |
| Student Hub, My Subjects (F2, F3) | `enrolments`, `enrolments/semesters`, `semesters/current`, `profile`, `rules` (Add subject), `classes/join/{code}` | `enrolments` (Add subject, join) |
| Sidebar (F5, F13) | `enrolments` | `DELETE enrolments/{id}` |
| Recent Updates, the bell (F2a, F13) | `updates`, `enrolments` | `updates/seen`, `PATCH enrolments/{id}/terms/{term}` |
| Subject Detail, Current Term Records (F7, F8) | `enrolments/{id}`, `enrolments/{id}/attendance`, `enrolments/{id}/score-changes`, `enrolments/{id}/questions`, `score-question-files/{id}`, `rules` | `scores/{taskId}`, `tasks`, `tasks/{taskId}/questions`, `PATCH enrolments/{id}/terms/{term}`, `PATCH enrolments/{id}/rule` |
| Sandbox (F9) | `enrolments/{id}`, `updates` | `PATCH enrolments/{id}` (`courseGoal` only), `PATCH enrolments/{id}/terms/{term}` |
| Rules (F10) | `rules`, `enrolments` | `POST`, `PUT`, `DELETE rules`, `rules/{id}/duplicate` |
| Settings (F14) | `profile`, `profile/photo`, `sessions`, `guardians`, `parent-links`; for Download your grades, `enrolments/semesters` and each semester's `enrolments` | `profile`, `profile/photo`, `user/password`, `sessions`, `guardians`, `parent-link-codes`, `parent-links/{id}/allow`, `parent-links/{id}/decline`, `DELETE parent-links/{id}`, `user/export`, `DELETE user` |
| Simple view's Home, My Subjects and Subject Detail (F29) | as the Standard screens at the same addresses; attendance and score changes only once More is open | as the Standard screens |
| My Goal (F29) | `enrolments`, `enrolments/{id}` | `PATCH enrolments/{id}/terms/{term}` (`desiredFinalGrade` only) |

**The parent's screens** (`spec/roles/parent.md`, T-JM-76, T-JM-77):

| Screen | Reads | Writes |
| --- | --- | --- |
| Students (`/parent`), the sidebar's list | `parent-links`, `semesters/current`, `parent/students/{id}/enrolments` | `POST parent-links`, `DELETE parent-links/{id}` |
| A student's subjects (`/parent/students/:studentId`) | `parent-links`, `semesters/current`, `parent/students/{id}/enrolments` | — |

## 7. Laravel practices the API follows

Each one is something to explain in the Code Defense (`docs/defense/`).

- **Form Requests** validate every write (`php artisan make:request`), with the rules and messages
  in one class per endpoint. A controller only sees input that passed.
- **API Resources** shape every response (`php artisan make:resource`): the camelCase keys
  (§1), the record shape (§5.3), and nothing the caller may not see (a professor's roster has no
  self-reported scores).
- **Policies** decide who may use each record (`php artisan make:policy`), as in §2, and the tests
  try every role against every kind of record (T-JM-4; OWASP A01:2025, Broken Access Control).
- **Rate limiting:** named limiters in `AppServiceProvider` (`RateLimiter::for`) and the `throttle`
  middleware, as in §3.
- **No pagination:** every list is bounded by one user's own data.
- **Eager loading against N+1 queries:** queries load what the resource needs with `with()` (an
  enrolment with its class, subject, rule, tasks and scores). `Model::preventLazyLoading()` is on
  outside production, so a forgotten `with()` fails the tests instead of slowing the hosted app.
- **Transactions** (`DB::transaction`) for writes that change several rows: joining with a link,
  official scores and their history, deleting a rule with a replacement, deleting an account, and
  every server command with its log entry (`SPEC.md` §6).
- **Mass assignment:** each model lists its `$fillable` columns, so a request can't set `role`,
  `status` or `official_score` by adding a field.
- **No raw SQL:** queries go through Eloquent and the query builder (`docs/archive/LARAVEL_PLAN.md` §8).
- **Secrets and errors:** keys live in `.env`, never in the repository; hosted, `APP_DEBUG=false`,
  so a 500 shows no details (OWASP A02:2025, Security Misconfiguration).

References: Laravel 13 docs for
[Sanctum SPA authentication](https://laravel.com/docs/13.x/sanctum#spa-authentication),
[validation (Form Requests)](https://laravel.com/docs/13.x/validation#form-request-validation),
[API Resources](https://laravel.com/docs/13.x/eloquent-resources),
[authorization (policies)](https://laravel.com/docs/13.x/authorization#creating-policies),
[rate limiting](https://laravel.com/docs/13.x/routing#rate-limiting) and
[preventing lazy loading](https://laravel.com/docs/13.x/eloquent-relationships#preventing-lazy-loading).
