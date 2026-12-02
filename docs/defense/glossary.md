# Glossary

Words you will hear in the defense, and where they live in our code.

## CompUGrade words

| Term | Meaning | Where |
| --- | --- | --- |
| **3-state grading** | Each task is official (locked), self-reported, or empty; official wins | [grades.js:32-42](../../frontend/src/lib/grades.js#L32-L42) |
| **Official grade** | Grade from professor scores only; custom tasks skipped | [grades.js:112-115](../../frontend/src/lib/grades.js#L112-L115) |
| **Expected grade** | Official scores, with the student's own scores filling the gaps | [grades.js:168-172](../../frontend/src/lib/grades.js#L168-L172) |
| **Grade so far** | Only criteria (and terms) with a score count; weights are renormalised | [grades.js:78-82](../../frontend/src/lib/grades.js#L78-L82) |
| **Rule** (grade computation rule) | How a subject's grade is built from criteria and weights | [rules.js](../../frontend/src/lib/rules.js), [grade-rules.md](features/grade-rules.md) |
| **Rule settings** | Conversion (linear base, table), component totals, empty tasks, rounding, passing grade, scale, descriptors | [ruleSettings.js:1-17](../../frontend/src/lib/ruleSettings.js#L1-L17) |
| **Criterion / subcriterion** | A part of a rule (Classwork, Exam); a criterion can be split into subcriteria | [rules.js:11-14](../../frontend/src/lib/rules.js#L11-L14) |
| **Leaf / deepest criterion** | A criterion with no subcriteria; tasks are stored under its id | [rules.js:611-614](../../frontend/src/lib/rules.js#L611-L614) |
| **Share units** | Percentages as whole hundredths: 100% = 10000 | [rules.js:7-9](../../frontend/src/lib/rules.js#L7-L9) |
| **Effective share / multiplier** | A leaf's part of the total grade (AT = 0.49) | [rules.js:423-458](../../frontend/src/lib/rules.js#L423-L458) |
| **Pill editor** | The rule editor's bars with draggable dividers | [PillEditor.jsx](../../frontend/src/features/grade-rules/components/PillEditor.jsx) |
| **Task** | One assessment: max score, official score, self-reported score | [EnrolmentResource.php:110-126](../../backend/app/Http/Resources/EnrolmentResource.php#L110-L126) |
| **Custom task** | A private task the student adds; counts in the expected grade only | [grades.js:36](../../frontend/src/lib/grades.js#L36) |
| **Term / grading period** | Prelim, Midterm, Finals (or one period, or Term 1 to 3); the terms count equally | [terms.js](../../frontend/src/lib/terms.js) |
| **Target grade** | The grade the student aims for; 90 by default | [targets.js](../../frontend/src/lib/targets.js) |
| **Sandbox** | The planner that solves for the score needed on remaining tasks | [sandbox.js](../../frontend/src/lib/sandbox.js) |
| **Slot** | A remaining task in the sandbox: an unscored task or an upcoming one | [sandbox.js:10-11](../../frontend/src/lib/sandbox.js#L10-L11) |
| **Draft score** | A "what if" score used only in the sandbox | [sandbox.js:25-27](../../frontend/src/lib/sandbox.js#L25-L27) |
| **Ghost grade** | On a history chart, the grade with your own entry instead of the official score | [history.js:105-109](../../frontend/src/lib/history.js#L105-L109) |
| **Subject / class / enrolment** | A course code and name / one offering of it (a section, a semester) / one student in one class | [architecture.md](architecture.md) §2 (the tables) |
| **Student-made class** | A class a student added themselves, with no professor yet (`professor_id` null) | [StudentSubjects.php](../../backend/app/Support/StudentSubjects.php) |
| **Verification request** | A student-made class waiting for the school to link it to a professor's class | [admin.md](features/admin.md) |
| **Join code** | A professor's class code a student types to join | [JoinController.php](../../backend/app/Http/Controllers/JoinController.php) |
| **Class record** | The professor's sheet of tasks, official scores and attendance | [professor.md](features/professor.md) |
| **Score change** | A row recording a change to a saved official score, with the reason | [OfficialScores.php:70-79](../../backend/app/Support/OfficialScores.php#L70-L79) |
| **Parent link** | A parent's approved access to a student's official grades | [parent.md](features/parent.md) |
| **Activity log** | Every administrator action, kept two years | [AuditTrail.php](../../backend/app/Support/AuditTrail.php) |
| **Checkpoint** | On the QA site, a tester's data as a task starts | [qa.md](features/qa.md) |

## Web and React words

| Term | Meaning | Where |
| --- | --- | --- |
| **SPA** (single-page app) | One HTML page; JavaScript swaps the screens | [vercel.json:18-21](../../frontend/vercel.json#L18-L21) sends every other path to `index.html` |
| **Component** | A function that returns UI | Every `.jsx` file |
| **Hook** | A function starting with `use` that holds state or effects | [hooks/](../../frontend/src/hooks/), `features/*/hooks/` |
| **State** | Data a component remembers between renders (`useState`) | [useApiData.js:26](../../frontend/src/hooks/useApiData.js#L26) |
| **Effect** | Code that runs after render, with a cleanup (`useEffect`) | [useApiData.js:77-82](../../frontend/src/hooks/useApiData.js#L77-L82) |
| **Props** | Inputs passed to a component | [EnrolledSubjectsTable.jsx:104-112](../../frontend/src/features/subjects/components/EnrolledSubjectsTable.jsx#L104-L112) |
| **Route / route guard** | A URL mapped to a page / a check before showing it | [App.jsx](../../frontend/src/app/App.jsx), [RequireRole.jsx](../../frontend/src/app/RequireRole.jsx) |
| **Lazy loading** | A page's code downloads only when it is first opened | [App.jsx:13-17](../../frontend/src/app/App.jsx#L13-L17) |
| **Pure function** | Same input, same output, changes nothing outside | Everything in [lib/](../../frontend/src/lib/) |
| **Immutable update** | Build a new object instead of changing the old one | [grades.js:205-217](../../frontend/src/lib/grades.js#L205-L217) |
| **Optimistic update** | Show a change before the server confirms it, undo it if refused | [term-records.md](features/term-records.md) |
| **Axios** | The HTTP client; one instance, called only from `services/` | [api.js](../../frontend/src/services/api.js) |
| **`localStorage` / `sessionStorage`** | Browser storage that survives reloads / that lasts for one tab | display choices only; the read cache ([apiCache.js](../../frontend/src/services/apiCache.js)) |
| **shadcn/ui, Base UI** | Copy-in UI components built on Base UI primitives | [components/ui/](../../frontend/src/components/ui/) |
| **Tailwind tokens** | Named design values (colours, sizes) used as classes | [index.css](../../frontend/src/index.css) |
| **ARIA** | Attributes that tell assistive tech what an element is | `role="slider"` in [PillLevel.jsx:393](../../frontend/src/features/grade-rules/components/PillLevel.jsx#L393) |
| **Open redirect** | Sending a user to any URL taken from input; we only allow the role's own paths | [roles.js:29-39](../../frontend/src/app/roles.js#L29-L39) |
| **Vitest, React Testing Library** | The test runner; testing components the way a user sees them | `*.test.js(x)` next to the code |
| **Playwright** | End-to-end tests: the built app in a real browser against the API | [e2e/](../../frontend/e2e/) |
| **CI** | Checks that run on every pull request | [ci.yml](../../.github/workflows/ci.yml) |

## Back-end words

| Term | Meaning | Where |
| --- | --- | --- |
| **REST API** | URLs for resources; POST create, GET read, PUT/PATCH update, DELETE delete | [api.php](../../backend/routes/api.php) |
| **Status codes** | 200/201/204 success; 401 not signed in; 403 not allowed; 404 not found (or hidden); 409 changed meanwhile; 419 CSRF expired; 422 invalid; 429 too many requests | [backend.md](backend.md) §3 |
| **Laravel** | The PHP framework for the API (version 12) | [backend/](../../backend/) |
| **Middleware** | A check that runs before the controller for a group of routes | [Middleware/](../../backend/app/Http/Middleware/) |
| **Form Request** | A class with `authorize()` (who) and `rules()` (what) for one endpoint | [UpdateScoreRequest.php](../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php) |
| **Policy** | Who may do what to one record | [EnrolmentPolicy.php](../../backend/app/Policies/EnrolmentPolicy.php) |
| **API Resource** | The JSON an endpoint answers, field by field | [Resources/](../../backend/app/Http/Resources/) |
| **Eloquent / ORM** | One model class per table; queries as PHP with bound values (no raw SQL) | [Models/](../../backend/app/Models/) |
| **Migration (database)** | PHP code that creates or changes a table (`php artisan migrate`) | [migrations/](../../backend/database/migrations/) |
| **Seeder / factory** | Code that fills the database with starting data / with test data | [seeders/](../../backend/database/seeders/) |
| **Transaction** | Several writes that all happen or none do | [StudentSubjects.php:32](../../backend/app/Support/StudentSubjects.php#L32) |
| **Row lock (`lockForUpdate`)** | Stops another save changing a row until this transaction ends | [OfficialScores.php:34-44](../../backend/app/Support/OfficialScores.php#L34-L44) |
| **Optimistic locking** | Send the `updatedAt` you loaded; a newer one means 409 | [RuleController.php:74-79](../../backend/app/Http/Controllers/RuleController.php#L74-L79) |
| **N+1 problem** | One query per row of a list; `with()` loads relations ahead instead | [Enrolment.php:83-118](../../backend/app/Models/Enrolment.php#L83-L118) |
| **Sanctum (SPA cookie auth)** | Laravel's sign-in for single-page apps, with a session cookie and CSRF token | [app.php:18-20](../../backend/bootstrap/app.php#L18-L20) |
| **CSRF** | A forged request from another site; the XSRF token stops it | [api.js:47-53](../../frontend/src/services/api.js#L47-L53) |
| **Rate limiting** | A cap on requests per minute (429 after it) | [AppServiceProvider.php:33-44](../../backend/app/Providers/AppServiceProvider.php#L33-L44) |
| **Hashing (bcrypt, SHA-256)** | One-way scrambling: passwords (bcrypt), session ids and link codes (SHA-256) | [User.php:78](../../backend/app/Models/User.php#L78), [UserSessions.php:21-23](../../backend/app/Support/UserSessions.php#L21-L23) |
| **Pest** | The PHP test framework for the API | [tests/](../../backend/tests/) |
| **`.env`** | The file for secrets and settings; never committed | `backend/.env.example` lists the names |
| **Docker** | The API's hosted image | [Dockerfile](../../backend/Dockerfile) |
| **TiDB Cloud, Render, Vercel** | Hosted database (MySQL-compatible), API host, front-end host | [architecture.md](architecture.md) §2 |
| **Staging** | A copy of production for testing (`APP_ENV=staging`) | [qa.md](features/qa.md) |
