# Glossary

Words you will hear in the defense, and where they live in our code.

## CompUGrade words

| Term | Meaning | Where |
| --- | --- | --- |
| **3-state grading** | Each task is official (locked), self-reported, or empty; official wins | [grades.js:34-51](../../frontend/src/lib/grades.js#L34-L51) |
| **Official grade** | Grade from professor scores only; custom tasks skipped | [grades.js:121-124](../../frontend/src/lib/grades.js#L121-L124) |
| **Expected grade** | Official scores, with the student's own scores filling the gaps; official scores alone once the term is released | [grades.js:177-189](../../frontend/src/lib/grades.js#L177-L189) |
| **Grade so far** | Only criteria (and terms) with a score count; weights are renormalised | [grades.js:87-91](../../frontend/src/lib/grades.js#L87-L91) |
| **Rule** (grade computation rule) | How a subject's grade is built from criteria and weights | [rules.js](../../frontend/src/lib/rules.js), [grade-rules.md](features/grade-rules.md) |
| **Rule settings** | Conversion (linear base, table), component totals, empty tasks, rounding, passing grade, scale, descriptors | [ruleSettings.js:1-17](../../frontend/src/lib/ruleSettings.js#L1-L17) |
| **Criterion / subcriterion** | A part of a rule (Classwork, Exam); a criterion can be split into subcriteria | [rules.js:11-14](../../frontend/src/lib/rules.js#L11-L14) |
| **Leaf / deepest criterion** | A criterion with no subcriteria; tasks are stored under its id | [rules.js:688-691](../../frontend/src/lib/rules.js#L688-L691) |
| **Share units** | Percentages as whole hundredths: 100% = 10000 | [rules.js:7-9](../../frontend/src/lib/rules.js#L7-L9) |
| **Effective share / multiplier** | A leaf's part of the total grade (AT = 0.49) | [rules.js:425-460](../../frontend/src/lib/rules.js#L425-L460) |
| **Pill editor** | The rule editor's bars with draggable dividers | [PillEditor.jsx](../../frontend/src/features/grade-rules/components/PillEditor.jsx) |
| **Task** | One assessment: max score, official score, self-reported score | [EnrolmentResource.php:114-130](../../backend/app/Http/Resources/EnrolmentResource.php#L114-L130) |
| **Custom task** | A private task the student adds; counts in the expected grade only | [grades.js:46](../../frontend/src/lib/grades.js#L46) |
| **Term / grading period** | Prelim, Midterm, Finals (or one period, or Term 1 to 3); the terms count equally | [terms.js](../../frontend/src/lib/terms.js) |
| **Target grade** | The grade the student aims for; 90 by default | [targets.js](../../frontend/src/lib/targets.js) |
| **Course goal** | The final grade the student wants; the targets that follow it move when a term becomes final | [courseGoal.js](../../frontend/src/lib/courseGoal.js) |
| **Sandbox** | The planner that solves for the score needed on remaining tasks | [sandbox.js](../../frontend/src/lib/sandbox.js) |
| **Slot** | A remaining task in the sandbox: an unscored task or an upcoming one | [sandbox.js:10-11](../../frontend/src/lib/sandbox.js#L10-L11) |
| **Draft score** | A "what if" score used only in the sandbox | [sandbox.js:25-27](../../frontend/src/lib/sandbox.js#L25-L27) |
| **Ghost grade** | On a history chart, the grade with your own entry instead of the official score | [history.js:124-125](../../frontend/src/lib/history.js#L124-L125) |
| **Subject / class / enrolment** | A course code and name / one offering of it (a section, a semester) / one student in one class | [architecture.md](architecture.md) §2 (the tables) |
| **Student-made class** ("Your own subject") | A class a student added themselves, with no professor (`professor_id` null). Nobody approves it; joining the professor's class can link it | [StudentSubjects.php](../../backend/app/Support/StudentSubjects.php), [subjects.md](features/subjects.md) |
| **Grade status** | Where a term's grades are: `entering`, `under_review` (released, students check them), `finalized` (locked) | [GradeStatus.php](../../backend/app/Support/GradeStatus.php), [professor.md](features/professor.md) |
| **Join code** | A professor's class code a student types to join | [JoinController.php](../../backend/app/Http/Controllers/JoinController.php) |
| **Invitation** | A professor's invitation to a student's email; it shows in the app when that student signs in | [InvitationController.php](../../backend/app/Http/Controllers/InvitationController.php) |
| **Class record** | The professor's sheet of tasks, official scores and attendance | [professor.md](features/professor.md) |
| **Class record file** | A professor's own Excel or Google Sheets file, read in the browser | [class-files.md](features/class-files.md) |
| **Score change** | A row recording a change to a saved official score, with the reason | [OfficialScores.php:85-95](../../backend/app/Support/OfficialScores.php#L85-L95) |
| **Parent link** | A parent's approved access to a student's official grades, with an optional weekly email | [parent.md](features/parent.md) |
| **Consent** | A person's agreement to the Privacy Notice, with its version and date; the app stays closed without it | [PrivacyConsent.php](../../backend/app/Support/PrivacyConsent.php), [auth.md](features/auth.md) |
| **Email code** | A six-digit code sent to confirm an email | [EmailCode.php](../../backend/app/Support/EmailCode.php), [auth.md](features/auth.md) |
| **Simple view** | A second, simpler set of student screens at the same addresses | [student-extras.md](features/student-extras.md) |
| **Recent Updates** | What happened in the student's classes in the last 14 days, read from the records | [StudentUpdates.php](../../backend/app/Support/StudentUpdates.php) |
| **Activity log** | What server commands did to accounts, professors' verifications, and sign-ins that were blocked | [AuditTrail.php:9-15](../../backend/app/Support/AuditTrail.php#L9-L15) |
| **Checkpoint** | On the QA site, a tester's data as a task starts | [qa.md](features/qa.md) |

## Web and React words

| Term | Meaning | Where |
| --- | --- | --- |
| **SPA** (single-page app) | One HTML page; JavaScript swaps the screens | [vercel.json:60-63](../../frontend/vercel.json#L60-L63) sends every other path to `index.html` |
| **Component** | A function that returns UI | Every `.jsx` file |
| **Hook** | A function starting with `use` that holds state or effects | [hooks/](../../frontend/src/hooks/), `features/*/hooks/` |
| **State** | Data a component remembers between renders (`useState`) | [useApiData.js:43](../../frontend/src/hooks/useApiData.js#L43) |
| **Effect** | Code that runs after render, with a cleanup (`useEffect`) | [useApiData.js:63-117](../../frontend/src/hooks/useApiData.js#L63-L117) |
| **Props** | Inputs passed to a component | [EnrolledSubjectsTable.jsx:117-126](../../frontend/src/features/subjects/components/EnrolledSubjectsTable.jsx#L117-L126) |
| **Route / route guard** | A URL mapped to a page / a check before showing it | [App.jsx](../../frontend/src/app/App.jsx), [RequireRole.jsx](../../frontend/src/app/RequireRole.jsx) |
| **Lazy loading** | A page's code downloads only when it is first opened | [App.jsx:23-27](../../frontend/src/app/App.jsx#L23-L27) |
| **Pure function** | Same input, same output, changes nothing outside | Everything in [lib/](../../frontend/src/lib/) |
| **Immutable update** | Build a new object instead of changing the old one | [grades.js:242-254](../../frontend/src/lib/grades.js#L242-L254) |
| **Optimistic update** | Show a change before the server confirms it, undo it if refused | [term-records.md](features/term-records.md) |
| **Axios** | The HTTP client; one instance, called only from `services/` | [api.js](../../frontend/src/services/api.js) |
| **`localStorage` / `sessionStorage`** | Browser storage that survives reloads / that lasts for one tab | display choices only; the read cache ([apiCache.js](../../frontend/src/services/apiCache.js)) |
| **shadcn/ui, Base UI** | Copy-in UI components built on Base UI primitives | [components/ui/](../../frontend/src/components/ui/) |
| **Tailwind tokens** | Named design values (colours, sizes) used as classes | [index.css](../../frontend/src/index.css) |
| **ARIA** | Attributes that tell assistive tech what an element is | `role="slider"` in [PillLevel.jsx:398](../../frontend/src/features/grade-rules/components/PillLevel.jsx#L398) |
| **Open redirect** | Sending a user to any URL taken from input; we only allow the role's own paths | [roles.js:31-41](../../frontend/src/app/roles.js#L31-L41) |
| **Vitest, React Testing Library** | The test runner; testing components the way a user sees them | `*.test.js(x)` next to the code |
| **Playwright** | End-to-end tests: the built app in a real browser against the API | [e2e/](../../frontend/e2e/) |
| **CI** | Checks that run on every pull request | [ci.yml](../../.github/workflows/ci.yml) |

## Back-end words

| Term | Meaning | Where |
| --- | --- | --- |
| **REST API** | URLs for resources; POST create, GET read, PUT/PATCH update, DELETE delete | [api.php](../../backend/routes/api.php) |
| **Status codes** | 200/201/204 success; 401 not signed in; 403 not allowed; 404 not found (or hidden); 409 changed meanwhile; 419 CSRF expired; 422 invalid; 429 too many requests | [backend.md](backend.md) §3 |
| **Laravel** | The PHP framework for the API (version 13) | [backend/](../../backend/) |
| **Middleware** | A check that runs before the controller for a group of routes | [Middleware/](../../backend/app/Http/Middleware/) |
| **Form Request** | A class with `authorize()` (who) and `rules()` (what) for one endpoint | [UpdateScoreRequest.php](../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php) |
| **Policy** | Who may do what to one record | [EnrolmentPolicy.php](../../backend/app/Policies/EnrolmentPolicy.php) |
| **API Resource** | The JSON an endpoint answers, field by field | [Resources/](../../backend/app/Http/Resources/) |
| **Eloquent / ORM** | One model class per table; queries as PHP with bound values (no raw SQL) | [Models/](../../backend/app/Models/) |
| **Migration (database)** | PHP code that creates or changes a table (`php artisan migrate`) | [migrations/](../../backend/database/migrations/) |
| **Seeder / factory** | Code that fills the database with starting data / with test data | [seeders/](../../backend/database/seeders/) |
| **Primary key, foreign key** | A row's own number (`id`); a column that holds another row's number, and must be a real one | [database.md](database.md) §1 |
| **Unique key** | The database refuses a second row with the same values, such as two scores for one task and student | [create_scores_table.php:25](../../backend/database/migrations/2026_11_29_170624_create_scores_table.php#L25) |
| **Cascade, restrict, set null** | What happens to the rows that point at a deleted one: deleted too, the delete refused, or the column emptied | [database.md](database.md#31-what-goes-when-you-delete-something) |
| **Upsert** | Add this row, or change it if it is already there, in one query | [OfficialScores.php:130](../../backend/app/Support/OfficialScores.php#L130) |
| **Transaction** | Several writes that all happen or none do | [StudentSubjects.php:65](../../backend/app/Support/StudentSubjects.php#L65) |
| **Row lock (`lockForUpdate`)** | Stops another save changing a row until this transaction ends | [OfficialScores.php:36-53](../../backend/app/Support/OfficialScores.php#L36-L53) |
| **Optimistic locking** | Send the `updatedAt` you loaded; a newer one means 409 | [RuleController.php:81-86](../../backend/app/Http/Controllers/RuleController.php#L81-L86) |
| **N+1 problem** | One query per row of a list; `with()` loads relations ahead instead | [Enrolment.php:138-158](../../backend/app/Models/Enrolment.php#L138-L158) |
| **Sanctum (SPA cookie auth)** | Laravel's sign-in for single-page apps, with a session cookie and CSRF token | [app.php:30-32](../../backend/bootstrap/app.php#L30-L32) |
| **CSRF** | A forged request from another site; the XSRF token stops it | [api.js:71-77](../../frontend/src/services/api.js#L71-L77) |
| **Rate limiting** | A cap on requests per minute (429 after it) | [AppServiceProvider.php:57-60](../../backend/app/Providers/AppServiceProvider.php#L57-L60) |
| **Hashing (bcrypt, SHA-256)** | One-way scrambling: passwords (bcrypt), session ids and link codes (SHA-256) | [User.php:94](../../backend/app/Models/User.php#L94), [UserSessions.php:21-23](../../backend/app/Support/UserSessions.php#L21-L23) |
| **Pest** | The PHP test framework for the API | [tests/](../../backend/tests/) |
| **`.env`** | The file for secrets and settings; never committed | `backend/.env.example` lists the names |
| **Docker** | The API's hosted image | [Dockerfile](../../backend/Dockerfile) |
| **TiDB Cloud, Render, Vercel** | Hosted database (MySQL-compatible), API host, front-end host | [architecture.md](architecture.md) §2 |
| **Staging** | A copy of production for testing (`APP_ENV=staging`) | [qa.md](features/qa.md) |
