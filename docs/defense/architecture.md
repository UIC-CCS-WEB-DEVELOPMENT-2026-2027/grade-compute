# Architecture

- Last checked against: `e4aa8de`
- Covers: `frontend/src/app/`, `frontend/src/services/api.js`, `frontend/src/services/apiCache.js`, `frontend/src/services/apiErrors.js`, `frontend/src/services/auth.js`, `frontend/src/hooks/useApiData.js`, `frontend/src/hooks/useApiAction.js`, `frontend/vite.config.js`, `frontend/vercel.json`, `backend/routes/api.php`, `backend/bootstrap/app.php`, `backend/database/migrations/`, `backend/docker/start.sh`, `.github/workflows/ci.yml`
- Owner: everyone (see [README](README.md#who-owns-what))

Everyone must be able to give this chapter's trace without notes. The back end's shared parts
(middleware, Form Requests, policies, Resources) are in [backend.md](backend.md).

## 1. What it does

- CompUGrade is a **React + Vite single-page app** that talks to a **Laravel 12 REST API**, which
  stores everything in **MySQL** (`webdev2` locally, TiDB Cloud when hosted).
- Four roles share one app: **student**, **professor**, **administrator**, **parent**. Each has its
  own pages; Settings is everyone's ([roles.js:9-22](../../frontend/src/app/roles.js#L9-L22)).
- The **grade maths stays in the browser**, in [`frontend/src/lib/`](../../frontend/src/lib/)
  ([grade-maths.md](features/grade-maths.md)). The API stores and checks the ingredients (rules,
  tasks, scores); the browser cooks the grade.

### The three tiers, as a restaurant

![The three tiers](diagrams/architecture.drawio.svg)

| Restaurant | Course tier | In CompUGrade |
| --- | --- | --- |
| Dining room: menu, tables, what the customer sees | **Presentation** (React) | Pages and features in [`frontend/src/`](../../frontend/src/) |
| Waiter: takes the order to the kitchen, brings the dish back | **HTTP / JSON** (Axios) | One Axios instance, [api.js:32-37](../../frontend/src/services/api.js#L32-L37), called only from `services/` |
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
    subgraph API["Laravel 12 API (backend/)"]
        R["routes/api.php"] --> M["middleware: auth:sanctum, account, role, throttle"]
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
| Pages | [pages/](../../frontend/src/pages/) | Grouped by role: `auth/`, `student/`, `professor/`, `admin/`, `parent/`, `settings/`. Pages only compose |
| Features | [features/](../../frontend/src/features/) | One folder per feature: its components, hooks and logic |
| Shared UI | [components/](../../frontend/src/components/) | `ui/` is shadcn/ui; `layout/` is the page shell |
| Grade maths | [lib/](../../frontend/src/lib/) | Pure functions: no React, no storage, no network |
| API calls | [services/](../../frontend/src/services/) | The only code that calls the API ([api.js:1-3](../../frontend/src/services/api.js#L1-L3)) |
| Shared hooks | [hooks/](../../frontend/src/hooks/) | `useApiData` reads, `useApiAction` writes, `useSession` says who is signed in |
| The API | [backend/](../../backend/) | Laravel's folders: see [backend.md](backend.md) §2 |

Where it runs:

| | Front end | API | Database |
| --- | --- | --- | --- |
| On a laptop | `npm run dev`, port 5173; Vite forwards `/api` and `/sanctum` ([vite.config.js:13-16](../../frontend/vite.config.js#L13-L16)) | `php artisan serve`, port 8000 (Laragon) | MySQL `webdev2` |
| Hosted | Vercel; it rewrites `/api` and `/sanctum` to the API ([vercel.json:9-22](../../frontend/vercel.json#L9-L22)) | Render, in Docker; each start runs migrations and seeds an empty database ([start.sh:18-25](../../backend/docker/start.sh#L18-L25)) | TiDB Cloud (MySQL-compatible, TLS) |
| In CI | Lint, format, build, tests | Pint, Pest | SQLite (in memory, and a file for the end-to-end tests) |

Because the browser always calls its **own** site (`/api/...`), the Sanctum cookie is a
same-site cookie, which Sanctum's SPA sign-in needs.

Who opens what ([App.jsx](../../frontend/src/app/App.jsx)), and which API routes each role may call
([api.php](../../backend/routes/api.php)):

![Roles and routes](diagrams/roles-routes.drawio.svg)

The tables (from the migrations; QA's tables are in [features/qa.md](features/qa.md)):

```mermaid
erDiagram
    users ||--o| profiles : "has"
    users ||--o{ computation_rules : "owns (null = built-in)"
    subjects ||--o{ school_classes : "taught as"
    computation_rules ||--o{ school_classes : "grades"
    users |o--o{ school_classes : "professor_id"
    school_classes ||--o{ enrolments : "has"
    users ||--o{ enrolments : "student_id"
    enrolments ||--o{ term_plans : "one per term"
    school_classes ||--o{ tasks : "class tasks"
    enrolments |o--o{ tasks : "custom tasks"
    tasks ||--o{ scores : "scored as"
    enrolments ||--o{ scores : "holds"
    scores ||--o{ score_changes : "official history"
    school_classes ||--o{ verification_requests : "asks to verify"
    users ||--o{ parent_links : "parent_id, student_id"
    users ||--o{ student_guardians : "lists"
    users ||--o| parent_link_codes : "one live code"
    school_classes ||--o{ class_sessions : "meets on"
    class_sessions ||--o{ attendance_marks : "marks"
    enrolments ||--o{ attendance_marks : "for"
    users |o--o{ audit_logs : "acted"
    users {
        bigint id PK
        string email UK
        string password "hashed"
        enum role "student, professor, admin, parent"
        enum status "active, pending, deactivated"
        bool must_change_password
    }
    school_classes {
        bigint id PK
        bigint subject_id FK
        bigint professor_id FK "null = a student-made class"
        bigint computation_rule_id FK
        enum status "verified, pending, rejected"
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
        bigint task_id FK
        bigint enrolment_id FK
        int official_score "professor"
        int student_reported_score "student"
    }
```

## 3. Trace: opening the app, then saving a score

**Start-up**

1. [main.jsx:9-12](../../frontend/src/app/main.jsx#L9-L12) deletes the keys the old browser
   database left behind and applies the reading preferences, then
   [main.jsx:14-20](../../frontend/src/app/main.jsx#L14-L20) renders `<App />` inside `StrictMode`
   and the app-wide `ErrorBoundary`.
2. [App.jsx:116-341](../../frontend/src/app/App.jsx#L116-L341): `BrowserRouter` picks the route.
   Every page is lazy-loaded, its own download ([App.jsx:13-17](../../frontend/src/app/App.jsx#L13-L17)).

**Opening `/student/dashboard`**

3. The route wraps the page in `RequireStudent`, which is `RequireRole` for students
   ([RequireStudent.jsx:8-10](../../frontend/src/app/RequireStudent.jsx#L8-L10)).
4. `RequireRole` reads the session store with `useSession`
   ([RequireRole.jsx:37-64](../../frontend/src/app/RequireRole.jsx#L37-L64)). The first time,
   [auth.js:38-75](../../frontend/src/services/auth.js#L38-L75) asks `GET /api/user`: 200 means
   signed in, 401 means signed out.
5. While it waits, a skeleton shows ([RequireRole.jsx:42](../../frontend/src/app/RequireRole.jsx#L42)).
   Signed out → the login page, remembering the address
   ([RequireRole.jsx:55-59](../../frontend/src/app/RequireRole.jsx#L55-L59)); pending professor or
   temporary password → those screens (lines 60-61); another role → its own home (line 62).
6. The page reads with `useApiData(key, load)`
   ([useApiData.js:24-111](../../frontend/src/hooks/useApiData.js#L24-L111)): it shows a skeleton
   until the answer comes, shares one request between screens asking the same thing, and reuses an
   answer for 30 seconds ([apiCache.js:1-17](../../frontend/src/services/apiCache.js#L1-L17)).
7. The page passes the data to pure functions in `lib/` and renders the grades.

**Saving a score** (the UI side is in [term-records.md](features/term-records.md))

```mermaid
sequenceDiagram
    autonumber
    actor S as Student
    participant UI as CurrentTermRecords.jsx
    participant SV as services/enrolments.js
    participant AX as api.js (Axios)
    participant L as Laravel
    participant DB as MySQL
    S->>UI: types 18, leaves the box
    UI->>UI: checkScore(): not official, 0 to max
    UI->>UI: shows 18 at once (optimistic)
    UI->>SV: saveScore(enrolmentId, taskId, "18")
    SV->>AX: PUT /enrolments/12/scores/40
    AX->>L: first write? GET /sanctum/csrf-cookie, then PUT with X-XSRF-TOKEN
    L->>L: auth:sanctum, account, role:student, throttle
    L->>L: UpdateScoreRequest: authorize() (policy), rules() (0 to max)
    L->>DB: Score::firstOrNew, save
    L-->>AX: 200 { data: task }
    AX-->>SV: response
    SV->>SV: notifyDataChanged(): clear cache, fire event
    SV-->>UI: the saved task
    UI->>UI: replaceTask(), and live screens read again
```

8. [CurrentTermRecords.jsx:126-149](../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L126-L149)
   `saveTaskScore` checks the score, shows it at once (line 129), then calls
   [enrolments.js:93-99](../../frontend/src/services/enrolments.js#L93-L99) `saveScore`.
9. [api.js:84-88](../../frontend/src/services/api.js#L84-L88): before the first write, Axios fetches
   the CSRF cookie ([api.js:49-53](../../frontend/src/services/api.js#L49-L53)) and sends it back as
   the `X-XSRF-TOKEN` header ([api.js:32-37](../../frontend/src/services/api.js#L32-L37)).
10. Laravel matches [api.php:108](../../backend/routes/api.php#L108) inside the signed-in group
    ([api.php:50](../../backend/routes/api.php#L50)) and the student-only group
    ([api.php:93](../../backend/routes/api.php#L93)). The middleware, the Form Request and the
    controller are in [backend.md](backend.md) §3.
11. [ScoreController.php:25-40](../../backend/app/Http/Controllers/ScoreController.php#L25-L40)
    refuses an official score (lines 28-30), saves, and answers with the task.
12. [enrolments.js:97](../../frontend/src/services/enrolments.js#L97) `notifyDataChanged()` clears the
    cached reads and fires `compugrade-data-changed`
    ([api.js:75-78](../../frontend/src/services/api.js#L75-L78)); every `useApiData` with `live` reads
    again ([useApiData.js:77-82](../../frontend/src/hooks/useApiData.js#L77-L82)), so the gauges and
    charts update.
13. On a 422 the box goes back to the saved score with the API's reason; on a lost connection it
    keeps the typed score and offers "Try again"
    ([CurrentTermRecords.jsx:134-145](../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L134-L145)).

## 4. Decisions and why

- **One Axios instance, called only from `services/`** ([api.js:1-3](../../frontend/src/services/api.js#L1-L3)).
  - Why: the cookie, CSRF, time-outs, retries and the 401 handling are written once.
- **Sanctum's cookie sign-in, not tokens in `localStorage`** ([app.php:18-20](../../backend/bootstrap/app.php#L18-L20)).
  - Why: the session cookie is `HttpOnly`, so page scripts can't read it; a token in
    `localStorage` could be stolen by any injected script.
  - Cost: the app and the API must look like one site, hence the Vite proxy and Vercel's rewrites.
- **Reads are retried once, writes never** ([api.js:102-105](../../frontend/src/services/api.js#L102-L105)).
  - Why: a write may have reached the server and lost its answer; sending it again could save twice.
- **Longer time-out when the host may be asleep** ([api.js:19-24](../../frontend/src/services/api.js#L19-L24), [api.js:84-85](../../frontend/src/services/api.js#L84-L85)).
  - Why: Render's free plan sleeps after about 15 minutes; waking takes up to a minute.
- **A shared 30-second cache of reads** ([apiCache.js:1-17](../../frontend/src/services/apiCache.js#L1-L17)).
  - Why: the API allows 60 requests a minute per user; the sidebar, header and page often read the
    same thing at once.
- **A window event after every write instead of a state library**
  ([api.js:28-30](../../frontend/src/services/api.js#L28-L30), [api.js:75-78](../../frontend/src/services/api.js#L75-L78)).
  - Why: every screen showing the same records reads again; no extra dependency (`AGENTS.md` §4).
- **A write button can't fire twice** ([useApiAction.js:26-29](../../frontend/src/hooks/useApiAction.js#L26-L29)).
- **The grade maths stays in the browser**, on the record shape the API sends
  ([EnrolmentResource.php:12-22](../../backend/app/Http/Resources/EnrolmentResource.php#L12-L22)).
  - Why: it was built and tested before the API existed; the API returns the same shape, so the
    maths didn't change.
- **Every page is its own download** ([App.jsx:13-17](../../frontend/src/app/App.jsx#L13-L17)).
  - Why: the login page doesn't download the charts library.
- **Tables only through migrations** (the course's rule; [`migrations/`](../../backend/database/migrations/)).
  - Why: every database (laptop, CI, Render) is built by the same steps, and they run on every
    start ([start.sh:19](../../backend/docker/start.sh#L19)).

## 5. Likely questions

<details>
<summary><b>"Walk me through what happens when a student saves a score."</b></summary>

- Box loses focus → `saveTaskScore` checks it and shows it at once
- `saveScore` → Axios `PUT /api/enrolments/{id}/scores/{task}`, with the CSRF header
- Laravel: route → `auth:sanctum` → account status → `role:student` → throttle → `UpdateScoreRequest`
  (`authorize` through the policy, `rules` 0 to max) → `ScoreController`
- Saved with Eloquent, answered as JSON → `notifyDataChanged` → screens read again
</details>

<details>
<summary><b>"Why does the grade maths run in the browser and not in Laravel?"</b></summary>

- It was built first, with its tests, before the API ([grade-maths.md](features/grade-maths.md))
- The API sends the record in the shape the maths reads
  ([EnrolmentResource.php:12-22](../../backend/app/Http/Resources/EnrolmentResource.php#L12-L22))
- The API still checks what matters for safety: who may write, and that scores are 0 to max
</details>

<details>
<summary><b>"How does the browser stay signed in?"</b></summary>

- Sanctum's SPA cookie: `POST /api/login` starts a session; the cookie goes with every request
  (`withCredentials`, [api.js:32-37](../../frontend/src/services/api.js#L32-L37))
- On start-up `GET /api/user` says who is signed in ([auth.js:50](../../frontend/src/services/auth.js#L50))
- A 401 or 419 anywhere → signed out → the guard sends them to sign in and back
  ([api.js:107-111](../../frontend/src/services/api.js#L107-L111), [auth.js:112](../../frontend/src/services/auth.js#L112))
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
  ([api.js:47-53](../../frontend/src/services/api.js#L47-L53)); another site can't read the cookie, so
  it can't send the header
</details>

<details>
<summary><b>"How do screens know the data changed?"</b></summary>

- Every write in `services/` calls `notifyDataChanged()` ([api.js:75-78](../../frontend/src/services/api.js#L75-L78))
- It clears the read cache and fires `compugrade-data-changed`
- `useApiData` with `live` listens and reads again ([useApiData.js:77-82](../../frontend/src/hooks/useApiData.js#L77-L82))
</details>

<details>
<summary><b>"What does still use localStorage?"</b></summary>

- Only display choices of this browser: the sidebar's minimised state, the rule-card thumbnail,
  the class record's view choices, the reading preferences
- The old browser database's keys are deleted at start-up ([auth.js:114-131](../../frontend/src/services/auth.js#L114-L131))
- The read cache sits in the tab's `sessionStorage`, belongs to one account and goes when the tab closes
</details>

<details>
<summary><b>"How do you deploy?"</b></summary>

- Merge to `main` → Vercel builds `frontend/` (only `main` deploys, [vercel.json:3-8](../../frontend/vercel.json#L3-L8))
- Render builds `backend/Dockerfile`; each start runs `optimize`, `migrate`, seeds an empty database,
  prunes old rows, then starts Apache ([start.sh:18-25](../../backend/docker/start.sh#L18-L25))
- Secrets live only in Render's settings, never in the repo
</details>

## 6. Security and QA notes

- **The API is the only gatekeeper.** Every route but register and login is behind
  `auth:sanctum` and the account check ([api.php:44-50](../../backend/routes/api.php#L44-L50)).
- **Rate limits:** 60 requests a minute per user on every route, 5 a minute on sign-in, register,
  password, join and parent-link ([AppServiceProvider.php:33-44](../../backend/app/Providers/AppServiceProvider.php#L33-L44)).
- **Errors are always JSON**, and a 500 says only "Server Error" when `APP_DEBUG` is off
  ([app.php:36-42](../../backend/bootstrap/app.php#L36-L42)).
- **Security headers** on the hosted app: a Content-Security-Policy, `nosniff`, a referrer policy
  ([vercel.json](../../frontend/vercel.json)).
- **No secrets in the code.** `.env` is never committed; Render holds the hosted ones.
- **CI** ([ci.yml](../../.github/workflows/ci.yml)): the front end (audit, lint, format, build, the
  bundle budget, tests), the back end (Composer audit, Pint, Pest) and the end-to-end tests (Playwright
  against the API on SQLite).
- **Tests:** [api.test.js](../../frontend/src/services/api.test.js),
  [apiCache.test.js](../../frontend/src/services/apiCache.test.js),
  [auth.test.js](../../frontend/src/services/auth.test.js),
  [useApiData.test.jsx](../../frontend/src/hooks/useApiData.test.jsx),
  [useApiAction.test.jsx](../../frontend/src/hooks/useApiAction.test.jsx),
  [RequireRole.test.jsx](../../frontend/src/app/RequireRole.test.jsx).

## 7. AI provenance

| Path | Commits (`--follow`) | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `frontend/src/app/App.jsx` | 29 | 20 | Jun Mari Manla, 2026-10-05 (also Marco C. Liu, Lian Dumangas, 1 each) |
| `frontend/src/app/RequireRole.jsx` | 9 | 8 | Jun Mari Manla, 2026-10-25 |
| `frontend/src/services/api.js` | 4 | 4 | Jun Mari Manla, 2026-11-30 |
| `frontend/src/services/apiCache.js` | 2 | 2 | Jun Mari Manla, 2026-11-30 |
| `frontend/src/services/auth.js` | 4 | 4 | Jun Mari Manla, 2026-11-30 |
| `frontend/src/hooks/useApiData.js`, `useApiAction.js` | 3, 1 | 3, 1 | Jun Mari Manla, 2026-11-30 |
| `frontend/vite.config.js` | 8 | 7 | Jun Mari Manla, 2026-10-05 |
| `frontend/vercel.json` | 5 | 4 | Jun Mari Manla, 2026-10-06 |

Method and limits: [ai-log.md](ai-log.md).

## 8. Self-check

- [ ] Draw the three tiers and name the folder for each.
- [ ] Give the save-a-score trace from the box to MySQL and back, without notes.
- [ ] Say why the browser calls `/api` on its own site and not the Render address.
- [ ] Explain the CSRF cookie and header.
- [ ] Say why reads are retried and writes are not.
- [ ] Explain `notifyDataChanged` and who listens to it.
- [ ] Say why `RequireRole` is not security, and what is.
- [ ] Draw the tables from users to scores.
