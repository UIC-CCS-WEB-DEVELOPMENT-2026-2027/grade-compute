# Architecture

- Last checked against: `850689d8`
- Covers: `frontend/src/app/`, `frontend/src/services/api.js`, `frontend/src/services/apiCache.js`, `frontend/src/services/apiErrors.js`, `frontend/src/services/auth.js`, `frontend/src/services/staleReads.js`, `frontend/src/hooks/useApiData.js`, `frontend/src/hooks/useApiAction.js`, `frontend/vite.config.js`, `frontend/vercel.json`, `backend/routes/api.php`, `backend/bootstrap/app.php`, `backend/database/migrations/`, `backend/docker/start.sh`, `.github/workflows/ci.yml`
- Owner: everyone (see [README](README.md#who-owns-what))

**Role guide:** [1.1 Everyone, prelim](role-guide.md#11-everyone) ·
[1.2 PM, prelim](role-guide.md#12-project-manager) ·
[2.1 Everyone, midterm](role-guide.md#21-everyone) ·
[3.1 Everyone, final](role-guide.md#31-everyone)

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Files](#2-where-the-code-is) · [3 Trace](#3-trace-opening-the-app-then-saving-a-score) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [6 Security and QA](#6-security-and-qa-notes) ·
[7 AI](#7-ai-provenance) · [8 Self-check](#8-self-check)

Everyone must be able to give this chapter's trace without notes. The back end's shared parts
(middleware, Form Requests, policies, Resources) are in [backend.md](backend.md).

## 1. What it does

- CompUGrade is a **React + Vite single-page app** that talks to a **Laravel 13 REST API**, which
  stores everything in **MySQL** (`webdev2` locally, TiDB Cloud when hosted).
- Three roles share one app: **student**, **professor** and **parent**. Each has its own pages;
  Settings and Help are everyone's ([roles.js:6-24](../../frontend/src/app/roles.js#L6-L24)).
- The **grade maths stays in the browser**, in [`frontend/src/lib/`](../../frontend/src/lib/)
  ([grade-maths.md](features/grade-maths.md)). The API stores and checks the ingredients (rules,
  tasks, scores); the browser cooks the grade.

### The three tiers, as a restaurant

![The three tiers](diagrams/architecture.drawio.svg)

| Restaurant | Course tier | In CompUGrade |
| --- | --- | --- |
| Dining room: menu, tables, what the customer sees | **Presentation** (React) | Pages and features in [`frontend/src/`](../../frontend/src/) |
| Waiter: takes the order to the kitchen, brings the dish back | **HTTP / JSON** (Axios) | One Axios instance, [api.js:52-57](../../frontend/src/services/api.js#L52-L57), called only from `services/` |
| Kitchen: checks the order, decides what may be served | **Application** (Laravel) | [`backend/`](../../backend/): routes, middleware, Form Requests, policies, controllers ([backend.md](backend.md)) |
| Pantry: where the ingredients are kept | **Data** (MySQL) | Tables made only by migrations, [`backend/database/migrations/`](../../backend/database/migrations/) |

```mermaid
flowchart LR
    subgraph Browser["Browser: React + Vite (frontend/)"]
        P["pages/ and features/"] --> H["useApiData / useApiAction"]
        H --> S["services/*.js"]
        S --> A["api.js (one Axios instance)"]
        P --> L["lib/ (grade maths, pure)"]
    end
    A -- "JSON over HTTPS: /api, /sanctum" --> R
    subgraph API["Laravel 13 API (backend/)"]
        R["routes/api.php"] --> M["middleware: auth:sanctum, throttle, account, role"]
        M --> F["Form Request: authorize() + rules()"]
        F --> C["Controller"]
        C --> E["Eloquent models"]
        C --> J["API Resource (the JSON)"]
    end
    E --> D[("MySQL webdev2 / TiDB")]
```

## 2. Where the code is

| Layer | Folder | Rule |
| --- | --- | --- |
| Start-up and routes | [app/](../../frontend/src/app/) | `main.jsx` starts React; `App.jsx` holds every route; `RequireRole` guards them |
| Pages | [pages/](../../frontend/src/pages/) | Grouped by role: `auth/`, `student/`, `professor/`, `parent/`, `settings/`, and single pages such as Help and Privacy. Pages only compose |
| Features | [features/](../../frontend/src/features/) | One folder per feature: its components, hooks and logic |
| Shared UI | [components/](../../frontend/src/components/) | `ui/` is shadcn/ui; `layout/` is the page shell |
| Grade maths | [lib/](../../frontend/src/lib/) | Pure functions: no React, no network |
| API calls | [services/](../../frontend/src/services/) | The only code that calls the API ([api.js:1-3](../../frontend/src/services/api.js#L1-L3)) |
| Shared hooks | [hooks/](../../frontend/src/hooks/) | `useApiData` reads, `useApiAction` writes, `useSession` says who is signed in |
| The API | [backend/](../../backend/) | Laravel's folders: see [backend.md](backend.md) §2 |

Where it runs:

| | Front end | API | Database |
| --- | --- | --- | --- |
| On a laptop | `npm run dev`, port 5173; Vite forwards `/api` and `/sanctum` ([vite.config.js:13-16](../../frontend/vite.config.js#L13-L16)) | `php artisan serve`, port 8000 (Laragon) | MySQL `webdev2` |
| Hosted | Vercel; it passes `/api` and `/sanctum` on to the API and adds a secret header ([vercel.json:20-49](../../frontend/vercel.json#L20-L49)) | Render, in Docker; each start runs migrations and seeds an empty database ([start.sh:28-38](../../backend/docker/start.sh#L28-L38)) | TiDB Cloud (MySQL-compatible, TLS) |
| In CI | Lint, format, build, tests | Pint, Pest | SQLite (in memory, and a file for the end-to-end tests) |

Because the browser always calls its **own** site (`/api/...`), the Sanctum cookie is a
same-site cookie, which Sanctum's SPA sign-in needs.

Who opens what ([App.jsx](../../frontend/src/app/App.jsx)), and which API routes each role may call ([api.php](../../backend/routes/api.php)):

![Roles and routes](diagrams/roles-routes.drawio.svg)

The main tables (from the migrations; QA's tables are in [features/qa.md](features/qa.md)):

```mermaid
erDiagram
    users ||--o| profiles : "has"
    users ||--o| parental_consents : "under 18: a parent's answer"
    users ||--o{ computation_rules : "owns (null = built-in)"
    subjects ||--o{ school_classes : "taught as"
    computation_rules ||--o{ school_classes : "grades"
    users |o--o{ school_classes : "professor_id"
    school_classes ||--o{ class_term_grades : "one per term: entering, under_review, finalized"
    school_classes ||--o{ class_invitations : "invites an email"
    school_classes ||--o{ enrolments : "has"
    users ||--o{ enrolments : "student_id"
    enrolments ||--o{ term_plans : "one per term"
    school_classes ||--o{ tasks : "class tasks"
    enrolments |o--o{ tasks : "custom tasks"
    tasks ||--o{ scores : "scored as"
    enrolments ||--o{ scores : "holds"
    scores ||--o{ score_changes : "official history"
    tasks ||--o{ score_questions : "asked about"
    enrolments ||--o{ score_questions : "asks"
    users ||--o{ parent_links : "parent_id, student_id"
    users ||--o| parent_link_codes : "one live link"
    school_classes ||--o{ class_sessions : "meets on"
    class_sessions ||--o{ attendance_marks : "marks"
    enrolments ||--o{ attendance_marks : "for"
    users {
        bigint id PK
        string email UK
        string password "hashed"
        enum role "student, professor, parent"
        enum status "active, deactivated"
        bool must_change_password
        bool is_minor "null = not said"
        timestamp privacy_accepted_at
    }
    school_classes {
        bigint id PK
        bigint subject_id FK
        bigint professor_id FK "null = a student's own class"
        bigint computation_rule_id FK
        string semester
        string academic_year
        string join_code UK
    }
    tasks {
        bigint id PK
        bigint school_class_id FK
        bigint enrolment_id FK "set = a custom task"
        enum term "prelim, midterm, finals"
        string criterion_key
        int max_score
    }
    scores {
        bigint id PK
        bigint task_id FK "unique with enrolment_id"
        bigint enrolment_id FK
        int official_score "professor"
        int student_reported_score "student"
    }
```

Not in the picture, and what each is for:

| Table | For |
| --- | --- |
| `student_guardians` | The guardians a student lists in Settings |
| `grade_status_changes` | Every release, finalize and reopen, with its reason |
| `score_question_files` | The evidence files of a question about a score |
| `deleted_student_accounts` | A note in a class that a student's account was deleted, without a name |
| `audit_logs` | The activity log ([backend.md](backend.md) §4) |
| `verification_requests` | Old requests from before 2026-12-23. Nothing writes to it now ([User.php:243-247](../../backend/app/Models/User.php#L243-L247)) |
| `sessions`, `password_reset_tokens`, `cache`, `jobs`, … | Laravel's own |

## 3. Trace: opening the app, then saving a score

**Start-up**

1. [main.jsx:9-12](../../frontend/src/app/main.jsx#L9-L12) deletes the keys the old browser database left behind and applies the
   display preferences, then [main.jsx:14-20](../../frontend/src/app/main.jsx#L14-L20) renders `<App />` inside `StrictMode` and the
   app-wide `ErrorBoundary`.
2. [App.jsx:307-310](../../frontend/src/app/App.jsx#L307-L310): a **data router** (`createBrowserRouter`) picks the route from
   [App.jsx:142-302](../../frontend/src/app/App.jsx#L142-L302). Every page is lazy-loaded, its own download
   ([App.jsx:23-27](../../frontend/src/app/App.jsx#L23-L27)).

**Opening `/student/dashboard`**

3. The route wraps the page in `RequireStudent` ([App.jsx:173-180](../../frontend/src/app/App.jsx#L173-L180)), which is `RequireRole`
   for students ([RequireStudent.jsx:8-10](../../frontend/src/app/RequireStudent.jsx#L8-L10)). `StudentView` then shows the Standard page or
   the Simple view page ([StudentView.jsx](../../frontend/src/app/StudentView.jsx)).
4. `RequireRole` reads the session store with `useSession` ([RequireRole.jsx:43-76](../../frontend/src/app/RequireRole.jsx#L43-L76)). The
   first time, [auth.js:88-129](../../frontend/src/services/auth.js#L88-L129) asks `GET /api/user`: 200 means signed in, 401 means
   signed out.
5. While it waits, a skeleton shows ([RequireRole.jsx:48](../../frontend/src/app/RequireRole.jsx#L48)). Then, in this order:
   - signed out → the login page, remembering the address ([RequireRole.jsx:61-65](../../frontend/src/app/RequireRole.jsx#L61-L65))
   - a temporary password → the form to choose a new one ([RequireRole.jsx:66](../../frontend/src/app/RequireRole.jsx#L66))
   - nobody agreed to the Privacy Notice → the consent screen ([RequireRole.jsx:67-73](../../frontend/src/app/RequireRole.jsx#L67-L73))
   - another role → its own home ([RequireRole.jsx:74](../../frontend/src/app/RequireRole.jsx#L74))
6. The page reads with `useApiData(key, load)` ([useApiData.js:41-190](../../frontend/src/hooks/useApiData.js#L41-L190)): it shows a
   skeleton until the answer comes, shares one request between screens asking the same thing, and
   reuses an answer for 30 seconds ([apiCache.js:1-20](../../frontend/src/services/apiCache.js#L1-L20)).
7. The page passes the data to pure functions in `lib/` and renders the grades.

**Saving a score** (the UI side is in [term-records.md](features/term-records.md))

```mermaid
sequenceDiagram
    autonumber
    actor S as Student
    participant UI as useScoreSaver.js
    participant SV as services/enrolments.js
    participant AX as api.js (Axios)
    participant L as Laravel
    participant DB as MySQL
    S->>UI: types 18, leaves the box
    UI->>UI: checkScore(): not official, 0 to max
    UI->>UI: shows 18 at once (optimistic)
    UI->>SV: saveScore(enrolmentId, taskId, "18")
    SV->>AX: PUT /enrolments/12/scores/40
    AX->>L: first write? GET /sanctum/csrf-cookie, then PUT with X-XSRF-TOKEN and X-Account-Id
    L->>L: auth:sanctum, throttle, same account, account, role:student
    L->>L: UpdateScoreRequest: authorize() (policy, subject still open), rules() (0 to max)
    L->>DB: transaction: hold the class and the enrolment, check again, save
    L-->>AX: 200 { data: task }
    AX-->>SV: response
    SV->>SV: notifyDataChanged(this subject): its reads aren't fresh, fire event
    SV-->>UI: the saved task
    UI->>UI: replaceTask(), and live screens showing it read again
```

8. [useScoreSaver.js:85-114](../../frontend/src/features/term-records/hooks/useScoreSaver.js#L85-L114) `saveTaskScore` checks the score, shows
   it at once (line 99), then calls [enrolments.js:102-108](../../frontend/src/services/enrolments.js#L102-L108) `saveScore`.
9. [api.js:147-165](../../frontend/src/services/api.js#L147-L165): every request names the account this tab shows (`X-Account-Id`).
   Before the first write, Axios fetches the CSRF cookie ([api.js:73-77](../../frontend/src/services/api.js#L73-L77)) and sends it
   back as the `X-XSRF-TOKEN` header (`withXSRFToken`, [api.js:52-57](../../frontend/src/services/api.js#L52-L57)).
10. Laravel matches [api.php:153](../../backend/routes/api.php#L153) inside the signed-in group
    ([api.php:73](../../backend/routes/api.php#L73)) and the student-only group ([api.php:125](../../backend/routes/api.php#L125)). The
    middleware, the Form Request and the controller are in [backend.md](backend.md) §3.
11. [ScoreController.php:27-49](../../backend/app/Http/Controllers/ScoreController.php#L27-L49) saves inside a transaction that holds the class,
    refuses an official score (lines 33-35), and answers with the task.
12. [enrolments.js:106](../../frontend/src/services/enrolments.js#L106) `notifyDataChanged(…)` names what changed: this subject, and the
    lists of subjects. Those cached reads stop being fresh, and `compugrade-data-changed` is fired
    ([api.js:131-134](../../frontend/src/services/api.js#L131-L134)); every `useApiData` showing one of them reads again
    ([useApiData.js:119-148](../../frontend/src/hooks/useApiData.js#L119-L148)), so the gauges and charts update.
13. On a 422 or 403 the box goes back to the saved score with the API's reason; on a lost connection
    it keeps the typed score and offers "Try again"
    ([useScoreSaver.js:115-131](../../frontend/src/features/term-records/hooks/useScoreSaver.js#L115-L131)).

## 4. Decisions and why

- **One Axios instance, called only from `services/`** ([api.js:1-3](../../frontend/src/services/api.js#L1-L3)).
  - Why: the cookie, CSRF, time-outs, retries and the 401 handling are written once.
- **Sanctum's cookie sign-in, not tokens in `localStorage`** ([app.php:30-32](../../backend/bootstrap/app.php#L30-L32)).
  - Why: the session cookie is `HttpOnly`, so page scripts can't read it; a token in
    `localStorage` could be stolen by any injected script.
  - Cost: the app and the API must look like one site, hence the Vite proxy and Vercel's rewrites.
- **Reads are retried once, writes never** ([api.js:181-184](../../frontend/src/services/api.js#L181-L184)).
  - Why: a write may have reached the server and lost its answer; sending it again could save twice.
- **Longer time-out when the host may be asleep** ([api.js:37-45](../../frontend/src/services/api.js#L37-L45), [api.js:153](../../frontend/src/services/api.js#L153)).
  - Why: Render's free plan sleeps after about 15 minutes; waking takes up to a minute.
- **A shared 30-second cache of reads** ([apiCache.js:1-20](../../frontend/src/services/apiCache.js#L1-L20)).
  - Why: the API allows 60 requests a minute per user; the sidebar, header and page often read the
    same thing at once.
- **A window event after every write instead of a state library**
  ([api.js:48-50](../../frontend/src/services/api.js#L48-L50), [api.js:126-134](../../frontend/src/services/api.js#L126-L134)).
  - Why: every screen showing the same records reads again; no extra dependency (`AGENTS.md` §4).
  - A write that can follow another quickly names what it changed, and a screen then reads at most
    every 5 seconds ([useApiData.js:119-142](../../frontend/src/hooks/useApiData.js#L119-L142)), to stay inside the 60 a minute.
- **A screen that can't refresh says so** ([useApiData.js:181](../../frontend/src/hooks/useApiData.js#L181),
  [StaleNotice.jsx:7-22](../../frontend/src/components/StaleNotice.jsx#L7-L22)): "This page may be out of date."
- **Every request names the account the tab shows** ([api.js:18-21](../../frontend/src/services/api.js#L18-L21)).
  - Why: a browser's tabs share one cookie. Without it, a tab still showing one account could save
    into another that signed in from a second tab. The API answers 409 instead
    ([EnsureSameAccount.php:19-29](../../backend/app/Http/Middleware/EnsureSameAccount.php#L19-L29)).
- **A write button can't fire twice** ([useApiAction.js:26-29](../../frontend/src/hooks/useApiAction.js#L26-L29)).
- **The grade maths stays in the browser**, on the record shape the API sends
  ([EnrolmentResource.php:13-29](../../backend/app/Http/Resources/EnrolmentResource.php#L13-L29)).
  - Why: it was built and tested before the API existed; the API returns the shape `lib/` reads, so
    the maths works on it unchanged.
- **Every page is its own download** ([App.jsx:23-27](../../frontend/src/app/App.jsx#L23-L27)).
  - Why: the login page doesn't download the charts library.
- **A data router, not `<BrowserRouter>`** ([App.jsx:304-310](../../frontend/src/app/App.jsx#L304-L310)).
  - Why: a screen can ask before the professor leaves with unsaved changes (`useBlocker`).
- **Tables only through migrations** (the course's rule; [`migrations/`](../../backend/database/migrations/)).
  - Why: every database (laptop, CI, Render) is built by the same steps, and they run on every
    start ([start.sh:30](../../backend/docker/start.sh#L30)).

## 5. Likely questions

<details>
<summary><b>"Walk me through what happens when a student saves a score."</b></summary>

- Box loses focus → `saveTaskScore` checks it and shows it at once
- `saveScore` → Axios `PUT /api/enrolments/{id}/scores/{task}`, with the CSRF header
- Laravel: route → `auth:sanctum` → throttle → same account → account status and consent →
  `role:student` → `UpdateScoreRequest` (`authorize` through the policy, `rules` 0 to max) →
  `ScoreController`
- Saved with Eloquent in a transaction, answered as JSON → `notifyDataChanged` → screens read again
</details>

<details>
<summary><b>"Why does the grade maths run in the browser and not in Laravel?"</b></summary>

- It was built first, with its tests, before the API ([grade-maths.md](features/grade-maths.md))
- The API sends the record in the shape the maths reads
  ([EnrolmentResource.php:13-29](../../backend/app/Http/Resources/EnrolmentResource.php#L13-L29))
- The API still checks what matters for safety: who may write, and that scores are 0 to max
</details>

<details>
<summary><b>"How does the browser stay signed in?"</b></summary>

- Sanctum's SPA cookie: `POST /api/login` starts a session; the cookie goes with every request
  (`withCredentials`, [api.js:52-57](../../frontend/src/services/api.js#L52-L57))
- On start-up `GET /api/user` says who is signed in ([auth.js:100-101](../../frontend/src/services/auth.js#L100-L101))
- A 401 or 419 anywhere → signed out → the guard sends them to sign in and back
  ([api.js:187-191](../../frontend/src/services/api.js#L187-L191), [auth.js:318-320](../../frontend/src/services/auth.js#L318-L320))
</details>

<details>
<summary><b>"Isn't the route guard enough to protect the data?"</b></summary>

- No. `RequireRole` only decides which page shows; anyone can call the API directly
- The API checks every request itself: signed in, account usable, role, then the policy for that
  record ([backend.md](backend.md) §3)
</details>

<details>
<summary><b>"What is CSRF and how do you stop it?"</b></summary>

- Another site making the user's browser send a request with their cookie
- Sanctum sets an `XSRF-TOKEN` cookie; Axios copies it into the `X-XSRF-TOKEN` header
  ([api.js:52-57](../../frontend/src/services/api.js#L52-L57), [api.js:71-77](../../frontend/src/services/api.js#L71-L77)); another site can't read the cookie,
  so it can't send the header
</details>

<details>
<summary><b>"How do screens know the data changed?"</b></summary>

- Every write in `services/` calls `notifyDataChanged()`, which can name what changed
  ([api.js:126-134](../../frontend/src/services/api.js#L126-L134))
- Those answers in the read cache stop being fresh, and `compugrade-data-changed` is fired
- `useApiData` with `live` listens and reads again ([useApiData.js:119-148](../../frontend/src/hooks/useApiData.js#L119-L148))
</details>

<details>
<summary><b>"What happens if two people use the same computer, or two tabs?"</b></summary>

- Signing in or out forgets every answer kept for the last account
  ([auth.js:59-74](../../frontend/src/services/auth.js#L59-L74))
- A tab that signs in tells the other tabs ([auth.js:31-42](../../frontend/src/services/auth.js#L31-L42))
- If a tab still shows the old account, its next request gets 409 and nothing is saved
</details>

<details>
<summary><b>"What still uses localStorage?"</b></summary>

- Only display choices of this browser: the sidebar's minimised state, the rule-card thumbnail,
  the class record's view and column widths, a copy of the display preferences
- The old browser database's keys are deleted at start-up ([auth.js:339-356](../../frontend/src/services/auth.js#L339-L356))
- The read cache sits in the tab's `sessionStorage`, belongs to one account and goes when the tab
  closes ([apiCache.js:12-16](../../frontend/src/services/apiCache.js#L12-L16))
</details>

<details>
<summary><b>"How do you deploy?"</b></summary>

- Merge to `main` → Vercel builds `frontend/` (only `main` deploys, [vercel.json:3-8](../../frontend/vercel.json#L3-L8))
- Render builds `backend/Dockerfile` once the commit's checks have passed
  ([ci.yml:16-22](../../.github/workflows/ci.yml#L16-L22)); each start checks its secret, caches the settings, migrates,
  seeds an empty database, prunes old rows, then starts Apache ([start.sh:28-38](../../backend/docker/start.sh#L28-L38))
- Secrets live only in Render's and Vercel's settings, never in the repo
</details>

## 6. Security and QA notes

- **The API is the only gatekeeper.** Apart from signing in, registering, a forgotten password and
  the links in emails ([api.php:49-67](../../backend/routes/api.php#L49-L67)), every route is behind `auth:sanctum`, the
  same-account check and the account check ([api.php:69-73](../../backend/routes/api.php#L69-L73)).
- **Hosted, the API answers only through the app's site**: Vercel adds a secret header, and a request
  without it gets 403 ([OnlyThroughVercel.php:25-47](../../backend/app/Http/Middleware/OnlyThroughVercel.php#L25-L47)).
- **Rate limits:** 60 requests a minute per user on every route, with stricter ones on what can be
  guessed: sign-in, codes, passwords, join codes, parents' links
  ([AppServiceProvider.php:57-145](../../backend/app/Providers/AppServiceProvider.php#L57-L145)).
- **Errors are always JSON**, and a 500 says only "Server Error" when `APP_DEBUG` is off
  ([app.php:71-77](../../backend/bootstrap/app.php#L71-L77)).
- **Security headers** on the hosted app: a Content-Security-Policy, `nosniff`, a referrer policy
  ([vercel.json:75-91](../../frontend/vercel.json#L75-L91)).
- **No secrets in the code.** `.env` is never committed; Render and Vercel hold the hosted ones.
- **CI** ([ci.yml](../../.github/workflows/ci.yml)) has three jobs: the front end (audit, lint, format,
  build, the bundle budget, tests), the back end (Composer audit, Pint, Pest) and the end-to-end tests
  (Playwright against the API on SQLite).
- **Tests:** [api.test.js](../../frontend/src/services/api.test.js), [apiCache.test.js](../../frontend/src/services/apiCache.test.js),
  [auth.test.js](../../frontend/src/services/auth.test.js), [useApiData.test.jsx](../../frontend/src/hooks/useApiData.test.jsx), [useApiAction.test.jsx](../../frontend/src/hooks/useApiAction.test.jsx),
  [RequireRole.test.jsx](../../frontend/src/app/RequireRole.test.jsx).

## 7. AI provenance

| Path | Commits (`--follow`) | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `frontend/src/app/App.jsx` | 41 | 32 | Jun Mari Manla, 2026-10-05 (also Marco C. Liu, Lian Dumangas, 1 each) |
| `frontend/src/app/RequireRole.jsx` | 12 | 11 | Jun Mari Manla, 2026-10-25 |
| `frontend/src/services/api.js` | 11 | 11 | Jun Mari Manla, 2026-11-30 |
| `frontend/src/services/apiCache.js` | 6 | 6 | Jun Mari Manla, 2026-11-30 |
| `frontend/src/services/auth.js` | 15 | 15 | Jun Mari Manla, 2026-11-30 |
| `frontend/src/hooks/useApiData.js`, `useApiAction.js` | 7, 1 | 7, 1 | Jun Mari Manla, 2026-11-30 |
| `frontend/vite.config.js` | 9 | 8 | Jun Mari Manla, 2026-10-05 |
| `frontend/vercel.json` | 6 | 5 | Jun Mari Manla, 2026-10-06 |

Method and limits: [ai-log.md](ai-log.md).

## 8. Self-check

- [ ] Draw the three tiers and name the folder for each.
- [ ] Give the save-a-score trace from the box to MySQL and back, without notes.
- [ ] Say why the browser calls `/api` on its own site and not the Render address.
- [ ] Explain the CSRF cookie and header.
- [ ] Say why reads are retried and writes are not.
- [ ] Explain `notifyDataChanged` and who listens to it.
- [ ] Say why `RequireRole` is not security, and what is.
- [ ] Say what `X-Account-Id` is for.
- [ ] Draw the tables from users to scores.

[↑ Back to the top](#architecture) · [Role guide: 1.1](role-guide.md#11-everyone)
