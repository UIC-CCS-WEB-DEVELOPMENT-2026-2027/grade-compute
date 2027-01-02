# Codebase defense: prelim, midterm and final, by role

- Last checked against: `850689d8`
- Covers: `frontend/src/`, `backend/app/`, `backend/routes/`, `backend/bootstrap/app.php`, `backend/database/`, `backend/tests/`, `frontend/e2e/`, `.github/workflows/ci.yml`, `render.yaml`, `frontend/vercel.json`

What each of us has to know about our own code, in the order the course asks for it. Each part is
one defense. Each part starts with what **everyone** must know, then has one section per role.

| Your role | Prelim | Midterm | Final |
| --- | --- | --- | --- |
| **Everyone** | [1.1](#11-everyone) | [2.1](#21-everyone) | [3.1](#31-everyone) |
| **PM** Project Manager | [1.2](#12-project-manager) | [2.2](#22-project-manager) | [3.2](#32-project-manager) |
| **BE** Lead Backend Developer | [1.3](#13-lead-backend-developer) | [2.3](#23-lead-backend-developer) | [3.3](#33-lead-backend-developer) |
| **FE** Lead Frontend Developer | [1.4](#14-lead-frontend-developer) | [2.4](#24-lead-frontend-developer) | [3.4](#34-lead-frontend-developer) |
| **T** Lead Test Developer | [1.5](#15-lead-test-developer) | [2.5](#25-lead-test-developer) | [3.5](#35-lead-test-developer) |
| Demo script | [1.6](#16-demo-script) | [2.6](#26-demo-script) | [3.6](#36-demo-script) |
| Still missing | [1.7](#17-still-missing) | [2.7](#27-still-missing) | [3.7](#37-still-missing) |

A fifth member (Support) studies "Everyone" and the section of the Lead they help.

**How to study a section**

1. Read "What to know" with the files open beside it. Find each function by its name.
2. Answer the questions out loud before you open them. They are points to know, not lines to memorise.
3. Each term builds on the one before. The final asks about everything.
4. Then do the chapters you own, and the term's PDF and slides. The [README](README.md) has both lists.

**In the defense**

- Start from the action a user takes, then follow it through the files.
- If something isn't built, say so and say what we'd do. "Still missing" lists it for each term.
- If you don't know, say which file you would open to find out, and open it.

---

# Part 1. Prelim: the app works locally, end to end

Date of the defense: _not set yet_

**Course weeks 1–5, Audit 1.** The defense shows a React app that creates, reads, updates and deletes
real rows in MySQL through our own Laravel API, with no mock JSON left.

## 1.1 Everyone

### The three tiers

```mermaid
flowchart LR
    B["React app<br/>npm run dev, port 5173"] -- "/api and /sanctum<br/>through Vite's proxy" --> A["Laravel API<br/>php artisan serve, port 8000"]
    A -- "Eloquent" --> M[("MySQL database<br/>webdev2, on Laragon")]
```

- **The browser never touches the database.** It asks the API, and the API decides.
- **The browser sees one address.** Vite forwards `/api` and `/sanctum` to port 8000
  ([vite.config.js](../../frontend/vite.config.js), `server.proxy`), so the sign-in cookie works.
- **Laravel sends JSON, not pages.** In the slides' MVC terms, React is the View.

### The life of one request

A student changes a score from 20 to 25. This is the trace to know by heart:

```mermaid
sequenceDiagram
    autonumber
    actor S as Student
    participant R as React screen
    participant X as Axios (api.js)
    participant L as Laravel
    participant D as MySQL
    S->>R: types 25, presses Enter
    R->>R: checks it is 0 to the maximum, shows it at once
    R->>X: saveScore(enrolmentId, taskId, "25")
    X->>L: PUT /api/enrolments/3/scores/5
    L->>L: route, then middleware: signed in? a student?
    L->>L: Form Request: is it their subject? is 25 allowed?
    L->>D: the controller saves the Score model
    D-->>L: saved
    L-->>X: 200 and the task as JSON
    X-->>R: screens that show it read again
```

| Step | File | What it does |
| --- | --- | --- |
| Screen | [useScoreSaver.js](../../frontend/src/features/term-records/hooks/useScoreSaver.js) `saveTaskScore` | Checks the score, shows it, sends it. Puts the old one back if the API refuses |
| Service | [enrolments.js](../../frontend/src/services/enrolments.js) `saveScore` | The one place that knows this address |
| Axios | [api.js](../../frontend/src/services/api.js) | Adds the cookie and the CSRF token |
| Front door | [index.php](../../backend/public/index.php), [app.php](../../backend/bootstrap/app.php) | Starts Laravel, loads the routes and middleware |
| Route | [api.php](../../backend/routes/api.php) | Matches `PUT /enrolments/{enrolment}/scores/{task}` |
| Form Request | [UpdateScoreRequest.php](../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php) | `authorize()`: is it theirs. `rules()`: is it valid |
| Controller | [ScoreController.php](../../backend/app/Http/Controllers/ScoreController.php) `update` | Refuses if there is an official score, then saves |
| Model | [Score.php](../../backend/app/Models/Score.php) | Turns `save()` into SQL |
| Resource | [EnrolmentResource.php](../../backend/app/Http/Resources/EnrolmentResource.php) `task` | Shapes the JSON answer |

### The four words of CRUD, in our app

| | A user does | Request | Answer | Screen | Controller |
| --- | --- | --- | --- | --- | --- |
| **Create** | Adds a subject | `POST /api/enrolments` | 201 | [AddSubjectForm.jsx](../../frontend/src/features/subjects/components/AddSubjectForm.jsx) | [EnrolmentController](../../backend/app/Http/Controllers/EnrolmentController.php) `store` |
| **Read** | Opens My Subjects | `GET /api/enrolments` | 200 | [SubjectMenu.jsx](../../frontend/src/pages/student/SubjectMenu.jsx) | the same, `index` |
| **Update** | Changes a score | `PUT /api/enrolments/{id}/scores/{task}` | 200 | [useScoreSaver.js](../../frontend/src/features/term-records/hooks/useScoreSaver.js) | [ScoreController](../../backend/app/Http/Controllers/ScoreController.php) `update` |
| **Delete** | Removes a subject | `DELETE /api/enrolments/{id}` | 204, no body | [RemoveSubjectDialog.jsx](../../frontend/src/features/subjects/components/RemoveSubjectDialog.jsx) | EnrolmentController `destroy` |

Grade rules do all four as well: [useRuleEditor.js](../../frontend/src/features/grade-rules/hooks/useRuleEditor.js) in
React, [RuleController](../../backend/app/Http/Controllers/RuleController.php) in Laravel.

### How a grade is computed

The rule is 70% Classwork (70% AT, 30% TLA) and 30% Exam. Multiplied through, AT counts 0.49, TLA
0.21 and Exam 0.30.

| Scores so far | Working | Grade |
| --- | --- | --- |
| AT 18/20 | 90 | **90** |
| AT 18/20, TLA 45/100 | (90 × 0.49 + 45 × 0.21) ÷ 0.70 | **76.5** |
| and Exam 80/100 | 90 × 0.49 + 45 × 0.21 + 80 × 0.30 | **77.55** |

- **A criterion with no score is left out,** and the rest is divided by the weight that is left. An
  exam nobody has taken doesn't count as zero, unless the professor's rule says "Empty tasks: counted
  as zero".
- **Official** uses only the professor's scores. **Expected** uses the official score where there is
  one, and the student's own where there isn't.
- **Once the professor releases a term, only official scores count in it.** The student then sees one
  grade for that term, not two ([2.3](#23-lead-backend-developer), "Finalizing a term").
- **A rule may round the grade to a whole number.** An exact half goes up: 84.5 becomes 85.
- The code: [grades.js](../../frontend/src/lib/grades.js) `calculateTermGrade`. More in
  [grade-maths.md](features/grade-maths.md).

### Questions for everyone

<details>
<summary><b>"What happens between pressing Enter and the new grade showing?"</b></summary>

- Follow the table above from top to bottom. Name the file at each step
- The score shows at once, before the API answers. If the API says no, the old score comes back
</details>

<details>
<summary><b>"Something is broken. Where do you look first?"</b></summary>

- Open the browser's Network tab and read the status code
- **404**: the route or the record. **422**: the Form Request. **403**: the role or the policy.
  **401**: not signed in
- **500**: a PHP error. Read `backend/storage/logs/laravel.log`
</details>

<details>
<summary><b>"Why not let React read the database directly?"</b></summary>

- Anyone can change code that runs in their own browser. The API is the only place we control
- The password to the database would have to be sent to every visitor
</details>

<details>
<summary><b>"Where is your mock data?"</b></summary>

- Gone from the app. Every screen reads the API
- The only JSON of that kind is `frontend/src/test/seedDb.json`, which only the tests use
</details>

## 1.2 Project Manager

You defend the **whole**: what the app is for, how its parts fit, and how the team's work reaches
`main`. You don't need every line, but you need the trace in 1.1 without notes.

### What to know

- **The problem.** A student can't tell what they need to reach a target grade, because the rule is
  buried in the syllabus. CompUGrade turns the rule into a dashboard. `SPEC.md` §1–2 has the scope.
- **The three roles and why they see different things.**
  - *Student*: their own subjects, private scores, targets.
  - *Professor*: their own classes and the official scores. Never a student's private scores.
  - *Parent*: official grades only, and only after the student approves the link. If the student also
    agrees, a weekly email says that there are new scores.
- **Why there are two kinds of score.** Official ones are locked, so a student can't change a
  record. Private ones let the student try things without anyone reading them as real.
- **How the repository is laid out.** `frontend/` is React, `backend/` is Laravel, `docs/` is how we
  work, `SPEC.md` and `spec/` are what the app must do.
- **How a change reaches `main`.** A task on the board, a branch, a pull request, three automatic
  checks, then a merge ([TEAM_WORKFLOW.md](../TEAM_WORKFLOW.md)).

### Questions

<details>
<summary><b>"Explain your system in one minute."</b></summary>

- The problem, then the three tiers, then one action through them (1.1)
- Finish with who uses it: student, professor, parent
</details>

<details>
<summary><b>"Why did you drop the Admin role?"</b></summary>

- It was built, then removed on 2026-12-23 after the instructor suggested it
- Its work moved: students own their subjects, professors own their classes, and parents ask the
  student for a link
- The API has no administrator routes left, and a test checks that
  ([AccessTest.php](../../backend/tests/Feature/Api/AccessTest.php))
</details>

<details>
<summary><b>"How do you know a task is really finished?"</b></summary>

- In code: the checks pass and it is merged
- For the course: only after a live demo to a 3rd- or 4th-year reviewer, who signs and writes remarks
</details>

<details>
<summary><b>"Two people need the same file. What happens?"</b></summary>

- Each task lists the folders it may change, and shared files have locks on the board
- If two branches still change the same lines, Git reports a conflict and a person decides
</details>

### Your checklists

**Every week**

- [ ] Every card is in the right column: Backlog, In Progress, Peer Review or Done.
- [ ] A merged card that has no signature yet is in **Peer Review**, not Done.
- [ ] Each Lead showed what they finished to a reviewer, who signed, dated and wrote what they saw.
- [ ] The date on the sheet is the day of the demo. Never write an earlier one.

**One or two weeks before a defense**

- [ ] The guide, the PDF and the slides are fresh: run `/defense-update defense <prelim|midterm|final>`.
- [ ] Everyone has answered their role's questions and their chapters' self-checks out loud.
- [ ] Everyone has done the demo script once on a fresh database.
- [ ] Each row of "Still missing" is finished, or someone has practised what to say about it.

**The day before a demo**

- [ ] Run the demo script once on a fresh database, on the computer you will use.
- [ ] Each Lead can answer their own questions without notes.
- [ ] You know what is missing and what you will say about it.

**Before an audit (Weeks 5, 11 and 16)**

- [ ] The one printed sheet has every signature for the term, with specific remarks.
- [ ] The board and the sheet agree.

## 1.3 Lead Backend Developer

You defend the **database and the API**: the tables, the models and the endpoints.

### What to know

**The parts of Laravel, in our project**

| Part | Ours |
| --- | --- |
| Artisan | `php artisan migrate:fresh --seed`, `route:list`, `db:show`, `tinker` |
| `.env` and `config/` | `.env` holds this computer's settings and is never committed; `.env.example` lists the names |
| Routes | [api.php](../../backend/routes/api.php), 109 routes. `php artisan route:list` shows them |
| Controllers | [Http/Controllers/](../../backend/app/Http/Controllers/). Kept short: one action, one job |
| Models | [Models/](../../backend/app/Models/), 27 of them |
| Start-up and logs | [app.php](../../backend/bootstrap/app.php), [AppServiceProvider.php](../../backend/app/Providers/AppServiceProvider.php), `storage/logs/laravel.log` |
| Migrations, seeders, factories | [database/](../../backend/database/): 54 migrations, 18 factories |

**The tables that matter most**

```mermaid
erDiagram
    users ||--o{ enrolments : "student has"
    school_classes ||--o{ enrolments : "class has"
    subjects ||--o{ school_classes : "is taught in"
    computation_rules ||--o{ school_classes : "grades"
    school_classes ||--o{ tasks : "has"
    tasks ||--o{ scores : "has"
    enrolments ||--o{ scores : "has"
```

- **An enrolment is one student in one class.** Scores belong to the enrolment, so a score is always
  about one student and one task.
- **`scores` keeps both numbers apart:** `official_score` and `student_reported_score`
  ([migration](../../backend/database/migrations/2026_11_29_170624_create_scores_table.php)).
- **Unique keys stop duplicates in the database itself:** one enrolment per student and class, one
  score per task and enrolment.
- **Foreign keys decide what a delete does.** Deleting an enrolment deletes its scores
  (`cascadeOnDelete`).

**Eloquent**

- **One-to-many:** `SchoolClass::enrolments()` is `hasMany`, `Enrolment::schoolClass()` is `belongsTo`.
- **Many-to-many:** `SchoolClass::students()` is `belongsToMany` through `enrolments`; parents and
  students go through `parent_links` ([User.php](../../backend/app/Models/User.php)).
- **Eager loading:** `Enrolment::withRecord()` loads the class, rule, tasks and scores together
  ([Enrolment.php](../../backend/app/Models/Enrolment.php) `recordRelations`).
- **Scopes:** `withEnded()` brings back the enrolments a student has left, which are hidden by default.
- **`$fillable`** lists the only columns a request may fill. One model has none on purpose:
  [ClassTermGrade.php](../../backend/app/Models/ClassTermGrade.php), because only
  [GradeStatus.php](../../backend/app/Support/GradeStatus.php) may write it.

**An endpoint, top to bottom: Add subject**

1. `Route::post('/enrolments', …)` sits inside the signed-in group and the student group.
2. [StoreEnrolmentRequest.php](../../backend/app/Http/Requests/Enrolment/StoreEnrolmentRequest.php)
   checks the fields. A failure answers 422 with a message for each field. The controller never runs.
3. [EnrolmentController.php](../../backend/app/Http/Controllers/EnrolmentController.php) `store` hands
   the work to [StudentSubjects.php](../../backend/app/Support/StudentSubjects.php) and answers 201.
4. [EnrolmentResource.php](../../backend/app/Http/Resources/EnrolmentResource.php) chooses which
   fields go out and names them for JavaScript (`subject_code` becomes `subjectCode`).

### Questions

<details>
<summary><b>"Why migrations and not CREATE TABLE in Workbench?"</b></summary>

- The tables are in Git, so every computer and the live site build the same ones in the same order
- `up()` makes the change and `down()` undoes it
- We never edit a migration that has already run. We add a new one
</details>

<details>
<summary><b>"What is Eloquent? Why no raw SQL?"</b></summary>

- Each model is a class for one table. `$score->save()` becomes an `UPDATE` or an `INSERT`
- It sends values apart from the SQL, so what a user types can't change the query
- It is also the course's rule. There is no raw SQL in `backend/app`, `routes` or `database`
</details>

<details>
<summary><b>"What is the difference between a seeder and a factory? Why don't your seeders use factories?"</b></summary>

- A seeder adds fixed rows the app starts with. A factory makes made-up rows for tests
- Factories need Faker, which is installed only for development. Our seeders also run on the live
  API, where Faker isn't there
</details>

<details>
<summary><b>"What is the N+1 problem? Show me you don't have it."</b></summary>

- One query for the list, then one more for each row
- `withRecord()` loads everything up front. We measured it on 2027-01-02: 2 subjects take 12 queries,
  and 8 subjects also take 12
- Outside production, `Model::preventLazyLoading` turns a forgotten one into an error
  ([AppServiceProvider.php](../../backend/app/Providers/AppServiceProvider.php))
</details>

<details>
<summary><b>"Where is the CORS setup?"</b></summary>

- [cors.php](../../backend/config/cors.php) allows no other site, on purpose
- The app and the API share one address: Vite's proxy here, Vercel's rewrite online. The browser
  never makes a cross-site request, so it never asks for permission
</details>

<details>
<summary><b>"What stops someone from sending `official_score` with their own score?"</b></summary>

- The controller reads only the validated `studentReportedScore`
- It then fills only the student's two columns
</details>

<details>
<summary><b>"Why PUT for a score and PATCH for a target?"</b></summary>

- PUT sets the whole of one thing: this student's score on this task. Sending it twice gives the
  same result
- PATCH changes one part of the enrolment and leaves the rest
</details>

Deeper: [backend.md](backend.md), [architecture.md](architecture.md) (the full ER diagram),
`spec/data-model.md`, `spec/api.md`.

## 1.4 Lead Frontend Developer

You defend the **React app**: how it is organised, how it moves between pages, and how it talks to
the API.

### What to know

**Where things go**

| Folder | Holds |
| --- | --- |
| [app/](../../frontend/src/app/) | The router and the guards |
| [pages/](../../frontend/src/pages/) | One component per screen. Pages only put parts together |
| [features/](../../frontend/src/features/) | The code of one feature: its components, hooks and logic |
| [components/](../../frontend/src/components/) | Parts two or more features share |
| [services/](../../frontend/src/services/) | Every call to the API |
| [lib/](../../frontend/src/lib/) | Plain functions with no React, such as the grade maths |

**Routing**

- [App.jsx](../../frontend/src/app/App.jsx) lists every address and its page. Each page is loaded only
  when it is opened (`lazy`), so the sign-in page doesn't download the charts.
- Each role has its own menu in [layout/](../../frontend/src/components/layout/).

**Talking to the API: four pieces**

1. **[api.js](../../frontend/src/services/api.js)**: the only Axios instance. It has the base address
   `/api`, sends the cookie, and gives up after 20 seconds (90 while the server may be asleep).
2. **[services/](../../frontend/src/services/)**: one function per request, such as `saveScore`. A
   component never writes an address.
3. **[useApiData.js](../../frontend/src/hooks/useApiData.js)**: reads. It returns `data`, `isLoading`,
   `isSlow` and `error`, so every screen has a loading and an error state.
4. **[useApiAction.js](../../frontend/src/hooks/useApiAction.js)**: writes. `pending` disables the
   button, so a double click can't save twice.

**A form, top to bottom: Add subject**

1. [AddSubjectForm.jsx](../../frontend/src/features/subjects/components/AddSubjectForm.jsx) holds what
   the user types in state and checks it first. Empty fields show "Please enter your subject code."
2. It calls the service through `useApiAction`.
3. A 422 from the API puts each message under its own field
   ([apiErrors.js](../../frontend/src/services/apiErrors.js)).
4. After a write, `notifyDataChanged()` tells the open screens to read again.

**Responsive layout**

- Mobile first, with Tailwind's `sm` 640, `md` 768, `lg` 1024 and `xl` 1280.
- Every screen is checked at 375, 768, 1024 and 1440 wide (`npm run screenshots`).

### Questions

<details>
<summary><b>"The form already checks the fields. Why check them again in Laravel?"</b></summary>

- The browser's check is for the user: fast and friendly
- The API's check is for safety: anyone can send a request without our form
</details>

<details>
<summary><b>"Why retry a failed read but never a failed write?"</b></summary>

- Reading twice changes nothing
- A write may have been saved even though its answer got lost. Sending it again could save it twice,
  so the user decides
</details>

<details>
<summary><b>"What does the user see while it loads, and when it fails?"</b></summary>

- Grey shapes of the page (`Skeleton`). After 5 seconds, a note that the server is starting
- On failure, what couldn't load and a "Try again" button
</details>

<details>
<summary><b>"What is useEffect doing in useApiData?"</b></summary>

- It starts the read when the screen opens or the key changes, for example another subject
- It cancels the read when no open screen needs it, so a late answer can't land on the wrong page
</details>

<details>
<summary><b>"Why no Redux?"</b></summary>

- The data belongs to the server. Screens read it, and read again after a write
- What is left is small and lives in the component that uses it
</details>

Deeper: [architecture.md](architecture.md), [subjects.md](features/subjects.md),
[term-records.md](features/term-records.md).

## 1.5 Lead Test Developer

You defend **how we know it works**: what is checked, with which tool, and what happens when it fails.

### What to know

| Tool | Checks | Where | Run it |
| --- | --- | --- | --- |
| Pest | The API: a request goes in, the answer and the database are checked | [backend/tests/](../../backend/tests/) | `vendor/bin/pest` in `backend/` |
| Vitest | Functions and components, without a server | next to the code, `*.test.js(x)` | `npm test` in `frontend/` |
| Playwright | The real app in a real browser, with the API | [frontend/e2e/](../../frontend/e2e/) | `npx playwright test` in `frontend/` |

- **Pest never touches our MySQL data.** Tests run on a SQLite database in memory
  ([phpunit.xml](../../backend/phpunit.xml)), and factories make their rows.
- **One CRUD flow is tested in the browser from start to finish**
  ([subjects.spec.js](../../frontend/e2e/subjects.spec.js)): add a subject, add a task, save a score,
  reload, remove the subject.
- **Every case has an unhappy path.** The four to know:

| Try | Expected | Checked by |
| --- | --- | --- |
| Add a subject with empty fields | 422 and a message for each field | [EnrolmentTest.php](../../backend/tests/Feature/Api/EnrolmentTest.php) |
| A score of 30 on a task out of 25 | 422 "Enter a score between 0 and 25." | [ScoresTest.php](../../backend/tests/Feature/Api/ScoresTest.php) |
| A subject code they already have this semester | 422 "You already have a subject with that code this semester." | [subjects.spec.js](../../frontend/e2e/subjects.spec.js) |
| A private score where there is an official one | 422 "This task has an official score." | [ScoresTest.php](../../backend/tests/Feature/Api/ScoresTest.php) |

- **A defect report has four parts:** the steps, what you expected, what happened, and the evidence
  (a screenshot and the status code). It goes in a GitHub Issue, and the fix's pull request names it.

### Questions

<details>
<summary><b>"What is the difference between these three kinds of test?"</b></summary>

- Vitest: one function or component. Fast, and says exactly what broke
- Pest feature test: one request through the whole API
- Playwright: what a user does, through everything. Slow, but it proves the parts fit
</details>

<details>
<summary><b>"Read me one of your tests."</b></summary>

- Open [ScoresTest.php](../../backend/tests/Feature/Api/ScoresTest.php), "saves a score and keeps when
  the task was first scored"
- Arrange: factories make the student, class and task. Act: `putJson`. Assert: the status and the row
</details>

<details>
<summary><b>"Why SQLite in tests when the app uses MySQL?"</b></summary>

- It is in memory, so each run starts empty and is fast, and nobody's data is at risk
- The cost: the two databases differ in small ways, so we also try the app on MySQL before a demo
</details>

<details>
<summary><b>"What do your tests not prove?"</b></summary>

- That the app is easy to use. Only people can show that, in the usability session
- That there are no bugs. They prove the cases we thought of
</details>

## 1.6 Demo script

**Set up** (in two terminals):

```sh
# in backend/: this empties your local database first
php artisan migrate:fresh --seed
php artisan serve

# in frontend/
npm run dev
```

Open `http://localhost:5173`. All demo accounts use the password `password123`: `ysa@student.edu`,
`maria@faculty.edu` and `parent@compugrade.edu`.

> **IT101 is in the semester you seed in**, so on your computer Ysa can type a score in it. On the
> live site it is still in the first semester, which ended on 31 December, and Ysa can only read it:
> "This semester has ended, so this subject can't be changed." To move it, sign in as Maria, pick
> First Semester 2026–2027 on **Classes**, open IT101, then **Class settings**, change Semester and
> Academic year, and **Save changes**. The steps below add their own subject, so they work either way.

| # | Do | Say, and show in the Network tab |
| --- | --- | --- |
| 1 | Sign in as Ysa | The three tiers |
| 2 | My Subjects, **+ Add subject**, then **Add Subject** with every field empty | "Please enter your subject code." The browser checks first |
| 3 | Fill it in: DEMO101, Demo Subject, Prof. Demo, Standard IT Rule (70/30). Add Subject | **Create**: `POST /api/enrolments`, 201 |
| 4 | Open DEMO101, **+ Add Custom Task**: Quiz 1, max score 25, no score yet. Save | A related record: `POST /api/enrolments/…/tasks`, 201 |
| 5 | Type 20 for Quiz 1, press Enter | **Update**: `PUT …/scores/…`, 200. The expected grade is 80% |
| 6 | Change it to 25 | 100%. Then type 30: "Enter a score between 0 and 25." |
| 7 | Reload the page | **Read**: the score is still 25, so it came from MySQL |
| 8 | Show the row in MySQL Workbench, table `scores` | `student_reported_score` is 25 and `official_score` is empty |
| 9 | Press **Target grade sandbox** and type 90 as the Prelim target | "80.4% needed on each remaining task": (90 − 100 × 0.49) ÷ 0.51, rounded up |
| 10 | Grade Rules, **Duplicate** on Standard IT Rule. **Edit**, change the name, **Save changes**, and again in the question | `POST /api/rules/…/duplicate`, 201, then `PUT /api/rules/…`, 200. The built-in rule has no Delete button |
| 11 | **Delete** the copy, then **Delete rule** | `DELETE /api/rules/…`, 204 |
| 12 | Point at DEMO101 in the sidebar, press its remove button, then **Yes, remove it** | **Delete**: `DELETE /api/enrolments/…`, 204 |

These steps were run in a browser on 2027-01-02, on a test database. Step 8 was checked with a query,
not in Workbench.

## 1.7 Still missing

| Role | Missing | Say this if asked |
| --- | --- | --- |
| PM | Personas and user journeys (Week 3, T-JM-104) | The roles and flows are in `SPEC.md`; the persona sheets aren't written |
| BE | A Bruno collection for the API (Week 4, T-JM-100) | Every endpoint is described in `spec/api.md` and tested in Pest; the collection isn't made |
| T | A written Test Plan (Week 4, T-JM-103) | The tools and tests are there; the plan as a document isn't |
| T | Defects logged as GitHub Issues (Week 5) | Tasks were tracked on our board; new defects go to Issues |

---

# Part 2. Midterm: only the right people get in, and everyone can use it

Date of the defense: _not set yet_

**Course weeks 7–11, Audit 2, and the API security exam.** Four subjects: signing in and access,
security, accessibility and usability, and speed.

## 2.1 Everyone

### Two questions the API asks every time

- **Authentication: who are you?** Answered by the sign-in cookie. No answer: **401**.
- **Authorization: may you do this?** Answered by your role, then by the record. No: **403** or **404**.

### The checks a request passes

```mermaid
flowchart LR
    R["Request"] --> C["Forged by<br/>another site?<br/>419"] --> A["Signed in?<br/>401"] --> N["Agreed to the<br/>Privacy Notice?<br/>403"] --> T["Too many?<br/>429"] --> O["Right role?<br/>403"] --> P["Your record?<br/>404"] --> V["Valid?<br/>422"] --> K["Controller"]
```

What we saw when we tried each one on 2026-12-31:

| Who | Tries | Gets |
| --- | --- | --- |
| Nobody signed in | `GET /api/enrolments` | **401** Unauthenticated. |
| A student | `GET /api/classes` (professors only) | **403** You don't have access to this. |
| A parent | `GET /api/enrolments` (students only) | **403** You don't have access to this. |
| A student | Another student's enrolment | **404** Not Found |
| A student | An enrolment that doesn't exist | **404** Not Found, exactly the same |
| Anyone | A sixth wrong sign-in within a minute | **429** Too Many Attempts. |
| Another site | A write, with the student's cookies | **419** CSRF token mismatch. |
| A professor | A change to a finalized term (tried on 2027-01-02) | **403** Prelim is finalized. Reopen it to make changes. |

### Questions for everyone

<details>
<summary><b>"Why 404 and not 403 for someone else's record?"</b></summary>

- 403 would say "it exists, but not for you". Someone could try every number and learn which exist
- 404 gives the same answer for "not yours" and "not there"
- 403 is for a record you may see but not change
  ([ChecksAccess.php](../../backend/app/Policies/Concerns/ChecksAccess.php))
</details>

<details>
<summary><b>"React hides the professor's pages from students. Isn't that enough?"</b></summary>

- No. That only decides what is drawn. Anyone can send a request without our app
- The API checks every request itself. Hiding pages is for convenience
</details>

<details>
<summary><b>"Can a professor see a student's private scores?"</b></summary>

- No. The data sent to a professor doesn't contain them
  ([RosterEntryResource.php](../../backend/app/Http/Resources/RosterEntryResource.php))
- It isn't hidden on the screen; it never leaves the API
</details>

## 2.2 Project Manager

You defend **the decisions about risk**: what could go wrong, what we checked, what we fixed, and
what we accepted. You also own the AT2 report.

### What to know

- **What we protect.** Grades and scores. The worst cases are a student reading or changing someone
  else's, and a parent or professor seeing private scores.
- **What the security review found.** 17 findings, 15 fixed and 2 partly fixed, with what is left
  rated low risk. Two later reviews found three High problems, also fixed
  ([RED_TEAM_REVIEW.md](../RED_TEAM_REVIEW.md)).
- **What came after that review,** and so wasn't part of it: confirmed emails, a forgotten password,
  consent, the weekly email, and class record files going in and out. Each has its own tests.
- **Consent comes first** (Data Privacy Act). Nobody uses an account before they agree to the Privacy
  Notice. For a student under 18, a parent or guardian agrees, from a link sent to their email.
- **When a grade is final.** The professor releases a term, the students check it, then the professor
  finalizes it. After that nobody can change it unless the professor reopens it with a reason.
- **What the accessibility audit found,** and that it is older than the redesign
  ([ACCESSIBILITY_AUDIT.md](../ACCESSIBILITY_AUDIT.md)). A new one is T-JM-238.
- **How a finding becomes a fix.** The finding, a task on the board, a branch, a test that fails
  without the fix, a pull request.
- **The usability session,** once it is done: who took part, the tasks, and the numbers.

### The usability session

Three to five campus users who are not IT students. Watch them; don't help.

| Task to give | Done when | Write down |
| --- | --- | --- |
| "Add a subject you take this semester." | It shows in My Subjects | Finished or not, seconds, wrong turns |
| "You got 20 out of 25 on Quiz 1. Record it." | The expected grade shows | the same |
| "What do you need on the exam to get 85?" | They say the number | the same |
| "Join your professor's class with this code." | The class is in the list | the same |

Afterwards ask one question: how easy was that, 1 to 5? Report **the share who finished, the middle
time, and the average rating** for each task. Use made-up names and scores, not their real grades.

### Questions

<details>
<summary><b>"Which risk did you decide to accept, and why?"</b></summary>

- Open "Still open" in [RED_TEAM_REVIEW.md](../RED_TEAM_REVIEW.md) and pick one you can explain
- Say how likely it is, how bad it would be, and what fixing it would cost
</details>

<details>
<summary><b>"What did the usability test change in your app?"</b></summary>

- Answer from the real session: one problem, how many people met it, and the pull request that fixed it
- If the session hasn't happened, say so. Never make up numbers
</details>

<details>
<summary><b>"What personal data do you keep, and who agreed to it?"</b></summary>

- The Privacy Notice in the app (`/privacy`) lists it, and `spec/privacy-notice.md` is its source
- The person agreed when they registered. For a student under 18, a parent or guardian did
- They can take their data with them and delete the account in Settings. Only
  students and parents can delete theirs there
</details>

<details>
<summary><b>"How do you track a security fix?"</b></summary>

- Each finding has an id (RT-1, RT-2 and so on), a board task and a pull request
- It isn't finished until a test covers it
</details>

## 2.3 Lead Backend Developer

You defend **the locks**: sign-in, roles, policies, the OWASP list and the speed of the queries. The
API security exam is mostly yours.

### What to know

**Signing in with Sanctum**

1. [AuthController.php](../../backend/app/Http/Controllers/Auth/AuthController.php) `login` checks the
   email and password. A wrong email and a wrong password give the same message.
2. `session()->regenerate()` gives a new session id, so an id someone planted earlier is useless.
3. The browser gets a cookie that JavaScript can't read (`HttpOnly`).
4. `auth:sanctum` in [api.php](../../backend/routes/api.php) checks that cookie on every later request.

**Two layers of access**

| Layer | Asks | Where |
| --- | --- | --- |
| Role | May this kind of user call this address? | `role:student` in [api.php](../../backend/routes/api.php), [EnsureUserHasRole.php](../../backend/app/Http/Middleware/EnsureUserHasRole.php) |
| Policy | May this user touch this record? | [Policies/](../../backend/app/Policies/), such as [EnrolmentPolicy.php](../../backend/app/Policies/EnrolmentPolicy.php) |

**Is the account ready to use?** [EnsureAccountIsUsable.php](../../backend/app/Http/Middleware/EnsureAccountIsUsable.php)
runs on every signed-in route and refuses, in this order, with a 403:

1. a deactivated account
2. one that still has a temporary password
3. one nobody agreed to the Privacy Notice for ([PrivacyConsent.php](../../backend/app/Support/PrivacyConsent.php))

Each lets a few routes through, such as signing out. Actions that connect people, such as joining a
class, also need a confirmed email
([EnsureEmailIsConfirmed.php](../../backend/app/Http/Middleware/EnsureEmailIsConfirmed.php)).

**Finalizing a term** ([GradeStatus.php](../../backend/app/Support/GradeStatus.php))

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Entering
    Entering --> UnderReview: release
    UnderReview --> Finalized: finalize
    Finalized --> UnderReview: reopen, with a reason
    Entering: Entering scores
    UnderReview: Under review
```

- Each term moves on its own. The class's status sums up its terms, and nobody sets it.
- `move()` locks the class's row, checks the term is where the professor thought it was (409 if another
  tab moved it), and writes one history row.
- It won't move forward while a student's question about a score hasn't been read (422).
- A finalized term refuses every change to its tasks and scores (403).

**Emails to people who never signed in**

- **A parent's consent:** the link holds a random key. Only its hash is stored, it works for 14 days,
  and it needs no account ([ParentConsent.php](../../backend/app/Support/ParentConsent.php)).
- **The weekly email** needs three yeses: the student's, the parent's, and a site that can send email. At
  most one every 7 days. It never has a name, a subject or a grade
  ([WeeklyEmail.php](../../backend/app/Support/WeeklyEmail.php)).

**How we stop a forged request**

- Another site can make your browser send a request here, and the browser adds your cookie.
- Laravel 13 accepts a write in two cases: the browser itself marks it `Sec-Fetch-Site: same-origin`,
  or it carries the right CSRF token. A page can't fake that mark, and another site can't read our token.
- So deleting the token in DevTools on our own site **doesn't** give a 419. A request from another
  site does. We tried both.

**OWASP Top 10:2025, in our code**

| Risk | What we do | Show |
| --- | --- | --- |
| A01 Broken access control | Role, then policy, on every record | [EnrolmentPolicy.php](../../backend/app/Policies/EnrolmentPolicy.php) |
| A02 Misconfiguration | Debug off when hosted; security headers | [render.yaml](../../render.yaml), [vercel.json](../../frontend/vercel.json) |
| A03 Supply chain | `npm audit` and `composer audit` on every pull request | [ci.yml](../../.github/workflows/ci.yml) |
| A04 Cryptographic failures | Passwords hashed with bcrypt; HTTPS | [User.php](../../backend/app/Models/User.php) `casts` |
| A05 Injection | Eloquent sends values apart from the SQL; no raw SQL; React escapes text | any controller |
| A06 Insecure design | An official score locks the student's; a finalized term is closed; two people saving at once get a 409 | [OfficialScores.php](../../backend/app/Support/OfficialScores.php) |
| A07 Authentication failures | Limits on tries, one message for both mistakes, new session id, a code to confirm an email | [AppServiceProvider.php](../../backend/app/Providers/AppServiceProvider.php) |
| A08 Integrity failures | Only `$fillable` columns can be set; uploads checked by their content | [Score.php](../../backend/app/Models/Score.php) |
| A09 Logging failures | Score changes and account commands are recorded. **No alerts are set up** | [ScoreChange.php](../../backend/app/Models/ScoreChange.php) |
| A10 Exceptional conditions | Odd input gets a clean 4xx; a 500 says only "Server Error" | [app.php](../../backend/bootstrap/app.php) `withExceptions` |

**Speed**

- **Eager loading:** 12 queries for a student's subjects, whether they have 2 or 8.
- **Indexes:** a unique key is also an index. `unique(['task_id', 'enrolment_id'])` finds one score
  without reading the table. MySQL also indexes every foreign key.
- **Caching:** the browser reuses an answer for 30 seconds
  ([apiCache.js](../../frontend/src/services/apiCache.js)). The API doesn't use `Cache::remember` yet (T-JM-101).
- **Pagination:** there is none. See the question below.

### Questions

<details>
<summary><b>"Why a session cookie and not a token in localStorage?"</b></summary>

- Any script on the page can read `localStorage`. An `HttpOnly` cookie can't be read by scripts
- The cost is that cookies are sent by themselves, so we need protection against forged requests
</details>

<details>
<summary><b>"Show me how SQL injection fails here."</b></summary>

- Type `' OR 1=1 --` as a subject name. It is saved and shown as plain text
- Eloquent sends the SQL and the values separately, so a value is never run as SQL
</details>

<details>
<summary><b>"Two tabs are open. One finalizes the term while the other saves a score. What happens?"</b></summary>

- Both need the class's row, and only one holds it at a time (`lockForUpdate`)
- If the save is first, it is kept and then the term is finalized. If finalizing is first, the save gets
  a 403 and nothing of it is kept
</details>

<details>
<summary><b>"A parent's consent link leaks. What can someone do with it?"</b></summary>

- Agree or refuse for that one student, for at most 14 days. It opens no account and shows no grades
- The database has only the hash, so reading the table gives no working link
- The key follows a `#` in the address, so no server or log sees it
</details>

<details>
<summary><b>"What does the API trust from the browser?"</b></summary>

- Nothing. Every write is checked again: who sends it, whose record it is, and the values
- The grade is worked out in the browser, but from scores and a rule the API checked when they were saved.
  A changed page shows a wrong grade only to the person who changed it
</details>

<details>
<summary><b>"What makes a password good enough? What happens when someone changes it?"</b></summary>

- 8 to 72 characters, with an uppercase letter, a number and a symbol, and not one of the common ones
  ([RegisterRequest.php](../../backend/app/Http/Requests/Auth/RegisterRequest.php) `passwordRules`)
- A change signs out every other browser ([PasswordController.php](../../backend/app/Http/Controllers/PasswordController.php))
</details>

<details>
<summary><b>"What is mass assignment?"</b></summary>

- Sending extra fields, such as `role`, and hoping the model saves them
- We read only validated fields, and `$fillable` blocks the rest
</details>

<details>
<summary><b>"What are your rate limits?"</b></summary>

- 60 requests a minute for each user on every route
- Sign-in: 5 a minute for one email from one address, and 20 in 15 minutes for one email
- The others are named in [AppServiceProvider.php](../../backend/app/Providers/AppServiceProvider.php)
</details>

<details>
<summary><b>"Where is your pagination?"</b></summary>

- There isn't any. `spec/api.md` §7 gives the reason: every list is limited to one user's own data,
  such as a student's subjects in one semester
- The list that could grow is a class's history of official score changes. That is the one we would
  paginate first, with `paginate()` in the controller
</details>

<details>
<summary><b>"How would you prove an index helps?"</b></summary>

- Run `EXPLAIN` on the query in MySQL Workbench. `key` names the index used, and `rows` is how many
  it expects to read
- Without an index, `type` is `ALL`: the whole table
</details>

Deeper: [auth.md](features/auth.md), [backend.md](backend.md) §3 and §5.

## 2.4 Lead Frontend Developer

You defend **what each user sees**, and that **everyone can use it**, including with a keyboard or a
screen reader.

### What to know

**Who is signed in**

- [auth.js](../../frontend/src/services/auth.js) keeps the signed-in user in one small store.
  [useSession.js](../../frontend/src/hooks/useSession.js) lets any component read it.
- When the app opens it asks `GET /api/user`. A reload keeps you signed in because the cookie is
  still there.
- A 401 or 419 on any request clears the store and shows the sign-in page.

**Protected routes: [RequireRole.jsx](../../frontend/src/app/RequireRole.jsx), in order**

1. Still asking the API: grey shapes. Never a flash of the wrong page.
2. The API can't be reached: an error with "Try again".
3. Not signed in: to the sign-in page, remembering where you were going.
4. Must change a temporary password: only that form.
5. Nobody agreed to the Privacy Notice for this account: only the screen that asks.
6. Wrong role: to your own first page ([roles.js](../../frontend/src/app/roles.js)).
7. Otherwise: the page.

**What a released term looks like.** [gradeStatus.js](../../frontend/src/lib/gradeStatus.js) turns the
API's status into what each screen shows: "Under review" or "Finalized" on the term's button, one grade
instead of two, no sandbox, and no box to type in once it is final. The screens ask it and never work
it out themselves.

**WCAG 2.2 AA, in our code**

| Rule | What we do | Show |
| --- | --- | --- |
| Keyboard | Everything works with Tab, Enter and the arrows | The class record, or the rule editor's slider |
| Visible focus | One focus ring colour, at least 3:1 | `--ring` in [index.css](../../frontend/src/index.css) |
| Focus after a page change | Focus moves to the new page's heading, so a screen reader reads it | [RouteChangeFocus.jsx](../../frontend/src/app/RouteChangeFocus.jsx) |
| Names and labels | Every field has a label; an icon button has an `aria-label` | "Remove DEMO101 - …" in the sidebar |
| Contrast | Colours come only from tokens checked for contrast | [index.css](../../frontend/src/index.css) |
| Not by colour alone | A locked score has a lock and the words "Locked · Official" | [TermTaskRow.jsx](../../frontend/src/features/term-records/components/TermTaskRow.jsx) |
| Charts | Each chart has a table with the same numbers | [history-chart/](../../frontend/src/components/history-chart/) |
| **Page titles** | **Not met:** every page is titled "CompUGrade" | T-JM-22 |

### Questions

<details>
<summary><b>"The slides use React Context for sign-in. Where is yours?"</b></summary>

- We use a store read with React's `useSyncExternalStore`. It does the same job: one source for the
  signed-in user
- What it gives us: code that isn't a component can change it. On a 401, `api.js` tells the store,
  and every screen follows
</details>

<details>
<summary><b>"What if I type /professor/classes as a student?"</b></summary>

- You land on your own dashboard. Try it
- If you call the API behind it, you get a 403
</details>

<details>
<summary><b>"You send people back to where they were going after they sign in. Could a link abuse that?"</b></summary>

- No. `canOpen` in [roles.js](../../frontend/src/app/roles.js) allows only our own addresses, and only
  those of that role. Anything else goes to the role's first page
</details>

<details>
<summary><b>"Show me your page works without a mouse."</b></summary>

- Tab from the address bar. The ring shows where you are
- Open a dialog with Enter. Focus stays inside it. Esc closes it and focus goes back
</details>

<details>
<summary><b>"When do you use aria-label, and when not?"</b></summary>

- When a control has no visible text, such as an icon button
- Not when the visible text is already right. Real HTML (`button`, `label`, `h1`) comes first
</details>

<details>
<summary><b>"What does WCAG AA ask for contrast?"</b></summary>

- 4.5:1 for normal text, 3:1 for large text and for the edges of controls
</details>

Deeper: [auth.md](features/auth.md), [ACCESSIBILITY_AUDIT.md](../ACCESSIBILITY_AUDIT.md).

## 2.5 Lead Test Developer

You defend **the proof**: that access is refused when it should be, that OWASP and WCAG were checked,
and what real users did.

### What to know

**Access tests**

- [PolicyMatrixTest.php](../../backend/tests/Feature/Policies/PolicyMatrixTest.php) is a table: six
  people (two students, two professors, two parents), every kind of record, every action, and the
  answer each must get.
- [AccessTest.php](../../backend/tests/Feature/Api/AccessTest.php) checks that a route answers only
  the roles it names.
- The course asks for Guest, Standard User and Admin. We have no Admin, so we test **guest, student,
  professor and parent**.

**Try it by hand.** Sign in as Ysa, open the browser's Console and run:

```js
fetch("/api/classes", { headers: { Accept: "application/json" } }).then((r) => console.log(r.status)); // 403
fetch("/api/enrolments/999999", { headers: { Accept: "application/json" } }).then((r) => console.log(r.status)); // 404
```

Sign out and run the first one again: 401.

**Two more files to know.** [TermGradeStatusTest.php](../../backend/tests/Feature/Api/TermGradeStatusTest.php)
moves a term through its three statuses and tries each change that must be refused.
[PrivacyConsentTest.php](../../backend/tests/Feature/Api/PrivacyConsentTest.php) checks that an account
without consent reaches nothing else.

**The OWASP check** is written up in [RED_TEAM_REVIEW.md](../RED_TEAM_REVIEW.md): the table of ten, each
finding, and its status. Know one finding well: what was wrong, how it was found, the fix, and the
test that now covers it.

**The WCAG check** has two halves. A tool finds missing labels and low contrast. Only a person finds
that the order of focus makes no sense. Do both.

**Checking a fix**

1. Read the finding and repeat it on the version before the fix.
2. Repeat it after the fix. It must fail now.
3. Find the test that would catch it if it came back.

### Questions

<details>
<summary><b>"When is it 401 and when is it 403?"</b></summary>

- 401: we don't know who you are. Signing in may help
- 403: we know who you are, and the answer is no. Signing in again won't help
</details>

<details>
<summary><b>"Show me one input check and its test."</b></summary>

- The check: `rules()` in [UpdateScoreRequest.php](../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php)
- The test: "checks the score against the task's maximum" in
  [ScoresTest.php](../../backend/tests/Feature/Api/ScoresTest.php). It sends several bad values and expects a
  422 for each
</details>

<details>
<summary><b>"Do your Pest tests check CSRF?"</b></summary>

- No. Laravel turns that check off while tests run
- We checked it against the running API: a cross-site write with real cookies got a 419
</details>

<details>
<summary><b>"How do you know you tested every combination?"</b></summary>

- The matrix lists person × record × action, so a gap is a missing row
- A new policy method needs new rows, and review looks for them
</details>

<details>
<summary><b>"Why test with people who aren't IT students?"</b></summary>

- We know where everything is, so we can't see what is confusing
- Our real users are students, professors and parents
</details>

## 2.6 Demo script

Two browser windows, one of them private, so two people can be signed in at once. Set up as in
[1.6](#16-demo-script).

| # | Who | Do | Show |
| --- | --- | --- | --- |
| 1 | Nobody | Open `/student/dashboard` | Back to the sign-in page |
| 2 | Professor (Maria) | Classes, **New class**: DEMO201, Demo Class, section BSIT-2A, Create class | The 8-character class code |
| 3 | Student (Ysa) | My Subjects, **+ Add subject**, **Join with a class code**, the code, Find class, Join class | `POST /api/enrolments/join`, 201 |
| 4 | Professor | **Class record**. Press **+** under AT, type 50, Enter. Type 45 in Ysa's cell under AT 1, Enter. Save | `PUT /api/classes/…/record`, 200: an official score |
| 5 | Student | Open DEMO201 | 90%, "Locked · Official", and no box to type in |
| 6 | Professor, then student | Type 48 over the 45, write a reason in the box at the bottom right, Save. The student reloads | 96%. "Official score changes" at the bottom shows 45 → 48, the reason, who and when |
| 7 | Professor | The class's name at the top left, **Final grades**, **Release Prelim for review**, then Release Prelim | `POST …/grades/prelim/release`, 200. The student's grade is now from official scores only |
| 8 | Professor | **Finalize Prelim**, and again in the question | The student sees "Prelim is finalized, so it can't be changed." |
| 9 | Student | Open `/professor/classes` | Back to the student's dashboard |
| 10 | Student | Run the two Console lines from 2.5 | 403 and 404 |
| 11 | Nobody | Sign in six times with a made-up email | "The email or password is incorrect.", then a limit |
| 12 | Student | Move through a page with the keyboard only | The focus ring |

- **The class record opens in full screen.** The class's name at the top left is its menu to the other
  parts. The arrows at the top right leave full screen.

- **If Ysa isn't in the class record yet,** wait half a minute and reload. The professor's screen
  reuses its last answer for up to 30 seconds.
- **Use a made-up email in step 11.** The limit would otherwise lock a demo account for a while.

Steps 1 to 11 were run in a browser on 2027-01-02, on a test database. Step 12 has to be practised by
hand.

## 2.7 Still missing

| Role | Missing | Say this if asked |
| --- | --- | --- |
| PM, T | The usability session and its numbers (Weeks 10–11, T-JM-106) | Not done yet, or give the real results |
| PM | The AT2 report (Week 11, T-JM-107) | The security and accessibility parts exist as documents; speed and usability must be added |
| BE | `Cache::remember` (Week 10, T-JM-101) | The browser caches reads for 30 seconds; the API doesn't cache yet |
| BE, FE | Pagination (Weeks 10–11) | Every list is limited to one user's data; score changes would be first |
| FE, T | A new accessibility audit (Week 9, T-JM-238) | The audit is from 2026-11-28, before the redesign and the professor and parent screens |
| FE | A title for each page (WCAG 2.4.2, Level A) | Known, T-JM-22 |

---

# Part 3. Final: it is online, tested automatically, and each of us can explain it

Date of the defense: _not set yet_

**Course weeks 13–17, Audit 3.** A demo on the live site, then a one-on-one code defense. Everything
in Parts 1 and 2 can be asked again.

## 3.1 Everyone

### From a merge to the live site

```mermaid
flowchart LR
    P["Pull request"] --> C["GitHub Actions:<br/>front end, back end,<br/>end to end"]
    C -- "all three pass" --> M["Merge to main"]
    M --> V["Vercel builds<br/>the React app"]
    M -- "after the checks pass" --> R["Render builds the<br/>API's Docker image"]
    R --> S["start.sh: migrate,<br/>then start Apache"]
```

### Where it runs

```mermaid
flowchart LR
    U["Browser"] --> V["Vercel<br/>grade-compute.vercel.app"]
    V -- "/api and /sanctum" --> R["Render, Singapore<br/>Laravel in Docker"]
    R -- "encrypted" --> T[("TiDB Cloud<br/>MySQL-compatible")]
```

- **Same idea as on our computers.** Vercel's rewrite does online what Vite's proxy does locally.
- **Only the settings differ.** The code is the same; secrets are in Render's settings, not in Git.

### Before your one-on-one

- [ ] The trace in [1.1](#11-everyone) and the checks in [2.1](#21-everyone), without notes.
- [ ] Every section of your role, in all three parts.
- [ ] Every chapter that has your role under "First" in the [README](README.md#who-owns-what): its
      decisions, its self-quiz and its self-check.
- [ ] Every file your own commits touched:

```sh
git log --author="<your name>" --name-only --format="" | sort -u
```

- [ ] For each one: what it does, what calls it, what it calls, and what breaks without it.

### Questions for everyone

<details>
<summary><b>"Change this line. What breaks?"</b></summary>

- Say who calls it, then what they would get instead, then which test would fail
- Try it on your computer while you study. It is the quickest way to learn a file
</details>

<details>
<summary><b>"Why did you write it this way and not another way?"</b></summary>

- Section 4 of each chapter has the decisions and their reasons
- If nobody wrote down a reason, say what you think it does well and what it costs. Don't invent one
</details>

<details>
<summary><b>"What if this is empty, wrong or huge?"</b></summary>

- Empty or wrong: the form says so first, then the Form Request answers 422
- Huge: `rules()` limits how long text can be, and a request over 5 MB is refused with a 413
  ([LimitRequestSize.php](../../backend/app/Http/Middleware/LimitRequestSize.php))
</details>

<details>
<summary><b>"Where is the test for this?"</b></summary>

- React: next to the file, `name.test.jsx`. Laravel: `backend/tests/Feature/`, named after the feature
- Section 2 of each chapter lists them
</details>

<details>
<summary><b>"Did you use AI for this?"</b></summary>

- Yes, for most of the current code. [ai-log.md](ai-log.md) says where. Say so plainly
- Then explain the code as if you wrote it by hand. That is what is graded
</details>

<details>
<summary><b>"The site is slow the first time. Why?"</b></summary>

- The API is on Render's free plan, which stops it after about 15 minutes without visitors
- The next visit starts it again. The app shows a "Starting the server" note
</details>

<details>
<summary><b>"What would you do differently?"</b></summary>

- Have one real answer of your own, with the reason. "Nothing" is a weak answer
</details>

## 3.2 Project Manager

You defend **the delivery**: how work was reviewed, tested, released and documented.

### What to know

- **What stops a bad change from reaching `main`.** The branch accepts only pull requests, and the
  three checks must pass. Today it doesn't require another person's approval.
- **What a release is.** A merge to `main`. Vercel and Render do the rest. There is no button to press.
- **How to undo one.** Revert the pull request on GitHub, and the old code goes out the same way. A
  migration needs more care: the database has already changed.
- **The cost.** Everything is on free plans. The price is the slow first visit and small limits.
- **The documents you own:** the README, the AI log, this guide, and the AT3 deck.

### Before the final

- [ ] The live site works for all three roles, checked the same day.
- [ ] The README's steps work on a computer that has never had the project.
- [ ] Each member added their own rows to [ai-log.md](ai-log.md), and its counts are fresh.
- [ ] The three posts and the 60–90 second video are published, with made-up student data only.
- [ ] Every issue from the other team's testing is closed, or has a reason to stay open.
- [ ] A copy of the live database exists and restoring it was tried once
      ([BACKUP_PLAN.md](../BACKUP_PLAN.md)).

### Questions

<details>
<summary><b>"Show me one feature from idea to live."</b></summary>

- Pick one you know. Open its board task, its pull request, its checks, then the live screen
</details>

<details>
<summary><b>"Who reviewed your team's code?"</b></summary>

- Answer with what really happened. The automatic checks ran on every pull request; a person's review
  is a separate thing and shows on the pull request
</details>

<details>
<summary><b>"The site is down during your demo. What now?"</b></summary>

- Check whether it is only starting: wait a minute
- Then run the same demo locally with the script in [1.6](#16-demo-script). Have it ready
</details>

<details>
<summary><b>"Whose data is on the live site?"</b></summary>

- The demo accounts and made-up classes, plus anyone who registered
- What we keep about a person, and why, is in `spec/data-model.md`
</details>

## 3.3 Lead Backend Developer

You defend **the API in production**.

### What to know

**What happens each time the API starts** ([start.sh](../../backend/docker/start.sh))

1. Checks that the secret it shares with Vercel is set. If not, it stops, and Render keeps the old version.
2. `php artisan optimize` stores the settings and routes ready to use.
3. `php artisan migrate --force` applies new migrations.
4. Adds the first data if the database has no accounts, then the demo class.
5. Deletes old records and old password links.
6. Sends the weekly emails that are due, in the background, so the start doesn't wait for them. The free
   plan has no scheduled jobs, so this runs when the server wakes up.
7. Starts Apache.

**Settings that matter** ([render.yaml](../../render.yaml))

| Setting | Why |
| --- | --- |
| `APP_DEBUG=false` | An error page would show code and settings to anyone |
| `sync: false` | The value is typed in Render's settings and never in Git |
| `autoDeployTrigger: checksPass` | A commit that fails its checks isn't deployed |
| `healthCheckPath: /up` | Render sends visitors to a new version only once it answers |

**Only our own site can reach the API.** Render's address is public, so Vercel adds a secret header
and [OnlyThroughVercel.php](../../backend/app/Http/Middleware/OnlyThroughVercel.php) refuses requests
without it.

**TiDB Cloud** speaks MySQL's language, so Laravel uses the same driver and the same migrations.

### Questions

<details>
<summary><b>"Why Docker?"</b></summary>

- The image has the exact PHP version, extensions and Apache settings, so it runs the same anywhere
- [Dockerfile](../../backend/Dockerfile) is the list of steps that builds it
</details>

<details>
<summary><b>"A migration fails in production. What happens?"</b></summary>

- `set -e` stops the script, so Apache never starts and the health check fails
- Render keeps the old version running. But a migration that got halfway may have changed a table,
  so check the database before trying again
</details>

<details>
<summary><b>"Where is the database password?"</b></summary>

- In Render's settings, read through `config/database.php`
- Never in the repository. `render.yaml` lists the name without the value
</details>

<details>
<summary><b>"How do you read an error on the live site, with debug off?"</b></summary>

- The visitor sees only "Server Error". The full error is in Render's log
</details>

<details>
<summary><b>"Two professors save the same score at once. Who wins?"</b></summary>

- The first. The second gets a 409 with the newer score, and nothing of theirs is saved
- The same goes for a task or an attendance mark that changed in another tab
- Each score is sent with the time it last changed, and the class is locked while the two are compared
  ([ClassRecordController.php](../../backend/app/Http/Controllers/Professor/ClassRecordController.php),
  [OfficialScores.php](../../backend/app/Support/OfficialScores.php) `isStale`)
</details>

<details>
<summary><b>"How long does it take to save a whole class?"</b></summary>

- First scores are written up to 500 at a time with `upsert`, not one query each
  ([OfficialScores.php](../../backend/app/Support/OfficialScores.php) `writeAll`)
- [LOAD_PERFORMANCE.md](../LOAD_PERFORMANCE.md) §8 has how it was measured and the times
- A changed score still goes one at a time, because each one adds a row to the history
</details>

## 3.4 Lead Frontend Developer

You defend **the app in production** and its polish.

### What to know

- **What the build makes.** `npm run build` turns the source into a few small files in `dist/`. There
  is no Node server: Vercel only hands out files.
- **Each page is its own file,** loaded when needed. A check in CI fails if the first load grows past
  its limit ([LOAD_PERFORMANCE.md](../LOAD_PERFORMANCE.md)).
- **[vercel.json](../../frontend/vercel.json)** does four jobs:
  1. deploys only `main`
  2. sends `/api` and `/sanctum` to Render, and tells Vercel not to keep copies of the answers
  3. sends every other address to `index.html`, so a reload on `/student/subject` works
  4. adds the security headers
- **The Content-Security-Policy header** says scripts may come only from our own site, so an injected
  script from elsewhere doesn't run.
- **HTTPS** comes from Vercel, with the certificate renewed by itself.

### Questions

<details>
<summary><b>"Reloading /student/dashboard on a static host should be a 404. Why isn't it?"</b></summary>

- That address isn't a file. The rewrite answers with `index.html`, and React Router reads the
  address and shows the page
</details>

<details>
<summary><b>"What is different between npm run dev and the live site?"</b></summary>

- `dev` serves the source and reloads as you type. The build is packed and made small
- The proxy is Vite's in one and Vercel's rewrite in the other
</details>

<details>
<summary><b>"Can I read your API's address or keys in the browser?"</b></summary>

- Everything in the build is public, so there are no secrets in it
- The app calls `/api` on its own address. The shared secret is added by Vercel, after the browser
</details>

<details>
<summary><b>"What happens to someone using the app while you deploy?"</b></summary>

- They keep the version they opened. If a page's file is gone, the app says so and offers to reload
- An old page and a new API must still understand each other for a while
</details>

## 3.5 Lead Test Developer

You defend **the automatic safety net** and the final checks.

### What to know

**What runs on every pull request** ([ci.yml](../../.github/workflows/ci.yml))

| Job | Runs | Stops |
| --- | --- | --- |
| Front end | audit, lint, format, build, size limit, Vitest | A broken build, or a known hole in a package |
| Back end | audit, Pint, Pest | A broken endpoint or access rule |
| End to end | Playwright against the API on a fresh database | Parts that work alone but not together |

- On 2027-01-02, CI ran 1,985 Pest tests, 2,791 Vitest tests and 58 Playwright tests.
- **Playwright waits for things, not for time.** `expect(...).toBeVisible()` keeps looking until it
  appears or the time is up. Fixed waits make tests that fail at random.
- **Tests find things as a user does:** by label and by role, such as `getByLabel("Subject code")`. That
  also proves the label is there.
- **Each test makes its own accounts,** so one can't spoil another.
- **People test on a second copy of the app,** with its own front end, API and database, so nothing they do
  touches a real account. A panel in the header gives each tester the next task ([qa.md](features/qa.md)).

**The smoke test: five minutes on the live site after a release**

- [ ] The sign-in page opens.
- [ ] A student signs in, adds a subject, saves a score, reloads, and it is still there.
- [ ] A professor opens a class record.
- [ ] A parent sees a linked student's official grades.
- [ ] The student removes the subject.

**Regression** means something that worked has stopped. After each fix, run the whole set and not
only the new test. The full list by hand is [BEHAVIOUR_CHECKLIST.md](../BEHAVIOUR_CHECKLIST.md).

### Questions

<details>
<summary><b>"Show me a check that stopped a bad change."</b></summary>

- On GitHub, open Actions and find a red run on a pull request. Say what failed and what fixed it
</details>

<details>
<summary><b>"Write me a test for this endpoint."</b></summary>

- Arrange: `Enrolment::factory()->create()`. Act: `actingAs($student)->getJson(...)`. Assert:
  `assertOk()` and the fields
- Then the unhappy one: another student gets `assertNotFound()`. Practise both on paper
</details>

<details>
<summary><b>"A test fails sometimes and passes sometimes. What do you do?"</b></summary>

- Don't just run it again. Look at the trace Playwright kept
- The usual causes: a fixed wait, shared data, a date, or a busy computer. Our Vitest tests freeze the
  date for that reason
- A real case, 2026-12-31: with other test runs going at the same time, five Vitest tests went over
  their 5-second limit. Run alone, all 1,583 passed
</details>

<details>
<summary><b>"Why not test everything with Playwright?"</b></summary>

- It is slow, and when it fails it doesn't say which part broke
- Many small tests, fewer API tests, and a few browser tests for the main journeys
</details>

## 3.6 Demo script

On `https://grade-compute.vercel.app`. Open it a few minutes early so the API is awake.

| # | Do | Show |
| --- | --- | --- |
| 1 | The green checks on the last pull request | CI ran before the merge |
| 2 | The padlock in the address bar | HTTPS |
| 3 | The student steps of [1.6](#16-demo-script) | The same app, now on TiDB Cloud |
| 4 | Steps 2 to 6 of [2.6](#26-demo-script) | Two roles, one record |
| 5 | Sign in as the parent | Official grades only, read-only |
| 6 | Reload `/student/subject` | The rewrite to `index.html` |
| 7 | Delete DEMO201, and remove what the student added | Leave the live site clean |

- **Don't finalize a term on the live site.** A class with a finalized term can't be deleted until the
  term is reopened. Show steps 7 and 8 of [2.6](#26-demo-script) on your own computer.
- **This script has not been run on the live site.** Practise it there once before the day.

## 3.7 Still missing

| Role | Missing | Say this if asked |
| --- | --- | --- |
| PM | A required review on each pull request (Week 14) | The three checks are required; an approval isn't yet |
| PM, T | Testing by another team (Weeks 15–16, T-JM-109) | Not done yet, or give the real results |
| PM | The posts, the video and the AT3 deck (Weeks 15–17, T-JM-111 and T-JM-110) | Not made yet |
| PM | The README and AI log for the final (Weeks 16–17, T-JM-110 and T-JM-108) | Both exist; they are updated once more at the end |
| T | The smoke test recorded on the live site (Weeks 15–16, T-JM-109) | The steps are in 3.5 |
| BE | Alerts when the live API fails | Errors are logged; nobody is told |
| PM | Our own copy of the live database, and trying to restore it | The plan is written ([BACKUP_PLAN.md](../BACKUP_PLAN.md)). Until then there is only TiDB's own copy, kept for one day |

"Still missing" is true for the commit at the top of this page. When something is finished, take its
row out and add what it does to that role's section.
