# The back end (Laravel API)

- Last checked against: `e4aa8de`
- Covers: `backend/routes/api.php`, `backend/bootstrap/app.php`, `backend/app/Http/Middleware/`, `backend/app/Policies/`, `backend/app/Http/Requests/`, `backend/app/Http/Resources/`, `backend/app/Models/`, `backend/app/Support/`, `backend/app/Providers/AppServiceProvider.php`, `backend/routes/console.php`, `backend/database/`, `backend/docker/`
- Owner: everyone (see [README](README.md#who-owns-what))

What every request shares, whatever the feature. Each feature chapter shows its own controller;
this chapter is the path every request takes to get there. Everyone should know §3 by heart.

## 1. What it does

- A **Laravel 12 REST API** under `/api`: JSON in, JSON out. 33 controllers, grouped by role
  (`Admin/`, `Professor/`, `Parent/`, the rest the student's or everyone's).
- **Sanctum's SPA cookie sign-in**: the session lives in an `HttpOnly` cookie, never in the
  browser's storage ([app.php:18-20](../../backend/bootstrap/app.php#L18-L20)).
- **Every request is checked the same way**: signed in, not over the rate limit, the account
  usable, the role allowed, then the policy for that one record, then the input.
- **Tables only through migrations**, read and written only through **Eloquent** (no raw SQL).

## 2. Where the code is

| Folder | What is in it | Example |
| --- | --- | --- |
| [routes/api.php](../../backend/routes/api.php) | Every endpoint, grouped by who may call it | [api.php:93-111](../../backend/routes/api.php#L93-L111): the student's routes |
| [bootstrap/app.php](../../backend/bootstrap/app.php) | Sanctum, the rate limit, the middleware names, JSON errors | [app.php:17-35](../../backend/bootstrap/app.php#L17-L35) |
| [Http/Middleware/](../../backend/app/Http/Middleware/) | The account-status, role and QA checks | [EnsureUserHasRole.php](../../backend/app/Http/Middleware/EnsureUserHasRole.php) |
| [Http/Requests/](../../backend/app/Http/Requests/) | 40 Form Requests: who may send it (`authorize`) and what it must contain (`rules`) | [UpdateScoreRequest.php](../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php) |
| [Policies/](../../backend/app/Policies/) | Who may do what to one record (Laravel finds them by name) | [EnrolmentPolicy.php](../../backend/app/Policies/EnrolmentPolicy.php) |
| [Http/Controllers/](../../backend/app/Http/Controllers/) | Thin: do the action, answer with a Resource | [ScoreController.php](../../backend/app/Http/Controllers/ScoreController.php) |
| [Http/Resources/](../../backend/app/Http/Resources/) | The JSON each endpoint returns, in camelCase, and only the fields that role may see | [UserResource.php](../../backend/app/Http/Resources/UserResource.php) |
| [Models/](../../backend/app/Models/) | 20 Eloquent models, their relations and `$fillable` | [Enrolment.php](../../backend/app/Models/Enrolment.php) |
| [Support/](../../backend/app/Support/) | Shared logic that isn't a model or controller | [RuleMath.php](../../backend/app/Support/RuleMath.php), [ScoreText.php](../../backend/app/Support/ScoreText.php), [AuditTrail.php](../../backend/app/Support/AuditTrail.php) |
| [database/](../../backend/database/) | Migrations, factories, seeders | [migrations/](../../backend/database/migrations/) |
| [docker/](../../backend/docker/), [Dockerfile](../../backend/Dockerfile) | The hosted image and its start script | [start.sh:18-25](../../backend/docker/start.sh#L18-L25) |

Tests: [tests/Feature/Api/](../../backend/tests/Feature/Api/) (one file per area, for example
[ScoresTest.php](../../backend/tests/Feature/Api/ScoresTest.php),
[AccessTest.php](../../backend/tests/Feature/Api/AccessTest.php)),
[PolicyMatrixTest.php](../../backend/tests/Feature/Policies/PolicyMatrixTest.php) (every role
against every record), and [tests/Unit/](../../backend/tests/Unit/).

## 3. Trace: one request through the API

The example is `PUT /api/enrolments/12/scores/40` with `{ "studentReportedScore": "18" }`.

```mermaid
flowchart TD
    A["PUT /api/enrolments/12/scores/40"] --> B{"Sanctum: session cookie, and the CSRF header on a write?"}
    B -- "CSRF token wrong or expired" --> X1["419"]
    B --> C{"auth:sanctum: signed in?"}
    C -- no --> X2["401"]
    C --> D{"throttle:api: under 60 a minute?"}
    D -- no --> X3["429"]
    D --> E{"Route model binding: enrolment 12 and task 40 exist?"}
    E -- no --> X4["404"]
    E --> F{"account: active, approved, no temporary password?"}
    F -- no --> X5["403"]
    F --> G{"role:student?"}
    G -- no --> X6["403"]
    G --> H{"UpdateScoreRequest authorize(): EnrolmentPolicy update, and the task is this enrolment's"}
    H -- "can't see it" --> X7["404"]
    H -- "can see, can't change" --> X8["403"]
    H --> I{"rules(): digits, 0 to max_score"}
    I -- no --> X9["422 with errors"]
    I --> J["ScoreController update(): refuses an official score (422), saves with Eloquent"]
    J --> K["200: the task as JSON (EnrolmentResource::task)"]
```

1. **The middleware, in the order Laravel runs it** (checked with `gatherRouteMiddleware`):
   Sanctum's stateful check (session and CSRF), `auth:sanctum`, `throttle:api`, route model binding,
   `account`, `role:student`. The route sets the last two
   ([api.php:50](../../backend/routes/api.php#L50), [api.php:93](../../backend/routes/api.php#L93));
   `bootstrap/app.php` names them ([app.php:29-32](../../backend/bootstrap/app.php#L29-L32)).
2. **Account status** ([EnsureAccountIsUsable.php:20-38](../../backend/app/Http/Middleware/EnsureAccountIsUsable.php#L20-L38)):
   deactivated, pending professor or temporary password → 403, except the three routes such an
   account still needs (line 18).
3. **Role** ([EnsureUserHasRole.php:15-22](../../backend/app/Http/Middleware/EnsureUserHasRole.php#L15-L22)):
   `role:student,professor` lets only those roles in.
4. **The Form Request's `authorize()`** runs before its rules
   ([UpdateScoreRequest.php:21-31](../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php#L21-L31)):
   `Gate::authorize('update', $enrolment)` asks
   [EnrolmentPolicy.php:31-34](../../backend/app/Policies/EnrolmentPolicy.php#L31-L34), and the task
   must be one of this enrolment's ([Enrolment.php:76-81](../../backend/app/Models/Enrolment.php#L76-L81)).
5. **404 or 403** ([ChecksAccess.php:21-41](../../backend/app/Policies/Concerns/ChecksAccess.php#L21-L41)):
   a record the user may not see is refused as 404, as if it didn't exist; one they may see but not
   change is 403.
6. **`rules()`** ([UpdateScoreRequest.php:36-51](../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php#L36-L51)):
   digits only, 0 to the task's maximum ([ScoreText.php](../../backend/app/Support/ScoreText.php)).
   A failure is a 422 with `errors`.
7. **The controller** ([ScoreController.php:25-40](../../backend/app/Http/Controllers/ScoreController.php#L25-L40))
   only does the action: `Score::firstOrNew`, `fill`, `save`.
8. **The Resource** ([EnrolmentResource.php:110-126](../../backend/app/Http/Resources/EnrolmentResource.php#L110-L126))
   turns the row into the camelCase JSON the browser expects.
9. **Any error is JSON** ([app.php:36-42](../../backend/bootstrap/app.php#L36-L42)):
   `{ message }`, plus `errors` for a 422. The browser turns it into words in
   [apiErrors.js](../../frontend/src/services/apiErrors.js).

## 4. Decisions and why

- **Authorise in the Form Request, before validating**
  ([UpdateScoreRequest.php:17-20](../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php#L17-L20)).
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
  ([UserResource.php:10-34](../../backend/app/Http/Resources/UserResource.php#L10-L34)).
  - Why: a new column (a password, a token) can't leak by accident; the keys are camelCase for React.
- **Passwords use the `hashed` cast** ([User.php:74-83](../../backend/app/Models/User.php#L74-L83)) and
  the model hides them from JSON ([User.php:64-67](../../backend/app/Models/User.php#L64-L67)).
- **Mass assignment only through `$fillable`** ([Score.php:24-32](../../backend/app/Models/Score.php#L24-L32)).
  - Why: a request can't set a column it shouldn't, such as `official_score` from a student.
- **The rule maths is checked on both sides** ([RuleMath.php:5-11](../../backend/app/Support/RuleMath.php#L5-L11)).
  - Why: the browser does the maths, but the API refuses a rule the editor couldn't make.
- **Load a record's relations in a fixed number of queries** ([Enrolment.php:83-118](../../backend/app/Models/Enrolment.php#L83-L118)).
  - Why: avoids the "N+1" problem: one query per task would be slow on a full class.
- **Rate limits per user, stricter on guessable actions**
  ([AppServiceProvider.php:33-44](../../backend/app/Providers/AppServiceProvider.php#L33-L44)).
- **Every administrator action writes the activity log in the same transaction**
  ([AuditTrail.php:9-30](../../backend/app/Support/AuditTrail.php#L9-L30)).
- **The hosted database is seeded only once** ([console.php:22-32](../../backend/routes/console.php#L22-L32)).
  - Why: later starts must never overwrite real accounts.

## 5. Likely questions

<details>
<summary><b>"What happens between the request arriving and your controller running?"</b></summary>

- Sanctum's session and CSRF → `auth:sanctum` (401) → `throttle` (429) → model binding (404) →
  `account` (403) → `role` (403)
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
  [api.php:127](../../backend/routes/api.php#L127))
</details>

<details>
<summary><b>"How are passwords stored?"</b></summary>

- Hashed with bcrypt through the `hashed` cast ([User.php:78](../../backend/app/Models/User.php#L78))
- Never returned: `$hidden` and the Resource leave it out
- Sign-in uses `Auth::attempt`, which compares hashes
  ([AuthController.php:70](../../backend/app/Http/Controllers/Auth/AuthController.php#L70))
</details>

<details>
<summary><b>"Why does a stranger get 404 and not 403?"</b></summary>

- 403 says "this exists, but not for you"; with ids in a row, that lets anyone find records
- 404 says nothing ([ChecksAccess.php:21-25](../../backend/app/Policies/Concerns/ChecksAccess.php#L21-L25))
</details>

<details>
<summary><b>"What is a migration, and why not just make the tables in phpMyAdmin?"</b></summary>

- A PHP file that makes or changes tables, run in order by `php artisan migrate`
- Every copy of the database (laptops, CI, Render) is built the same way, and a change is in git
- A migration that has run is never edited; a change is a new migration
</details>

<details>
<summary><b>"What is Eloquent?"</b></summary>

- Laravel's ORM: one model class per table, relations as methods
  ([Enrolment.php:43-70](../../backend/app/Models/Enrolment.php#L43-L70))
- `with()` loads relations ahead, so a list doesn't run one query per row
</details>

## 6. Security and QA notes

- **OWASP checks in this code:** broken access control (policies, 404/403), injection (Eloquent),
  authentication failures (rate limits, hashed passwords, session regenerated on sign-in,
  [AuthController.php:82](../../backend/app/Http/Controllers/Auth/AuthController.php#L82)), security
  misconfiguration (`APP_DEBUG=false`, `php artisan optimize` on start).
- **Sessions are named by a hash** so the browser never sees a real session id
  ([UserSessions.php:11-17](../../backend/app/Support/UserSessions.php#L11-L17)).
- **Old rows are pruned**: the activity log after two years
  ([AuditLog.php:46-52](../../backend/app/Models/AuditLog.php#L46-L52)); it runs on every start
  ([start.sh:23](../../backend/docker/start.sh#L23)).
- **Tests:** Pest, on in-memory SQLite. `PolicyMatrixTest` tries every role on every record;
  `AccessTest` covers 401, 403 and 404 across the routes; `ErrorFormatTest` the JSON errors.
- **CI** runs `composer audit`, `pint --test` and Pest on PHP 8.2
  ([ci.yml](../../.github/workflows/ci.yml)).

## 7. AI provenance

| Path | Commits (`--follow`) | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `backend/routes/api.php` | 24 | 24 | Jun Mari Manla, 2026-11-28 |
| `backend/bootstrap/app.php` | 4 | 4 | Jun Mari Manla, 2026-11-28 |
| `backend/app/Providers/AppServiceProvider.php` | 5 | 5 | Jun Mari Manla, 2026-11-28 |
| `backend/app/Http/Middleware/` (account, role) | 1 each | 1 each | Jun Mari Manla, 2026-11-30 |
| `backend/app/Policies/Concerns/ChecksAccess.php` | 1 | 1 | Jun Mari Manla, 2026-11-30 |
| `backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php` | 1 | 1 | Jun Mari Manla, 2026-11-30 |
| `backend/app/Http/Controllers/ScoreController.php` | 1 | 1 | Jun Mari Manla, 2026-11-30 |
| `backend/app/Http/Resources/EnrolmentResource.php` | 4 | 4 | Jun Mari Manla, 2026-11-30 |

The whole back end was written with Claude Code from 2026-11-28 (T-JM-17 to T-JM-6). Method and
limits: [ai-log.md](ai-log.md).

## 8. Self-check

- [ ] Name the checks a request passes, in order, and the status code each one refuses with.
- [ ] Explain the difference between middleware, a policy and a Form Request.
- [ ] Say why someone else's record is a 404 and not a 403.
- [ ] Say why the controller never returns a model directly.
- [ ] Explain how a password is stored and checked.
- [ ] Explain what a migration is and why one is never edited after it ran.
- [ ] Say how a parent can read an enrolment but not its self-reported scores.
