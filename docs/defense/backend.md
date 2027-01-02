# The back end (Laravel API)

- Last checked against: `d0605587`
- Covers: `backend/routes/api.php`, `backend/bootstrap/app.php`, `backend/app/Http/Middleware/`, `backend/app/Policies/`, `backend/app/Http/Requests/`, `backend/app/Http/Resources/`, `backend/app/Models/`, `backend/app/Support/`, `backend/app/Providers/AppServiceProvider.php`, `backend/routes/console.php`, `backend/database/`, `backend/docker/`
- Owner: everyone (see [README](README.md#who-owns-what))

**Role guide:** [1.3 Backend, prelim](role-guide.md#13-lead-backend-developer) ·
[2.3 Backend, midterm](role-guide.md#23-lead-backend-developer) ·
[3.3 Backend, final](role-guide.md#33-lead-backend-developer) ·
[1.1 Everyone, prelim](role-guide.md#11-everyone)

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Files](#2-where-the-code-is) · [3 Trace](#3-trace-one-request-through-the-api) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [6 Security and QA](#6-security-and-qa-notes) ·
[7 AI](#7-ai-provenance) · [8 Self-check](#8-self-check)

What every request shares, whatever the feature. Each feature chapter shows its own controller;
this chapter is the path every request takes to get there. Everyone should know §3 by heart.

## 1. What it does

- A **Laravel 13 REST API** under `/api`: JSON in, JSON out. 109 routes and 37 controllers, grouped
  by who they are for (`Auth/`, `Professor/`, `Parent/`, the rest the student's or everyone's).
- **Sanctum's SPA cookie sign-in**: the session lives in an `HttpOnly` cookie, never in the
  browser's storage ([app.php:30-32](../../backend/bootstrap/app.php#L30-L32)).
- **Every request is checked the same way**: signed in, not over the rate limit, the account the
  tab shows, usable, the role allowed, then the policy for that one record, then the input.
- **Tables only through migrations**, read and written only through **Eloquent** and the query
  builder (no raw SQL).

## 2. Where the code is

| Folder | What is in it | Example |
| --- | --- | --- |
| [routes/api.php](../../backend/routes/api.php) | Every endpoint, grouped by who may call it | [api.php:123-163](../../backend/routes/api.php#L123-L163): the student's subjects |
| [bootstrap/app.php](../../backend/bootstrap/app.php) | Sanctum, the rate limit, the middleware's names and order, JSON errors | [app.php:29-69](../../backend/bootstrap/app.php#L29-L69) |
| [Http/Middleware/](../../backend/app/Http/Middleware/) | 11 checks that run before a controller | [EnsureUserHasRole.php](../../backend/app/Http/Middleware/EnsureUserHasRole.php) |
| [Http/Requests/](../../backend/app/Http/Requests/) | 44 Form Requests: who may send it (`authorize`) and what it must contain (`rules`) | [UpdateScoreRequest.php](../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php) |
| [Policies/](../../backend/app/Policies/) | Who may do what to one record (Laravel finds them by name) | [EnrolmentPolicy.php](../../backend/app/Policies/EnrolmentPolicy.php) |
| [Http/Controllers/](../../backend/app/Http/Controllers/) | Do the action, answer with a Resource | [ScoreController.php](../../backend/app/Http/Controllers/ScoreController.php) |
| [Http/Resources/](../../backend/app/Http/Resources/) | The JSON each endpoint returns, in camelCase, and only the fields that role may see | [UserResource.php](../../backend/app/Http/Resources/UserResource.php) |
| [Models/](../../backend/app/Models/) | 27 Eloquent models, their relations and `$fillable` | [Enrolment.php](../../backend/app/Models/Enrolment.php) |
| [Support/](../../backend/app/Support/) | Shared logic that isn't a model or controller | [GradeStatus.php](../../backend/app/Support/GradeStatus.php), [StudentEdits.php](../../backend/app/Support/StudentEdits.php), [ScoreText.php](../../backend/app/Support/ScoreText.php) |
| [Mail/](../../backend/app/Mail/) | The emails the API sends ([features/auth.md](features/auth.md), [features/parent.md](features/parent.md)) | [EmailCodeMail.php](../../backend/app/Mail/EmailCodeMail.php) |
| [database/](../../backend/database/) | 54 migrations, factories, seeders | [migrations/](../../backend/database/migrations/) |
| [routes/console.php](../../backend/routes/console.php) | Server commands: the seed, accounts, the clean-up, the weekly emails, QA | [console.php:46-53](../../backend/routes/console.php#L46-L53) |
| [docker/](../../backend/docker/), [Dockerfile](../../backend/Dockerfile) | The hosted image and its start script | [start.sh:28-38](../../backend/docker/start.sh#L28-L38) |

Tests: [tests/Feature/Api/](../../backend/tests/Feature/Api/) (one file per area, for example
[ScoresTest.php](../../backend/tests/Feature/Api/ScoresTest.php), [AccessTest.php](../../backend/tests/Feature/Api/AccessTest.php)),
[PolicyMatrixTest.php](../../backend/tests/Feature/Policies/PolicyMatrixTest.php) (every role against every record), and
[tests/Unit/](../../backend/tests/Unit/).

## 3. Trace: one request through the API

The example is `PUT /api/enrolments/12/scores/40` with `{ "studentReportedScore": "18" }`.

```mermaid
flowchart TD
    A["PUT /api/enrolments/12/scores/40"] --> A1{"Hosted: came through Vercel? At most 5 MB?"}
    A1 -- no --> X0["403 or 413"]
    A1 --> B{"Sanctum: session cookie, and the CSRF header on a write?"}
    B -- "CSRF token wrong or expired" --> X1["419"]
    B --> C{"auth:sanctum: signed in?"}
    C -- no --> X2["401"]
    C --> D{"throttle:api: at most 60 a minute?"}
    D -- no --> X3["429"]
    D --> S{"X-Account-Id: the account this tab shows?"}
    S -- "another one" --> X4["409"]
    S --> F{"account: active, no temporary password, Privacy Notice agreed to?"}
    F -- no --> X5["403"]
    F --> G{"role:student?"}
    G -- no --> X6["403"]
    G --> E{"Route model binding: enrolment 12 and task 40 exist?"}
    E -- no --> X7["404"]
    E --> H{"UpdateScoreRequest authorize(): EnrolmentPolicy update, the task is this enrolment's, the subject is open"}
    H -- "can't see it" --> X8["404"]
    H -- "can see it, can't change it" --> X9["403"]
    H --> I{"rules(): digits, 0 to max_score"}
    I -- no --> X10["422 with errors"]
    I --> J["ScoreController update(): holds the class, checks again, refuses an official score (422), saves"]
    J --> K["200: the task as JSON (EnrolmentResource::task)"]
```

1. **The middleware, in the order Laravel runs it** (checked with `gatherRouteMiddleware` on
   2027-01-02): Sanctum's stateful check (session and CSRF), `auth:sanctum`, `throttle:api`,
   `EnsureSameAccount`, `account`, `role:student`, route model binding, `RefuseMalformedInput`.
   - The route sets `auth:sanctum`, the same-account check and `account` for the whole signed-in
     group ([api.php:73](../../backend/routes/api.php#L73)), and the role for the student's
     ([api.php:125](../../backend/routes/api.php#L125)).
   - `bootstrap/app.php` names them ([app.php:53-60](../../backend/bootstrap/app.php#L53-L60)) and puts the account and
     role checks **before** the record is looked up ([app.php:61-66](../../backend/bootstrap/app.php#L61-L66)).
2. **Before all of these**, for every request: it came through Vercel
   ([OnlyThroughVercel.php:25-47](../../backend/app/Http/Middleware/OnlyThroughVercel.php#L25-L47), hosted only) and it isn't too large
   ([LimitRequestSize.php:28-41](../../backend/app/Http/Middleware/LimitRequestSize.php#L28-L41)).
3. **Account status** ([EnsureAccountIsUsable.php:25-43](../../backend/app/Http/Middleware/EnsureAccountIsUsable.php#L25-L43)): deactivated, a
   temporary password, or no consent to the Privacy Notice → 403, except the few routes such an
   account still needs (lines 20 and 23).
4. **Role** ([EnsureUserHasRole.php:15-22](../../backend/app/Http/Middleware/EnsureUserHasRole.php#L15-L22)): `role:student,professor` lets only
   those roles in.
5. **The Form Request's `authorize()`** runs before its rules
   ([UpdateScoreRequest.php:22-33](../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php#L22-L33)): `Gate::authorize('update', …)` asks
   [EnrolmentPolicy.php:31-34](../../backend/app/Policies/EnrolmentPolicy.php#L31-L34), the task must be one of this enrolment's
   ([Enrolment.php:131-136](../../backend/app/Models/Enrolment.php#L131-L136)), and the subject and term must still be open.
6. **404 or 403** ([ChecksAccess.php:21-41](../../backend/app/Policies/Concerns/ChecksAccess.php#L21-L41)): a record the user may not see is
   refused as 404, as if it didn't exist; one they may see but not change is 403.
7. **`rules()`** ([UpdateScoreRequest.php:38-53](../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php#L38-L53)): digits only, 0 to the
   task's maximum ([ScoreText.php:14-23](../../backend/app/Support/ScoreText.php#L14-L23)). A failure is a 422 with `errors`.
8. **The controller** ([ScoreController.php:27-49](../../backend/app/Http/Controllers/ScoreController.php#L27-L49)) works inside
   [StudentEdits.php:61-70](../../backend/app/Support/StudentEdits.php#L61-L70) `whileOpen`: a transaction that holds the class and the
   enrolment, so nothing else changes them meanwhile. It reads the task again, refuses an official
   score, then `firstOrNew`, `fill`, `save`.
9. **The Resource** ([EnrolmentResource.php:114-130](../../backend/app/Http/Resources/EnrolmentResource.php#L114-L130)) turns the row into the
   camelCase JSON the browser expects.
10. **Any error is JSON** ([app.php:71-86](../../backend/bootstrap/app.php#L71-L86)): `{ message }`, plus `errors` for a
    422. The browser turns it into words in [apiErrors.js](../../frontend/src/services/apiErrors.js).

## 4. Decisions and why

- **Check the role before looking up the record** ([app.php:61-66](../../backend/bootstrap/app.php#L61-L66)).
  - Why: an account the route isn't for gets the same answer whether or not the record exists.
- **Authorise in the Form Request, before validating**
  ([UpdateScoreRequest.php:18-21](../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php#L18-L21)).
  - Why: someone else's enrolment gets a 404, never a 422 that would show it exists.
- **404 for what you can't see, 403 for what you can't change**
  ([ChecksAccess.php:11-18](../../backend/app/Policies/Concerns/ChecksAccess.php#L11-L18)).
  - Why: ids are numbers in a row; a 403 would let anyone count other people's records.
- **One policy per model, all sharing `ChecksAccess`** ([Policies/](../../backend/app/Policies/)).
  - Why: "who teaches this class", "which parent is linked" are written once.
- **Resources decide what each role sees** ([EnrolmentPolicy.php:10-20](../../backend/app/Policies/EnrolmentPolicy.php#L10-L20)).
  - Why: a parent may read an enrolment but must never see self-reported scores or plans; the
    policy says "may read", the Resource says "these fields".
- **Never return a model directly**; a Resource lists the fields
  ([UserResource.php:12-52](../../backend/app/Http/Resources/UserResource.php#L12-L52)).
  - Why: a new column (a password, a token) can't leak by accident; the keys are camelCase for React.
- **Passwords use the `hashed` cast** ([User.php:94](../../backend/app/Models/User.php#L94)) and the model hides them from JSON
  ([User.php:80-83](../../backend/app/Models/User.php#L80-L83)).
- **A controller saves only named, checked fields**
  ([ScoreController.php:42-45](../../backend/app/Http/Controllers/ScoreController.php#L42-L45)).
  - Why: `$fillable` alone isn't enough. `Score` allows `official_score`, because a professor's save
    needs it ([Score.php:26-34](../../backend/app/Models/Score.php#L26-L34)), so a student's save names the two columns it may change.
- **Changes hold the row they depend on** (`lockForUpdate`, [StudentEdits.php:55-70](../../backend/app/Support/StudentEdits.php#L55-L70)).
  - Why: two tabs, or the student and the professor, can't change the same score at once. A score
    saved while the professor finalizes the term is refused, not lost.
- **The rule maths is checked on both sides** ([RuleMath.php:5-11](../../backend/app/Support/RuleMath.php#L5-L11)).
  - Why: the browser does the maths, but the API refuses a rule the editor couldn't make.
- **Load a record's relations in a fixed number of queries** ([Enrolment.php:138-168](../../backend/app/Models/Enrolment.php#L138-L168)).
  - Why: avoids the "N+1" problem: one query per task would be slow on a full class.
  - Lazy loading throws an error outside production, so a test catches a forgotten `with()`
    ([AppServiceProvider.php:42-44](../../backend/app/Providers/AppServiceProvider.php#L42-L44)).
- **Rate limits per user, stricter on guessable actions** ([AppServiceProvider.php:57-145](../../backend/app/Providers/AppServiceProvider.php#L57-L145)),
  and **a try is counted before it is let through** ([CountTriesFirst.php:12-21](../../backend/app/Http/Middleware/CountTriesFirst.php#L12-L21)).
  - Why: Laravel looks at the count first, so tries sent at the same moment could all get in.
- **An activity log** ([AuditTrail.php:9-15](../../backend/app/Support/AuditTrail.php#L9-L15)): every server command that changes an
  account or a subject, and a professor's verification, writes one row in the same transaction. So
  does reaching an account's sign-in limit, on its own.
- **The hosted database is seeded only once** ([console.php:43-53](../../backend/routes/console.php#L43-L53)).
  - Why: later starts must never overwrite real accounts.

## 5. Likely questions

<details>
<summary><b>"What happens between the request arriving and your controller running?"</b></summary>

- Hosted: it must come through Vercel (403); then Sanctum's session and CSRF (419)
- `auth:sanctum` (401) → `throttle` (429) → the same account as the tab (409) → `account` (403) →
  `role` (403) → model binding (404)
- Then the Form Request: `authorize()` through the policy (404 or 403), `rules()` (422)
- Only then the controller
</details>

<details>
<summary><b>"What is the difference between middleware, a policy and a Form Request?"</b></summary>

- Middleware: checks about the **user**, for a whole group of routes (signed in, role)
- Policy: checks about the user **and one record** (is this your enrolment?)
- Form Request: checks the **input**, and calls the policy first
</details>

<details>
<summary><b>"How do you stop SQL injection?"</b></summary>

- No raw SQL: every query is Eloquent or the query builder, which send values as bound parameters
- Route parameters that should be numbers are checked as numbers (`whereNumber`, for example
  [api.php:153](../../backend/routes/api.php#L153))
- Text that isn't UTF-8 or holds a NUL character is refused before anything uses it
  ([RefuseMalformedInput.php:27-48](../../backend/app/Http/Middleware/RefuseMalformedInput.php#L27-L48))
</details>

<details>
<summary><b>"How are passwords stored?"</b></summary>

- Hashed with bcrypt through the `hashed` cast ([User.php:94](../../backend/app/Models/User.php#L94))
- Never returned: `$hidden` and the Resource leave it out
- Sign-in uses the guard's `attempt`, which compares hashes
  ([AuthController.php:97](../../backend/app/Http/Controllers/Auth/AuthController.php#L97))
</details>

<details>
<summary><b>"Why does a stranger get 404 and not 403?"</b></summary>

- 403 says "this exists, but not for you"; with ids in a row, that lets anyone find records
- 404 says nothing ([ChecksAccess.php:21-25](../../backend/app/Policies/Concerns/ChecksAccess.php#L21-L25))
</details>

<details>
<summary><b>"Two requests change the same thing at the same moment. What happens?"</b></summary>

- The second waits: the first holds the class's row until its transaction ends
  ([StudentEdits.php:61-70](../../backend/app/Support/StudentEdits.php#L61-L70))
- Then the second checks again with what is saved now, so it can still be refused
- Unique indexes are the last safety net: one score per task and enrolment
  ([2026_11_29_170624_create_scores_table.php:25](../../backend/database/migrations/2026_11_29_170624_create_scores_table.php#L25))
</details>

<details>
<summary><b>"What is a migration, and why not just make the tables in phpMyAdmin?"</b></summary>

- A PHP file that makes or changes tables, run in order by `php artisan migrate`
- Every copy of the database (laptops, CI, Render) is built the same way, and a change is in git
- A migration that has run is never edited; a change is a new migration
</details>

<details>
<summary><b>"What is Eloquent?"</b></summary>

- Laravel's ORM: one model class per table, relations as methods ([Enrolment.php:87-123](../../backend/app/Models/Enrolment.php#L87-L123))
- `with()` loads relations ahead, so a list doesn't run one query per row
</details>

## 6. Security and QA notes

- **OWASP checks in this code:** broken access control (policies, 404/403), injection (Eloquent),
  authentication failures (rate limits, hashed passwords, session regenerated on sign-in,
  [AuthController.php:109](../../backend/app/Http/Controllers/Auth/AuthController.php#L109)), security misconfiguration
  (`APP_DEBUG=false`, `php artisan optimize` on start). The red team's results are in
  [RED_TEAM_REVIEW.md](../RED_TEAM_REVIEW.md).
- **Sessions are named by a hash** so the browser never sees a real session id
  ([UserSessions.php:11-24](../../backend/app/Support/UserSessions.php#L11-L24)).
- **Old rows are pruned**: the activity log after two years, a blocked sign-in after 90 days
  ([AuditLog.php:50-59](../../backend/app/Models/AuditLog.php#L50-L59)); it runs on every start ([start.sh:34](../../backend/docker/start.sh#L34)).
- **Tests:** Pest, on in-memory SQLite. `PolicyMatrixTest` tries every role on every record;
  `AccessTest` covers 401, 403 and 404 across the routes; `ErrorFormatTest` the JSON errors;
  `TwoTabsTest` changes made from two tabs.
  - The tests run on SQLite, which has no row locks. The locks themselves need MySQL.
- **CI** runs `composer audit`, `pint --test` and Pest on PHP 8.6 ([ci.yml:68-105](../../.github/workflows/ci.yml#L68-L105)).

## 7. AI provenance

| Path | Commits (`--follow`) | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `backend/routes/api.php` | 44 | 44 | Jun Mari Manla, 2026-11-28 |
| `backend/bootstrap/app.php` | 13 | 13 | Jun Mari Manla, 2026-11-28 |
| `backend/app/Providers/AppServiceProvider.php` | 19 | 19 | Jun Mari Manla, 2026-11-28 |
| `backend/app/Http/Middleware/` (account, role, same account) | 4, 1, 1 | 4, 1, 1 | Jun Mari Manla, 2026-11-30 |
| `backend/app/Http/Middleware/` (through Vercel, tries first) | 2 each | 2 each | Jun Mari Manla, 2026-12-25 |
| `backend/app/Policies/Concerns/ChecksAccess.php` | 1 | 1 | Jun Mari Manla, 2026-11-30 |
| `backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php` | 3 | 3 | Jun Mari Manla, 2026-11-30 |
| `backend/app/Http/Controllers/ScoreController.php` | 3 | 3 | Jun Mari Manla, 2026-11-30 |
| `backend/app/Support/StudentEdits.php` | 4 | 4 | Jun Mari Manla, 2026-12-23 |
| `backend/app/Http/Resources/EnrolmentResource.php` | 9 | 9 | Jun Mari Manla, 2026-11-30 |

The whole back end was written with Claude Code from 2026-11-28. Method and limits:
[ai-log.md](ai-log.md).

## 8. Self-check

- [ ] Name the checks a request passes, in order, and the status code each one refuses with.
- [ ] Explain the difference between middleware, a policy and a Form Request.
- [ ] Say why someone else's record is a 404 and not a 403.
- [ ] Say why the controller never returns a model directly.
- [ ] Say what stops a student from setting an official score.
- [ ] Explain how a password is stored and checked.
- [ ] Say what `lockForUpdate` is for.
- [ ] Explain what a migration is and why one is never edited after it ran.
- [ ] Say how a parent can read an enrolment but not its self-reported scores.

[↑ Back to the top](#the-back-end-laravel-api) · [Role guide: 1.3](role-guide.md#13-lead-backend-developer)
