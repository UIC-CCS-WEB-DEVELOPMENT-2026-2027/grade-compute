# Codebase defense: prelim, midterm and final, by role

- Last checked against: `d0605587`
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

Each section has the same parts. The links at its top jump to them, and **↑ Back** brings you back.

1. **What to know:** read it with the files open beside it. Find each function by its name.
2. **Walkthroughs:** real code from our files, explained line by line. Cover the explanation, explain
   the code yourself, then compare. `…` means that lines are left out.
3. **Change this line:** say what would break before you open the answer. We made each change on a
   copy of the code and ran the tests, unless the answer says not to try it.
4. **Questions:** answer out loud before you open them. They are points to know, not lines to memorise.
5. **Your files:** pick a file, and say what it does, what uses it, and what breaks without it.
   "Used by" names at most three of them.
6. Then do the chapters you own, and the term's PDF and slides. The [README](README.md) has both lists.

Each term builds on the one before, and the final asks about everything.

**In the defense**

- Start from the action a user takes, then follow it through the files.
- If something isn't built, say so and say what we'd do. "Still missing" lists it for each term.
- If you don't know, say which file you would open to find out, and open it.

---

# Part 1. Prelim: the app works locally, end to end

Date of the defense: _not set yet_

**Course weeks 1–5, Audit 1.** The defense shows a React app that creates, reads, updates and deletes
real rows in MySQL through our own Laravel API, with no mock JSON left.

**Go to your part:** [1.1 Everyone](#11-everyone) · [1.2 PM](#12-project-manager) ·
[1.3 BE](#13-lead-backend-developer) · [1.4 FE](#14-lead-frontend-developer) ·
[1.5 T](#15-lead-test-developer) · [1.6 Demo](#16-demo-script) · [1.7 Still missing](#17-still-missing)
· [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 1.1 Everyone

**In this section:** [1.1.1 The three tiers](#111-the-three-tiers) ·
[1.1.2 The life of one request](#112-the-life-of-one-request) ·
[1.1.3 The four words of CRUD](#113-the-four-words-of-crud-in-our-app) ·
[1.1.4 How a grade is computed](#114-how-a-grade-is-computed) ·
[1.1.5 Questions](#115-questions-for-everyone)
<br>**Next term:** [2.1 Midterm](#21-everyone) · [3.1 Final](#31-everyone)

### 1.1.1 The three tiers

```mermaid
flowchart LR
    B["React app<br/>npm run dev, port 5173"] -- "/api and /sanctum<br/>through Vite's proxy" --> A["Laravel API<br/>php artisan serve, port 8000"]
    A -- "Eloquent" --> M[("MySQL database<br/>webdev2, on Laragon")]
```

- **The browser never touches the database.** It asks the API, and the API decides.
- **The browser sees one address.** Vite forwards `/api` and `/sanctum` to port 8000
  ([vite.config.js](../../frontend/vite.config.js), `server.proxy`), so the sign-in cookie works.
- **Laravel sends JSON, not pages.** In the slides' MVC terms, React is the View.

[↑ Back to 1.1](#11-everyone)

### 1.1.2 The life of one request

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

The last column opens the walkthrough that explains the file line by line.

| Step | File | What it does | Explained in |
| --- | --- | --- | --- |
| Screen | [useScoreSaver.js](../../frontend/src/features/term-records/hooks/useScoreSaver.js) `saveTaskScore` | Checks the score, shows it, sends it. Puts the old one back if the API refuses | [1.4.3](#143-walkthrough-2-a-typed-score-is-saved) |
| Service | [enrolments.js](../../frontend/src/services/enrolments.js) `saveScore` | The one place that knows this address | [1.2.3](#123-walkthrough-2-one-call-to-the-api) |
| Axios | [api.js](../../frontend/src/services/api.js) | Adds the cookie and the CSRF token | [1.2.3](#123-walkthrough-2-one-call-to-the-api) |
| Front door | [index.php](../../backend/public/index.php), [app.php](../../backend/bootstrap/app.php) | Starts Laravel, loads the routes and middleware | [backend.md §3](backend.md#3-trace-one-request-through-the-api) |
| Route | [api.php](../../backend/routes/api.php) | Matches `PUT /enrolments/{enrolment}/scores/{task}` | [1.2.2](#122-walkthrough-1-the-students-addresses) |
| Form Request | [UpdateScoreRequest.php](../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php) | `authorize()`: is it theirs. `rules()`: is it valid | [1.3.2](#132-walkthrough-1-the-api-saves-a-score) |
| Controller | [ScoreController.php](../../backend/app/Http/Controllers/ScoreController.php) `update` | Refuses if there is an official score, then saves | [1.3.2](#132-walkthrough-1-the-api-saves-a-score) |
| Model | [Score.php](../../backend/app/Models/Score.php) | Turns `save()` into SQL | [1.3.4](#134-walkthrough-3-from-a-table-to-a-new-row) |
| Resource | [EnrolmentResource.php](../../backend/app/Http/Resources/EnrolmentResource.php) `task` | Shapes the JSON answer | [backend.md §3](backend.md#3-trace-one-request-through-the-api) |
| The new grade | [grades.js](../../frontend/src/lib/grades.js) `calculateTermGrade` | Works out the grade again | [1.4.5](#145-walkthrough-4-the-grade) |
| The proof | [ScoresTest.php](../../backend/tests/Feature/Api/ScoresTest.php) | Sends this request and checks the row | [1.5.2](#152-walkthrough-1-a-pest-test) |

[↑ Back to 1.1](#11-everyone)

### 1.1.3 The four words of CRUD, in our app

| | A user does | Request | Answer | Screen | Controller |
| --- | --- | --- | --- | --- | --- |
| **Create** | Adds a subject | `POST /api/enrolments` | 201 | [AddSubjectForm.jsx](../../frontend/src/features/subjects/components/AddSubjectForm.jsx) | [EnrolmentController](../../backend/app/Http/Controllers/EnrolmentController.php) `store` |
| **Read** | Opens My Subjects | `GET /api/enrolments` | 200 | [SubjectMenu.jsx](../../frontend/src/pages/student/SubjectMenu.jsx) | the same, `index` |
| **Update** | Changes a score | `PUT /api/enrolments/{id}/scores/{task}` | 200 | [useScoreSaver.js](../../frontend/src/features/term-records/hooks/useScoreSaver.js) | [ScoreController](../../backend/app/Http/Controllers/ScoreController.php) `update` |
| **Delete** | Removes a subject | `DELETE /api/enrolments/{id}` | 204, no body | [RemoveSubjectDialog.jsx](../../frontend/src/features/subjects/components/RemoveSubjectDialog.jsx) | EnrolmentController `destroy` |

Grade rules do all four as well: [useRuleEditor.js](../../frontend/src/features/grade-rules/hooks/useRuleEditor.js) in
React, [RuleController](../../backend/app/Http/Controllers/RuleController.php) in Laravel.

**Create, line by line:** the form in [1.4.2](#142-walkthrough-1-the-add-subject-form), the rows in
[1.3.4](#134-walkthrough-3-from-a-table-to-a-new-row), the test in
[1.2.4](#124-walkthrough-3-a-test-read-aloud).

[↑ Back to 1.1](#11-everyone)

### 1.1.4 How a grade is computed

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
- The code, line by line: [1.4.5](#145-walkthrough-4-the-grade). More in
  [grade-maths.md](features/grade-maths.md).

[↑ Back to 1.1](#11-everyone)

### 1.1.5 Questions for everyone

<details>
<summary><b>"What happens between pressing Enter and the new grade showing?"</b></summary>

- Follow the table in 1.1.2 from top to bottom. Name the file at each step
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

<details>
<summary><b>"The API is stopped. What does the user see?"</b></summary>

- After 5 seconds: a note that the server is starting
- Then, on a page that can't load: what didn't load, and a "Try again" button
- A score typed meanwhile stays in its box, with its own "Try again". It isn't lost
</details>

<details>
<summary><b>"Which status codes does your API use, and for what?"</b></summary>

- **200** read or changed, **201** created, **204** deleted, nothing to send back
- **401** not signed in, **403** signed in but not allowed, **404** not there, or not yours to know about
- **409** someone else changed it first, **422** the input is wrong, **429** too many tries
</details>

<details>
<summary><b>"What is stored in the browser?"</b></summary>

- Display choices only, such as a minimised sidebar, and recent answers of the API in this tab so a
  reload is quick
- The records are in MySQL. Clear the browser's storage and sign in again: everything is still there
</details>

[↑ Back to 1.1](#11-everyone) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 1.2 Project Manager

You defend the **whole**: what the app is for, how its parts fit, and how the team's work reaches
`main`. You don't need every line, but you need the trace in 1.1 without notes, and you must be able
to read one piece of each Lead's code aloud.

**In this section:** [1.2.1 What to know](#121-what-to-know) ·
Walkthroughs: [1.2.2 the addresses](#122-walkthrough-1-the-students-addresses),
[1.2.3 one call](#123-walkthrough-2-one-call-to-the-api),
[1.2.4 a test](#124-walkthrough-3-a-test-read-aloud) ·
[1.2.5 Change this line](#125-change-this-line) · [1.2.6 Questions](#126-questions) ·
[1.2.7 Your checklists](#127-your-checklists) · [1.2.8 Your files](#128-your-files)
<br>**Next term:** [2.2 Midterm](#22-project-manager) · [3.2 Final](#32-project-manager)

### 1.2.1 What to know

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

[↑ Back to 1.2](#12-project-manager)

### 1.2.2 Walkthrough 1: the student's addresses

*From the Backend Lead's code.* [api.php](../../backend/routes/api.php) is the list of everything our API
can do. This is the part only a student may use:

<!-- excerpt: backend/routes/api.php -->
```php
Route::middleware(['auth:sanctum', EnsureSameAccount::class, 'account'])->group(function () {
    // …
    Route::middleware('role:student')->group(function () {
        Route::get('/enrolments', [EnrolmentController::class, 'index']);
        Route::post('/enrolments', [EnrolmentController::class, 'store']);
        // …
        Route::delete('/enrolments/{enrolment}', [EnrolmentController::class, 'destroy'])->whereNumber('enrolment');
        // …
        Route::put('/enrolments/{enrolment}/scores/{task}', [ScoreController::class, 'update'])->whereNumber(['enrolment', 'task']);
```

1. **`Route::middleware([...])->group(...)`** puts the same checks in front of every address inside it.
   `auth:sanctum` is "are you signed in?". If not, the answer is 401 and nothing below runs.
2. **`'role:student'`** is a second group inside the first: "are you a student?". A professor gets 403.
3. **`Route::get('/enrolments', ...)`** reads as "when someone asks to *read* `/api/enrolments`, run
   `index` in `EnrolmentController`". `/api` is added to every address in this file.
4. **`Route::post` on the same address** creates instead. The address says *what*; the verb says *what to
   do with it*.
5. **`{enrolment}`** is a blank: `/enrolments/3` fills it with 3. Laravel finds enrolment 3 in the
   database and hands the record to the controller. If there is none, the answer is 404.
6. **`->whereNumber('enrolment')`** only matches digits, so `/enrolments/abc` is a 404 and never
   reaches the database.

**Say it in one breath:** "Every address is one line here. The group above it says who may use it, and
the line says which controller answers."

[↑ Back to 1.2](#12-project-manager) · Deeper: [1.3.2](#132-walkthrough-1-the-api-saves-a-score)

### 1.2.3 Walkthrough 2: one call to the API

*From the Frontend Lead's code.* A screen never writes an address. It calls a function in
[services/](../../frontend/src/services/), such as `saveScore` in
[enrolments.js](../../frontend/src/services/enrolments.js):

<!-- excerpt: frontend/src/services/enrolments.js -->
```js
export async function saveScore(enrolmentId, taskId, text) {
    const response = await api.put(`/enrolments/${enrolmentId}/scores/${taskId}`, {
        studentReportedScore: text,
    });
    notifyDataChanged(records(enrolmentId));
    return response.data.data;
}
```

1. **`api.put(address, body)`** sends the request. The two ids go in the address; the score goes in the
   body, as JSON.
2. **`await`** waits here for the answer. The page doesn't freeze: the browser does other work meanwhile.
   If the API refuses, `await` throws, and the lines below don't run.
3. **`notifyDataChanged(...)`** tells every open screen that this subject changed, so they read it again.
4. **`response.data.data`** is the task. The first `data` is Axios's word for the body; the second is
   ours, because every answer of our API is `{ "data": … }`.

`api` is the one Axios instance, made in [api.js](../../frontend/src/services/api.js):

<!-- excerpt: frontend/src/services/api.js -->
```js
export const api = axios.create({
    baseURL: "/api",
    withCredentials: true,
    withXSRFToken: true,
    headers: { Accept: "application/json" },
});
```

5. **`baseURL`** is put in front of every address, so `/enrolments` becomes `/api/enrolments`.
6. **`withCredentials`** sends the sign-in cookie. **`withXSRFToken`** sends a second token that another
   site can't read, which proves the request came from our own page.

**Say it in one breath:** "The screen calls `saveScore`. It knows the address, Axios adds the cookie and
the token, and when the answer comes, every screen that shows that subject reads it again."

[↑ Back to 1.2](#12-project-manager) · Deeper: [1.4.3](#143-walkthrough-2-a-typed-score-is-saved)

### 1.2.4 Walkthrough 3: a test, read aloud

*From the Test Lead's code.* [EnrolmentTest.php](../../backend/tests/Feature/Api/EnrolmentTest.php) checks
Add subject. Tests read almost like sentences:

<!-- excerpt: backend/tests/Feature/Api/EnrolmentTest.php -->
```php
it('makes a class this semester and its enrolment, and asks nobody to verify it', function () {
    $this->actingAs($this->student)->postJson('/api/enrolments', newSubject())
        ->assertCreated()
        ->assertJsonPath('data.class.subjectCode', 'IT102')
        // …
        ->assertJsonPath('data.class.isProfessorsClass', false)
        // …
        ->assertJsonPath('data.grades.prelim', []);

    $class = SchoolClass::sole();
    expect($class->created_by)->toBe($this->student->id)
        ->and($class->professor_id)->toBeNull()
        ->and(Subject::sole()->created_by)->toBe($this->student->id);
});
```

1. **`it('makes a class …', ...)`** is the promise, in words. When it fails, this sentence is what we see.
2. **`actingAs($this->student)`** signs in a made-up student. No password is typed.
3. **`postJson('/api/enrolments', newSubject())`** sends the request the form would send. `newSubject()` is
   a helper in this file with the five fields filled in.
4. **`assertCreated()`** checks that the answer is 201. The next lines look inside the JSON. The helper
   typed `' it102 '`, and the answer must be `'IT102'`: trimmed and in capitals.
5. **`SchoolClass::sole()`** then goes past the answer and looks in the database: exactly one class was
   made, by this student, with no professor.

**Say it in one breath:** "It signs in a student, sends what the form sends, checks the answer, then
checks that the row is really there."

[↑ Back to 1.2](#12-project-manager) · Deeper: [1.5.2](#152-walkthrough-1-a-pest-test)

### 1.2.5 Change this line

A panel may point at a line and ask what happens without it. These were tried: the line was changed, the
tests were run, and the line was put back.

<details>
<summary><b>In api.php, take <code>role:student</code> off the student group. What happens?</b></summary>

- A professor or parent who asks for `/api/enrolments` no longer gets 403
- Seven tests fail. One is "is for students only"
- They still couldn't open someone's subject by its number: the policy checks each record as well
  ([1.3.2](#132-walkthrough-1-the-api-saves-a-score))
</details>

<details>
<summary><b>In enrolments.js, remove <code>notifyDataChanged()</code> from <code>addSubject</code>. What happens?</b></summary>

- The subject is saved, but the list on the page doesn't show it
- No unit or component test notices. The browser test does: it waits for the new subject's link, and
  after 10 seconds it fails
- It is a good answer to "why do you need three kinds of test?"
</details>

<details>
<summary><b>In EnrolmentController, remove <code>setStatusCode(201)</code>. What happens?</b></summary>

- Nothing. Laravel already answers 201 when a Resource holds a model that was just created
- The line only says it where people look for it. It is fine to answer "nothing breaks, and here is why"
</details>

[↑ Back to 1.2](#12-project-manager)

### 1.2.6 Questions

<details>
<summary><b>"Explain your system in one minute."</b></summary>

- The problem, then the three tiers, then one action through them (1.1)
- Finish with who uses it: student, professor, parent
</details>

<details>
<summary><b>"Who is it for, and how do they track grades without it?"</b></summary>

- A student with several subjects, each with its own syllabus and its own weights
- Without it: a calculator, a spreadsheet, or asking the professor. None of them says "you need 81 on
  the final exam"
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

<details>
<summary><b>"What is in scope, and what did you leave out?"</b></summary>

- In: one school, three roles, every school level, grades from rules, a class record, and a read-only
  view for parents
- Approved for later: chat, tickets, and SMS notifications. Out for now: several schools in one app
- `SPEC.md` §2 has both lists, with the date of each decision. Leaving something out is a decision, not
  a gap
</details>

<details>
<summary><b>"Why does the front end do the grade maths, and not the API?"</b></summary>

- The student sees the grade change as soon as they save a score, and the sandbox tries many numbers
  without asking the server each time
- The API keeps the scores and the rule, and checks both. The professor sees grades worked out from the
  same rows by the same code ([grades.js](../../frontend/src/lib/grades.js))
</details>

<details>
<summary><b>"What was the biggest change of plan?"</b></summary>

- The data. The first version kept everything in the browser's storage. Each browser had its own data,
  and a user could open it and edit a grade
- So the records moved to Laravel and MySQL, and React kept the screens
</details>

<details>
<summary><b>"How much did AI write, and how do you know it's right?"</b></summary>

- Say the truth: most of it was written with Claude Code. [ai-log.md](ai-log.md) has the counts
- What we trust is checked: the tests, three automatic checks on every pull request, and reading it
- Each of us explains our part line by line. That is what this guide is for
</details>

<details>
<summary><b>"Show me the last thing your team merged."</b></summary>

- Open the repository's Pull requests, then Closed. Pick one and show three things: the task it names,
  the files it changed, and the green checks
- Know one pull request of each Lead well enough to tell its story
</details>

<details>
<summary><b>"What would you do with two more weeks?"</b></summary>

- Start from "Still missing" ([1.7](#17-still-missing)). Name one item and why it comes first
- Then one thing users asked for. Don't invent features on the spot
</details>

<details>
<summary><b>"One of your Leads is absent. Explain their part."</b></summary>

- BE: [1.2.2](#122-walkthrough-1-the-students-addresses). FE: [1.2.3](#123-walkthrough-2-one-call-to-the-api).
  T: [1.2.4](#124-walkthrough-3-a-test-read-aloud)
- Stop at what you know, and say which file you would open next
</details>

[↑ Back to 1.2](#12-project-manager)

### 1.2.7 Your checklists

**Every week**

- [ ] Every card is in the right column: Backlog, In Progress, Peer Review or Done.
- [ ] A merged card that has no signature yet is in **Peer Review**, not Done.
- [ ] Each Lead showed what they finished to a reviewer, who signed, dated and wrote what they saw.
- [ ] The date on the sheet is the day of the demo. Never write an earlier one.

**One or two weeks before a defense**

- [ ] The guide, the PDF and the slides are fresh: run `/defense-update defense <prelim|midterm|final>`.
- [ ] Everyone has answered their role's questions and their chapters' self-checks out loud.
- [ ] Everyone has explained one walkthrough to someone else, with the file open and the guide closed.
- [ ] Everyone has done the demo script once on a fresh database.
- [ ] Each row of "Still missing" is finished, or someone has practised what to say about it.

**The day before a demo**

- [ ] Run the demo script once on a fresh database, on the computer you will use.
- [ ] Each Lead can answer their own questions without notes.
- [ ] You know what is missing and what you will say about it.

**Before an audit (Weeks 5, 11 and 16)**

- [ ] The one printed sheet has every signature for the term, with specific remarks.
- [ ] The board and the sheet agree.

[↑ Back to 1.2](#12-project-manager)

### 1.2.8 Your files

Nobody imports these, but the team works from them. Know where each one is and open it quickly.

<details>
<summary>The PM's files for the prelim</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [SPEC.md](../../SPEC.md) | What the app must do, the decisions and their dates. With [spec/](../../spec/), it wins over the code | Every task | Nobody can say what "right" is |
| [README.md](../../README.md) | How to set up and run the project | A new member, a reviewer | Nobody can start it |
| [AGENTS.md](../../AGENTS.md) | The rules for working in this repository, for people and AI tools | Every AI tool we use | Each tool works its own way |
| [TEAM_WORKFLOW.md](../../docs/TEAM_WORKFLOW.md) | How a task goes from the board to `main` | The team | Two people do the same task |
| [DEVELOPER_GUIDE.md](../../docs/DEVELOPER_GUIDE.md) | The commands, the branches, and what to do when something fails | The team | Each problem is solved again |
| [project_details.md](../../docs/project_details.md) | Our first description of the project, from November, kept for the record | Nothing; `SPEC.md` replaced it | We couldn't show where we started |
| [CHANGELOG.md](../../CHANGELOG.md) | What changed in each version | Anyone who asks "what's new?" | Only Git knows |
| [ci.yml](../../.github/workflows/ci.yml) | The automatic checks on every pull request | GitHub | Broken code reaches `main` |
| [README.md](../../docs/defense/README.md) | This guide's front page: what to study, who owns which chapter | The team | Everyone studies everything |

</details>

Deeper: [architecture.md](architecture.md), [ai-log.md](ai-log.md).

[↑ Back to 1.2](#12-project-manager) · [Next term: 2.2](#22-project-manager) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 1.3 Lead Backend Developer

You defend the **database and the API**: the tables, the models and the endpoints.

**In this section:** [1.3.1 What to know](#131-what-to-know) ·
Walkthroughs: [1.3.2 saving a score](#132-walkthrough-1-the-api-saves-a-score),
[1.3.3 a model](#133-walkthrough-2-the-enrolment-model),
[1.3.4 a table and a new row](#134-walkthrough-3-from-a-table-to-a-new-row) ·
[1.3.5 Change this line](#135-change-this-line) · [1.3.6 Questions](#136-questions) ·
[1.3.7 Your files](#137-your-files)
<br>**Next term:** [2.3 Midterm](#23-lead-backend-developer) · [3.3 Final](#33-lead-backend-developer)
<br>**Your chapters:** [database.md](database.md), [backend.md](backend.md)

### 1.3.1 What to know

**The parts of Laravel, in our project**

| Part | Ours |
| --- | --- |
| Artisan | `php artisan migrate:fresh --seed`, `route:list`, `db:show`, `tinker` |
| `.env` and `config/` | `.env` holds this computer's settings and is never committed; `.env.example` lists the names |
| Routes | [api.php](../../backend/routes/api.php), 109 routes. `php artisan route:list` shows them |
| Controllers | [Http/Controllers/](../../backend/app/Http/Controllers/). Kept short: one action, one job |
| Models | [Models/](../../backend/app/Models/), 27 of them |
| Start-up and logs | [app.php](../../backend/bootstrap/app.php), [AppServiceProvider.php](../../backend/app/Providers/AppServiceProvider.php), `storage/logs/laravel.log` |
| Migrations, seeders, factories | [database/](../../backend/database/): 54 migrations, 18 factories. All of them in [database.md](database.md) |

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
- **`scores` keeps both numbers apart:** `official_score` and `student_reported_score`.
- **Unique keys stop duplicates in the database itself:** one enrolment per student and class, one
  score per task and enrolment.
- **Foreign keys decide what a delete does.** Deleting an enrolment deletes its scores
  (`cascadeOnDelete`).

**Eloquent**

- **One-to-many:** `SchoolClass::enrolments()` is `hasMany`, `Enrolment::schoolClass()` is `belongsTo`.
- **Many-to-many:** `SchoolClass::students()` is `belongsToMany` through `enrolments`; parents and
  students go through `parent_links` ([User.php](../../backend/app/Models/User.php)).
- **Eager loading, scopes and `$fillable`** are explained on a real model in
  [1.3.3](#133-walkthrough-2-the-enrolment-model).
- **One model has nothing in `$fillable` on purpose:**
  [ClassTermGrade.php](../../backend/app/Models/ClassTermGrade.php), because only
  [GradeStatus.php](../../backend/app/Support/GradeStatus.php) may write it.

[↑ Back to 1.3](#13-lead-backend-developer)

### 1.3.2 Walkthrough 1: the API saves a score

The request is `PUT /api/enrolments/3/scores/5` with `{"studentReportedScore": "25"}`. By the time it gets
here, the route and the middleware have let it in ([1.2.2](#122-walkthrough-1-the-students-addresses)).

**First, the Form Request:** [UpdateScoreRequest.php](../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php).
Laravel runs it before the controller. If it refuses, the controller never runs.

<!-- excerpt: backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php -->
```php
public function authorize(): bool
{
    Gate::authorize('update', $this->route('enrolment'));
    // …
    abort_unless(
        $this->route('enrolment')->taskQuery()->whereKey($this->route('task')->id)->exists(),
        404,
    );
    StudentEdits::ensureOpen($this->route('enrolment'), $this->route('task')->term);

    return true;
}
// …
public function rules(): array
{
    $maxScore = (int) $this->route('task')->max_score;

    return [
        'studentReportedScore' => [
            'present',
            'nullable',
            function (string $attribute, mixed $value, Closure $fail) use ($maxScore) {
                if (! is_string($value) || ! ScoreText::isValid($value, $maxScore)) {
                    $fail(ScoreText::message($maxScore));
                }
            },
        ],
    ];
}
```

1. **`$this->route('enrolment')`** is not the number 3. It is the `Enrolment` record: Laravel looked it up
   from the address. This is called route model binding.
2. **`Gate::authorize('update', …)`** asks `update` in
   [EnrolmentPolicy.php](../../backend/app/Policies/EnrolmentPolicy.php): is this the student's own? If
   not, the policy answers 404, not 403, so nobody learns that enrolment 3 exists.
3. **`taskQuery()->whereKey(…)->exists()`** asks the database: is task 5 one of *this* enrolment's tasks?
   Without it, a student could send their own enrolment with another class's task.
4. **`StudentEdits::ensureOpen(…)`** answers 403 when the term is finalized or the semester has ended.
5. **`return true`** is reached only when nothing above refused.
6. **`'present'`** means the field must be in the request. **`'nullable'`** lets it be empty, because
   clearing a score is allowed.
7. **The function** is our own rule: text, digits only, from 0 to this task's maximum. `$fail(…)` gives the
   message. Laravel sends it back as a 422, under the field's name.

**Then the controller:** [ScoreController.php](../../backend/app/Http/Controllers/ScoreController.php).

<!-- excerpt: backend/app/Http/Controllers/ScoreController.php -->
```php
public function update(UpdateScoreRequest $request, Enrolment $enrolment, Task $task): JsonResponse
{
    return StudentEdits::whileOpen($enrolment, function () use ($request, $enrolment, $task) {
        // …
        $task = Task::whereKey($task->id)->firstOrFail();
        $score = Score::firstOrNew(['task_id' => $task->id, 'enrolment_id' => $enrolment->id]);
        if ($score->official_score !== null) {
            throw ValidationException::withMessages(['studentReportedScore' => self::HAS_OFFICIAL]);
        }
        $text = (string) $request->validated('studentReportedScore');
        // …
        $cleared = $text === '';
        $score->fill([
            'student_reported_score' => $cleared ? null : (int) $text,
            'student_scored_at' => $cleared ? null : ($score->student_scored_at ?? now()),
        ])->save();

        return response()->json(['data' => EnrolmentResource::task($task, $score)]);
    }, $task->term);
}
```

8. **`UpdateScoreRequest $request`** in the brackets is what makes Laravel run the Form Request first.
9. **`StudentEdits::whileOpen(…)`** opens a transaction and locks the class's row, then runs the function.
   If the professor finalizes the term at the same moment, one of them waits for the other.
10. **`Task::whereKey(…)->firstOrFail()`** reads the task again, now that it is locked in. The professor may
    have lowered the maximum a second ago. The `…` after it is that second check.
11. **`Score::firstOrNew([...])`** finds the row for this task and this enrolment, or makes one in memory.
    Nothing is in the database yet.
12. **`official_score !== null`** is the lock. It compares with `null` and not with 0, because 0 is a real
    score.
13. **`$request->validated(…)`** reads only what the rules checked. If someone adds `official_score` to the
    request, nothing ever reads it.
14. **`?? now()`** keeps the first time if there is one. Changing 20 to 25 tomorrow doesn't change when the
    task was first scored, and the history chart needs that.
15. **`save()`** sends an `INSERT` for a new row, or an `UPDATE` for an old one.
16. **`EnrolmentResource::task(…)`** picks the fields and names them for JavaScript. The answer is 200.

**Say it in one breath:** "The Form Request asks whose it is and whether it's valid. The controller locks
the class, refuses if there is an official score, fills the student's two columns, and sends the task back."

Library facts here: [Form Requests](https://laravel.com/docs/13.x/validation#form-request-validation),
[`firstOrNew`](https://laravel.com/docs/13.x/eloquent#retrieving-or-creating-models).

[↑ Back to 1.3](#13-lead-backend-developer) · [↑ The whole trace](#112-the-life-of-one-request) ·
Drills on this code: [1.3.5](#135-change-this-line)

### 1.3.3 Walkthrough 2: the Enrolment model

[Enrolment.php](../../backend/app/Models/Enrolment.php) is the centre of the database: one student in one
class. It shows every Eloquent idea the prelim asks about.

<!-- excerpt: backend/app/Models/Enrolment.php -->
```php
protected $fillable = [
    'school_class_id',
    'student_id',
    'desired_final_grade',
    'course_goal',
];
// …
protected static function booted(): void
{
    static::addGlobalScope(self::CURRENT, fn (Builder $query) => $query->whereNull('enrolments.ended_at'));
}
// …
public function scopeWithEnded(Builder $query): void
{
    $query->withoutGlobalScope(self::CURRENT);
}
// …
public function schoolClass(): BelongsTo
{
    return $this->belongsTo(SchoolClass::class);
}
// …
public function scores(): HasMany
{
    return $this->hasMany(Score::class);
}
```

1. **`$fillable`** lists the columns that `create([...])` and `fill([...])` may set. `ended_at` isn't there,
   so no request can end an enrolment by adding a field.
2. **`addGlobalScope(…)`** adds `WHERE ended_at IS NULL` to every query on this model. A student who left a
   class disappears from every list, and nobody has to remember the condition.
3. **`scopeWithEnded`** takes that condition off again. In code it is written `Enrolment::withEnded()`:
   Laravel drops the word `scope`. It is used when a student joins again and their records come back.
4. **`belongsTo`** is the "one" side: this table has the column `school_class_id`.
5. **`hasMany`** is the "many" side: the `scores` table has the column `enrolment_id`.

The next part decides which tasks a student has, and loads a whole record at once:

<!-- excerpt: backend/app/Models/Enrolment.php -->
```php
public function taskQuery(): Builder
{
    return Task::query()
        ->where('school_class_id', $this->school_class_id)
        ->where(fn ($query) => $query->whereNull('enrolment_id')->orWhere('enrolment_id', $this->id));
}
// …
public static function recordRelations(): array
{
    return [
        'schoolClass.subject',
        // …
        'schoolClass.tasks' => fn ($tasks) => $tasks->whereNull('enrolment_id'),
        'customTasks',
        'scores',
        'termPlans',
    ];
}
// …
public function scopeWithRecord(Builder $query): void
{
    $query->with(self::recordRelations());
}
```

6. **`whereNull('enrolment_id')`** is a class task: the professor made it, and everyone has it. A task with
   an `enrolment_id` is a custom task, and belongs to that one student.
7. **The function inside `where(…)`** puts brackets in the SQL: `class = 7 AND (enrolment IS NULL OR enrolment = 3)`.
   Without the brackets, the `OR` would split the whole condition in two, and a task of another student
   could pass the check in walkthrough 1.
8. **`with([...])`** is eager loading. Laravel gets all the tasks in one query and all the scores in one
   query, however many subjects there are. Without it, each subject would ask again: the N+1 problem.
9. **`'schoolClass.subject'`**, with a dot, means "the class, and that class's subject".

**Say it in one breath:** "The model says which columns can be filled, hides the enrolments that ended, and
names its relations. `withRecord()` loads a whole record in a fixed number of queries."

Library facts here: [global scopes](https://laravel.com/docs/13.x/eloquent#global-scopes),
[eager loading](https://laravel.com/docs/13.x/eloquent-relationships#eager-loading).

[↑ Back to 1.3](#13-lead-backend-developer) · All the models: [database.md](database.md)

### 1.3.4 Walkthrough 3: from a table to a new row

**The table.** A migration is PHP that builds a table. This one makes `scores`
([the file](../../backend/database/migrations/2026_11_29_170624_create_scores_table.php)):

<!-- excerpt: backend/database/migrations/2026_11_29_170624_create_scores_table.php -->
```php
Schema::create('scores', function (Blueprint $table) {
    $table->id();
    $table->foreignId('task_id')->constrained()->cascadeOnDelete();
    $table->foreignId('enrolment_id')->constrained()->cascadeOnDelete();
    $table->unsignedInteger('official_score')->nullable();
    $table->timestamp('official_scored_at')->nullable();
    $table->foreignId('official_scored_by')->nullable()->constrained('users')->nullOnDelete();
    $table->unsignedInteger('student_reported_score')->nullable();
    $table->timestamp('student_scored_at')->nullable();
    $table->timestamps();

    $table->unique(['task_id', 'enrolment_id']);
});
```

1. **`foreignId('task_id')->constrained()`** makes a number column and a foreign key. Laravel reads the name:
   `task_id` points to `id` in `tasks`. MySQL then refuses a score for a task that doesn't exist.
2. **`cascadeOnDelete()`** means: when the task is deleted, delete its scores too.
3. **`constrained('users')->nullOnDelete()`** needs the table's name, because there is no table called
   `official_scored_bies`. When the professor's account goes, the score stays and this column becomes empty.
4. **`unsignedInteger(…)->nullable()`** holds 0 or more, or nothing. Empty and 0 are different: empty means
   "not scored yet".
5. **Two score columns, two times.** The professor's number and the student's number never share a place.
6. **`unique([...])`** allows one row per task and enrolment. Two tabs that save at the same moment can't
   make two rows.

**The new row.** When a student adds a subject,
[StudentSubjects.php](../../backend/app/Support/StudentSubjects.php) `add` writes three tables. The
controller's `store` only calls it:

<!-- excerpt: backend/app/Support/StudentSubjects.php -->
```php
return DB::transaction(function () use ($data, $student, $semester) {
    $student->hold();
    if (self::hasCode($student, $data['subjectCode'])) {
        throw ValidationException::withMessages(['subjectCode' => self::ALREADY_HAS_CODE]);
    }
    // …
    $subject = Subject::findOrCreateFor($data['subjectCode'], $data['subjectName'], $student);
    $class = SchoolClass::create([
        'subject_id' => $subject->id,
        'professor_id' => null,
        // …
        'computation_rule_id' => $data['computationRuleId'],
        'status' => 'pending',
    ]);

    return $class->enrolments()->create([
        'student_id' => $student->id,
        'desired_final_grade' => self::DEFAULT_TARGET,
    ]);
});
```

7. **`DB::transaction(…)`** is all or nothing. If the enrolment can't be saved, the class isn't either, so
   there is never a class with nobody in it.
8. **`$student->hold()`** locks the student's own row until the end. If they press Add in two tabs, the second
   one waits here.
9. **`hasCode(…)` again.** The Form Request asked the same question, but that was before the lock. The second
   tab passes the first check and is stopped by this one.
10. **`findOrCreateFor(…)`** uses the IT102 that is already there, or adds it.
11. **`'professor_id' => null`** is what makes it the student's *own* subject. Much of the app asks this one
    question: is there a professor?
12. **`$class->enrolments()->create([...])`** fills in `school_class_id` by itself, because it goes through the
    relation.

**Say it in one breath:** "The migration is the table's shape, in Git. Adding a subject makes a class and an
enrolment in one transaction, with the student's row locked, so two tabs can't add it twice."

Library facts here: [foreign keys](https://laravel.com/docs/13.x/migrations#foreign-key-constraints),
[transactions](https://laravel.com/docs/13.x/database#database-transactions).

[↑ Back to 1.3](#13-lead-backend-developer) · The form that sends it:
[1.4.2](#142-walkthrough-1-the-add-subject-form)

### 1.3.5 Change this line

Each of these was tried on 2027-01-02: the line was changed, the tests were run, and the line was put back.
Answer first, then open it.

<details>
<summary><b>In ScoreController, delete the <code>official_score !== null</code> check. What breaks?</b></summary>

- A student can save their own number on a task the professor already scored
- The official score itself isn't changed: it is in another column
- One test fails: "can't change a task with an official score"
</details>

<details>
<summary><b>In UpdateScoreRequest, delete <code>Gate::authorize('update', …)</code>. What breaks?</b></summary>

- A student can write a score into a classmate's enrolment by changing the number in the address. This is
  broken access control, number 1 on the OWASP list
- One test fails: "answers 404 for a task that isn't this enrolment's, and for someone else's enrolment"
- The role check doesn't help. Both of them are students
</details>

<details>
<summary><b>Change <code>$score->student_scored_at ?? now()</code> to <code>now()</code>. What breaks?</b></summary>

- Every correction moves the score to today, so the history chart puts an old quiz at the end
- One test fails: "saves a score and keeps when the task was first scored"
</details>

<details>
<summary><b>In the scores migration, delete the <code>unique</code> line. What breaks?</b></summary>

- Saving a class record: 18 tests fail, in ClassRecordTest and others. It saves many scores at once with
  `upsert`, which needs the unique key to know "this row is already there"
- A student's own score still works, until two saves arrive together and make two rows
</details>

<details>
<summary><b>In the scores migration, change <code>enrolment_id</code> to <code>constrained()</code> without the cascade. What breaks?</b></summary>

- The database refuses to delete an enrolment that still has scores
- Two tests fail, both about a student who deletes their account
</details>

<details>
<summary><b>In the Enrolment model, take <code>'scores'</code> out of <code>recordRelations()</code>. What breaks?</b></summary>

- The Resource asks for the scores of each subject, one query each time: N+1
- On your computer it is an error, not slowness, because `Model::preventLazyLoading` is on outside
  production
- One test fails: "loads several records without lazy loading"
</details>

<details>
<summary><b>In StoreEnrolmentRequest, delete <code>strtoupper</code>. What breaks?</b></summary>

- `it102` and `IT102` become two subjects, and the "already have that code" check misses one of them
- Two tests fail in EnrolmentTest
</details>

<details>
<summary><b>In api.php, delete the <code>Route::put</code> line for scores. What breaks?</b></summary>

- The address answers 404 and no score can be saved. The controller is still there, but nothing calls it
- 25 tests fail
</details>

[↑ Back to 1.3](#13-lead-backend-developer)

### 1.3.6 Questions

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
<summary><b>"What stops someone from sending <code>official_score</code> with their own score?"</b></summary>

- The controller reads only the validated `studentReportedScore`
- It then fills only the student's two columns
</details>

<details>
<summary><b>"Why PUT for a score and PATCH for a target?"</b></summary>

- PUT sets the whole of one thing: this student's score on this task. Sending it twice gives the
  same result
- PATCH changes one part of the enrolment and leaves the rest
</details>

<details>
<summary><b>"Why is there a table between students and classes?"</b></summary>

- A student has many classes, and a class has many students. Neither table can hold the other's id
- `enrolments` has one row for each pair. It also holds what belongs to the pair: the target grade, and
  the scores that point to it
</details>

<details>
<summary><b>"Why are both scores in one row, and not in two tables?"</b></summary>

- They are about the same task and the same student, and every grade needs both at once
- Each has its own column and its own time. The code that writes one never fills the other
</details>

<details>
<summary><b>"What is a Resource for? Why not return the model?"</b></summary>

- It chooses what leaves the server. Returning the model would send every column, including ones a later
  migration adds
- A parent's answer and a student's answer come from the same rows with different Resources. The parent's
  has no private scores
</details>

<details>
<summary><b>"Where do you check the input: the route, the request or the controller?"</b></summary>

- The Form Request, before the controller runs. Simple checks are in `rules()`; a check that needs two
  fields or the database is in `after()`
- The controller checks again only what could have changed since, inside the lock
</details>

<details>
<summary><b>"What does <code>migrate:fresh --seed</code> do? When would you never run it?"</b></summary>

- It drops every table, runs all 54 migrations, then the seeders
- Never on the live database: it deletes everyone's data. Online, `start.sh` runs `migrate --force`, which
  only adds what is new
</details>

<details>
<summary><b>"Rules are stored as JSON in one column. Why not more tables?"</b></summary>

- A rule is a tree: criteria inside criteria, as deep as the syllabus goes. It is always read and saved
  whole, and never searched by one criterion
- The cost: the database can't check it. So
  [StoreRuleRequest.php](../../backend/app/Http/Requests/Rule/StoreRuleRequest.php) and
  [RuleMath.php](../../backend/app/Support/RuleMath.php) do
</details>

<details>
<summary><b>"What does removing a subject delete?"</b></summary>

- The student's own subject: the enrolment goes, and the class with it if nobody else is in it. The
  foreign keys take the tasks and scores
- A professor's class: nothing is deleted. The enrolment gets an `ended_at`, and comes back if the student
  joins again
</details>

[↑ Back to 1.3](#13-lead-backend-developer)

### 1.3.7 Your files

Every back-end file the prelim is about. "Used by" is who calls it; "Without it" is what stops working. For a
file you don't know yet, open it beside the table and find the one function its row names.

<details>
<summary>The start: routes, set-up and configuration</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [index.php](../../backend/public/index.php) | The one door. Every request starts here; it loads Composer and hands the request to Laravel | The web server | Nothing answers |
| [app.php](../../backend/bootstrap/app.php) | Sets Laravel up: which route files, which middleware and in what order, and how errors look as JSON | index.php and artisan | No routes, no checks, no JSON errors |
| [providers.php](../../backend/bootstrap/providers.php) | Lists our one service provider | Laravel, at the start | `AppServiceProvider` is never run |
| [AppServiceProvider.php](../../backend/app/Providers/AppServiceProvider.php) | Runs at the start: forbids lazy loading outside production, sets the limits on tries | providers.php | N+1 mistakes go unnoticed, and no address with a limit works |
| [api.php](../../backend/routes/api.php) | Every address of the API, and who may call it. Explained in [1.2.2](#122-walkthrough-1-the-students-addresses) | app.php | Every request is a 404 |
| [web.php](../../backend/routes/web.php) | Empty on purpose: the API has no pages | app.php | Nothing; Laravel expects the file |
| [app.php](../../backend/config/app.php), [database.php](../../backend/config/database.php) | The app's name, time zone and debug switch; the database connection. Both read `.env` | Laravel | Laravel can't start, or has no database |
| [cors.php](../../backend/config/cors.php) | Allows no other website to read our answers in a browser | Laravel's CORS check | Laravel's own default applies, which is more open |
| [cache.php](../../backend/config/cache.php), [queue.php](../../backend/config/queue.php), [logging.php](../../backend/config/logging.php), [filesystems.php](../../backend/config/filesystems.php) | Laravel's own settings files, close to how it ships them: where the cache, jobs, logs and files go | Laravel | Laravel uses its own defaults |

</details>

<details>
<summary>Controllers, requests and resources</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [Controller.php](../../backend/app/Http/Controllers/Controller.php) | The empty parent class of every controller | AccountController, AttendanceController, AuthController and 33 more | No controller loads |
| [EnrolmentController.php](../../backend/app/Http/Controllers/EnrolmentController.php) | A student's subjects: list, open, add, change the target or the rule, remove | api | No subject can be seen or added |
| [ScoreController.php](../../backend/app/Http/Controllers/ScoreController.php) | Saves a student's own score. [1.3.2](#132-walkthrough-1-the-api-saves-a-score) | api | Scores can't be saved |
| [CustomTaskController.php](../../backend/app/Http/Controllers/CustomTaskController.php) | Adds a task that only this student has | api | "Add custom task" fails |
| [RuleController.php](../../backend/app/Http/Controllers/RuleController.php) | Grading rules: list, open, create, edit, duplicate, delete | api | The Grade Rules page is empty, and no subject can be added |
| [TermPlanController.php](../../backend/app/Http/Controllers/TermPlanController.php) | Saves one term's target and sandbox | api | The sandbox forgets everything on reload |
| [ScoreChangeController.php](../../backend/app/Http/Controllers/ScoreChangeController.php) | Lists how the professor changed an official score | api | "Official score changes" can't load |
| [SemesterController.php](../../backend/app/Http/Controllers/SemesterController.php) | Says which semester it is now | api | The screens don't know what "this semester" is |
| [ListEnrolmentsRequest.php](../../backend/app/Http/Requests/Enrolment/ListEnrolmentsRequest.php) | Checks which semester is asked for | ClassController, EnrolmentController, StudentEnrolmentController | A wrong semester gives an empty list and no message |
| [StoreEnrolmentRequest.php](../../backend/app/Http/Requests/Enrolment/StoreEnrolmentRequest.php) | Checks Add subject: five fields, a rule they may use, no second subject with that code | EnrolmentController | Wrong input reaches the database |
| [StoreCustomTaskRequest.php](../../backend/app/Http/Requests/Enrolment/StoreCustomTaskRequest.php) | Checks a new task: name, whole maximum above 0, a criterion the rule has | CustomTaskController, SaveClassRecordRequest, StoreClassTaskRequest | A task with no name, or under no criterion |
| [UpdateScoreRequest.php](../../backend/app/Http/Requests/Enrolment/UpdateScoreRequest.php) | Whose score is it, and is it 0 to the maximum? [1.3.2](#132-walkthrough-1-the-api-saves-a-score) | ScoreController | Anyone's score could be written |
| [UpdateTargetRequest.php](../../backend/app/Http/Requests/Enrolment/UpdateTargetRequest.php) | Checks the target grade and the course goal | EnrolmentController, UpdateTermPlanRequest | A target of 500 is accepted |
| [UpdateTermPlanRequest.php](../../backend/app/Http/Requests/Enrolment/UpdateTermPlanRequest.php) | Checks the sandbox of a term: its target, its criteria, its draft scores | TermPlanController | Broken sandbox data is saved |
| [ChangeRuleRequest.php](../../backend/app/Http/Requests/Enrolment/ChangeRuleRequest.php) | Checks the new rule and where each criterion's tasks go | EnrolmentController | Tasks could end under a criterion that isn't there |
| [StoreRuleRequest.php](../../backend/app/Http/Requests/Rule/StoreRuleRequest.php) | Checks a rule as the editor does: names, and weights that add up to 100 | RuleController, SavedRules, UpdateRuleRequest | A rule that can't be worked out |
| [UpdateRuleRequest.php](../../backend/app/Http/Requests/Rule/UpdateRuleRequest.php) | The same, by its owner only, and only if nobody changed it meanwhile (409) | RuleController | Two tabs overwrite each other's rule |
| [DeleteRuleRequest.php](../../backend/app/Http/Requests/Rule/DeleteRuleRequest.php) | A rule in use needs another rule to take its place | RuleController | Subjects would be left without a rule |
| [ChecksListsFirst.php](../../backend/app/Http/Requests/ChecksListsFirst.php) | Checks how long a list is before checking each item in it | InviteStudentsRequest, JoinClassRequest, PlaceHiddenTasksRequest and 5 more | A huge list makes the server work for nothing |
| [ChecksAgain.php](../../backend/app/Http/Requests/Concerns/ChecksAgain.php) | Runs a request's checks once more inside the lock | SaveClassRecordRequest, SaveOfficialScoresRequest, StoreClassTaskRequest | A save could use a maximum that just changed |
| [EnrolmentResource.php](../../backend/app/Http/Resources/EnrolmentResource.php) | A subject as its student sees it, in the shape the grade maths reads | CustomTaskController, EnrolmentController, InvitationController and 2 more | No student screen can show a subject |
| [ComputationRuleResource.php](../../backend/app/Http/Resources/ComputationRuleResource.php) | A rule in the shape the browser reads | EnrolmentResource, ProfessorClassResource, RuleResource | No grade can be worked out |
| [RuleResource.php](../../backend/app/Http/Resources/RuleResource.php) | The same, with who may edit it and which classes use it | RuleController | The rule page can't tell a template from your own rule |

</details>

<details>
<summary>Support: the work the controllers hand over</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [StudentSubjects.php](../../backend/app/Support/StudentSubjects.php) | Adds a subject in one transaction. [1.3.4](#134-walkthrough-3-from-a-table-to-a-new-row) | ChangeRuleRequest, Checkpoints, ClassMembership and 3 more | Add subject fails |
| [StudentEdits.php](../../backend/app/Support/StudentEdits.php) | Says whether a student can still change a subject, and holds it while they do | ChangeRuleRequest, CustomTaskController, EnrolmentController and 12 more | Finalized grades could be changed |
| [ScoreText.php](../../backend/app/Support/ScoreText.php) | Is this text a valid score? The message when it isn't | SaveClassRecordRequest, SaveOfficialScoresRequest, ScoreController and 2 more | Each request would need its own copy of the check |
| [Semesters.php](../../backend/app/Support/Semesters.php) | Works out the semester from today's date, in Manila time | Checkpoints, ClassController, DemoRosterSeeder and 11 more | New subjects have no semester |
| [RuleMath.php](../../backend/app/Support/RuleMath.php) | Multiplies a rule's weights through its tree, as [rules.js](../../frontend/src/lib/rules.js) does in the browser | RuleChange, RuleController, SavedRules and 1 more | The API can't tell a wrong rule from a right one |
| [RuleSettings.php](../../backend/app/Support/RuleSettings.php) | Checks a rule's settings: rounding, conversion table, empty tasks | Checkpoints, LevelTemplateSeeder, RuleController and 2 more | Wrong settings are saved |
| [RuleChange.php](../../backend/app/Support/RuleChange.php) | Moves a subject's tasks to another rule's criteria, all or none | ChangeRuleRequest, EnrolmentController | "Change rule" fails |
| [RuleCopies.php](../../backend/app/Support/RuleCopies.php) | Copies a rule: for Duplicate, and for a student who leaves a class | EnrolmentController, RosterController, RuleController | Duplicate fails, and a subject can lose its rule |
| [SavedRules.php](../../backend/app/Support/SavedRules.php) | Finds saved rules that today's checks would refuse (`rules:check`) | console | Only that command stops |

</details>

<details>
<summary>Models</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [User.php](../../backend/app/Models/User.php) | An account of any role, and its relations | AccountActions, AuditTrail, AuthController and 75 more | Nobody can sign in |
| [Profile.php](../../backend/app/Models/Profile.php) | The details, photo and display choices of an account | AuthController, ParentAnswerRequest, ProfileController and 9 more | Settings has nothing to show |
| [ComputationRule.php](../../backend/app/Models/ComputationRule.php) | A grading rule. No owner means it is built in | Checkpoints, ComputationRuleFactory, ComputationRulePolicy and 18 more | No grades |
| [Subject.php](../../backend/app/Models/Subject.php) | A subject's code and name, shared by every class of it | Checkpoints, ClassController, DemoRosterSeeder and 9 more | A class has no name |
| [SchoolClass.php](../../backend/app/Models/SchoolClass.php) | One section of a subject in one semester. `class` is a reserved word in PHP | AccountController, AttendanceController, Checkpoints and 49 more | No classes, so no enrolments |
| [Enrolment.php](../../backend/app/Models/Enrolment.php) | One student in one class. [1.3.3](#133-walkthrough-2-the-enrolment-model) | AcceptInvitationRequest, AccountController, AttendanceController and 53 more | Nothing connects a student to a score |
| [Task.php](../../backend/app/Models/Task.php) | A quiz, activity or exam: of the class, or a custom one | Checkpoints, ClassLinker, ClassRecordController and 29 more | There is nothing to score |
| [Score.php](../../backend/app/Models/Score.php) | Both scores of one student on one task | ClassLinker, Enrolment, EnrolmentResource and 10 more | There is nothing to grade |
| [ScoreChange.php](../../backend/app/Models/ScoreChange.php) | One change to an official score. Never edited | Checkpoints, FormerStudentResource, OfficialScoreController and 6 more | No history of changes |
| [TermPlan.php](../../backend/app/Models/TermPlan.php) | A student's target and sandbox for one term | ClassLinker, Enrolment, EnrolmentResource and 2 more | The sandbox can't be saved |
| [ClassTermGrade.php](../../backend/app/Models/ClassTermGrade.php), [GradeStatusChange.php](../../backend/app/Models/GradeStatusChange.php) | Where a term's grades are (entering, under review, finalized), and each move with its reason. Midterm: [2.3](#23-lead-backend-developer) | SchoolClass and GradeStatus | Terms can't be finalized |
| [ClassSession.php](../../backend/app/Models/ClassSession.php), [AttendanceMark.php](../../backend/app/Models/AttendanceMark.php) | A date the class met, and who was there | The attendance and class record controllers | No attendance |
| [ScoreQuestion.php](../../backend/app/Models/ScoreQuestion.php), [ScoreQuestionFile.php](../../backend/app/Models/ScoreQuestionFile.php) | A student's question about a score, and its evidence | The question controllers | Students can't ask |
| [ClassInvitation.php](../../backend/app/Models/ClassInvitation.php), [DeletedStudentAccount.php](../../backend/app/Models/DeletedStudentAccount.php) | An invitation by email; a mark that a student deleted their account, without saying who | The roster and invitation controllers | Nobody can be invited |
| [ParentLink.php](../../backend/app/Models/ParentLink.php), [ParentLinkCode.php](../../backend/app/Models/ParentLinkCode.php), [StudentGuardian.php](../../backend/app/Models/StudentGuardian.php), [ParentalConsent.php](../../backend/app/Models/ParentalConsent.php) | A parent's link to a student, the code for it, guardian details, and a parent's answer for a student under 18 | The parent and consent code | No parent can see anything |
| [AuditLog.php](../../backend/app/Models/AuditLog.php) | One line of the activity log: who did what to which account | AuditLogFactory, AuditTrail | Account changes leave no trace |
| [VerificationRequest.php](../../backend/app/Models/VerificationRequest.php) | Old requests from when there was an administrator. Kept as history | User, VerificationRequestFactory | Only the export of old data changes |

</details>

<details>
<summary>Seeders, factories and migrations</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [migrations/](../../backend/database/migrations/) | 54 files that build the tables in order. Each one is in [database.md](database.md) | `php artisan migrate` | No tables |
| [DatabaseSeeder.php](../../backend/database/seeders/DatabaseSeeder.php) | Calls the six below it in order | `db:seed` | `--seed` adds nothing |
| [UserSeeder.php](../../backend/database/seeders/UserSeeder.php) | Ysa, Prof. Maria and the parent, password `password123` | DatabaseSeeder | No demo account |
| [ComputationRuleSeeder.php](../../backend/database/seeders/ComputationRuleSeeder.php) | The Standard IT Rule (70/30), and Maria's copy of it | DatabaseSeeder | The demo class has no rule |
| [LevelTemplateSeeder.php](../../backend/database/seeders/LevelTemplateSeeder.php), [level-templates.json](../../backend/database/seeders/data/level-templates.json) | Built-in rules for each school level. The rules are in the JSON file | DatabaseSeeder | Only one built-in rule |
| [SubjectSeeder.php](../../backend/database/seeders/SubjectSeeder.php) | IT101 and GE101 | DatabaseSeeder | The demo class has no subject |
| [SchoolClassSeeder.php](../../backend/database/seeders/SchoolClassSeeder.php) | The two classes, with Ysa's tasks and scores, in the semester of the day you seed | DatabaseSeeder | Ysa has no subjects |
| [ParentLinkSeeder.php](../../backend/database/seeders/ParentLinkSeeder.php) | The parent's approved link to Ysa | DatabaseSeeder | The parent sees nobody |
| [DemoRosterSeeder.php](../../backend/database/seeders/DemoRosterSeeder.php), [demo-roster.json](../../backend/database/seeders/data/demo-roster.json) | A class of 40 made-up students, for a full class record. Their names and scores are in the JSON file | `app:demo-roster` | No big class to show |
| [factories/](../../backend/database/factories/) | 18 files, one per model the tests make. Each gives a made-up row that is valid on its own | The Pest and browser tests | Every test would write out every column |

</details>

Deeper: [database.md](database.md), [backend.md](backend.md), [architecture.md](architecture.md) (the full
ER diagram), `spec/data-model.md`, `spec/api.md`.

[↑ Back to 1.3](#13-lead-backend-developer) · [Next term: 2.3](#23-lead-backend-developer) ·
[↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 1.4 Lead Frontend Developer

You defend the **React app**: how it is organised, how it moves between pages, and how it talks to
the API.

**In this section:** [1.4.1 What to know](#141-what-to-know) ·
Walkthroughs: [1.4.2 a form](#142-walkthrough-1-the-add-subject-form),
[1.4.3 a typed score](#143-walkthrough-2-a-typed-score-is-saved),
[1.4.4 the two data hooks](#144-walkthrough-3-the-two-data-hooks),
[1.4.5 the grade](#145-walkthrough-4-the-grade) ·
[1.4.6 Change this line](#146-change-this-line) · [1.4.7 Questions](#147-questions) ·
[1.4.8 Your files](#148-your-files)
<br>**Next term:** [2.4 Midterm](#24-lead-frontend-developer) · [3.4 Final](#34-lead-frontend-developer)
<br>**Your chapters:** [grade-maths.md](features/grade-maths.md), [subjects.md](features/subjects.md),
[term-records.md](features/term-records.md), [grade-rules.md](features/grade-rules.md),
[sandbox.md](features/sandbox.md), [history.md](features/history.md)

### 1.4.1 What to know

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

**Responsive layout**

- Mobile first, with Tailwind's `sm` 640, `md` 768, `lg` 1024 and `xl` 1280.
- Every screen is checked at 375, 768, 1024 and 1440 wide (`npm run screenshots`).

[↑ Back to 1.4](#14-lead-frontend-developer)

### 1.4.2 Walkthrough 1: the Add Subject form

The form is in two files. [AddSubjectForm.jsx](../../frontend/src/features/subjects/components/AddSubjectForm.jsx)
is what you see. [useAddSubjectForm.js](../../frontend/src/features/subjects/hooks/useAddSubjectForm.js) is what
it does, so Simple view can use the same behaviour with other looks.

One text field of the form:

<!-- excerpt: frontend/src/features/subjects/components/AddSubjectForm.jsx -->
```jsx
<Input
    id={name}
    name={name}
    value={fields[name].value}
    aria-invalid={Boolean(fieldErrors[name])}
    aria-describedby={fieldErrors[name] ? errorId : undefined}
    onChange={(event) => fields[name].set(event.target.value)}
    placeholder={placeholder}
    className="bg-card"
/>
{fieldErrors[name] && <FieldError id={errorId}>{fieldErrors[name]}</FieldError>}
```

1. **`value` and `onChange` together** make a *controlled* input. React's state is the truth, and the box
   shows it. Each letter goes `onChange` → state → `value`.
2. **`aria-invalid` and `aria-describedby`** tell a screen reader that the field is wrong, and which text
   says why.
3. **`{fieldErrors[name] && …}`** shows the message only when there is one.

Pressing **Add Subject** runs `handleSubmit`:

<!-- excerpt: frontend/src/features/subjects/hooks/useAddSubjectForm.js -->
```js
async function handleSubmit(event) {
    event.preventDefault();
    if (submit.pending) return;
    // …
    const values = {
        subjectCode: subjectCode.trim().toUpperCase(),
        // …
    };
    const missingFields = Object.entries(values).filter(([, value]) => !value);

    if (missingFields.length > 0) {
        const errors = Object.fromEntries(
            missingFields.map(([field]) => [field, missingFieldMessage(field)]),
        );
        setFieldErrors(errors);
        focusFirst(form, errors);
        return;
    }

    setFieldErrors({});
    const result = await submit.run({
        // …
    });
    if (result.ok) {
        onAdded?.(result.data);
        return;
    }
    if (!result.error) return;
    const errors = Object.fromEntries(
        Object.entries(result.error.fieldErrors).map(([field, message]) => [
            FORM_FIELDS[field] ?? field,
            message,
        ]),
    );
    if (Object.keys(errors).length > 0) {
        setFieldErrors(errors);
        focusFirst(form, errors);
    } else {
        setFormError(result.error.message);
    }
}
```

4. **`event.preventDefault()`** stops what a browser does with a form by itself: load a new page.
5. **`if (submit.pending) return`** ignores a second press while the first is on its way.
6. **`trim().toUpperCase()`** cleans the code here, so the user sees what will be saved. Laravel does it
   again, because it can't trust us.
7. **`Object.entries(values).filter(([, value]) => !value)`** keeps the fields that are empty.
8. **`setFieldErrors(errors)`** puts a message under each of them, and **`focusFirst`** moves the cursor to the
   first one. Then `return`: nothing was sent.
9. **`await submit.run({...})`** calls `addSubject` through `useApiAction` ([1.4.4](#144-walkthrough-3-the-two-data-hooks)).
   It never throws. It gives back `ok: true` with the data, or `ok: false` with the error.
10. **`onAdded?.(…)`** tells the page, which closes the form. `?.` means "only if someone gave me one".
11. **`result.error.fieldErrors`** is Laravel's 422, one message per field. `FORM_FIELDS` translates a name:
    the API says `programSection`, and our box is called `section`.
12. **The last `else`** is for everything that isn't about one field, such as "the server can't be reached". It
    shows above the button.

**Say it in one breath:** "The state holds what is typed. On submit we check for empty fields, send it once,
and put whatever Laravel says under the field it is about."

React's own page on this: [controlled inputs](https://react.dev/reference/react-dom/components/input#controlling-an-input-with-a-state-variable).

[↑ Back to 1.4](#14-lead-frontend-developer) · What Laravel does with it:
[1.3.4](#134-walkthrough-3-from-a-table-to-a-new-row)

### 1.4.3 Walkthrough 2: a typed score is saved

The student types 25 and presses Enter. Two files work together.

**The box:** [DraftInput.jsx](../../frontend/src/components/DraftInput.jsx) keeps the typing to itself until it is
finished.

<!-- excerpt: frontend/src/components/DraftInput.jsx -->
```jsx
export function DraftInput({ value, onCommit, acceptTyping, onBlur, onKeyDown, ...inputProps }) {
    const savedText = value === null || value === undefined ? "" : String(value);
    const [draft, setDraft] = useState(null);
    // …
    function commit() {
        // …
        if (draft !== null && !isRefused && draft !== savedText) onCommit(draft);
        endDraft();
    }
    // …
            value={draft ?? savedText}
    // …
                if (event.key === "Enter") {
                    event.preventDefault();
                    event.currentTarget.blur();
```

1. **`draft`** is what is being typed, or `null` when nobody is typing. **`draft ?? savedText`** shows the draft
   if there is one, and the saved score if not.
2. **Nothing is saved on each key.** Typing "85" passes through "8". Saving "8" would show a wrong grade for a
   moment, and send a request for it.
3. **Enter calls `blur()`**, which leaves the box, and leaving the box calls `commit`. So there is one way to
   save, whether the student presses Enter, Tab or clicks away.
4. **`draft !== savedText`** skips the save when nothing changed.

**The save:** `send` in [useScoreSaver.js](../../frontend/src/features/term-records/hooks/useScoreSaver.js).

<!-- excerpt: frontend/src/features/term-records/hooks/useScoreSaver.js -->
```js
async function send(save, criterionId, taskId, text, task) {
    const key = keyOf(criterionId, taskId);
    save.confirmed = latestSaves.current[key]?.confirmed ?? task;
    latestSaves.current[key] = save;
    // …
    const isLatest = () => latestSaves.current[key] === save;

    replaceTask(criterionId, taskId, withStudentScore(task, text));
    // …
    try {
        const saved = await saveScore(enrolment.id, taskId, text);
        if (!isLatest()) {
            // …
            return false;
        }
        delete latestSaves.current[key];
        replaceTask(criterionId, taskId, saved);
        return true;
    } catch (failure) {
        const problem = describeApiError(failure);
        if (!problem || !isLatest()) return false;
        if (problem.status === 422 || problem.status === 403) {
            // …
            delete latestSaves.current[key];
            replaceTask(criterionId, taskId, save.confirmed);
            // …
        } else {
            const { message, canRetry } = problem;
            setUnsaved((scores) => ({ ...scores, [key]: { text, message, canRetry } }));
        }
        return false;
    } finally {
        setSavingScores((count) => count - 1);
    }
}
```

5. **`save.confirmed`** remembers the task as the server last had it. It is what we go back to.
6. **`replaceTask(…, withStudentScore(task, text))`** changes the page *before* the server answers, so the grade
   moves at once. This is called an optimistic update.
7. **`await saveScore(…)`** sends the request ([1.2.3](#123-walkthrough-2-one-call-to-the-api)).
8. **`isLatest()`** handles a fast typist. If they saved 20 and then 25, the answer to 20 may come last. It is
   old, so it is ignored.
9. **`replaceTask(…, saved)`** swaps our guess for the server's own version of the task.
10. **422 or 403** means the server said no. The score goes back to `save.confirmed`, and the box shows the reason.
11. **Anything else**, such as no connection, keeps what was typed and offers "Try again". The student's work isn't
    thrown away because the Wi-Fi dropped.
12. **`finally`** runs either way, so "Saving…" always goes away.

**Say it in one breath:** "The box saves once, when you leave it. We show the score straight away, then the server
confirms it. If it refuses, we put the old one back. If it can't be reached, we keep yours and offer to try again."

[↑ Back to 1.4](#14-lead-frontend-developer) · [↑ The whole trace](#112-the-life-of-one-request) · Next step:
[1.3.2](#132-walkthrough-1-the-api-saves-a-score)

### 1.4.4 Walkthrough 3: the two data hooks

Almost every screen uses these two. A hook is a function that can use React's state.

**Writing:** [useApiAction.js](../../frontend/src/hooks/useApiAction.js).

<!-- excerpt: frontend/src/hooks/useApiAction.js -->
```js
const run = useCallback(async (...args) => {
    if (pendingRef.current) return { ok: false, error: null };
    pendingRef.current = true;
    setState({ pending: true, isSlow: false, error: null });
    // …
    try {
        const data = await actionRef.current(...args);
        setState({ pending: false, isSlow: false, error: null });
        return { ok: true, data };
    } catch (failure) {
        const error = describeApiError(failure);
        setState({ pending: false, isSlow: false, error });
        return { ok: false, error };
    } finally {
        clearTimeout(timer);
        pendingRef.current = false;
    }
}, []);
```

1. **`pendingRef.current`** is the lock. A *ref* changes at once. State changes only at the next render, so two
   clicks in the same instant would both see `pending: false`.
2. **`setState({ pending: true, … })`** is for the eyes: the button turns grey and shows a spinner. So we need both,
   one to be safe and one to be seen.
3. **`return { ok, … }`** instead of throwing. A form asks `if (result.ok)`, and can't forget a `catch`.
4. **`finally`** opens the lock again, whatever happened.

**Reading:** [useApiData.js](../../frontend/src/hooks/useApiData.js). This is the heart of its first effect:

<!-- excerpt: frontend/src/hooks/useApiData.js -->
```js
useEffect(() => {
    if (request === null) return undefined;
    // …
    let active = true;
    const finish = (next) => {
        if (!active || outdatedRequest.current === request) return;
        // …
    };

    let timer = null;
    let release = () => {};
    const waitForAnswer = () => {
        timer ??= setTimeout(() => setSlowRequest(request), SLOW_AFTER_MS);
    };
    const read = () => {
        if (forcedRequest.current !== request && isFresh(requestKey)) {
            // …
            return;
        }
        waitForAnswer();
        const shared = loadShared(requestKey, (signal) => runLoad(signal));
        release = shared.release;
        // …
    };
    // …
    return () => {
        active = false;
        clearTimeout(timer);
        release();
    };
}, [request, snapshot]);
```

5. **`useEffect(…, [request, snapshot])`** runs after the screen shows, and again only when one of those two
   changes. `request` is the key, such as `["enrolment",3]`, and a number that goes up for each new read.
6. **`isFresh(requestKey)`** skips the request when another screen asked the same thing in the last 30 seconds.
7. **`waitForAnswer()`** starts the 5-second clock for "Starting the server…".
8. **`loadShared(…)`** lets two parts of a page that ask the same thing share one request.
9. **The function it returns is the clean-up.** React runs it before the effect runs again, and when the screen
   closes. `active = false` makes a late answer do nothing, and `release()` cancels the request if nobody else
   needs it.
10. **Why that matters:** open subject 3, then quickly subject 4. Without the clean-up, a slow answer for 3 could
    appear on the page of 4.

**Say it in one breath:** "One hook reads, one hook writes. The write can't run twice, and the read cancels itself
when the page moves on."

React's own pages: [useEffect](https://react.dev/reference/react/useEffect),
[useRef](https://react.dev/reference/react/useRef).

[↑ Back to 1.4](#14-lead-frontend-developer)

### 1.4.5 Walkthrough 4: the grade

[grades.js](../../frontend/src/lib/grades.js) has no React in it. Numbers go in, a number comes out. That is why it
can be tested alone, and why every screen shows the same grade.

**Which score counts for one task:**

<!-- excerpt: frontend/src/lib/grades.js -->
```js
const OFFICIAL = { preferOwn: false, ownScores: false, customTasks: false };
const EXPECTED = { preferOwn: false, ownScores: true, customTasks: true };

function pickScore(task, counts) {
    if (task?.isCustomTask && !counts.customTasks) return null;

    const official = toNumber(task?.officialScore);
    const own = counts.ownScores || task?.isCustomTask ? countedOwnScore(task) : null;
    return counts.preferOwn ? (own ?? official) : (official ?? own);
}
```

1. **`OFFICIAL` and `EXPECTED`** are two sets of answers to "what counts?". The maths below is written once and used
   for both.
2. **`official ?? own`** is the rule of our app in three words: the professor's score, or else the student's own.
   `??` looks only for "nothing", so an official 0 still wins.
3. **`return null`** means the task doesn't count. It isn't a zero.

**From tasks to a term's grade:**

<!-- excerpt: frontend/src/lib/grades.js -->
```js
function calculateTermGrade(studentRecord, term, computationRule, counts) {
    const termGrades = studentRecord?.grades?.[term?.toLowerCase()];
    const multipliers = computationRule?.effectiveMultipliers;
    if (!termGrades || !multipliers) return null;
    const settings = getRuleSettings(computationRule);

    const weightedGrades = [];
    for (const [criterionId, weightValue] of Object.entries(multipliers)) {
        const weight = toNumber(weightValue);
        const grade = criterionGrade(
            countedTasks(termGrades[criterionId], counts, settings),
            settings,
        );

        if (weight !== null && weight > 0 && grade !== null) {
            weightedGrades.push({ grade, weight });
        }
    }

    const totalWeight = weightedGrades.reduce((total, item) => total + item.weight, 0);
    if (totalWeight === 0) return null;

    const weightedTotal = weightedGrades.reduce(
        (total, item) => total + item.grade * item.weight,
        0,
    );
    return finishTermGrade(settings, weightedTotal / totalWeight);
}
```

Follow it with the numbers of [1.1.4](#114-how-a-grade-is-computed): AT 18/20 and TLA 45/100.

4. **`multipliers`** is `{ AT: 0.49, TLA: 0.21, Exam: 0.3 }`. The loop takes them one at a time.
5. **`criterionGrade(…)`** turns a criterion's tasks into one percentage: AT is 90, TLA is 45. Exam has no score, so
   it is `null`.
6. **`grade !== null`** leaves Exam out of the list. This is the line behind "an exam nobody has taken isn't a zero".
7. **`totalWeight`** is 0.49 + 0.21 = **0.70**, only what is in the list.
8. **`if (totalWeight === 0) return null`**: no scores at all means "no grade yet". It also stops a division by zero.
9. **`weightedTotal`** is 90 × 0.49 + 45 × 0.21 = **53.55**.
10. **`weightedTotal / totalWeight`** is 53.55 ÷ 0.70 = **76.5**.
11. **`finishTermGrade`** applies what the rule says about rounding or a conversion table. With no settings it changes
    nothing.

**Say it in one breath:** "Each criterion becomes a percentage, times its weight, added up, then divided by the
weights that have a score."

[↑ Back to 1.4](#14-lead-frontend-developer) · [↑ The worked example](#114-how-a-grade-is-computed) · More:
[grade-maths.md](features/grade-maths.md)

### 1.4.6 Change this line

Each of these was tried on 2027-01-02: the line was changed, the tests were run, and the line was put back.
Answer first, then open it.

<details>
<summary><b>In grades.js, change <code>weightedTotal / totalWeight</code> to <code>weightedTotal</code>. What breaks?</b></summary>

- Every grade before the last exam is too low. AT 90 alone would show 44.1, because 90 × 0.49
- When every criterion has a score the weights add up to 1, so the mistake hides at the end of the term
- 21 tests in grades.test.js fail
</details>

<details>
<summary><b>In useApiAction, delete the <code>pendingRef</code> line. What breaks?</b></summary>

- A double click sends the write twice. Two subjects, or two tasks
- The grey button doesn't save us: both clicks can land before React draws it
- One test fails: "can't send the same write twice"
</details>

<details>
<summary><b>In useApiData, change <code>[request, snapshot]</code> to <code>[]</code>. What breaks?</b></summary>

- The read runs once and never again. Opening another subject keeps showing the first one
- 12 tests in useApiData.test.jsx fail
</details>

<details>
<summary><b>In useApiData, remove <code>active = false</code> and <code>release()</code> from the clean-up. What breaks?</b></summary>

- A closed screen's request goes on, and its late answer is still used
- One test fails: "passes an abort signal, aborted when the screen closes"
</details>

<details>
<summary><b>In useScoreSaver, delete <code>replaceTask(…, save.confirmed)</code>. What breaks?</b></summary>

- The server refuses a score, but the page goes on showing it, with a grade that isn't true
- One test fails: "goes back to the saved score with the API's reason when it says no"
</details>

<details>
<summary><b>In api.js, let a failed write be sent again by itself. What breaks?</b></summary>

- The first one may have been saved and only its answer lost. Sending it again could save it twice
- Two tests fail. One is "never retries a write"
</details>

<details>
<summary><b>In useAddSubjectForm, delete <code>event.preventDefault()</code>. What breaks?</b></summary>

- The browser sends the form itself: the page reloads and what was typed is gone
- No component test notices, because their pretend browser doesn't load pages. Only a real browser shows it
</details>

<details>
<summary><b>In DraftInput, delete <code>!isRefused</code>. What breaks?</b></summary>

- Nothing you can see: no test fails. `saveTaskScore` checks the score once more before it sends it, and the
  API checks it after that
- It saves a useless call. "There are three checks, and this is the nearest to the user" is a full answer
</details>

[↑ Back to 1.4](#14-lead-frontend-developer)

### 1.4.7 Questions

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

<details>
<summary><b>"What is the difference between state, props and a ref here?"</b></summary>

- **Props** come from the parent: `enrolments` in `AddSubjectForm`
- **State** is the component's own, and changing it draws the screen again: `subjectCode`
- **A ref** is kept between draws but draws nothing when it changes: `pendingRef`
</details>

<details>
<summary><b>"Why does your table row have a <code>key</code>?"</b></summary>

- React uses it to know which row is which when the list changes. We use the record's id, such as
  `row.enrolmentId`
- With the position instead, removing the first row would move what was typed in it to the next one
</details>

<details>
<summary><b>"How does React know the subject's number on Subject Detail?"</b></summary>

- The address is `/student/subject/:subjectId` in [App.jsx](../../frontend/src/app/App.jsx), and the page reads it
  with `useParams`
- The chosen term is in the address too (`?term=midterm`), so a reload or a shared link opens the same view
</details>

<details>
<summary><b>"How does a page stay closed to someone who isn't signed in?"</b></summary>

- [RequireRole.jsx](../../frontend/src/app/RequireRole.jsx) wraps the page and sends them to the sign-in page
- It is only for the user's comfort. The API refuses the data as well, and that is the real lock
</details>

<details>
<summary><b>"Why is the grade maths in <code>lib/</code> and not in the component?"</b></summary>

- The Dashboard, Subject Detail, the sandbox, the charts and the professor's class record all need the same number
- A plain function is easy to test: over 600 tests in `lib/` run without opening a page
</details>

<details>
<summary><b>"What does Tailwind give you, and where are your colours?"</b></summary>

- Small classes instead of a CSS file for each component. `max-sm:grid-cols-1` means "one column below 640"
- The colours have names, such as `primary` and `self-reported`, all in
  [index.css](../../frontend/src/index.css). Changing one there changes it everywhere
</details>

<details>
<summary><b>"Did you write <code>components/ui/</code> yourselves?"</b></summary>

- No. They come from shadcn/ui: its command copies the source into our project, and we changed the sizes and colours
- So we own the code. We can open `button.jsx` and explain it. It isn't hidden in `node_modules`
</details>

<details>
<summary><b>"Why does the page fetch again after a save, when you already changed it on screen?"</b></summary>

- The list of subjects and the sidebar show that subject too. They only know by reading it again
- Each save names what it changed, so the other screens don't read everything
</details>

[↑ Back to 1.4](#14-lead-frontend-developer)

### 1.4.8 Your files

Every front-end file the prelim is about. "Used by" is who imports it; "Without it" is what stops working. For a
file you don't know yet, open it beside the table: its first lines say what it is for.

<details>
<summary>The app, its pages and the data hooks</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [main.jsx](../../frontend/src/app/main.jsx) | Starts React in the page's one empty `div` | index.html | A white page |
| [index.css](../../frontend/src/index.css) | The one stylesheet: colours, text sizes, control heights, and Tailwind itself | main | Plain text with no layout |
| [App.jsx](../../frontend/src/app/App.jsx) | Every address and its page, each loaded only when opened | main | No address opens anything |
| [roles.js](../../frontend/src/app/roles.js) | For each role: where it lands, and which addresses it may open | App, Changelog, GlobalSettings and 5 more | Nobody knows where to go after signing in |
| [RequireRole.jsx](../../frontend/src/app/RequireRole.jsx) | Shows a page only to the roles it names; sends others away | App, RequireStudent | A signed-out visitor sees empty pages full of errors |
| [RequireStudent.jsx](../../frontend/src/app/RequireStudent.jsx) | The same, for students only | App | The student pages lose their guard |
| [PageLoading.jsx](../../frontend/src/app/PageLoading.jsx) | What shows while a page's code downloads | App, OpenParentLink, RequireRole and 1 more | A blank moment between pages |
| [RouteChangeFocus.jsx](../../frontend/src/app/RouteChangeFocus.jsx) | Goes to the top and moves the focus to the new page's heading | App | A screen reader says nothing when the page changes |
| [RethrowRouteError.jsx](../../frontend/src/app/RethrowRouteError.jsx) | Passes a page's error up to `ErrorBoundary` | App | The router's own plain error page shows |
| [SignOutGate.jsx](../../frontend/src/app/SignOutGate.jsx) | Hides every page while you sign out, and says so when another account has signed in on this browser | App | The last user's data can be seen for a moment |
| [NotFound.jsx](../../frontend/src/pages/NotFound.jsx) | The page for an address we don't have | App, OpenParentLink | A wrong link shows a white page |
| [StudentDashboard.jsx](../../frontend/src/pages/student/StudentDashboard.jsx) | The Dashboard: this semester's subjects, the next step, the chart | App | Students land on nothing |
| [SubjectMenu.jsx](../../frontend/src/pages/student/SubjectMenu.jsx) | My Subjects: the table, and the list of semesters | App | No way to add or find a subject |
| [SubjectDetail.jsx](../../frontend/src/pages/student/SubjectDetail.jsx) | One subject: its grades, records, history and target | App | No scores can be entered |
| [TargetGradeSandboxPage.jsx](../../frontend/src/pages/student/TargetGradeSandboxPage.jsx) | Loads a subject for the sandbox | App | The sandbox has no page |
| [GradeRules.jsx](../../frontend/src/pages/student/GradeRules.jsx) | The collection of rules, as cards | App | Rules can't be found |
| [RuleDetailPage.jsx](../../frontend/src/pages/student/RuleDetailPage.jsx) | One rule: read it, edit it, or make a new one | App | Rules can't be edited |
| [useApiData.js](../../frontend/src/hooks/useApiData.js) | Every read. [1.4.4](#144-walkthrough-3-the-two-data-hooks) | AttendanceCard, AttendanceSettingsCard, ChangeRuleDialog and 44 more | No screen has data |
| [useApiAction.js](../../frontend/src/hooks/useApiAction.js) | Every write, never twice. [1.4.4](#144-walkthrough-3-the-two-data-hooks) | AddTaskForm, AskAboutScoreDialog, AttendanceSettingsCard and 44 more | No button can save |
| [useSession.js](../../frontend/src/hooks/useSession.js) | Who is signed in, for any component | Changelog, ConfirmEmailFirst, GlobalSettings and 11 more | The app can't tell who you are |
| [useLatestTerm.js](../../frontend/src/hooks/useLatestTerm.js) | The last term with a score, to open on it | SimpleGoal, TargetGradeSandboxPage, useSubjectDetail | A subject always opens on Prelim |
| [useFocusHeading.js](../../frontend/src/hooks/useFocusHeading.js) | Moves the focus to the heading after some links | ClosedTermSandbox, GoalClosed, SimpleGoal and 1 more | Keyboard users stay at the old place |
| [useStaleReads.js](../../frontend/src/hooks/useStaleReads.js) | Whether something on the page is out of date | StaleNotice | Old data looks new |
| [useSidebarState.js](../../frontend/src/hooks/useSidebarState.js) | Is the sidebar minimised? Kept in this browser | AppSidebarProvider, Sidebar, StudentMenu | It opens again on every page |
| [useIsMobile.js](../../frontend/src/hooks/useIsMobile.js) | Is the window narrower than 768? | sidebar | The sidebar doesn't become a drawer on a phone |
| [usePointHover.js](../../frontend/src/hooks/usePointHover.js) | Which point of a chart the mouse is on | AllSubjectsHistory, HistoryChart | The charts' tooltips don't work |
| [api.js](../../frontend/src/services/api.js) | The one Axios instance. [1.2.3](#123-walkthrough-2-one-call-to-the-api) | LoginRegister, ResetPassword, StopEmails and 15 more | Nothing reaches the server |
| [apiCache.js](../../frontend/src/services/apiCache.js) | Shares one answer between screens, and reuses it for 30 seconds | api, auth, browser and 3 more | The menu, the header and the page each ask for the same thing, and soon hit the limit of 60 requests a minute |
| [apiErrors.js](../../frontend/src/services/apiErrors.js) | Turns any failed request into words for the user | DownloadDialog, HiddenGrades, LoadError and 11 more | Users read "Request failed with status code 422" |
| [staleReads.js](../../frontend/src/services/staleReads.js) | Remembers which reads failed while old data stays on screen | useApiData, useStaleReads | `useStaleReads` has nothing to say |
| [enrolments.js](../../frontend/src/services/enrolments.js) | Every call about a student's subjects, tasks and scores | AddTaskForm, AttendanceCard, ChangeRuleDialog and 23 more | No subjects |
| [rules.js](../../frontend/src/services/rules.js) | Every call about rules | ChangeRuleDialog, DeleteRuleDialog, GradeRules and 6 more | No rules |
| [semesters.js](../../frontend/src/services/semesters.js) | Semesters in words: `first` becomes "First Semester" | ClassForm, ClassInvitations, ClassSettingsSummary and 16 more | Screens show the database's words |

</details>

<details>
<summary>Subjects and term records</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [EnrolledSubjectsTable.jsx](../../frontend/src/features/subjects/components/EnrolledSubjectsTable.jsx) | The table of subjects, with its search, filter and Add button | StudentDashboard, SubjectMenu | The Dashboard and My Subjects are empty |
| [AddSubjectForm.jsx](../../frontend/src/features/subjects/components/AddSubjectForm.jsx) | What the form looks like. [1.4.2](#142-walkthrough-1-the-add-subject-form) | EnrolledSubjectsTable | No form in Standard view |
| [useAddSubjectForm.js](../../frontend/src/features/subjects/hooks/useAddSubjectForm.js) | What the form does. [1.4.2](#142-walkthrough-1-the-add-subject-form) | AddSubjectForm, SimpleAddByHand | The form can't check or send |
| [RemoveSubjectDialog.jsx](../../frontend/src/features/subjects/components/RemoveSubjectDialog.jsx) | Asks before it removes a subject | Sidebar, SimpleSubjects | A subject can't be removed |
| [NextStep.jsx](../../frontend/src/features/subjects/components/NextStep.jsx) | The Dashboard's one suggestion for what to do next | StudentDashboard | The Dashboard gives no advice |
| [useSubjectDetail.js](../../frontend/src/features/subjects/hooks/useSubjectDetail.js) | Everything Subject Detail does: the term, the target, the grades, saving | SimpleSubjectDetail, SubjectDetail | The page is only markup |
| [CelebrationDialog.jsx](../../frontend/src/features/subjects/components/CelebrationDialog.jsx) | The confetti when a target is reached | SimpleSubjectDetail, SubjectDetail | No celebration |
| [ChangeRuleDialog.jsx](../../frontend/src/features/subjects/components/ChangeRuleDialog.jsx) | Moves your own subject to another rule, task by task | SubjectDetail | A wrong rule means starting over |
| [ruleChange.js](../../frontend/src/features/subjects/lib/ruleChange.js) | Works out which tasks need a new place under the new rule | ChangeRuleDialog | The dialog doesn't know what to ask |
| [CurrentTermRecords.jsx](../../frontend/src/features/term-records/components/CurrentTermRecords.jsx) | A term's tasks by criterion, with their scores | SubjectDetail | No scores on Subject Detail |
| [TermTaskRow.jsx](../../frontend/src/features/term-records/components/TermTaskRow.jsx) | One task: its name, whose score it is, and its box | CurrentTermRecords | The list is empty |
| [AddTaskForm.jsx](../../frontend/src/features/term-records/components/AddTaskForm.jsx) | Adds a task of your own, with or without a score | CurrentTermRecords, SimpleMore | No custom tasks |
| [useScoreSaver.js](../../frontend/src/features/term-records/hooks/useScoreSaver.js) | Checks and saves a score. [1.4.3](#143-walkthrough-2-a-typed-score-is-saved) | CurrentTermRecords, SimpleSubjectDetail | Typed scores go nowhere |
| [taskText.js](../../frontend/src/features/term-records/lib/taskText.js) | What a task is called, and whether it has an official score | CurrentTermRecords, SimpleScoreRow, SimpleScores and 3 more | Names differ from screen to screen |

</details>

<details>
<summary>Grade rules</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [PillEditor.jsx](../../frontend/src/features/grade-rules/components/PillEditor.jsx) | Draws the rule as rows of pills: the total, then each level | RuleDetailPage | Rules can't be edited by hand |
| [PillLevel.jsx](../../frontend/src/features/grade-rules/components/PillLevel.jsx) | One row: drag to change a weight, type a name, add or remove | PillEditor | The editor has no rows |
| [RuleSettingsEditor.jsx](../../frontend/src/features/grade-rules/components/RuleSettingsEditor.jsx) | Rounding, conversion table, empty tasks | RuleDetailPage | Every rule has the default settings |
| [useRuleEditor.js](../../frontend/src/features/grade-rules/hooks/useRuleEditor.js) | The editor's state, its checks, and saving | RuleDetailPage | Edits can't be saved |
| [useRulesPath.js](../../frontend/src/features/grade-rules/hooks/useRulesPath.js) | Rules live at two addresses, one for each role. Which is mine? | ClassRecord, GradeRules, RuleCard and 3 more | A professor's link opens the student's page |
| [RuleCard.jsx](../../frontend/src/features/grade-rules/components/RuleCard.jsx) | One rule in the collection | GradeRules | The Grade Rules page is empty |
| [RuleBar.jsx](../../frontend/src/features/grade-rules/components/RuleBar.jsx), [RulePieChart.jsx](../../frontend/src/features/grade-rules/components/RulePieChart.jsx), [RuleHierarchyTable.jsx](../../frontend/src/features/grade-rules/components/RuleHierarchyTable.jsx), [RuleFormula.jsx](../../frontend/src/features/grade-rules/components/RuleFormula.jsx), [RuleLegend.jsx](../../frontend/src/features/grade-rules/components/RuleLegend.jsx) | The same rule drawn five ways: a bar, a pie, a table, a formula, and the colours' names | RuleCard and RuleDetailPage | A rule is only numbers |
| [RuleDialog.jsx](../../frontend/src/features/grade-rules/components/RuleDialog.jsx) | The frame of every rule dialog | DeleteRuleDialog, RuleChoiceDialog, RuleDetailPage and 1 more | The rule dialogs don't open |
| [DeleteRuleButton.jsx](../../frontend/src/features/grade-rules/components/DeleteRuleButton.jsx), [DeleteRuleDialog.jsx](../../frontend/src/features/grade-rules/components/DeleteRuleDialog.jsx), [RuleSubjectList.jsx](../../frontend/src/features/grade-rules/components/RuleSubjectList.jsx), [RuleWarning.jsx](../../frontend/src/features/grade-rules/components/RuleWarning.jsx) | Deleting a rule: the button, the question, the subjects that use it, the warning | RuleCard, GradeRules and RuleDetailPage | Rules pile up, or a subject loses its rule with no warning |

</details>

<details>
<summary>Sandbox and history</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [TargetGradeSandbox.jsx](../../frontend/src/features/sandbox/components/TargetGradeSandbox.jsx) | The sandbox for one term: target, criteria, drafts, answer | TargetGradeSandboxPage | The page is empty |
| [SandboxCriteriaTable.jsx](../../frontend/src/features/sandbox/components/SandboxCriteriaTable.jsx) | Step 2: how many tasks are left in each criterion | TargetGradeSandbox | You can't say what is coming |
| [DraftScores.jsx](../../frontend/src/features/sandbox/components/DraftScores.jsx) | Step 3: try a score without saving it as real | TargetGradeSandbox | No "what if" |
| [SandboxResult.jsx](../../frontend/src/features/sandbox/components/SandboxResult.jsx) | The answer: "80.4% needed on each remaining task" | TargetGradeSandbox | The maths has no words |
| [CoursePlan.jsx](../../frontend/src/features/sandbox/components/CoursePlan.jsx) | What the terms left need for a final grade | TargetGradeSandbox | Only one term at a time |
| [ClosedTermSandbox.jsx](../../frontend/src/features/sandbox/components/ClosedTermSandbox.jsx) | What shows for a term that is already released | TargetGradeSandboxPage | A closed term shows a sandbox that can't change anything |
| [useTermPlanSaver.js](../../frontend/src/features/sandbox/hooks/useTermPlanSaver.js) | Saves the sandbox a moment after you stop changing it | TargetGradeSandboxPage | A reload loses the plan |
| [pluralTasks.js](../../frontend/src/features/sandbox/lib/pluralTasks.js) | "1 task", "3 tasks" | SandboxCriteriaTable, SandboxResult | "1 tasks" |
| [SubjectGradeHistory.jsx](../../frontend/src/features/history/components/SubjectGradeHistory.jsx) | The chart on Subject Detail | SubjectDetail | No history there |
| [AllSubjectsHistory.jsx](../../frontend/src/features/history/components/AllSubjectsHistory.jsx) | The Dashboard's chart: one line per subject | StudentDashboard | No chart on the Dashboard |
| [AllSubjectsPlot.jsx](../../frontend/src/features/history/components/AllSubjectsPlot.jsx) | Draws those lines and their targets | AllSubjectsHistory | The Dashboard's chart is empty |
| [HistoryCard.jsx](../../frontend/src/features/history/components/HistoryCard.jsx) | The card around a chart | AllSubjectsHistory, SubjectGradeHistory | The charts have no title or buttons |
| [HistoryChart.jsx](../../frontend/src/components/history-chart/HistoryChart.jsx), [HistoryChartPlot.jsx](../../frontend/src/components/history-chart/HistoryChartPlot.jsx), [HistoryPlot.jsx](../../frontend/src/components/history-chart/HistoryPlot.jsx), [HistoryChartFrame.jsx](../../frontend/src/components/history-chart/HistoryChartFrame.jsx) | The chart itself: the line, the axes, the passing line and the box around them | The history cards and the sandbox | No chart can be drawn |
| [HistoryTooltip.jsx](../../frontend/src/components/history-chart/HistoryTooltip.jsx), [HistoryLegend.jsx](../../frontend/src/components/history-chart/HistoryLegend.jsx), [HistoryTable.jsx](../../frontend/src/components/history-chart/HistoryTable.jsx), [HistoryEmpty.jsx](../../frontend/src/components/history-chart/HistoryEmpty.jsx) | What goes with it: the box at a point, the legend, "Show as a table" for people who can't see the chart, and the empty state | The same | The chart is a picture nobody can read aloud |

</details>

<details>
<summary>Plain logic in lib/</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [grades.js](../../frontend/src/lib/grades.js) | The grade. [1.4.5](#145-walkthrough-4-the-grade) | ClosedTermSandbox, CourseGradeCard, CurrentTermRecords and 29 more | No grades anywhere |
| [ruleSettings.js](../../frontend/src/lib/ruleSettings.js) | A rule's settings and their defaults: rounding, tables, empty tasks | ClassRecord, CurrentTermRecords, FinalGradesTab and 27 more | Every school's rule is worked out the same way |
| [gradeStatus.js](../../frontend/src/lib/gradeStatus.js) | What a student sees while a term is being entered, under review, or final | AskTeacher, CourseGradeCard, CurrentTermRecords and 26 more | A released term still shows two grades |
| [rules.js](../../frontend/src/lib/rules.js) | Everything about a rule: its tree, its weights, its checks, its text | AddSubjectForm, ChangeRuleDialog, ClassRecord and 42 more | Rules can't be read or edited |
| [scores.js](../../frontend/src/lib/scores.js) | Is a typed score allowed? Does it still count? | AddTaskForm, AskAboutScoreDialog, DraftScores and 10 more | The box accepts anything |
| [number.js](../../frontend/src/lib/number.js) | Turns text into a number, or `null` | emptyTasks, format, grades and 9 more | `"18"` and `18` give different grades |
| [format.js](../../frontend/src/lib/format.js) | How numbers and dates are written | AllSubjectsHistory, ChangeRuleDialog, ClassRecord and 60 more | 76.50000001% |
| [terms.js](../../frontend/src/lib/terms.js) | Prelim, Midterm and Finals, and which ones a class has | AllSubjectsHistory, ClassRecord, ClosedTermSandbox and 36 more | A two-term class shows three |
| [subjects.js](../../frontend/src/lib/subjects.js) | Turns enrolments into the rows of the subjects table | AllSubjectsHistory, ClassList, EnrolledSubjectsTable and 9 more | The table has nothing to draw |
| [targets.js](../../frontend/src/lib/targets.js) | Which target applies: the term's own, or the default of 90 | CoursePlan, GoalQuestion, SimpleGoal and 6 more | No target line |
| [sandbox.js](../../frontend/src/lib/sandbox.js) | Turns the grade around: which score is needed for this target? | CoursePlan, DraftScores, SandboxCriteriaTable and 5 more | The sandbox can't answer |
| [courseGoal.js](../../frontend/src/lib/courseGoal.js), [coursePlanText.js](../../frontend/src/lib/coursePlanText.js) | The goal for the whole course, the targets that follow it, and the sentence that explains them | CoursePlan and the updates | Only term targets |
| [history.js](../../frontend/src/lib/history.js) | Orders the scores by time, and works out the grade after each one | AllSubjectsHistory, AllSubjectsPlot, HistoryChart and 5 more | The charts have no points |
| [celebration.js](../../frontend/src/lib/celebration.js) | Did this save reach the target just now? | useSubjectDetail | Confetti on every reload |
| [utils.js](../../frontend/src/lib/utils.js) | `cn()`: joins Tailwind classes, and the last one wins | AccountActionsSection, AccountSection, AddSubjectForm and 127 more | Almost no component can be styled |

</details>

<details>
<summary>Shared components, the layout and shadcn/ui</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [DraftInput.jsx](../../frontend/src/components/DraftInput.jsx) | Keeps typing to itself until you leave the box. [1.4.3](#143-walkthrough-2-a-typed-score-is-saved) | SimpleScoreRow, SubjectDetail, TermTaskRow | A request for every key |
| [GradeGauge.jsx](../../frontend/src/components/GradeGauge.jsx) | The ring around a grade | SimpleGrade, SimpleGradeReview, SubjectDetail and 1 more | Grades are only text |
| [TermNavigation.jsx](../../frontend/src/components/TermNavigation.jsx) | The Prelim, Midterm and Finals buttons | OfficialSubjectView, SimpleGoal, SimpleSubjectDetail and 2 more | You stay on one term |
| [SandboxSubjectPicker.jsx](../../frontend/src/components/SandboxSubjectPicker.jsx) | Asks which subject to open in the sandbox | NextStep, Sidebar | The sidebar's Sandbox link leads nowhere |
| [SegmentedToggle.jsx](../../frontend/src/components/SegmentedToggle.jsx) | A row of choices with exactly one pressed | AllSubjectsHistory, GradeRules, RuleDetailPage and 1 more | The term buttons and chart filters are gone |
| [GradeStatusBadge.jsx](../../frontend/src/components/GradeStatusBadge.jsx) | Passing, failing or no grade, in words with a dot | EnrolledSubjectsTable, LinkedStudentCard, OfficialSubjectView and 2 more | Status by colour only |
| [DotBadge.jsx](../../frontend/src/components/DotBadge.jsx) | The pill with a dot that the badges use | AttendanceCard, EnrolledSubjectsTable, GradeStatusBadge and 7 more | The badges have no shape |
| [ErrorBoundary.jsx](../../frontend/src/components/ErrorBoundary.jsx) | Shows "Reload" when a page crashes. Our only class component: React has no hook for this | main | One error makes the whole app white |
| [LoadError.jsx](../../frontend/src/components/LoadError.jsx) | What didn't load, and "Try again" | AttendanceCard, ClassInvitations, ClassRecord and 30 more | A failed page shows nothing |
| [EmptyState.jsx](../../frontend/src/components/EmptyState.jsx) | What to do when a list is empty | AllSubjectsHistory, ClassStudents, ClosedTermSandbox and 29 more | An empty list looks broken |
| [ServerStartingNotice.jsx](../../frontend/src/components/ServerStartingNotice.jsx) | "Starting the server…" after 5 seconds | AddSubjectForm, AddTaskForm, AskAboutScoreDialog and 62 more | A slow start looks like a crash |
| [StaleNotice.jsx](../../frontend/src/components/StaleNotice.jsx) | Says that the page shows older data | PageShell | Old data looks new |
| [RuleProblem.jsx](../../frontend/src/components/RuleProblem.jsx) | What shows when a subject's rule can't be read | CurrentTermRecords, NeedsRule, OfficialSubjectView and 2 more | That subject crashes its page |
| [BackLink.jsx](../../frontend/src/components/BackLink.jsx) | The Back link at the top of a page | GlobalSettings, ParentStudent, ProfessorClassDetail and 5 more | Only the browser's Back |
| [DialogEyebrowTitle.jsx](../../frontend/src/components/DialogEyebrowTitle.jsx) | A dialog's title with its small label | ChangeRuleDialog, DownloadDialog, ImportDialog and 3 more | The dialogs have no title |
| [DisclosureTrigger.jsx](../../frontend/src/components/DisclosureTrigger.jsx) | The button that opens and closes a part of a page | CheckSection, CurrentTermRecords, FormerStudents and 5 more | Folded parts stay folded |
| [BrandMark.jsx](../../frontend/src/components/BrandMark.jsx) | The logo tile | Sidebar | No logo in the sidebar |
| [PageShell.jsx](../../frontend/src/components/layout/PageShell.jsx) | The frame of every signed-in page: sidebar, header, page, footer | GlobalSettings, GradeRules, Help and 15 more | Every page draws its own |
| [Header.jsx](../../frontend/src/components/layout/Header.jsx) | The bar at the top: your name, the bell, and the menu button on a phone | PageShell | On a phone the menu can't be opened |
| [Sidebar.jsx](../../frontend/src/components/layout/Sidebar.jsx) | The menu at the side; it picks the right one for your role | PageShell | No menu |
| [StudentMenu.jsx](../../frontend/src/components/layout/StudentMenu.jsx) | The student's menu, with their subjects in it | Sidebar | Students can't move around |
| [AppSidebarProvider.jsx](../../frontend/src/components/layout/AppSidebarProvider.jsx) | Connects shadcn's sidebar to `useSidebarState` | RequireRole | The sidebar forgets its size |
| [PageHeading.jsx](../../frontend/src/components/layout/PageHeading.jsx) | A page's title | Changelog, GlobalSettings, Help and 11 more | Pages without an `h1` |
| [PageFooter.jsx](../../frontend/src/components/layout/PageFooter.jsx), [MenuIcon.jsx](../../frontend/src/components/layout/MenuIcon.jsx), [menuLink.js](../../frontend/src/components/layout/menuLink.js) | The footer; an icon and the look of a menu entry | PageShell and the menus | Small parts of the frame are gone |
| [button.jsx](../../frontend/src/components/ui/button.jsx), [input.jsx](../../frontend/src/components/ui/input.jsx), [input-group.jsx](../../frontend/src/components/ui/input-group.jsx), [textarea.jsx](../../frontend/src/components/ui/textarea.jsx), [native-select.jsx](../../frontend/src/components/ui/native-select.jsx), [checkbox.jsx](../../frontend/src/components/ui/checkbox.jsx), [radio-group.jsx](../../frontend/src/components/ui/radio-group.jsx), [switch.jsx](../../frontend/src/components/ui/switch.jsx), [toggle.jsx](../../frontend/src/components/ui/toggle.jsx), [toggle-group.jsx](../../frontend/src/components/ui/toggle-group.jsx), [label.jsx](../../frontend/src/components/ui/label.jsx), [field.jsx](../../frontend/src/components/ui/field.jsx) | shadcn/ui: everything you press or type in | Almost every form | Forms can't be drawn |
| [dialog.jsx](../../frontend/src/components/ui/dialog.jsx), [alert-dialog.jsx](../../frontend/src/components/ui/alert-dialog.jsx), [sheet.jsx](../../frontend/src/components/ui/sheet.jsx), [popover.jsx](../../frontend/src/components/ui/popover.jsx), [tooltip.jsx](../../frontend/src/components/ui/tooltip.jsx), [dropdown-menu.jsx](../../frontend/src/components/ui/dropdown-menu.jsx), [context-menu.jsx](../../frontend/src/components/ui/context-menu.jsx) | shadcn/ui: everything that opens on top of the page. Escape closes them, and a dialog keeps the keyboard focus inside | Every dialog and menu | No dialogs or menus |
| [card.jsx](../../frontend/src/components/ui/card.jsx), [table.jsx](../../frontend/src/components/ui/table.jsx), [tabs.jsx](../../frontend/src/components/ui/tabs.jsx), [badge.jsx](../../frontend/src/components/ui/badge.jsx), [avatar.jsx](../../frontend/src/components/ui/avatar.jsx), [item.jsx](../../frontend/src/components/ui/item.jsx), [separator.jsx](../../frontend/src/components/ui/separator.jsx), [collapsible.jsx](../../frontend/src/components/ui/collapsible.jsx), [alert.jsx](../../frontend/src/components/ui/alert.jsx), [empty.jsx](../../frontend/src/components/ui/empty.jsx), [kbd.jsx](../../frontend/src/components/ui/kbd.jsx), [chart.jsx](../../frontend/src/components/ui/chart.jsx), [sidebar.jsx](../../frontend/src/components/ui/sidebar.jsx) | shadcn/ui: everything that holds or shows content | Almost every page | Pages have no cards, tables or sidebar |
| [skeleton.jsx](../../frontend/src/components/ui/skeleton.jsx), [spinner.jsx](../../frontend/src/components/ui/spinner.jsx) | shadcn/ui: the grey shapes while a page loads, and the turning circle on a busy button | Every page that loads | Loading looks like nothing |

</details>

Deeper: [architecture.md](architecture.md), and your chapters at the top of this section.

[↑ Back to 1.4](#14-lead-frontend-developer) · [Next term: 2.4](#24-lead-frontend-developer) ·
[↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 1.5 Lead Test Developer

You defend **how we know it works**: what is checked, with which tool, and what happens when it fails.

**In this section:** [1.5.1 What to know](#151-what-to-know) ·
Walkthroughs: [1.5.2 Pest](#152-walkthrough-1-a-pest-test),
[1.5.3 Vitest](#153-walkthrough-2-two-vitest-tests),
[1.5.4 Playwright](#154-walkthrough-3-a-browser-test) ·
[1.5.5 Change this line](#155-change-this-line) · [1.5.6 Questions](#156-questions) ·
[1.5.7 Your files](#157-your-files)
<br>**Next term:** [2.5 Midterm](#25-lead-test-developer) · [3.5 Final](#35-lead-test-developer)
<br>**Your chapters:** [testing.md](testing.md), [qa.md](features/qa.md)

### 1.5.1 What to know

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

[↑ Back to 1.5](#15-lead-test-developer)

### 1.5.2 Walkthrough 1: a Pest test

[ScoresTest.php](../../backend/tests/Feature/Api/ScoresTest.php) tests the request of
[1.3.2](#132-walkthrough-1-the-api-saves-a-score). Every test has three steps: **arrange** what it needs,
**act** once, **assert** what must be true.

**Arrange.** This runs before *each* test in the file:

<!-- excerpt: backend/tests/Feature/Api/ScoresTest.php -->
```php
uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost:5173');
    $this->student = User::factory()->create();
    $this->professor = User::factory()->professor()->create(['name' => 'Prof. Maria Santos']);
    // …
    $this->enrolment = Enrolment::factory()->create([
        'school_class_id' => $class->id, 'student_id' => $this->student->id, 'desired_final_grade' => 90,
    ]);
    $this->task = Task::factory()->create([
        'school_class_id' => $class->id, 'criterion_key' => 'AT', 'title' => 'AT 1', 'max_score' => 50,
    ]);
    $this->url = "/api/enrolments/{$this->enrolment->id}";
});
```

1. **`uses(RefreshDatabase::class)`** builds the tables from our migrations, and undoes each test's rows when it
   ends. So no test sees another's data, and they can run in any order.
2. **`User::factory()->create()`** makes a made-up student and saves it. `->professor()` is a variation written in
   [UserFactory.php](../../backend/database/factories/UserFactory.php).
3. **`['max_score' => 50]`** sets only what this test cares about. The factory fills in the rest.

**Act and assert:**

<!-- excerpt: backend/tests/Feature/Api/ScoresTest.php -->
```php
it('saves a score and keeps when the task was first scored', function () {
    $this->actingAs($this->student)->putJson("{$this->url}/scores/{$this->task->id}", ['studentReportedScore' => '42'])
        ->assertOk()
        ->assertJsonPath('data.studentReportedScore', 42);
    $first = Score::sole()->student_scored_at;

    $this->travel(5)->minutes();
    $this->actingAs($this->student)->putJson("{$this->url}/scores/{$this->task->id}", ['studentReportedScore' => '45'])
        ->assertOk();
    expect(Score::sole()->student_reported_score)->toBe(45)
        ->and(Score::sole()->student_scored_at->equalTo($first))->toBeTrue();
});
```

4. **`actingAs($this->student)`** is "signed in as". **`putJson(…)`** sends a real request through the whole of
   Laravel: route, middleware, Form Request, controller. Only the network is missing.
5. **`assertJsonPath('data.studentReportedScore', 42)`** looks inside the answer. We sent the text `'42'`, and a
   number must come back.
6. **`Score::sole()`** is the one row in the table. It fails if there are none, or two.
7. **`$this->travel(5)->minutes()`** moves the clock. Without it, both saves would happen in the same second, and the
   last line would prove nothing.
8. **The last two lines** are the promise in the name: the score is new, and the time is still the first one.

**The same test with many inputs:**

<!-- excerpt: backend/tests/Feature/Api/ScoresTest.php -->
```php
it('checks the score against the task\'s maximum', function (mixed $value) {
    $this->actingAs($this->student)->putJson("{$this->url}/scores/{$this->task->id}", ['studentReportedScore' => $value])
        ->assertUnprocessable()
        ->assertJsonPath('errors.studentReportedScore.0', 'Enter a score between 0 and 50.');
})->with(['above the maximum' => '51', 'not digits' => 'abc', 'negative' => '-1', 'a decimal' => '12.5', 'too many digits' => '007', 'a number, not text' => 12]);
```

9. **`->with([...])`** is a dataset: one test, run six times. The names show which one failed.
10. **`'51'` and the maximum 50** is boundary testing. The mistakes live at the edge, so we test just past it.

**Say it in one breath:** "Factories make a student with a class and a task. The test sends what the app sends, checks
the answer, then checks the row."

Pest's own pages: [hooks](https://pestphp.com/docs/hooks), [datasets](https://pestphp.com/docs/datasets).

[↑ Back to 1.5](#15-lead-test-developer) · The code it tests: [1.3.2](#132-walkthrough-1-the-api-saves-a-score)

### 1.5.3 Walkthrough 2: two Vitest tests

**One hook, no screen.** [useApiAction.test.jsx](../../frontend/src/hooks/useApiAction.test.jsx) proves that a double
click can't save twice ([1.4.4](#144-walkthrough-3-the-two-data-hooks)).

<!-- excerpt: frontend/src/hooks/useApiAction.test.jsx -->
```jsx
it("can't send the same write twice", async () => {
    const answer = deferred();
    const action = vi.fn(() => answer.promise);
    const { result } = renderHook(() => useApiAction(action));

    let second;
    act(() => {
        result.current.run("a");
        second = result.current.run("b");
    });
    await expect(second).resolves.toEqual({ ok: false, error: null });
    await act(async () => answer.resolve());
    expect(action).toHaveBeenCalledTimes(1);
    expect(action).toHaveBeenCalledWith("a");
});
```

1. **`deferred()`** is a promise we finish by hand. It stands for a server that hasn't answered yet.
2. **`vi.fn(…)`** is a fake function that remembers each call. It takes the place of `addSubject`.
3. **`renderHook`** runs the hook without a component. `result.current` is what it returns now.
4. **`act(() => { … })`** tells React "this changes state", so React finishes its work before we look.
5. **Two `run` calls in a row** are the double click. The second gets `ok: false`.
6. **`toHaveBeenCalledTimes(1)`** is the point of the test: the write left once, and it was `"a"`.

**One component, with a pretend API.**
[CurrentTermRecords.test.jsx](../../frontend/src/features/term-records/components/CurrentTermRecords.test.jsx) checks
what the student sees when the server says no.

<!-- excerpt: frontend/src/features/term-records/components/CurrentTermRecords.test.jsx -->
```jsx
it("goes back to the saved score with the API's reason when it says no", async () => {
    renderRecords({
        routes: {
            "PUT /enrolments/:id/scores/:taskId": () => ({
                status: 422,
                data: {
                    message: "This task has an official score.",
                    errors: { studentReportedScore: ["This task has an official score."] },
                },
            }),
        },
    });
    const input = screen.getByLabelText(TLA_1);
    await commit(input, "70");

    expect(await screen.findByText("This task has an official score.")).toBeTruthy();
    expect(input.value).toBe("");
    expect(task("TLA", "TLA-1").studentReportedScore).toBeNull();
});
```

7. **`routes`** is the pretend server: for this address, answer 422. [api.js](../../frontend/src/test/api.js) `fakeApi`
   puts it in place of the part of Axios that sends requests. The rest of our code is the real one.
8. **`getByLabelText(TLA_1)`** finds the box by its label, as a screen reader does. If someone removes the label, this
   test fails, and it should.
9. **`await commit(input, "70")`** types 70 and leaves the box.
10. **`findByText`** waits for the message to appear. `getBy…` looks once; `findBy…` keeps looking for a few seconds.
11. **The last two lines** check that the box is empty again, and that the page's own copy is too.

**Both use a frozen date.** [setup.js](../../frontend/src/test/setup.js) sets it to 11 November 2026 before each test:

<!-- excerpt: frontend/src/test/setup.js -->
```js
function freezeDate() {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(FIXED_NOW);
}
```

12. **`toFake: ["Date"]`** stops only the date. Timers still run, so waiting works. Without this, a test about "this
    semester" would pass today and fail in January.

**Say it in one breath:** "Vitest runs our real code with a pretend server. We decide the answer, then check what the
student would see."

Library facts here: [`renderHook` and `act`](https://testing-library.com/docs/react-testing-library/api),
[`vi`](https://vitest.dev/api/vi.html).

[↑ Back to 1.5](#15-lead-test-developer) · The code they test: [1.4.3](#143-walkthrough-2-a-typed-score-is-saved),
[1.4.4](#144-walkthrough-3-the-two-data-hooks)

### 1.5.4 Walkthrough 3: a browser test

[subjects.spec.js](../../frontend/e2e/subjects.spec.js) does in a real browser what you would do by hand in the demo.
Nothing is pretend: it builds the app, starts Laravel, and makes a SQLite database of its own.

<!-- excerpt: frontend/e2e/subjects.spec.js -->
```js
test.use({ storageState: SESSIONS.subjects });

test("a subject from adding it to removing it", async ({ page }) => {
    await addSubject(page, "E2E101");
    // …
    await page.getByRole("link", { name: "Open E2E101" }).click();
    const expected = page.getByLabel(/^Expected grade:/);
    await expect(expected).toHaveAttribute("aria-label", "Expected grade: no grade yet");
    await page.getByRole("button", { name: "Add custom task", exact: true }).click();
    await page.getByLabel("Sandbox task name").fill("Recitation");
    await page.getByLabel("Maximum score").fill("25");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    const score = page.getByLabel(/^Private score for .*Recitation$/);
    await expect(score).toBeVisible();
    // …
    await score.fill("12.5");
    await expect(page.getByText("Enter a score between 0 and 25.")).toBeVisible();
    await score.fill("20");
    await score.press("Enter");
    await expect(expected).not.toHaveAttribute("aria-label", "Expected grade: no grade yet");
```

1. **`storageState`** opens the browser already signed in. [setup.js](../../frontend/e2e/setup.js) registered the student
   once and saved the cookies, so each test doesn't sign in again.
2. **`addSubject(page, "E2E101")`** is a helper in [helpers.js](../../frontend/e2e/helpers.js) that fills in the form and
   waits for the new row.
3. **`getByRole("link", { name: … })`** finds things the way a person or a screen reader does: by what they are and what
   they say. A CSS class could change without the user noticing, so we don't use one.
4. **`await expect(…).toBeVisible()`** waits. It tries again until the thing is there, up to 10 seconds
   ([playwright.config.js](../../frontend/playwright.config.js)). So there is no `sleep` anywhere.
5. **`fill("12.5")`** is the unhappy path, in the middle of the happy one: refused as it is typed.
6. **The last line** proves the whole chain. The grade appeared, so the score went to MySQL's stand-in and the maths ran.

The end of the same test:

<!-- excerpt: frontend/e2e/subjects.spec.js -->
```js
await page.reload();
await expect(page.getByLabel(/^Private score for .*Recitation$/)).toHaveValue("20");
// …
await page.getByRole("button", { name: "Yes, remove it" }).click();
await expect(page.getByRole("link", { name: "Open E2E101" })).toHaveCount(0);
```

7. **`reload()`, then the value is still 20**: it came from the database, not from the page's memory.
8. **`toHaveCount(0)`** waits until the subject is gone.

**Say it in one breath:** "It signs in, adds a subject, scores it, reloads, and removes it. If any part between the button
and the database breaks, this fails."

Playwright's own pages: [waiting](https://playwright.dev/docs/actionability),
[assertions](https://playwright.dev/docs/test-assertions).

[↑ Back to 1.5](#15-lead-test-developer) · The same steps by hand: [1.6](#16-demo-script)

### 1.5.5 Change this line

Two kinds here: break the *app* and say which test notices, or break the *test* and say why it fails. All but the last
were tried on 2027-01-02, and everything was put back.

<details>
<summary><b>In ScoresTest, delete <code>uses(RefreshDatabase::class)</code>. What happens?</b></summary>

- All 33 tests fail. The database in memory starts empty, without even the tables
</details>

<details>
<summary><b>In ScoresTest, change <code>'max_score' => 50</code> to 40. What happens?</b></summary>

- 9 tests fail. 42 and 45 are now too high, and the message says "0 and 40"
- "can't change a task with an official score" fails as well: 45 is refused for being above the maximum, before the
  official score is even looked at. Order matters
</details>

<details>
<summary><b>In TestCase.php, delete <code>travelTo</code>. What happens?</b></summary>

- 38 of the API's 1,268 tests fail today, because they expect November
- The factories make classes in the first semester of 2026–2027. In January it has ended, so students can't change them
- This is why tests must not depend on today's date
</details>

<details>
<summary><b>The app stops refreshing after Add subject. Which test notices?</b></summary>

- Not Pest: the API is right. Not Vitest: 178 tests of these pages pass
- Playwright does. It looks for the new subject's link and gives up after 10 seconds
- It is a real gap in the component tests, and a good example of why there are three levels
</details>

<details>
<summary><b>The API forgets the unique key on <code>scores</code>. Which test notices?</b></summary>

- 18 Pest tests, when a professor saves a class record
- No Vitest test can: there is no database in them
</details>

<details>
<summary><b>The grade isn't divided by the weights. Which test notices?</b></summary>

- 21 Vitest tests in [grades.test.js](../../frontend/src/lib/grades.test.js), in a few seconds, and they name the case
- The maths isn't in the API, so Pest can't notice
</details>

<details>
<summary><b>Someone deletes the <code>DB_CONNECTION</code> and <code>DB_DATABASE</code> lines in phpunit.xml. What happens? Don't try this one.</b></summary>

- The tests would use the database in `.env`: our own MySQL
- `RefreshDatabase` runs `migrate:fresh` first, which drops every table. Your data would be gone
- So these lines are a safety lock. Nobody changes them without asking
</details>

[↑ Back to 1.5](#15-lead-test-developer)

### 1.5.6 Questions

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

<details>
<summary><b>"Add a test for me now. Where does it go?"</b></summary>

- A rule of the API: the `…Test.php` of that address, beside the closest case. Copy its shape and change one thing
- A function: the `.test.js` beside it
- Run only that file: `vendor/bin/pest tests/Feature/Api/ScoresTest.php`, or `npx vitest run src/lib/grades.test.js`
- Make it fail once before you trust it
</details>

<details>
<summary><b>"How do you know a test really tests something?"</b></summary>

- Break the line it protects and run it. If it still passes, it proves nothing
- We did that for the lines in "Change this line". Two of them changed nothing that a test sees, and we say so
</details>

<details>
<summary><b>"What is a factory, and why not use the seed data in tests?"</b></summary>

- A factory makes one made-up row, with only what the test sets. Reading the test tells you everything
- The seed data is for people. If a test used it, changing the demo would break the test
</details>

<details>
<summary><b>"What is mocked, and what is real?"</b></summary>

- Vitest: the server is pretend, the React code and the maths are real
- Pest: Laravel and the database are real (SQLite). Emails are caught, not sent
- Playwright: everything is real, on a database of its own
</details>

<details>
<summary><b>"Why does nothing in your browser test wait for 2 seconds?"</b></summary>

- `expect(…).toBeVisible()` asks again and again until it is true, and goes on at once
- A fixed wait is too short on a slow day, and too long on every other day
</details>

<details>
<summary><b>"How many tests, and how long do they take?"</b></summary>

- Run them and read the last line. The number changes with almost every merge, so don't learn it
- Know the order: Vitest and Pest have hundreds to thousands, Playwright has a few dozen. Most of them are fast and
  small, and a few are slow and wide
</details>

<details>
<summary><b>"A test fails only sometimes. What do you do?"</b></summary>

- Don't just run it again until it is green. Find what it depends on: the time, the order, a slow computer
- Our usual causes: today's date, and a busy computer that made a page take longer than the wait
</details>

<details>
<summary><b>"What does CI run, and when?"</b></summary>

- On every pull request and on `main`: the front-end job, the back-end job, and the browser tests
  ([ci.yml](../../.github/workflows/ci.yml))
- Red means nobody merges until it is fixed
</details>

<details>
<summary><b>"Show me a defect you found."</b></summary>

- Use the four parts: steps, expected, happened, evidence. Then the fix and the test that now covers it
- Pick one before the defense and know it well. Our new ones go to GitHub Issues
</details>

[↑ Back to 1.5](#15-lead-test-developer)

### 1.5.7 Your files

The set-up and helpers every test needs, and the tests of the prelim. The full list, one line for each test file, is in
[testing.md](testing.md).

<details>
<summary>Set-up and helpers</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [phpunit.xml](../../backend/phpunit.xml) | Pest's settings: SQLite in memory, no real emails, a cheaper password hash so tests are fast | `vendor/bin/pest` | The tests would use your own database |
| [Pest.php](../../backend/tests/Pest.php) | Says that Feature tests start Laravel, and Unit tests don't | Pest, at the start | `$this->getJson()` doesn't exist |
| [TestCase.php](../../backend/tests/TestCase.php) | Sets every API test's clock to 11 November 2026 | Every Feature test | 38 API tests fail in January |
| [setup.js](../../frontend/src/test/setup.js) | The same date for the front end | vite.config.js | Tests depend on today |
| [fixedDate.js](../../frontend/src/test/fixedDate.js) | That date, in one place | setup.js and many tests | Each test has its own date |
| [api.js](../../frontend/src/test/api.js) | `fakeApi`: the pretend server | Almost every component test | Component tests need a real Laravel |
| [browser.js](../../frontend/src/test/browser.js) | What each component test starts with: a signed-in student, and the browser features jsdom lacks | Every component test | Charts and dialogs crash in tests |
| [apiFixtures.js](../../frontend/src/test/apiFixtures.js), [fixtures.js](../../frontend/src/test/fixtures.js), [seedDb.json](../../frontend/src/test/seedDb.json) | Made-up records: as the API sends them, and as the grade maths reads them | The component and maths tests | Each test writes its own subject |
| [playwright.config.js](../../frontend/playwright.config.js) | Starts our API and the built app on their own ports, and says how long to wait | `npx playwright test` | Nothing to test against |
| [ownApi.js](../../frontend/e2e/ownApi.js) | Where the browser tests keep their data: a SQLite file of their own | playwright.config.js, startApi.js | They could write in your database |
| [startApi.js](../../frontend/e2e/startApi.js), [startApp.js](../../frontend/e2e/startApp.js) | Make that database again with the seed data, then start the API and the app | playwright.config.js | You start both by hand |
| [setup.js](../../frontend/e2e/setup.js) | Registers two students and signs in Ysa, once | Playwright, first | Every test signs in, and hits the limit of 5 a minute |
| [helpers.js](../../frontend/e2e/helpers.js) | Steps that many browser tests share: register, sign in, add a subject | Every `.spec.js` | The same lines in each file |
| [testData.js](../../frontend/e2e/testData.js) | Makes records with our factories, for a test that starts in the middle of a story | The role tests | Each test clicks through a whole term first |

</details>

<details>
<summary>The tests of the prelim</summary>

| File | What it checks | Without it |
| --- | --- | --- |
| [EnrolmentTest.php](../../backend/tests/Feature/Api/EnrolmentTest.php) | Add, list, open and remove a subject | A change here can break Add subject unseen |
| [ScoresTest.php](../../backend/tests/Feature/Api/ScoresTest.php) | Custom tasks, scores, targets and the sandbox. [1.5.2](#152-walkthrough-1-a-pest-test) | A student could write over an official score |
| [RulesTest.php](../../backend/tests/Feature/Api/RulesTest.php) | Create, edit, duplicate and delete a rule | A rule could be saved with weights of 120% |
| [RuleSettingsTest.php](../../backend/tests/Feature/Api/RuleSettingsTest.php) | A rule's settings are kept and checked | Rounding could be lost on save |
| [ChangeRuleTest.php](../../backend/tests/Feature/Api/ChangeRuleTest.php) | A subject moves to another rule with its tasks | Tasks could disappear |
| [CourseGoalTest.php](../../backend/tests/Feature/Api/CourseGoalTest.php) | The goal for the course and its targets | A goal could be lost |
| [ErrorFormatTest.php](../../backend/tests/Feature/Api/ErrorFormatTest.php) | Every error is JSON, and a 500 shows no details | A crash could show our code to a visitor |
| [MalformedRequestsTest.php](../../backend/tests/Feature/Api/MalformedRequestsTest.php) | Sends the wrong kind of value to every field of every write | Strange input gives a 500 |
| [Models/](../../backend/tests/Feature/Models/) | Each model's relations, casts and defaults, one file per model | A renamed column breaks a screen |
| [Unit/](../../backend/tests/Unit/) | Small classes without a database: the rule maths, matching tasks, passwords | The browser and the API could disagree on a rule |
| [grades.test.js](../../frontend/src/lib/grades.test.js) | The grade, with numbers worked out by hand | A wrong grade looks right |
| [useApiAction.test.jsx](../../frontend/src/hooks/useApiAction.test.jsx) | One write at a time. [1.5.3](#153-walkthrough-2-two-vitest-tests) | Double clicks save twice |
| [useApiData.test.jsx](../../frontend/src/hooks/useApiData.test.jsx) | Loading, errors, reading again, cancelling | A late answer lands on the wrong page |
| [CurrentTermRecords.test.jsx](../../frontend/src/features/term-records/components/CurrentTermRecords.test.jsx) | Entering a score, and what the student reads when it fails | A refused score stays on screen |
| [subjects.spec.js](../../frontend/e2e/subjects.spec.js) | The whole story in a browser. [1.5.4](#154-walkthrough-3-a-browser-test) | Parts that work alone may not work together |

</details>

Deeper: [testing.md](testing.md), [backend.md](backend.md) (what the API tests go through).

[↑ Back to 1.5](#15-lead-test-developer) · [Next term: 2.5](#25-lead-test-developer) ·
[↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 1.6 Demo script

**Use it with:** [1.1 The life of one request](#112-the-life-of-one-request) ·
[1.7 Still missing](#17-still-missing)
<br>**Next term:** [2.6 Midterm](#26-demo-script) · [3.6 Final](#36-demo-script)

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

Who explains which step:

| Steps | Who | Explained in |
| --- | --- | --- |
| 1 | PM | [1.1.1 The three tiers](#111-the-three-tiers) |
| 2 and 3 | FE, then BE | [1.4.2 The Add Subject form](#142-walkthrough-1-the-add-subject-form), [1.3.4 The table and the Add subject write](#134-walkthrough-3-from-a-table-to-a-new-row) |
| 4 to 8 | FE, then BE | [1.4.3 A typed score is saved](#143-walkthrough-2-a-typed-score-is-saved), [1.3.2 The API saves a score](#132-walkthrough-1-the-api-saves-a-score) |
| 9 | FE | [1.4.5 The grade](#145-walkthrough-4-the-grade), [sandbox.md](features/sandbox.md) |
| 10 and 11 | BE | [grade-rules.md](features/grade-rules.md) |
| 12 | T | [1.5.4 A browser test](#154-walkthrough-3-a-browser-test) does the same by itself |

[↑ Back to 1.6](#16-demo-script) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 1.7 Still missing

| Role | Missing | Say this if asked |
| --- | --- | --- |
| PM | Personas and user journeys (Week 3, T-JM-104) | The roles and flows are in `SPEC.md`; the persona sheets aren't written |
| BE | A Bruno collection for the API (Week 4, T-JM-100) | Every endpoint is described in `spec/api.md` and tested in Pest; the collection isn't made |
| T | A written Test Plan (Week 4, T-JM-103) | The tools and tests are there; the plan as a document isn't |
| T | Defects logged as GitHub Issues (Week 5) | Tasks were tracked on our board; new defects go to Issues |

[Next term: 2.7](#27-still-missing) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

---

# Part 2. Midterm: only the right people get in, and everyone can use it

Date of the defense: _not set yet_

**Course weeks 7–11, Audit 2, and the API security exam.** Four subjects: signing in and access,
security, accessibility and usability, and speed.

**Go to your part:** [2.1 Everyone](#21-everyone) · [2.2 PM](#22-project-manager) ·
[2.3 BE](#23-lead-backend-developer) · [2.4 FE](#24-lead-frontend-developer) ·
[2.5 T](#25-lead-test-developer) · [2.6 Demo](#26-demo-script) · [2.7 Still missing](#27-still-missing)
· [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 2.1 Everyone

**In this section:** [2.1.1 The two questions](#211-two-questions-the-api-asks-every-time) ·
[2.1.2 The checks](#212-the-checks-a-request-passes) ·
[2.1.3 What each check answers](#213-what-each-check-answers) ·
[2.1.4 When a grade is final](#214-when-a-grade-is-final) ·
[2.1.5 Questions](#215-questions-for-everyone)
<br>**Other terms:** [1.1 Prelim](#11-everyone) · [3.1 Final](#31-everyone)

### 2.1.1 Two questions the API asks every time

- **Authentication: who are you?** Answered by the sign-in cookie. No answer: **401**.
- **Authorization: may you do this?** Answered by your role, then by the record. No: **403** or **404**.

[↑ Back to 2.1](#21-everyone)

### 2.1.2 The checks a request passes

```mermaid
flowchart TB
    R["A student saves a score"] --> C["Forged by another site?<br/>419"]
    C --> A["Signed in?<br/>401"]
    A --> T["Too many requests?<br/>429"]
    T --> S["Still the account this tab shows?<br/>409"]
    S --> N["Account open, and the<br/>Privacy Notice agreed to?<br/>403"]
    N --> O["Right role?<br/>403"]
    O --> E["Does the record exist?<br/>404"]
    E --> P["Yours?<br/>404, or 403 if you may only read it"]
    P --> V["Valid?<br/>422"]
    V --> K["Controller"]
```

- **The order matters.** The cheap questions come first, and nothing looks up a record before we know who
  asks. So someone of the wrong role gets the same answer whether or not the record exists.
- **Where it is written:** the group in [api.php](../../backend/routes/api.php) names the checks, and
  [app.php](../../backend/bootstrap/app.php) puts them in this order.
- **Signing in** is checked too, without the questions about an account: our own site only (403), and a limit
  on tries (429).
- **On the live site** one more comes first: did it come through our own address? The API's own address answers
  nobody else.

[↑ Back to 2.1](#21-everyone) · The same request in React: [2.4.3](#243-walkthrough-2-the-guard-in-front-of-each-page)

### 2.1.3 What each check answers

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

[↑ Back to 2.1](#21-everyone)

### 2.1.4 When a grade is final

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

| The term is | The professor | The student sees |
| --- | --- | --- |
| **Entering scores** | Types scores | Official and expected grade, a target, the sandbox |
| **Under review** | Answers questions, corrects scores | One official grade, and why it differs from their own. No target any more |
| **Finalized** | Can only reopen it, with a reason | The final grade, and nothing to type in |

- **Each term moves on its own.** Prelim can be final while Midterm is still being entered.
- The class has a status too. It sums up its terms, and nobody sets it by hand.

[↑ Back to 2.1](#21-everyone) · In code: [2.3.4](#234-walkthrough-3-finalizing-a-term) ·
[2.2.3](#223-walkthrough-2-what-a-student-sees)

### 2.1.5 Questions for everyone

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

<details>
<summary><b>"What is the difference between 401, 403, 404, 419, 422 and 429?"</b></summary>

- 401: we don't know who you are. 403: we know, and the answer is no
- 404: it isn't there, or it isn't yours to know about
- 419: the request didn't prove that it came from our own page
- 422: you may do this, but what you typed isn't valid. 429: too many tries, wait
</details>

<details>
<summary><b>"Who is the administrator?"</b></summary>

- There isn't one. The role was removed on 2026-12-23: nobody can read everyone's grades from the app
- What an administrator would do, such as closing an account or setting a temporary password, is a command on
  the server. Each one writes a line in the activity log
  ([AuditTrail.php](../../backend/app/Support/AuditTrail.php))
</details>

<details>
<summary><b>"Anyone can register as a professor. Isn't that a hole?"</b></summary>

- They reach nobody's data: a class starts empty, and each student joins it themselves, with the code or by
  accepting an invitation
- They show as "Not verified" until they type the code the school gives its professors
- It is a risk we know and accepted. [RED_TEAM_REVIEW.md](../RED_TEAM_REVIEW.md) lists it under "Still open"
</details>

[↑ Back to 2.1](#21-everyone) · [Next term: 3.1](#31-everyone) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 2.2 Project Manager

You defend **the decisions about risk**: what could go wrong, what we checked, what we fixed, and
what we accepted. You also own the AT2 report.

**In this section:** [2.2.1 What to know](#221-what-to-know) ·
Walkthroughs: [2.2.2 the consent gate](#222-walkthrough-1-the-consent-gate),
[2.2.3 what a student sees](#223-walkthrough-2-what-a-student-sees),
[2.2.4 a final term](#224-walkthrough-3-a-final-term-stays-final) ·
[2.2.5 Change this line](#225-change-this-line) · [2.2.6 Questions](#226-questions) ·
[2.2.7 The usability session and the AT2 report](#227-the-usability-session-and-the-at2-report) ·
[2.2.8 Your files](#228-your-files)
<br>**Other terms:** [1.2 Prelim](#12-project-manager) · [3.2 Final](#32-project-manager)
<br>**Your chapters:** [architecture.md](architecture.md), and [parent.md](features/parent.md) as second

### 2.2.1 What to know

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
  finalizes it. After that nobody can change it unless the professor reopens it with a reason
  ([2.1.4](#214-when-a-grade-is-final)).
- **What the accessibility audit found.** All 95 screens were checked on 2027-01-02. Of the 15 findings of
  the first audit, 14 are fixed. Of the 8 new ones the worst is that the class record shows no student at 200%
  zoom. Each has a task ([ACCESSIBILITY_AUDIT.md](../ACCESSIBILITY_AUDIT.md)).
- **How fast it is.** On a computer each page we measured shows its main text within a second. On a slow
  phone it takes 3 to 4.5 seconds, over the 2.5 we aim for. That was measured in November 2026, before the
  API ([LOAD_PERFORMANCE.md](../LOAD_PERFORMANCE.md)).
- **How a finding becomes a fix.** The finding, a task on the board, a branch, a test that fails
  without the fix, a pull request.
- **The usability session,** once it is done: who took part, the tasks, and the numbers.

[↑ Back to 2.2](#22-project-manager)

### 2.2.2 Walkthrough 1: the consent gate

*From the Backend Lead's code.* [EnsureAccountIsUsable.php](../../backend/app/Http/Middleware/EnsureAccountIsUsable.php)
runs on every request of someone who is signed in. This is where consent is enforced:

<!-- excerpt: backend/app/Http/Middleware/EnsureAccountIsUsable.php -->
```php
public const ALWAYS_ALLOWED = ['user.show', 'user.password', 'logout'];

/** The routes an account without consent may still call (SPEC.md §6). */
public const WITHOUT_CONSENT = [...self::ALWAYS_ALLOWED, 'user.consent', 'user.export', 'user.destroy'];

public function handle(Request $request, Closure $next): Response
{
    $user = $request->user();
    // …
    if ($user->status === 'deactivated') {
        abort(403, 'This account is deactivated. Contact your school.');
    }
    if ($user->must_change_password && ! $request->routeIs(...self::ALWAYS_ALLOWED)) {
        abort(403, 'Choose a new password to continue.');
    }
    if (! $request->routeIs(...self::WITHOUT_CONSENT) && ! PrivacyConsent::isGiven($user)) {
        abort(403, 'Agree to the Privacy Notice to continue.');
    }

    return $next($request);
}
```

1. **`WITHOUT_CONSENT`** is the whole list of what an account can do before anyone agreed: see who it is,
   change its password, sign out, answer the question, download its data, and delete itself. Someone who
   never agrees can still take their data and leave.
2. **`$request->user()`** is the person the sign-in cookie belongs to.
3. **`abort(403, …)`** stops here. The controller never runs, so there is nothing to forget in each screen.
4. **`PrivacyConsent::isGiven($user)`** asks for a yes to *this version* of the notice. For a student under
   18, it has to be a parent's or guardian's yes.
5. **`return $next($request)`** means "go on to the next check".

**Say it in one breath:** "One check in front of everything. Without a yes to the Privacy Notice, an account
can only answer, take its data, or leave."

[↑ Back to 2.2](#22-project-manager) · All the checks: [2.1.2](#212-the-checks-a-request-passes)

### 2.2.3 Walkthrough 2: what a student sees

*From the Frontend Lead's code.* [gradeStatus.js](../../frontend/src/lib/gradeStatus.js) turns the API's three
words into what each screen shows:

<!-- excerpt: frontend/src/lib/gradeStatus.js -->
```js
const STAGES = { under_review: "review", finalized: "final" };
// …
export function getGradeStage(enrolment, termKey) {
    return STAGES[getTermGrade(enrolment, termKey).gradeStatus] ?? "entering";
}
// …
export function showsExpected(enrolment, termKey) {
    return getGradeStage(enrolment, termKey) === "entering";
}
// …
export function getClosedMessage(enrolment, termKey) {
    if (getGradeStage(enrolment) === "final") return SUBJECT_FINALIZED_MESSAGE;
    if (termKey && getGradeStage(enrolment, termKey) === "final") {
        const terms = getClassTerms(enrolment.class.gradingPeriods);
        return `${getTermLabel(termKey, terms)} is finalized, so it can't be changed.`;
    }
    return enrolment?.canEdit === false ? SEMESTER_ENDED_MESSAGE : null;
}
```

1. **`?? "entering"`**: a student's own subject has no status at all, so it counts as "entering", and stays
   open.
2. **`showsExpected`** is one question that many screens ask: is there still something to expect? Once the
   professor releases the term, the answer is no, and the target and the sandbox go away.
3. **`getClosedMessage`** answers with the reason, or `null` when the student can still change it. It asks
   about the whole class first, then the term, then the semester: the biggest reason wins.
4. **The words are the API's own.** If a screen is a minute old and the student saves anyway, the API refuses
   with the same sentence.

**Say it in one breath:** "The API says where the term is. This file says what that means for the student, in
one place, so two screens can never disagree."

[↑ Back to 2.2](#22-project-manager) · Deeper: [2.1.4](#214-when-a-grade-is-final)

### 2.2.4 Walkthrough 3: a final term stays final

*From the Test Lead's code.* [TermGradeStatusTest.php](../../backend/tests/Feature/Api/TermGradeStatusTest.php)
tries all 18 ways a professor can change a term, after that term was finalized:

<!-- excerpt: backend/tests/Feature/Api/TermGradeStatusTest.php -->
```php
it('refuses a write to a finalized term and changes nothing', function (Closure $write) {
    $this->class->update(['attendance' => attendanceSettings()]);
    termsAre(['prelim' => 'finalized', 'midterm' => 'entering', 'finals' => 'entering']);
    [$method, $path, $body] = $write->call($this, 'prelim');
    $before = termRows();

    $this->actingAs($this->professor)->{$method.'Json'}('/api'.$path, $body)
        ->assertForbidden()
        ->assertJsonPath('message', 'Prelim is finalized. Reopen it to make changes.')
        ->assertJsonPath('terms', ['prelim']);

    expect(termRows())->toBe($before);
})->with('term writes');
```

1. **`->with('term writes')`** is a list higher up in the file: a new task, an official score, an attendance
   mark, a reply, and so on. The test runs once for each, so this is 18 tests.
2. **`termsAre([...])`** puts Prelim at finalized and leaves the other two open.
3. **`$before = termRows()`** copies every row that could change, before the request.
4. **`assertForbidden()`** is 403. The next line checks the words the professor reads.
5. **`expect(termRows())->toBe($before)`** is the important one: the answer was no, *and* nothing was written.
   An app can say no and still have saved half of it.
6. The test after it, "allows the same write to an open term", sends the same 18 to Midterm. Without it, an API
   that refuses everything would pass.

**Say it in one breath:** "It finalizes Prelim, tries everything a professor can do to it, and checks that each
one is refused and that not one row moved."

[↑ Back to 2.2](#22-project-manager) · Deeper: [2.3.4](#234-walkthrough-3-finalizing-a-term)

### 2.2.5 Change this line

Each was tried on 2027-01-02, as in the [prelim](#125-change-this-line): changed, tested, and put back.

<details>
<summary><b>In EnsureAccountIsUsable, delete the consent check. What happens?</b></summary>

- An account nobody agreed for can read and save everything through the API
- Six tests fail, all in PrivacyConsentTest. One is "opens only the consent screen and what it offers"
- React would still show only the consent screen. That is why we need both: the screen for people, the check for
  everyone else
</details>

<details>
<summary><b>In gradeStatus.js, forget <code>under_review</code>. What happens?</b></summary>

- A released term looks as if scores were still being entered: a target, a sandbox, and two grades
- 62 front-end tests fail. One is simply "reads under_review as review"
- Nothing in the database is wrong. Only what we tell the student is
</details>

<details>
<summary><b>Let a professor release a term with unread questions. What happens?</b></summary>

- In `GradeStatus`, that is the line `ensureQuestionsAcknowledged`. Without it, a student who asked about a
  score can see it become final without an answer
- Three tests fail. One is "waits only for the questions on the term's own tasks"
</details>

[↑ Back to 2.2](#22-project-manager)

### 2.2.6 Questions

<details>
<summary><b>"Which risk did you decide to accept, and why?"</b></summary>

- Open "Still open" in [RED_TEAM_REVIEW.md](../RED_TEAM_REVIEW.md) and pick one you can explain
- Say how likely it is, how bad it would be, and what fixing it would cost
- An easy one: anyone can register as a professor. They see nobody's data until a student joins their class,
  and they show as "Not verified"
</details>

<details>
<summary><b>"What was the worst thing your security review found?"</b></summary>

- A student who left a class erased their official scores and the history of them. The professor's record was
  gone. Now leaving only ends the access, and the class keeps the record
- Another one: any professor could put a student in a class without asking. Now it is an invitation that the
  student accepts
- Both were fixed in PR #347, with tests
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
<summary><b>"What if a parent says no?"</b></summary>

- A new account is deleted at once. Without any answer, it is deleted after 14 days
- An account that was already in use closes, and is deleted 30 days later. Until then the student can download
  their data or ask again
</details>

<details>
<summary><b>"What if you change the Privacy Notice?"</b></summary>

- It has a version number. A new version asks everyone again the next time they open the app
- So we only raise it for a change that matters. Fixing a spelling mistake doesn't ask anyone
</details>

<details>
<summary><b>"A professor finalized the wrong grade. Now what?"</b></summary>

- They reopen the term and must give a reason. The students see the reason
- Every move is a row in the history: who, when, from what, to what
- We don't let anyone change a final grade silently, and that includes us
</details>

<details>
<summary><b>"How do you track a security fix?"</b></summary>

- Each finding has an id (RT-1, RT-2 and so on), a board task and a pull request
- It isn't finished until a test covers it
</details>

<details>
<summary><b>"Is your app accessible?"</b></summary>

- Most of it meets WCAG 2.2 AA. We checked 95 screens at four widths with a tool and a keyboard
- Not all of it: every page has the same title, and the class record can't be used at 200% zoom. Both have a
  task
- Saying exactly what isn't met is a better answer than "yes"
</details>

<details>
<summary><b>"How do you know it is fast enough?"</b></summary>

- We measured with Lighthouse, before and after. The sign-in page went from 757 KB to 264 KB
- CI stops a pull request that makes the first load bigger than 680 kB
- On a slow phone we still miss the goal of 2.5 seconds, and the report says so
</details>

<details>
<summary><b>"Who decided that parents can't see everything?"</b></summary>

- It follows from what private scores are for: trying things without being judged. If a parent could see them,
  students would stop typing honest ones
- The student decides about the official ones too: no link works before they say yes, and they can end it
</details>

<details>
<summary><b>"How do you know the reviews were any good?"</b></summary>

- The later reviewers didn't see the first one's results, and they did find more. That is why there were three
- Each finding was tried for real on a copy, not only read in the code
- What wasn't tested is written down too, such as the features that came later
</details>

[↑ Back to 2.2](#22-project-manager)

### 2.2.7 The usability session and the AT2 report

**The usability session** (T-JM-106). Three to five campus users who are not IT students. Watch them; don't
help.

| Task to give | Done when | Write down |
| --- | --- | --- |
| "Add a subject you take this semester." | It shows in My Subjects | Finished or not, seconds, wrong turns |
| "You got 20 out of 25 on Quiz 1. Record it." | The expected grade shows | the same |
| "What do you need on the exam to get 85?" | They say the number | the same |
| "Join your professor's class with this code." | The class is in the list | the same |

- Afterwards ask one question: how easy was that, 1 to 5?
- Report **the share who finished, the middle time, and the average rating** for each task.
- Use made-up names and scores on the QA site, not their real grades. Ask before you write anything down.

**The AT2 report** (T-JM-107) has four parts. Two of them are mostly written:

- [ ] **Accessibility:** from [ACCESSIBILITY_AUDIT.md](../ACCESSIBILITY_AUDIT.md): what was found, what is
  fixed, what is open.
- [ ] **Security:** from [RED_TEAM_REVIEW.md](../RED_TEAM_REVIEW.md): the OWASP table, the High findings and
  their fixes, and what is still open.
- [ ] **Speed:** the page times from [LOAD_PERFORMANCE.md](../LOAD_PERFORMANCE.md), and the number of database
  queries of the main addresses. The queries still have to be measured.
- [ ] **Usability:** the numbers of the session.

**Before Audit 2**

- [ ] Each Lead can explain their three walkthroughs without notes.
- [ ] Each row of [2.7](#27-still-missing) is finished, or someone has practised what to say about it.
- [ ] The sheet has every signature of Weeks 7 to 11, each with what the reviewer saw.

[↑ Back to 2.2](#22-project-manager)

### 2.2.8 Your files

<details>
<summary>The PM's files for the midterm</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [RED_TEAM_REVIEW.md](../../docs/RED_TEAM_REVIEW.md) | The security test: 17 findings, the later reviews, the OWASP table, and what is still open | The security part of the AT2 report | "Is it secure?" has no answer but "we think so" |
| [ACCESSIBILITY_AUDIT.md](../../docs/ACCESSIBILITY_AUDIT.md) | Every screen against WCAG 2.2 AA: what fails, where, and the fix proposed | T-JM-22 and T-JM-239 to T-JM-242 | Nobody knows who can't use the app |
| [LOAD_PERFORMANCE.md](../../docs/LOAD_PERFORMANCE.md) | How fast pages load, before and after, and the limit CI checks | `check-bundle-size.mjs`, the speed part of the report | "It feels fast" |
| [privacy-notice.md](../../spec/privacy-notice.md) | The Privacy Notice's words. A test compares the app with it | The app's `/privacy` page | The app could promise one thing and the spec another |
| [professor.md](../../spec/roles/professor.md) | What a professor can do and see | Every professor task | Each screen decides for itself |
| [parent.md](../../spec/roles/parent.md) | What a parent can see, and how a link starts and ends | Every parent task | The same |
| [api.md](../../spec/api.md) | Every address: who may call it, what it takes, what it answers, and the limits | Both Leads, and the tests | The two halves of the app don't fit |
| [TASKS.md](../../docs/qa/TASKS.md) | The tasks a tester does on the QA site, step by step | The QA panel | Testing is clicking around |
| [SETUP.md](../../docs/qa/SETUP.md) | How the QA site is set up, and the checks to run on the live one | Whoever deploys | Nobody can build it again |

</details>

Deeper: [parent.md](features/parent.md) (what a parent may see), [auth.md](features/auth.md) (consent),
[settings.md](features/settings.md).

[↑ Back to 2.2](#22-project-manager) · [Next term: 3.2](#32-project-manager) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 2.3 Lead Backend Developer

You defend **the locks**: sign-in, roles, policies, the OWASP list and the speed of the queries. The
API security exam is mostly yours.

**In this section:** [2.3.1 What to know](#231-what-to-know) ·
Walkthroughs: [2.3.2 signing in](#232-walkthrough-1-signing-in),
[2.3.3 two layers of access](#233-walkthrough-2-two-layers-of-access),
[2.3.4 finalizing a term](#234-walkthrough-3-finalizing-a-term) ·
[2.3.5 Change this line](#235-change-this-line) · [2.3.6 Questions](#236-questions) ·
[2.3.7 Your files](#237-your-files)
<br>**Other terms:** [1.3 Prelim](#13-lead-backend-developer) · [3.3 Final](#33-lead-backend-developer)
<br>**Your chapters:** [auth.md](features/auth.md), [professor.md](features/professor.md),
[parent.md](features/parent.md), [backend.md](backend.md) §3 and §5

### 2.3.1 What to know

**Signing in with Sanctum**

1. `login` checks the email and password. A wrong email and a wrong password give the same message
   ([2.3.2](#232-walkthrough-1-signing-in)).
2. The session gets a new id, so an id someone planted earlier is useless.
3. The browser gets a cookie that JavaScript can't read (`HttpOnly`).
4. `auth:sanctum` in [api.php](../../backend/routes/api.php) checks that cookie on every later request.

**Two layers of access** ([2.3.3](#233-walkthrough-2-two-layers-of-access))

| Layer | Asks | Where |
| --- | --- | --- |
| Role | May this kind of user call this address? | `role:student` in [api.php](../../backend/routes/api.php), [EnsureUserHasRole.php](../../backend/app/Http/Middleware/EnsureUserHasRole.php) |
| Policy | May this user touch this record? | [Policies/](../../backend/app/Policies/), such as [EnrolmentPolicy.php](../../backend/app/Policies/EnrolmentPolicy.php) |

**Is the account ready to use?** [EnsureAccountIsUsable.php](../../backend/app/Http/Middleware/EnsureAccountIsUsable.php)
runs on every signed-in route and refuses, in this order, with a 403 ([2.2.2](#222-walkthrough-1-the-consent-gate)):

1. a deactivated account
2. one that still has a temporary password
3. one nobody agreed to the Privacy Notice for ([PrivacyConsent.php](../../backend/app/Support/PrivacyConsent.php))

Each lets a few routes through, such as signing out. Actions that connect people, such as joining a
class, also need a confirmed email
([EnsureEmailIsConfirmed.php](../../backend/app/Http/Middleware/EnsureEmailIsConfirmed.php)).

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
- **Pagination:** there is none. See [the question below](#236-questions).

[↑ Back to 2.3](#23-lead-backend-developer)

### 2.3.2 Walkthrough 1: signing in

The request is `POST /api/login`. **First, the limit on tries.** The route says `throttle:login`, and
[AppServiceProvider.php](../../backend/app/Providers/AppServiceProvider.php) says what that means:

<!-- excerpt: backend/app/Providers/AppServiceProvider.php -->
```php
RateLimiter::for('login', function (Request $request) {
    $email = LoginRequest::asStored($request->input('email'));
    // …
    $browser = KnownBrowser::id($request, $email);
    if ($browser !== null) {
        return [
            Limit::perMinute(5)->by('browser-minute|'.$browser),
            Limit::perMinutes(15, 20)->by('browser|'.$browser),
        ];
    }

    return [
        // …
        Limit::perMinutes(15, 100)->by('address|'.$request->ip())
            ->after(fn (Response $response) => $response->getStatusCode() === 422),
        // …
        Limit::perMinute(5)->by('email-and-address|'.$email.'|'.$request->ip()),
    ];
});
```

1. **`asStored`** writes the email in small letters without spaces. Otherwise `Ysa@…` and `ysa@…` would each
   get their own five tries.
2. **`->by('…')`** is the name of the counter. Two requests with the same name share it.
3. **`email-and-address`**: five a minute for this email from this address. That stops someone guessing one
   password after another.
4. **`address`**, with `after(…)`: 100 wrong tries in 15 minutes from one address. Only wrong ones count (a
   422), because a whole class may sign in from the school's one address.
5. The `…` between them hides a third: 20 in 15 minutes for one email, wherever they come from.
6. **`KnownBrowser`**: a browser that signed in to this account before has its own counter. A stranger who keeps
   typing your email uses up *their* tries, not yours.

**Then the controller:** [AuthController.php](../../backend/app/Http/Controllers/Auth/AuthController.php).

<!-- excerpt: backend/app/Http/Controllers/Auth/AuthController.php -->
```php
public function login(LoginRequest $request): UserResource
{
    $credentials = $request->safe()->only(['email', 'password']);

    if (! $this->hasAccount($credentials['email']) || ! Auth::guard('web')->attempt($credentials)) {
        throw ValidationException::withMessages([
            'email' => 'The email or password is incorrect.',
        ]);
    }

    $user = Auth::guard('web')->user();
    if ($user->status === 'deactivated') {
        Auth::guard('web')->logout();
        abort(403, 'This account is deactivated. Contact your school.');
    }

    $request->session()->regenerate();
    KnownBrowser::remember($request, $user->email);

    return new UserResource($user);
}
// …
private function hasAccount(string $email): bool
{
    if (User::where('email', $email)->first(['id', 'email'])?->email === $email) {
        return true;
    }
    (new Timebox)->call(fn () => Hash::make(Str::random(16)), config('auth.timebox_duration', 200_000));

    return false;
}
```

7. **`attempt($credentials)`** finds the user, hashes the typed password and compares. We never see or store
   the password itself. If it is right, the session now belongs to that user.
8. **One message for both mistakes.** "No account uses this email" would tell a stranger who is a student here.
9. **The `Timebox` line** makes an unknown email take as long as a wrong password. Without it, the faster answer
   would say the same thing the message hides.
10. **`deactivated`** is checked after the password. Only the owner learns that the account is closed.
11. **`session()->regenerate()`** gives the session a new id. If someone had put an id of theirs in your browser
    before you signed in, it is worth nothing now. This attack is called session fixation.
12. **`UserResource`** picks what the browser may know. The password hash isn't in it.

**Say it in one breath:** "The limit comes first. Then email and password are checked with one message and one
speed for every mistake, the session gets a new id, and the browser gets a cookie it can't read."

Library facts here: [authentication](https://laravel.com/docs/13.x/authentication#authenticating-users),
[rate limiting](https://laravel.com/docs/13.x/routing#rate-limiting).

[↑ Back to 2.3](#23-lead-backend-developer) · What React does with it: [2.4.2](#242-walkthrough-1-who-is-signed-in) ·
Drills on this code: [2.3.5](#235-change-this-line)

### 2.3.3 Walkthrough 2: two layers of access

A student sends `PUT /api/enrolments/3/scores/5`. **Layer one, the role:**
[EnsureUserHasRole.php](../../backend/app/Http/Middleware/EnsureUserHasRole.php).

<!-- excerpt: backend/app/Http/Middleware/EnsureUserHasRole.php -->
```php
public function handle(Request $request, Closure $next, string ...$roles): Response
{
    if (! in_array($request->user()?->role, $roles, true)) {
        abort(403, "You don't have access to this.");
    }

    return $next($request);
}
```

1. **`string ...$roles`** is what the route wrote after the colon: `role:student,parent` gives
   `['student', 'parent']`.
2. **`in_array(…, true)`**: the `true` compares exactly, so nothing strange counts as equal.
3. This layer knows nothing about enrolment 3. Every student passes it.

**Layer two, the policy:** [EnrolmentPolicy.php](../../backend/app/Policies/EnrolmentPolicy.php). The Form
Request asks it with `Gate::authorize('update', $enrolment)`, and Laravel finds this class by its name.

<!-- excerpt: backend/app/Policies/EnrolmentPolicy.php -->
```php
public function update(User $user, Enrolment $enrolment): Response
{
    return $this->allowIf($this->isItsStudent($user, $enrolment), $this->visible($user, $enrolment));
}
// …
public function writeOfficialScores(User $user, Enrolment $enrolment): Response
{
    return $this->allowIf($this->teaches($user, $enrolment->schoolClass), $this->visible($user, $enrolment));
}
// …
private function isItsStudent(User $user, Enrolment $enrolment): bool
{
    return $user->role === 'student' && $this->is($user, $enrolment->student_id);
}

private function visible(User $user, Enrolment $enrolment): bool
{
    $class = $enrolment->schoolClass;

    return $this->isItsStudent($user, $enrolment)
        || $this->teaches($user, $class)
        || ($this->isProfessorsClass($class) && $this->isLinkedParentOf($user, $enrolment->student_id));
}
```

4. **Two methods, two people.** `update` is the student's part, `writeOfficialScores` is the professor's. The
   same record, and neither can do the other's.
5. **`visible`** is a list of three: its student, its professor, and a parent the student said yes to. Nobody
   else.
6. **`isProfessorsClass`** in the last line: a parent never sees a subject that the student added alone. It has
   no official scores, only private ones.

**How the answer is chosen:** [ChecksAccess.php](../../backend/app/Policies/Concerns/ChecksAccess.php), which
all the policies share.

<!-- excerpt: backend/app/Policies/Concerns/ChecksAccess.php -->
```php
protected function allowIf(bool $allowed, bool $visible): Response
{
    if ($allowed) {
        return Response::allow();
    }

    return $visible ? $this->forbidden() : $this->hidden();
}
```

7. **`forbidden()`** is 403: you can see this, but not change it. A professor who tries to change a student's
   *private* score gets it.
8. **`hidden()`** is 404: as far as you know, this doesn't exist. A classmate gets it.

**Say it in one breath:** "The role says which addresses you may call. The policy says which records. Not yours
is 404, yours to read but not to change is 403."

Library facts here: [policies](https://laravel.com/docs/13.x/authorization#creating-policies),
[middleware](https://laravel.com/docs/13.x/middleware#middleware-parameters).

[↑ Back to 2.3](#23-lead-backend-developer) · How it is tested: [2.5.2](#252-walkthrough-1-the-table-of-who-may-do-what)

### 2.3.4 Walkthrough 3: finalizing a term

The three states are drawn in [2.1.4](#214-when-a-grade-is-final). Every move between them goes through one
function in [GradeStatus.php](../../backend/app/Support/GradeStatus.php):

<!-- excerpt: backend/app/Support/GradeStatus.php -->
```php
public static function finalize(SchoolClass $class, User $professor, string $term): void
{
    self::move($class, $professor, $term, 'under_review', 'finalized', ['finalized_at' => now()]);
}
// …
private static function move(SchoolClass $class, User $professor, string $term, string $from, string $to, array $columns, ?string $reason = null): void
{
    DB::transaction(function () use ($class, $professor, $term, $from, $to, $columns, $reason) {
        $stored = SchoolClass::whereKey($class->id)->lockForUpdate()->firstOrFail();
        if (! in_array($term, $stored->terms(), true)) {
            throw ValidationException::withMessages(['term' => SchoolClass::TERM_NOT_SHOWN]);
        }
        // …
        abort_if($stored->gradeStatusOf($term) !== $from, 409, self::MOVED);
        if ($from !== 'finalized') {
            self::ensureQuestionsAcknowledged($stored, $term);
        }
        self::writeTerm($stored, $term, ['status' => $to, ...$columns]);
        self::summarize($stored);
        $stored->gradeStatusChanges()->create([
            'term' => $term,
            'from_status' => $from,
            'to_status' => $to,
            'reason' => $reason,
            'changed_by' => $professor->id,
        ]);
    });
    $class->refresh();
}
```

1. **`finalize` is one line.** `release` and `reopen` are too. All three call `move` with other words, so the
   rules below can't be forgotten in one of them.
2. **`lockForUpdate()`** reads the class and holds its row until the end. Someone who saves a score holds the same
   row, so the two can't happen at once.
3. **`$stored`, not `$class`.** `$class` was read before the lock. It may be a second old, and a second is enough.
4. **`!== $from` gives 409.** The professor pressed Finalize on a screen that said "Under review". If another tab
   already moved it, we stop and say so, instead of moving it twice.
5. **`ensureQuestionsAcknowledged`** gives 422 while a student waits for an answer about a score. Not for
   reopening: a reopened term has to be able to take the answer.
6. **`summarize`** writes the class's own status from its terms: finalized only when all of them are.
7. **`gradeStatusChanges()->create`** is the history. It is in the same transaction, so a move without a history
   row can't exist.

**Where a finalized term says no:** each save of the professor runs inside `GradeStatus::whileOpen(…)`, which
takes the same lock and answers 403. There is a check before the controller too
([EnsureGradesAreOpen.php](../../backend/app/Http/Middleware/EnsureGradesAreOpen.php)), but the one inside the
lock is the one that counts.

**Say it in one breath:** "One function moves a term. It locks the class, checks that the term is where the
professor thinks it is, checks that no question waits, writes the status, and writes the history, all or nothing."

Library facts here: [transactions](https://laravel.com/docs/13.x/database#database-transactions),
[`lockForUpdate`](https://laravel.com/docs/13.x/queries#pessimistic-locking).

[↑ Back to 2.3](#23-lead-backend-developer) · Its test: [2.2.4](#224-walkthrough-3-a-final-term-stays-final) ·
Drills on this code: [2.3.5](#235-change-this-line)

### 2.3.5 Change this line

Each of these was tried on 2027-01-02: the line was changed, the API tests were run (1,268 of them), and the line
was put back. Two of them break **no** test. Know why.

<details>
<summary><b>In login, say "No account uses this email." for an unknown email. What breaks?</b></summary>

- Anyone can find out who has an account, one email at a time
- One test fails: "gives one message for a wrong password and an unknown email"
</details>

<details>
<summary><b>In login, delete <code>session()->regenerate()</code>. What breaks?</b></summary>

- Nothing. Laravel's own `attempt()` already gives the session a new id when it signs someone in
- We keep the line because it says out loud what must happen. If we ever sign in another way, it is still there
</details>

<details>
<summary><b>Change 5 tries a minute to 500. What breaks?</b></summary>

- Someone can try 500 passwords a minute for one email. The other limits would stop them at 20
- Seven tests fail. One is "allows 5 tries a minute for one email from one address"
</details>

<details>
<summary><b>In EnsureUserHasRole, let everyone through. What breaks?</b></summary>

- A student can call the professor's addresses. The policies still protect each record, but lists and "create"
  have no record to check: a student could make a class
- 24 tests fail, in 14 files. One is "lets only the roles a route names call it"
</details>

<details>
<summary><b>In EnrolmentPolicy, delete <code>$this->is($user, $enrolment->student_id)</code>. What breaks?</b></summary>

- Any student can open and change any other student's subject. This is the worst bug this app could have
- 12 API tests fail, and 8 rows of the policy table
</details>

<details>
<summary><b>In ChecksAccess, answer 403 in <code>hidden()</code>. What breaks?</b></summary>

- Nobody gets in, but by trying numbers anyone can learn which records exist
- 42 API tests fail, and 195 of the 319 in the policy table
</details>

<details>
<summary><b>In <code>move</code>, delete the line with <code>409</code>. What breaks?</b></summary>

- A term could jump from "entering" straight to "finalized", and the students would never have checked it
- 12 tests fail. One is "refuses a move of a term from any other status, and writes nothing"
</details>

<details>
<summary><b>In <code>move</code>, delete <code>lockForUpdate()</code>. What breaks?</b></summary>

- No test fails. Our tests use SQLite, which ignores that lock, and they send one request at a time
- On the live database, a score saved at the same moment could slip into a term that was just finalized
- What we did instead: the security review sent requests in parallel to a copy with the real kind of database.
  Each race had exactly one winner
</details>

<details>
<summary><b>In PasswordController, delete <code>signOutOthers</code>. What breaks?</b></summary>

- You change your password because someone knows it, and they stay signed in
- One test fails: "changes the password, clears mustChangePassword and signs out the other sessions"
</details>

<details>
<summary><b>In RosterEntryResource, add the student's own score. What breaks?</b></summary>

- The professor's browser gets every private score. Not showing it on the screen wouldn't help: it is in the
  Network tab
- Six tests fail. One is "lists the students with their official scores only"
</details>

[↑ Back to 2.3](#23-lead-backend-developer)

### 2.3.6 Questions

**Signing in**

<details>
<summary><b>"Why a session cookie and not a token in localStorage?"</b></summary>

- Any script on the page can read `localStorage`. An `HttpOnly` cookie can't be read by scripts
- The cost is that cookies are sent by themselves, so we need protection against forged requests
</details>

<details>
<summary><b>"What are your rate limits?"</b></summary>

- 60 requests a minute for each user on every route
- Sign-in: 5 a minute for one email from one address, and 20 in 15 minutes for one email
- The others are named in [AppServiceProvider.php](../../backend/app/Providers/AppServiceProvider.php)
</details>

<details>
<summary><b>"I keep typing your email with a wrong password. Are you locked out now?"</b></summary>

- Not on a browser I signed in with before. It has a cookie that gives it its own limit
- On a new browser, yes, for at most 15 minutes. After 20 tries the activity log has a line about it
</details>

<details>
<summary><b>"What makes a password good enough? What happens when someone changes it?"</b></summary>

- 8 to 72 characters, with an uppercase letter, a number and a symbol, and not one of the common ones
  ([RegisterRequest.php](../../backend/app/Http/Requests/Auth/RegisterRequest.php) `passwordRules`)
- A change signs out every other browser ([PasswordController.php](../../backend/app/Http/Controllers/PasswordController.php))
</details>

<details>
<summary><b>"Someone forgot their password. How do you know it is them?"</b></summary>

- They can read the email of that account. The link holds a random key and works once, for 60 minutes
- The page says the same whether or not an account uses the email
- After the new password, every browser is signed out, and an email says that it changed
  ([PasswordReset.php](../../backend/app/Support/PasswordReset.php))
</details>

<details>
<summary><b>"A parent's consent link leaks. What can someone do with it?"</b></summary>

- Agree or refuse for that one student, for at most 14 days. It opens no account and shows no grades
- The database has only the hash, so reading the table gives no working link
- The key follows a `#` in the address, so no server or log sees it
</details>

**Access and input**

<details>
<summary><b>"Show me how SQL injection fails here."</b></summary>

- Type `' OR 1=1 --` as a subject name. It is saved and shown as plain text
- Eloquent sends the SQL and the values separately, so a value is never run as SQL
</details>

<details>
<summary><b>"What does the API trust from the browser?"</b></summary>

- Nothing. Every write is checked again: who sends it, whose record it is, and the values
- The grade is worked out in the browser, but from scores and a rule the API checked when they were saved.
  A changed page shows a wrong grade only to the person who changed it
</details>

<details>
<summary><b>"What is mass assignment?"</b></summary>

- Sending extra fields, such as `role`, and hoping the model saves them
- We read only validated fields, and `$fillable` blocks the rest
</details>

<details>
<summary><b>"I rename a program to photo.jpg and send it as evidence. Then what?"</b></summary>

- It is refused. [EvidenceFile.php](../../backend/app/Support/EvidenceFile.php) reads the first bytes of the file,
  not its name
- Even a file that passes is never put in a folder the server could run. It is a column in the database, sent
  back only to the two people who may see it
</details>

<details>
<summary><b>"What does CORS do in your app?"</b></summary>

- Our front end and API share one address, so we don't need to allow any other site, and
  [cors.php](../../backend/config/cors.php) allows none. Another site's script can't read our answers
- It doesn't stop a forged request from arriving. The CSRF check does that
</details>

<details>
<summary><b>"Two tabs are open. One finalizes the term while the other saves a score. What happens?"</b></summary>

- Both need the class's row, and only one holds it at a time (`lockForUpdate`)
- If the save is first, it is kept and then the term is finalized. If finalizing is first, the save gets
  a 403 and nothing of it is kept
</details>

**Speed**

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

<details>
<summary><b>"What would you cache in the API, and what never?"</b></summary>

- The built-in grading rules and the list of subjects: many people read them and they rarely change (T-JM-101,
  not built yet)
- Never a student's scores. They change often, each person has their own, and an old one is a wrong one
- The hard part is forgetting the cached answer when something changes. That has to be in every write
</details>

[↑ Back to 2.3](#23-lead-backend-developer)

### 2.3.7 Your files

Every back-end file the midterm is about. The prelim's are in [1.3.7](#137-your-files).

<details>
<summary>Signing in, passwords and sessions</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [AuthController.php](../../backend/app/Http/Controllers/Auth/AuthController.php) | Register, sign in, sign out, and "who am I". [2.3.2](#232-walkthrough-1-signing-in) | api | Nobody can sign in |
| [LoginRequest.php](../../backend/app/Http/Requests/Auth/LoginRequest.php) | Is there an email and a password? It also writes an email in small letters, as we store it | AppServiceProvider, AsksForConsent, AuthController and 5 more | Strange input reaches the sign-in |
| [RegisterRequest.php](../../backend/app/Http/Requests/Auth/RegisterRequest.php) | Every check of a new account, and `passwordRules`, which the other password forms use too | AsksForConsent, AuthController, ForgotPasswordRequest and 5 more | An account with an empty name, or the password "a" |
| [CommonPasswords.php](../../backend/app/Support/CommonPasswords.php) | A list of very common passwords, also with letters swapped for signs | RegisterRequest | "Password123!" is accepted |
| [EmailCodeController.php](../../backend/app/Http/Controllers/Auth/EmailCodeController.php) | Sends the 6-digit code that confirms an email, and checks it | AuthController, RegisterRequest, api | No email can be confirmed |
| [SendRegistrationCodeRequest.php](../../backend/app/Http/Requests/Auth/SendRegistrationCodeRequest.php), [SendEmailCodeRequest.php](../../backend/app/Http/Requests/Auth/SendEmailCodeRequest.php), [CheckEmailCodeRequest.php](../../backend/app/Http/Requests/Auth/CheckEmailCodeRequest.php) | The input for those codes: before registering, for an account, and the code itself | EmailCodeController | Codes go to text that isn't an email |
| [EmailCode.php](../../backend/app/Support/EmailCode.php) | Makes a code, keeps only its hash, and says whether a typed code is right | EmailCodeController, EmailCodeMail | The codes have nowhere to live |
| [EmailConfirmation.php](../../backend/app/Support/EmailConfirmation.php) | Says whether an account's email is confirmed, or doesn't have to be | AsksForConsent, EmailCodeController, EnsureEmailIsConfirmed and 8 more | The `confirmed` check can't answer |
| [PasswordResetController.php](../../backend/app/Http/Controllers/Auth/PasswordResetController.php) | A forgotten password: emails a link, then saves the new password | api | Someone who forgot their password is locked out |
| [ForgotPasswordRequest.php](../../backend/app/Http/Requests/Auth/ForgotPasswordRequest.php), [ResetPasswordRequest.php](../../backend/app/Http/Requests/Auth/ResetPasswordRequest.php) | The email that asks, and what the link holds with the new password | PasswordResetController | A weak password gets in through the link |
| [PasswordReset.php](../../backend/app/Support/PasswordReset.php) | Makes the link and uses it once. The answer is the same for an unknown email | AccountActions, PasswordController, PasswordResetController | The link can't be made |
| [PasswordController.php](../../backend/app/Http/Controllers/PasswordController.php) | Changes the password of the signed-in user, and signs out their other browsers | api | A temporary password can never be replaced |
| [UpdatePasswordRequest.php](../../backend/app/Http/Requests/Account/UpdatePasswordRequest.php) | The current password must be right, and the new one good enough | PasswordController | Someone at an open computer can take the account |
| [SessionController.php](../../backend/app/Http/Controllers/SessionController.php) | The list "Login Activity" in Settings, and signing one browser out | api | A lost phone stays signed in |
| [UserSessions.php](../../backend/app/Support/UserSessions.php) | Ends sessions: this one, the others, or all. Shows each one under a hash, never its real id | AccountActions, AccountController, AuthController and 6 more | Changing a password leaves the thief signed in |
| [UserAgent.php](../../backend/app/Support/UserAgent.php) | Turns the browser's long name into "Chrome on Windows" | SessionResource | The list shows text nobody can read |
| [SessionResource.php](../../backend/app/Http/Resources/SessionResource.php) | What the list shows of one session | SessionController | The list can't be sent |
| [KnownBrowser.php](../../backend/app/Support/KnownBrowser.php) | A cookie that says "this browser signed in to this account before", so strangers' wrong tries can't lock its user out | AppServiceProvider, AuthController, EmailCodeController and 2 more | Anyone can keep you out by typing your email |
| [UserResource.php](../../backend/app/Http/Resources/UserResource.php) | What the browser may know about the signed-in user. No password, no tokens | AuthController, ConsentController, EmailCodeController and 1 more | The whole row could be sent |
| [VerificationController.php](../../backend/app/Http/Controllers/Auth/VerificationController.php) | A professor types the school's code to become verified | api | Every professor stays "Not verified" |
| [VerifyProfessorRequest.php](../../backend/app/Http/Requests/Auth/VerifyProfessorRequest.php) | Checks that code | VerificationController | Any code works |
| [ProfessorVerification.php](../../backend/app/Support/ProfessorVerification.php) | Compares the code with the one in the settings, and marks the account | AuthController, ProfileController, RegisterRequest and 4 more | Nobody can be verified |
| [auth.php](../../backend/config/auth.php) | Which table and guard sign people in, and how long a reset link works | Laravel | Laravel uses its own defaults |
| [sanctum.php](../../backend/config/sanctum.php) | Which sites get a session cookie (`SANCTUM_STATEFUL_DOMAINS`) | Sanctum | The React app is never seen as signed in |
| [session.php](../../backend/config/session.php) | Where sessions are kept and how the cookie is set: `HttpOnly`, its lifetime, HTTPS only when hosted | Laravel | Laravel uses its own defaults |

</details>

<details>
<summary>The checks before a controller</summary>

The order in which they run is in [2.1.2](#212-the-checks-a-request-passes).

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [OnlyThroughVercel.php](../../backend/app/Http/Middleware/OnlyThroughVercel.php) | Hosted, answers only what came through our own site, and keeps the visitor's real address for the limits | app | The API's own address is open to anyone, and limits can be dodged |
| [LimitRequestSize.php](../../backend/app/Http/Middleware/LimitRequestSize.php) | At most 5 MB, and at most 100,000 values | app, index | One request can use up the memory |
| [CountTriesFirst.php](../../backend/app/Http/Middleware/CountTriesFirst.php) | Laravel's limit on tries, but it counts a try before letting it in | app | Tries sent at the same moment pass together |
| [EnsureFromOwnSite.php](../../backend/app/Http/Middleware/EnsureFromOwnSite.php) | Sign-in and registration only from our own pages | api | Another site can send a sign-in |
| [EnsureSameAccount.php](../../backend/app/Http/Middleware/EnsureSameAccount.php) | The tab says which account it shows; 409 if another one is signed in now | api, app | A score could be saved in the wrong account |
| [EnsureAccountIsUsable.php](../../backend/app/Http/Middleware/EnsureAccountIsUsable.php) | Deactivated? Temporary password? Privacy Notice agreed? [2.2.2](#222-walkthrough-1-the-consent-gate) | app | An account nobody agreed for can be used |
| [EnsureUserHasRole.php](../../backend/app/Http/Middleware/EnsureUserHasRole.php) | Is this role allowed here? [2.3.3](#233-walkthrough-2-two-layers-of-access) | app | A parent can call a professor's addresses |
| [EnsureEmailIsConfirmed.php](../../backend/app/Http/Middleware/EnsureEmailIsConfirmed.php) | For what connects people: the email must be confirmed | app | Someone can register with your email and get your invitations |
| [EnsureGradesAreOpen.php](../../backend/app/Http/Middleware/EnsureGradesAreOpen.php) | 403 for a professor's change to a finalized class or term | app | Less than you'd think: the controllers check again inside the lock |
| [RefuseMalformedInput.php](../../backend/app/Http/Middleware/RefuseMalformedInput.php) | 422 for text the database can't hold | app | Broken text ends in a 500 |

</details>

<details>
<summary>The policies</summary>

Nothing imports a policy. Laravel finds `EnrolmentPolicy` for an `Enrolment` by its name.

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [ChecksAccess.php](../../backend/app/Policies/Concerns/ChecksAccess.php) | What the policies share: 403 or 404, and who teaches, studies or is linked. [2.3.3](#233-walkthrough-2-two-layers-of-access) | ComputationRulePolicy, EnrolmentPolicy, ParentLinkCodePolicy and 9 more | Each policy would answer in its own way |
| [EnrolmentPolicy.php](../../backend/app/Policies/EnrolmentPolicy.php) | A student's subject: the student changes it; the professor and a linked parent read it | `Gate`, for each enrolment | Students can open each other's subjects |
| [SchoolClassPolicy.php](../../backend/app/Policies/SchoolClassPolicy.php) | A class: its professor changes it, its students read it | `Gate`, for each class | A professor can change a colleague's class |
| [TaskPolicy.php](../../backend/app/Policies/TaskPolicy.php) | A task: the professor's for everyone in the class, or a student's own | `Gate`, for each task | A student can delete the professor's task |
| [ComputationRulePolicy.php](../../backend/app/Policies/ComputationRulePolicy.php) | A rule: its maker changes it; built-in rules can only be read and copied | `Gate`, for each rule | Anyone can change the built-in rule |
| [ScoreChangePolicy.php](../../backend/app/Policies/ScoreChangePolicy.php), [ScoreQuestionPolicy.php](../../backend/app/Policies/ScoreQuestionPolicy.php), [ScoreQuestionFilePolicy.php](../../backend/app/Policies/ScoreQuestionFilePolicy.php) | The history of a score, a question about one and its photo: only that student and the professor | `Gate` | A classmate can read a question and its photo |
| [ParentLinkPolicy.php](../../backend/app/Policies/ParentLinkPolicy.php), [ParentLinkCodePolicy.php](../../backend/app/Policies/ParentLinkCodePolicy.php), [StudentGuardianPolicy.php](../../backend/app/Policies/StudentGuardianPolicy.php) | Links to parents, the codes that make them, and guardians' details | `Gate` | Someone can approve their own link |
| [UserPolicy.php](../../backend/app/Policies/UserPolicy.php), [ProfilePolicy.php](../../backend/app/Policies/ProfilePolicy.php), [SubjectPolicy.php](../../backend/app/Policies/SubjectPolicy.php) | Accounts, settings, and the list of subjects | `Gate` | Settings of other people can be read |

</details>

<details>
<summary>Consent, the account and personal data</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [ConsentController.php](../../backend/app/Http/Controllers/Auth/ConsentController.php) | Saves the yes to the Privacy Notice: the user's own, or a parent's from the emailed link | api | Nobody can agree, so no new account opens |
| [AsksForConsent.php](../../backend/app/Http/Requests/Concerns/AsksForConsent.php) | The questions about consent, the same when registering and later | RegisterRequest, StoreConsentRequest | The two forms could ask different things |
| [StoreConsentRequest.php](../../backend/app/Http/Requests/Auth/StoreConsentRequest.php) | The user's own answer, for an account made before | ConsentController | Consent is saved without the age |
| [ParentAnswerRequest.php](../../backend/app/Http/Requests/Auth/ParentAnswerRequest.php) | The parent's answer: the key from the link, and who they are | ConsentController | A consent with no name |
| [PrivacyConsent.php](../../backend/app/Support/PrivacyConsent.php) | Whether an account has a yes, and for which version of the notice | AuthController, ConsentController, DemoRosterSeeder and 8 more | The consent gate can't answer |
| [ParentConsent.php](../../backend/app/Support/ParentConsent.php) | Emails a parent or guardian, keeps the hash of the key, and saves the answer | AuthController, ConsentController | Students under 18 can never start |
| [AccountController.php](../../backend/app/Http/Controllers/AccountController.php) | Download my data, and delete my account | api | The rights in the Privacy Notice don't work |
| [DeleteAccountRequest.php](../../backend/app/Http/Requests/Account/DeleteAccountRequest.php) | Deleting needs the password | AccountController | Anyone at an open computer can delete the account |
| [AccountActions.php](../../backend/app/Support/AccountActions.php) | What a server command may do to an account: deactivate, activate, set a temporary password | console.php | Support can't help someone who is locked out |
| [AuditTrail.php](../../backend/app/Support/AuditTrail.php) | Writes the activity log: server commands, a professor's verification, and sign-ins that were blocked | AppServiceProvider, ProfessorVerification, console | Nobody can tell who changed an account |
| [ProfileController.php](../../backend/app/Http/Controllers/ProfileController.php) | Reads and saves Settings | api | Settings are empty |
| [UpdateProfileRequest.php](../../backend/app/Http/Requests/Profile/UpdateProfileRequest.php) | Checks each field of Settings | ParentAnswerRequest, ProfileController, RegisterRequest | A name of 10,000 letters |
| [ProfilePhotoController.php](../../backend/app/Http/Controllers/ProfilePhotoController.php) | Saves, sends and deletes the photo | api | No photo |
| [UpdateProfilePhotoRequest.php](../../backend/app/Http/Requests/Profile/UpdateProfilePhotoRequest.php) | A JPG, PNG or WebP of at most 300 KB, checked from its content | ProfilePhotoController | Any file can be stored as a "photo" |
| [ProfileResource.php](../../backend/app/Http/Resources/ProfileResource.php) | What Settings shows | ProfileController, ProfilePhotoController | Settings can't be sent |

</details>

<details>
<summary>A professor's class: students, tasks, scores and final grades</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [ClassController.php](../../backend/app/Http/Controllers/Professor/ClassController.php) | A professor's classes: list, create, edit, delete, and the class code | api | No classes |
| [StoreClassRequest.php](../../backend/app/Http/Requests/Professor/StoreClassRequest.php), [UpdateClassRequest.php](../../backend/app/Http/Requests/Professor/UpdateClassRequest.php) | Check the class form, for a new class and for changes | ClassController | A class without a rule |
| [ProfessorClassResource.php](../../backend/app/Http/Resources/ProfessorClassResource.php) | A class as its professor sees it | ClassController | The class can't be sent |
| [RosterController.php](../../backend/app/Http/Controllers/Professor/RosterController.php) | The students of a class with their official scores; removing one; those who left | api | The Students tab is empty |
| [RosterEntryResource.php](../../backend/app/Http/Resources/RosterEntryResource.php) | One student for the professor. The private score isn't in it, and that is the point | FormerStudentResource, RosterController | The class record has no rows |
| [FormerStudentResource.php](../../backend/app/Http/Resources/FormerStudentResource.php) | A student who left, with what the class keeps of them | RosterController | Their records can't be read |
| [ClassTaskController.php](../../backend/app/Http/Controllers/Professor/ClassTaskController.php) | Adds, edits and deletes the class's tasks | api | Nothing to give scores for |
| [StoreClassTaskRequest.php](../../backend/app/Http/Requests/Professor/StoreClassTaskRequest.php), [UpdateClassTaskRequest.php](../../backend/app/Http/Requests/Professor/UpdateClassTaskRequest.php) | Check a task: name, maximum, a criterion of the rule | ClassTaskController, SaveClassRecordRequest | A task with a maximum of 0 |
| [ClassTaskResource.php](../../backend/app/Http/Resources/ClassTaskResource.php) | A task as its professor edits it | ClassRecordController, ClassTaskController, ProfessorClassResource | The task can't be sent |
| [TaskNames.php](../../backend/app/Support/TaskNames.php) | No two tasks with the same name in a term | SaveClassRecordRequest, StoreClassTaskRequest | Two columns called "Quiz 1" |
| [ClassRecordController.php](../../backend/app/Http/Controllers/Professor/ClassRecordController.php) | The class record's one Save: tasks, scores and attendance, all or nothing | api | The class record can't be saved |
| [SaveClassRecordRequest.php](../../backend/app/Http/Requests/Professor/SaveClassRecordRequest.php) | Checks everything in that save before any of it is written | ClassRecordController | Half of a bad save could be kept |
| [OfficialScoreController.php](../../backend/app/Http/Controllers/Professor/OfficialScoreController.php) | Saves official scores only | api | Scores can't be sent without the whole record |
| [SaveOfficialScoresRequest.php](../../backend/app/Http/Requests/Professor/SaveOfficialScoresRequest.php) | Up to 500 scores, each for this class's task and student | OfficialScoreController, SaveClassRecordRequest | A score for another class's student |
| [OfficialScores.php](../../backend/app/Support/OfficialScores.php) | Writes official scores, keeps the history of each change, and refuses one that changed in another tab | AttendanceController, ClassMembership, ClassRecordController and 1 more | No official score can be saved |
| [AttendanceController.php](../../backend/app/Http/Controllers/Professor/AttendanceController.php) | Sessions, and who was present, late or absent | ClassRecordController, SaveClassRecordRequest, api | No attendance |
| [MarkConflicts.php](../../backend/app/Support/MarkConflicts.php) | The same "changed in another tab" check, for attendance | AttendanceController, ClassRecordController | One tab silently replaces the other's marks |
| [GradeStatusController.php](../../backend/app/Http/Controllers/Professor/GradeStatusController.php) | Release, finalize and reopen a term. The work is in `GradeStatus`: [2.3.4](#234-walkthrough-3-finalizing-a-term) | api | Grades can never be final |
| [GradeStatus.php](../../backend/app/Support/GradeStatus.php) | The moves themselves, the row lock, and the "is this term still open?" every score change asks. [2.3.4](#234-walkthrough-3-finalizing-a-term) | GradeStatusController, EnsureGradesAreOpen, OfficialScoreController and 13 more | A finalized grade could still change |
| [ReleaseGradesRequest.php](../../backend/app/Http/Requests/Professor/ReleaseGradesRequest.php), [ReopenGradesRequest.php](../../backend/app/Http/Requests/Professor/ReopenGradesRequest.php) | The date to review until, and the reason for reopening | GradeStatusController | A term reopens and nobody knows why |

</details>

<details>
<summary>Joining a class, questions about a score, and updates</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [JoinController.php](../../backend/app/Http/Controllers/JoinController.php) | Shows a class for its code, then joins it | api | The class code does nothing |
| [JoinClass.php](../../backend/app/Support/JoinClass.php) | Joining, the same for a code and for an invitation | InvitationController, JoinController | Two ways to join could behave differently |
| [JoinClassRequest.php](../../backend/app/Http/Requests/Enrolment/JoinClassRequest.php) | The code, and what happens to each of the student's own tasks | AcceptInvitationRequest, JoinController | Tasks get lost when a subject is linked |
| [ClassMembership.php](../../backend/app/Support/ClassMembership.php) | Being in a class, and leaving it: the records are kept, the access ends | ClassLinker, DemoRosterSeeder, EnrolmentController and 2 more | Leaving would delete the scores |
| [ClassLinker.php](../../backend/app/Support/ClassLinker.php) | Merges the student's own subject into the professor's class | HiddenTasks, JoinClass, JoinClassRequest | They would have the subject twice |
| [TaskMatcher.php](../../backend/app/Support/TaskMatcher.php) | Which of their tasks is the professor's "Quiz 1"? | ClassLinker | Every task has to be matched by hand |
| [HiddenTasks.php](../../backend/app/Support/HiddenTasks.php) | Their Midterm tasks when the class has only one period | EnrolmentController, PlaceHiddenTasksRequest | Those tasks count nowhere and can't be seen |
| [PlaceHiddenTasksRequest.php](../../backend/app/Http/Requests/Enrolment/PlaceHiddenTasksRequest.php) | Where each of those tasks goes | EnrolmentController | A task moves to a term that isn't there |
| [InvitationController.php](../../backend/app/Http/Controllers/Professor/InvitationController.php) | The professor invites by email. The answer never says who has an account | InvitationController, api | Students can only join by code |
| [InviteStudentsRequest.php](../../backend/app/Http/Requests/Professor/InviteStudentsRequest.php) | Up to 100 emails at once | InvitationController | One bad email stops the whole list |
| [InvitationController.php](../../backend/app/Http/Controllers/InvitationController.php) | The student's side: see, accept or decline | InvitationController, api | An invitation can't be answered |
| [AcceptInvitationRequest.php](../../backend/app/Http/Requests/Enrolment/AcceptInvitationRequest.php) | Accepting takes the same answers as joining by code | InvitationController | Accepting skips those questions |
| [ScoreQuestionController.php](../../backend/app/Http/Controllers/ScoreQuestionController.php) | A student asks about a score | api | "Ask about this score" fails |
| [StoreScoreQuestionRequest.php](../../backend/app/Http/Requests/Enrolment/StoreScoreQuestionRequest.php) | The words, and up to three files | ScoreQuestionController | A question with nothing in it |
| [EvidenceFile.php](../../backend/app/Support/EvidenceFile.php) | Is it really a JPG, PNG or PDF? It reads the first bytes, not the name | ScoreQuestionController, StoreScoreQuestionRequest | A program renamed to `.jpg` is stored |
| [ScoreQuestionFileController.php](../../backend/app/Http/Controllers/ScoreQuestionFileController.php) | Sends one of those files to the two people who may see it | api | The professor can't open the photo |
| [ClassQuestionController.php](../../backend/app/Http/Controllers/Professor/ClassQuestionController.php) | The professor's list: acknowledge and reply | api | Nobody answers, and no term can be released |
| [ReplyToQuestionRequest.php](../../backend/app/Http/Requests/Professor/ReplyToQuestionRequest.php) | A reply needs words | ClassQuestionController | An empty reply |
| [ScoreQuestionResource.php](../../backend/app/Http/Resources/ScoreQuestionResource.php) | A question for the student or the professor. The name is only in the professor's | ClassQuestionController, ScoreQuestionController | The question can't be sent |
| [UpdateController.php](../../backend/app/Http/Controllers/UpdateController.php) | Recent Updates and the bell | api | The Dashboard's list is empty |
| [StudentUpdates.php](../../backend/app/Support/StudentUpdates.php) | Works those updates out from the records, so nothing extra is stored | UpdateController | The same |

</details>

<details>
<summary>Parents</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [GuardianController.php](../../backend/app/Http/Controllers/GuardianController.php) | The guardian details a student writes in Settings | api | A parent can't link by their details |
| [StoreGuardianRequest.php](../../backend/app/Http/Requests/Guardian/StoreGuardianRequest.php), [UpdateGuardianRequest.php](../../backend/app/Http/Requests/Guardian/UpdateGuardianRequest.php) | Check those details | GuardianController | Details that can never match |
| [GuardianResource.php](../../backend/app/Http/Resources/GuardianResource.php) | One guardian's details for the student | GuardianController | The list can't be sent |
| [ParentLinkCodeController.php](../../backend/app/Http/Controllers/ParentLinkCodeController.php) | Makes the one-time code for a parent | api | "Create a link" fails |
| [ParentLinkController.php](../../backend/app/Http/Controllers/ParentLinkController.php) | A parent asks; the student answers; either removes it | api | No parent sees anything |
| [StoreParentLinkRequest.php](../../backend/app/Http/Requests/ParentLink/StoreParentLinkRequest.php) | The parent's request, by code or by details | ParentLinkController | A request for nobody |
| [WeeklyEmailChoiceRequest.php](../../backend/app/Http/Requests/ParentLink/WeeklyEmailChoiceRequest.php) | The student's choice: grades only, or also the weekly email | ParentLinkCodeController, ParentLinkController | An email the student never agreed to |
| [ParentLinkResource.php](../../backend/app/Http/Resources/ParentLinkResource.php) | A link, for the student or for the parent. Each sees different fields | ParentLinkController | The list can't be sent |
| [StudentEnrolmentController.php](../../backend/app/Http/Controllers/Parent/StudentEnrolmentController.php) | A linked student's subjects, for the parent | api | The parent's page is empty |
| [ParentEnrolmentResource.php](../../backend/app/Http/Resources/ParentEnrolmentResource.php) | Official scores only. No private scores, targets or plans | StudentEnrolmentController | The same |

</details>

Deeper: [auth.md](features/auth.md), [professor.md](features/professor.md), [parent.md](features/parent.md),
[backend.md](backend.md) §3 and §5.

[↑ Back to 2.3](#23-lead-backend-developer) · [Next term: 3.3](#33-lead-backend-developer) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 2.4 Lead Frontend Developer

You defend **what each user sees**, and that **everyone can use it**, including with a keyboard or a
screen reader.

**In this section:** [2.4.1 What to know](#241-what-to-know) ·
Walkthroughs: [2.4.2 who is signed in](#242-walkthrough-1-who-is-signed-in),
[2.4.3 the guard](#243-walkthrough-2-the-guard-in-front-of-each-page),
[2.4.4 without a mouse or a screen](#244-walkthrough-3-without-a-mouse-or-a-screen) ·
[2.4.5 Change this line](#245-change-this-line) · [2.4.6 Questions](#246-questions) ·
[2.4.7 Your files](#247-your-files)
<br>**Other terms:** [1.4 Prelim](#14-lead-frontend-developer) · [3.4 Final](#34-lead-frontend-developer)
<br>**Your chapters:** [settings.md](features/settings.md), and as second [auth.md](features/auth.md) and
[professor.md](features/professor.md)

### 2.4.1 What to know

**Who is signed in** ([2.4.2](#242-walkthrough-1-who-is-signed-in))

- [auth.js](../../frontend/src/services/auth.js) keeps the signed-in user in one small store.
  [useSession.js](../../frontend/src/hooks/useSession.js) lets any component read it.
- When the app opens it asks `GET /api/user`. A reload keeps you signed in because the cookie is
  still there.
- A 401 or 419 on any request clears the store and shows the sign-in page.

**Protected routes:** [RequireRole.jsx](../../frontend/src/app/RequireRole.jsx)
([2.4.3](#243-walkthrough-2-the-guard-in-front-of-each-page)), in order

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
it out themselves ([2.2.3](#223-walkthrough-2-what-a-student-sees) explains it line by line).

**WCAG 2.2 AA, in our code**

| Rule | What we do | Show |
| --- | --- | --- |
| Keyboard | Everything works with Tab, Enter and the arrows | The class record, or the rule editor's slider |
| Visible focus | One focus ring colour, at least 3:1 | `--ring` in [index.css](../../frontend/src/index.css) |
| Focus after a page change | Focus moves to the new page's heading, so a screen reader reads it | [RouteChangeFocus.jsx](../../frontend/src/app/RouteChangeFocus.jsx) |
| Names and labels | Every field has a label; an icon button has an `aria-label` | "Remove DEMO101 - …" in the sidebar |
| Contrast | Colours come only from tokens checked for contrast. One label on the class's Students tab is just under (T-JM-242) | [index.css](../../frontend/src/index.css) |
| Not by colour alone | A locked score has a lock and the words "Locked · Official" | [TermTaskRow.jsx](../../frontend/src/features/term-records/components/TermTaskRow.jsx) |
| Charts | Each chart has a table with the same numbers | [history-chart/](../../frontend/src/components/history-chart/) |
| **Zoom** | **Not met in one place:** the class record shows no student at 200% zoom | T-JM-239 |
| **Page titles** | **Not met:** every page is titled "CompUGrade" | T-JM-22 |

**Speed**

- **Each page is its own file.** `lazy()` in [App.jsx](../../frontend/src/app/App.jsx) loads a page when someone
  opens it. The sign-in page went from 757 KB to 264 KB.
- **The chart library comes last.** The page's text shows first, and the chart's place is kept, so nothing jumps.
- **The class record draws only what is in view:** about 490 cells instead of 8,479. A key shows in under 50 ms,
  where it took 430.

[↑ Back to 2.4](#24-lead-frontend-developer)

### 2.4.2 Walkthrough 1: who is signed in

One small store holds the answer, outside React: [auth.js](../../frontend/src/services/auth.js).

<!-- excerpt: frontend/src/services/auth.js -->
```js
let session = { status: "loading", user: null, error: null, isSlow: false };
// …
const listeners = new Set();
// …
function setSession(next) {
    // …
    if (next.status === "signedIn") {
        ownCache(next.user.id);
        setAccount(next.user.id);
    } else if (next.status === "signedOut") {
        forgetCache();
        setAccount(null);
        saveWasRefused = false;
    } else if (next.status === "signingOut") {
        forgetCache();
    }
    session = next;
    listeners.forEach((listener) => listener());
}

export function getSession() {
    return session;
}

export function subscribeSession(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}
```

1. **`session`** is a plain variable. It starts at `"loading"`: we don't know yet who you are.
2. **`setSession`** is the only place that changes it, so nothing can forget the two things that must happen with
   it.
3. **First thing: the cache.** `forgetCache()` throws away what was read for the last user. The next person on this
   computer must not see their grades for even a moment. `ownCache(id)` checks it once more when someone signs in.
4. **Second thing: tell everyone.** `listeners` are the components that show the user. Each one is called.
5. **`subscribeSession` returns a function** that stops listening. React calls it when the component goes away.

**A component reads it** with [useSession.js](../../frontend/src/hooks/useSession.js):

<!-- excerpt: frontend/src/hooks/useSession.js -->
```js
export function useSession() {
    const session = useSyncExternalStore(subscribeSession, getSession);

    useEffect(() => {
        loadSession();
    }, []);

    return session;
}
```

6. **`useSyncExternalStore(subscribe, get)`** is React's own hook for a value that lives outside React. It reads the
   value now, and draws again when a listener is called.
7. **`useEffect(…, [])`** runs once, when the component first shows. `loadSession` asks `GET /api/user`, and only the
   first one to ask sends a request.

**Signing in, and a session that ends:**

<!-- excerpt: frontend/src/services/auth.js -->
```js
export async function signIn({ email, password }) {
    const response = await api.post("/login", { email, password }, { skipSessionRedirect: true });
    const user = response.data.data;
    setSignedIn(user);
    return user;
}
// …
onSessionExpired(() => setSession(SIGNED_OUT));
```

8. **The password goes to the API and nowhere else.** We keep the user that comes back: a name, a role, no token.
   The cookie is the browser's business, and our code can't even read it.
9. **`onSessionExpired`**: [api.js](../../frontend/src/services/api.js) calls this when any request gets a 401 or a
   419. One line here, and every screen in the app reacts.
10. **`skipSessionRedirect`** on the sign-in itself: a wrong password isn't a session that ended.

**Say it in one breath:** "One variable outside React knows who you are. One function changes it, forgets the old
user's data, and tells every component. Any request that gets a 401 ends up there."

Library facts here: [`useSyncExternalStore`](https://react.dev/reference/react/useSyncExternalStore).

[↑ Back to 2.4](#24-lead-frontend-developer) · What the API does: [2.3.2](#232-walkthrough-1-signing-in) ·
Drills on this code: [2.4.5](#245-change-this-line)

### 2.4.3 Walkthrough 2: the guard in front of each page

In [App.jsx](../../frontend/src/app/App.jsx) each signed-in page is wrapped: `<RequireRole roles={PROFESSOR}>`. This is
the whole guard, [RequireRole.jsx](../../frontend/src/app/RequireRole.jsx):

<!-- excerpt: frontend/src/app/RequireRole.jsx -->
```jsx
export function RequireRole({ roles, children }) {
    const location = useLocation();
    const session = useSession();
    const user = session.user;

    if (session.status === "loading") return <SessionLoading isSlow={session.isSlow} />;
    // …
    if (!user) {
        return (
            <Navigate to="/" replace state={{ from: `${location.pathname}${location.search}` }} />
        );
    }
    if (user.mustChangePassword) return <ChooseNewPassword />;
    if (isConsentMissing(user)) {
        return (
            <Suspense fallback={<PageLoading />}>
                <ConsentFirst user={user} />
            </Suspense>
        );
    }
    if (!roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />;
    return <AppSidebarProvider>{children}</AppSidebarProvider>;
}
```

1. **It reads from top to bottom, and the first `return` wins.** The page itself, `children`, is the last line.
2. **`"loading"` first.** After a reload we don't know yet who you are. Without this line the next one would send a
   signed-in user to the sign-in page for a moment.
3. **`<Navigate>`** is a component that changes the address when it is drawn. `replace` takes the refused page out of
   the history, so Back doesn't lead to it again.
4. **`state={{ from: … }}`** remembers the page and its query. After signing in, you get back there.
5. **Consent and the temporary password replace the page,** at the same address. Once it is done, the page you asked
   for is simply there.
6. **`Suspense`** shows grey shapes while the consent screen's file loads. Almost nobody needs that file, so it isn't
   in the first download.
7. **`homeFor(user)`** sends a wrong role to their own first page, not to an error: a student who opens
   `/professor/classes` lands on their Dashboard.

**The way back must be our own.** After signing in, `from` is checked by `canOpen` in
[roles.js](../../frontend/src/app/roles.js):

<!-- excerpt: frontend/src/app/roles.js -->
```js
export function canOpen(role, path) {
    if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return false;
    const pathname = path.split(/[?#]/)[0];
    const area = AREAS[role];
    return (
        SHARED.includes(pathname) ||
        (area !== undefined && (pathname === area || pathname.startsWith(`${area}/`)))
    );
}
```

8. **`startsWith("//")`** looks odd, and matters: a browser reads `//evil.com` as another website.
9. **`${area}/`** with the slash: without it, `/parents-of-the-year` would count as the parent's.

**Say it in one breath:** "One component wraps every signed-in page and asks seven questions in order. It only decides
what is drawn. The API asks its own questions again."

Library facts here: [`Navigate`](https://reactrouter.com/api/components/Navigate),
[`Suspense`](https://react.dev/reference/react/Suspense).

[↑ Back to 2.4](#24-lead-frontend-developer) · The API's checks: [2.1.2](#212-the-checks-a-request-passes) ·
Its test: [2.5.4](#254-walkthrough-3-the-guard-in-react)

### 2.4.4 Walkthrough 3: without a mouse or a screen

**A page change you can hear.** In a normal website the browser loads a new page and a screen reader starts
reading it. We only swap components, so nothing would be said.
[RouteChangeFocus.jsx](../../frontend/src/app/RouteChangeFocus.jsx) fixes that for the whole app:

<!-- excerpt: frontend/src/app/RouteChangeFocus.jsx -->
```jsx
function focusHeading(heading) {
    if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
}

export function RouteChangeFocus() {
    const { pathname, search } = useLocation();
    const previousPathname = useRef(pathname);

    useEffect(() => {
        if (previousPathname.current === pathname) return;
        previousPathname.current = pathname;
        if (new URLSearchParams(search).has("task")) return;

        window.scrollTo(0, 0);
        const heading = findHeading();
        if (heading) {
            focusHeading(heading);
            return;
        }
        // …
    }, [pathname, search]);

    return null;
}
```

1. **`tabindex="-1"`**: a heading can't take focus by itself. This allows it from code, without making it a stop for
   Tab.
2. **`heading.focus()`**: the screen reader now reads "My Subjects, heading". Tab goes on from there.
3. **`useRef(pathname)`** keeps the last address between draws, without causing a new one. The same address means
   nothing to do: changing the term only changes the query.
4. **`[pathname, search]`**: the effect runs when one of them changes.
5. **The `…`** waits for a page whose file is still loading, for at most three seconds.
6. **`return null`**: it draws nothing. It is a component only because it needs hooks.

**A score box you can hear.** From [TermTaskRow.jsx](../../frontend/src/features/term-records/components/TermTaskRow.jsx):

<!-- excerpt: frontend/src/features/term-records/components/TermTaskRow.jsx -->
```jsx
<DraftInput
    type="text"
    inputMode="numeric"
    min="0"
    max={task.maxScore}
    placeholder="Add Score"
    aria-label={`Private score for ${displayName}`}
    aria-invalid={isInvalid || isAbove}
    aria-describedby={isAbove ? noteId : errorId}
```

7. **`inputMode="numeric"`** opens the number keys on a phone.
8. **`aria-label`**: on the screen, the name of the task stands beside the box. A screen reader moves from box to
   box and would only say "edit text". Now it says "Private score for Quiz 1".
9. **`aria-invalid`** says that the value is wrong. A red border alone says it only to people who see red.
10. **`aria-describedby`** holds the `id` of the message, so the reason is read with the box. The message itself has
    `role="alert"`, so it is also read the moment it appears.

**Say it in one breath:** "After a page change, focus goes to the new heading. Each box says what it is, whether it is
wrong, and why."

Library facts here: [`aria-describedby`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-describedby),
[`tabindex`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/tabindex).

[↑ Back to 2.4](#24-lead-frontend-developer) · How the score is saved: [1.4.3](#143-walkthrough-2-a-typed-score-is-saved)

### 2.4.5 Change this line

Each of these was tried on 2027-01-02 on a copy of the code, and put back. We ran the tests of the folders that use the
line.

<details>
<summary><b>In RequireRole, delete the line with <code>roles.includes</code>. What breaks?</b></summary>

- A student can open `/professor/classes` and sees the page, empty, with an error: the API still answers 403
- Five tests fail. One is "sends a student away from another role's page to their own"
</details>

<details>
<summary><b>In RequireRole, delete the line with <code>"loading"</code>. What breaks?</b></summary>

- Each reload sends you to the sign-in page for a moment, because `user` is still empty
- One test fails: "shows the page's shape while the API is asked"
</details>

<details>
<summary><b>In RequireRole, delete the consent part. What breaks?</b></summary>

- The page opens, and every request on it gets a 403
- 20 tests fail, in RequireRole.test.jsx and ConsentFirst.test.jsx
</details>

<details>
<summary><b>In RequireRole, delete <code>state={{ from: … }}</code>. What breaks?</b></summary>

- After signing in you land on your first page, not on the one you asked for. A link in a message is no use then
- Two tests fail. One is "sends anyone not signed in to the login page, keeping the way back"
</details>

<details>
<summary><b>Make <code>canOpen</code> always answer true. What breaks?</b></summary>

- After signing in, you go wherever the page before said, even to another role's page
- Seven tests fail. One is "never lets a role open another role's addresses"
</details>

<details>
<summary><b>In auth.js, delete the <code>onSessionExpired</code> line. What breaks?</b></summary>

- Your session ends, every save fails, and the page still looks signed in
- Two tests fail. One is "signs the user out on another request's 401"
</details>

<details>
<summary><b>In auth.js, delete <code>forgetCache()</code> under <code>"signedOut"</code>. What breaks?</b></summary>

- No test fails. Pressing Log out passes through `"signingOut"` first, which also forgets, and that one is tested
- It matters when a session ends by itself: then only this line forgets. There is a second net: when someone signs in,
  `ownCache` throws away what another account read
- A good answer to "is everything tested?": no, and here is one we know
</details>

<details>
<summary><b>In the score box, delete <code>aria-label</code>. What breaks?</b></summary>

- It looks exactly the same. A screen reader says "edit text" for every box
- 32 tests fail, because our tests find the box by its name, as a screen reader does
</details>

<details>
<summary><b>In RouteChangeFocus, delete <code>heading.focus(…)</code>. What breaks?</b></summary>

- Nothing you can see. Someone who can't see the page isn't told that it changed
- Two tests fail. One is "scrolls to the top and focuses the new page's heading"
</details>

<details>
<summary><b>In gradeStatus.js, forget <code>under_review</code>. What breaks?</b></summary>

- A released term shows a target and a sandbox for scores that are already in
- 62 tests fail
</details>

[↑ Back to 2.4](#24-lead-frontend-developer)

### 2.4.6 Questions

**Signing in and roles**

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
<summary><b>"I can change the role in React DevTools. Am I a professor now?"</b></summary>

- You see the professor's menu and empty pages. Every request still carries your own cookie, so the API answers 403
- The guard is for people who take a wrong turn. The API is for people who try
</details>

<details>
<summary><b>"You send people back to where they were going after they sign in. Could a link abuse that?"</b></summary>

- No. `canOpen` in [roles.js](../../frontend/src/app/roles.js) allows only our own addresses, and only
  those of that role. Anything else goes to the role's first page
</details>

<details>
<summary><b>"My session ends while I type a score. What happens?"</b></summary>

- The save gets a 401, the store says "signed out", and the guard shows the sign-in page
- After signing in, you are back on the same subject. What wasn't saved has to be typed again
</details>

<details>
<summary><b>"Two tabs, and I sign in as someone else in one of them."</b></summary>

- The tabs share one cookie, so the old tab would save into the wrong account
- The tab that signs in tells the others (`BroadcastChannel`), and they show the new account
- If that message is missed, each request names the account its tab shows (`X-Account-Id`), and the API answers 409 and
  saves nothing
</details>

<details>
<summary><b>"How would you add a page for professors only?"</b></summary>

- A component in `pages/professor/`, and a route in `App.jsx` inside `<RequireRole roles={PROFESSOR}>`
- An address in `api.php` inside the `role:professor` group, and a policy for the record. The page without these is only
  a picture
</details>

**Accessibility**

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

<details>
<summary><b>"Where does your app fail WCAG?"</b></summary>

- Every page has the same title (2.4.2). It is a Level A failure on every screen (T-JM-22)
- The class record at 200% zoom shows only its headings, because they stay in place and fill the sheet (1.4.4, T-JM-239)
- After a few actions focus is lost, for example after Duplicate on a rule (2.4.3, T-JM-240)
- The rest is in [ACCESSIBILITY_AUDIT.md](../ACCESSIBILITY_AUDIT.md), each with its task
</details>

<details>
<summary><b>"How does a blind student read your history chart?"</b></summary>

- As a table: each chart has one with the same numbers. The picture itself only says what it shows
</details>

<details>
<summary><b>"Does shadcn make you accessible?"</b></summary>

- It helps: its dialogs and menus keep focus inside, close with Esc and have the right roles
- It can't name our buttons, pick our colours or put our headings in order. Our audit found mistakes in exactly those
</details>

**Speed**

<details>
<summary><b>"What did you do to load faster, and what did it give?"</b></summary>

- Each page in its own file, and small font files. On a phone the main part of the sign-in page shows after 2.9 seconds
  instead of 5.1
- It still misses 2.5 seconds, and the signed-in pages take over 4. They wait for their own code to arrive
</details>

[↑ Back to 2.4](#24-lead-frontend-developer)

### 2.4.7 Your files

Every front-end file the midterm is about. The prelim's are in [1.4.8](#148-your-files).

<details>
<summary>Signing in</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [auth.js](../../frontend/src/services/auth.js) | The store that knows who is signed in, and every sign-in call. [2.4.2](#242-walkthrough-1-who-is-signed-in) | ChooseNewPassword, ConfirmEmailFirst, ConsentWaiting and 19 more | No screen knows who you are |
| [LoginRegister.jsx](../../frontend/src/pages/auth/LoginRegister.jsx) | The sign-in page: Log In, Create Account, and the demo card beside them | App | Nobody can get in |
| [useAuthForm.js](../../frontend/src/features/auth/hooks/useAuthForm.js) | The form's fields, errors and sending | LoginRegister | The buttons do nothing |
| [accounts.js](../../frontend/src/features/auth/lib/accounts.js) | The checks before the API is asked, in the API's own words | ChooseNewPassword, LoginRegister, PasswordRequirements and 3 more | Every mistake needs a request |
| [AuthTextField.jsx](../../frontend/src/features/auth/components/AuthTextField.jsx), [PasswordField.jsx](../../frontend/src/features/auth/components/PasswordField.jsx), [PasswordRequirements.jsx](../../frontend/src/features/auth/components/PasswordRequirements.jsx) | A labelled field, a password field with "show", and the list of what a password needs | The sign-in and reset pages | Each page builds its own fields |
| [RegisterEmailStep.jsx](../../frontend/src/features/auth/components/RegisterEmailStep.jsx) | The first step of registering: your email gets a code | LoginRegister | The email can't be confirmed while registering |
| [EmailCodeForm.jsx](../../frontend/src/components/EmailCodeForm.jsx) | The field for the 6-digit code, with Send again | ConfirmEmailFirst, LoginRegister | The code has nowhere to go |
| [ConfirmEmailFirst.jsx](../../frontend/src/components/ConfirmEmailFirst.jsx) | Asks for the code before something that needs a confirmed email, such as joining a class | ClassInvitations, GlobalSettings, InviteStudentsCard and 3 more | The user only sees a 403 |
| [ForgotPassword.jsx](../../frontend/src/features/auth/components/ForgotPassword.jsx) | "Forgot password?": asks for the email | LoginRegister | No way back in |
| [ResetPassword.jsx](../../frontend/src/pages/auth/ResetPassword.jsx) | The page that link opens: choose a new password | App | The link leads nowhere |
| [resetLink.js](../../frontend/src/features/auth/lib/resetLink.js) | Reads the email and the key after the `#` of that link | ResetPassword | The page doesn't know whose password it is |
| [ChooseNewPassword.jsx](../../frontend/src/features/auth/components/ChooseNewPassword.jsx) | The only screen an account with a temporary password sees | RequireRole | The guard has nothing to show them |
| [TryItHero.jsx](../../frontend/src/features/auth/components/TryItHero.jsx), [StudentTryIt.jsx](../../frontend/src/features/auth/components/StudentTryIt.jsx), [ProfessorTryIt.jsx](../../frontend/src/features/auth/components/ProfessorTryIt.jsx), [tryIt.js](../../frontend/src/features/auth/lib/tryIt.js) | The small demo on the sign-in page, for a student and for a professor, and its maths | LoginRegister | A visitor can't try anything first |
| [ViewPreview.jsx](../../frontend/src/features/auth/components/ViewPreview.jsx), [ViewPicture.jsx](../../frontend/src/features/auth/components/ViewPicture.jsx) | What Simple and Standard view look like, while registering | LoginRegister | The choice is only words |
| [RadioChoice.jsx](../../frontend/src/components/RadioChoice.jsx) | One choice in a row of them, a real radio button | ConsentFields, LoginRegister | The role can't be chosen with the arrow keys |
| [useNeedsEmail.js](../../frontend/src/hooks/useNeedsEmail.js) | Does this user still have to confirm their email? | ConfirmEmailFirst, JoinCodeCard, NotificationsSection and 3 more | Each screen asks in its own way |
| [useCanSendEmails.js](../../frontend/src/hooks/useCanSendEmails.js) | Can this site send emails at all? | GlobalSettings, useWeeklyEmailChoice | It offers emails that never come |
| [email.js](../../frontend/src/lib/email.js) | Is this text an email? | ForgotPassword, accounts, consent and 1 more | The same |

</details>

<details>
<summary>The Privacy Notice and consent</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [consent.js](../../frontend/src/services/consent.js) | The calls about consent | Consent, ParentConsentForm, useSaveConsent | No answer is saved |
| [ConsentFirst.jsx](../../frontend/src/pages/auth/ConsentFirst.jsx) | The only screen until someone agreed: asks, waits, or says it was refused | RequireRole | The guard has nothing to show them |
| [ConsentNeeded.jsx](../../frontend/src/features/privacy/components/ConsentNeeded.jsx), [ConsentWaiting.jsx](../../frontend/src/features/privacy/components/ConsentWaiting.jsx), [ConsentRefused.jsx](../../frontend/src/features/privacy/components/ConsentRefused.jsx) | Its three states | ConsentFirst | The same |
| [ConsentForm.jsx](../../frontend/src/features/privacy/components/ConsentForm.jsx), [ConsentFields.jsx](../../frontend/src/features/privacy/components/ConsentFields.jsx) | The questions: are you 18, and do you agree? | The consent screens, Settings; LoginRegister uses the fields | Consent can't be given |
| [ParentEmailForm.jsx](../../frontend/src/features/privacy/components/ParentEmailForm.jsx), [ParentEmailField.jsx](../../frontend/src/features/privacy/components/ParentEmailField.jsx) | The email of the parent or guardian who is asked | ConsentWaiting, ConsentRefused; ConsentFields uses the field | A wrong email can't be corrected |
| [SubmitRow.jsx](../../frontend/src/features/privacy/components/SubmitRow.jsx) | The foot of those forms: the button, and what went wrong | ConsentForm, ParentConsentForm, ParentEmailForm | Each form writes its own |
| [useSaveConsent.js](../../frontend/src/features/privacy/hooks/useSaveConsent.js) | Sends the answer, once | ConsentForm, ConsentWaiting, ParentEmailForm | The forms can't save |
| [consent.js](../../frontend/src/lib/consent.js) | What is missing in the answers, and their names for the API | ConsentForm, ParentConsentForm, ParentEmailForm and 1 more | Empty answers are sent |
| [Consent.jsx](../../frontend/src/pages/Consent.jsx) | The page a parent's emailed link opens, without an account | App | A parent can't agree |
| [ParentConsentForm.jsx](../../frontend/src/features/privacy/components/ParentConsentForm.jsx), [RefuseConsentDialog.jsx](../../frontend/src/features/privacy/components/RefuseConsentDialog.jsx) | The parent's two answers; "no" is asked twice | Consent | The same |
| [Privacy.jsx](../../frontend/src/pages/Privacy.jsx) | The whole Privacy Notice, open to everyone | App | Nobody can read what they agree to |
| [PrivacyNotice.jsx](../../frontend/src/features/privacy/components/PrivacyNotice.jsx), [NoticeSummary.jsx](../../frontend/src/features/privacy/components/NoticeSummary.jsx), [NoticeText.jsx](../../frontend/src/features/privacy/components/NoticeText.jsx), [notice.js](../../frontend/src/features/privacy/lib/notice.js) | Its words and how they show. A test compares them with `spec/privacy-notice.md` | Privacy, Consent, ConsentForm | The app and the spec could say different things |
| [PrivacySection.jsx](../../frontend/src/features/privacy/components/PrivacySection.jsx) | "Privacy" in Settings | GlobalSettings | The notice can't be found later |
| [StopEmails.jsx](../../frontend/src/pages/StopEmails.jsx) | "Stop these emails", from the weekly email, without signing in | App | A parent can't stop them from the email |
| [linkToken.js](../../frontend/src/lib/linkToken.js), [useLinkToken.js](../../frontend/src/hooks/useLinkToken.js) | The key after the `#` of an emailed link. It is taken out of the address at once | Consent, StopEmails | The key stays in the browser's history |

</details>

<details>
<summary>Settings</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [GlobalSettings.jsx](../../frontend/src/pages/settings/GlobalSettings.jsx) | Settings, with its sections. Every role has it | App | No settings |
| [useGlobalSettings.js](../../frontend/src/features/settings/hooks/useGlobalSettings.js) | What Settings keeps track of and does | GlobalSettings | The page can't save |
| [useStatusWrites.js](../../frontend/src/features/settings/hooks/useStatusWrites.js) | One save at a time, with a line that says how it went | ConsentFirst, useGlobalSettings | Nobody knows if it saved |
| [profile.js](../../frontend/src/services/profile.js) | The calls for the profile, the photo, the password, the sessions and the parents' links | ChooseNewPassword, GuardianDetails, Header and 17 more | The same |
| [ProfileSection.jsx](../../frontend/src/features/settings/components/ProfileSection.jsx) | Your details, to read | GlobalSettings | That section is empty |
| [AccountSection.jsx](../../frontend/src/features/settings/components/AccountSection.jsx) | Your name, section and photo, to change | GlobalSettings | The same |
| [resizePhoto.js](../../frontend/src/features/settings/resizePhoto.js) | Makes a photo 256 by 256 before it is sent | useGlobalSettings | Phone photos are refused as too big |
| [ChangeNameDialog.jsx](../../frontend/src/features/settings/components/ChangeNameDialog.jsx) | Warns a verified professor that a new name must be verified again | GlobalSettings | They lose it without knowing |
| [SecuritySection.jsx](../../frontend/src/features/settings/components/SecuritySection.jsx) | Change the password; see and sign out other browsers | GlobalSettings | A lost phone stays signed in |
| [VerificationSection.jsx](../../frontend/src/features/settings/components/VerificationSection.jsx) | Where a professor types the school's code | GlobalSettings | They stay "Not verified" |
| [DisplaySection.jsx](../../frontend/src/features/settings/components/DisplaySection.jsx), [SettingSwitchRow.jsx](../../frontend/src/features/settings/components/SettingSwitchRow.jsx), [SettingText.jsx](../../frontend/src/features/settings/components/SettingText.jsx) | Easier reading and Simple view, as switches with a name and a line about each | GlobalSettings | Those views can't be turned on |
| [useDisplayPreferences.js](../../frontend/src/hooks/useDisplayPreferences.js) | Those choices, saved on the account and copied in the browser, so the first screen is right | main, useAccountActions, useAuthForm and 2 more | The page jumps after it loads |
| [NotificationsSection.jsx](../../frontend/src/features/settings/components/NotificationsSection.jsx) | A parent's switch for the weekly email | GlobalSettings | It can only be stopped from an email |
| [GuardiansSection.jsx](../../frontend/src/features/settings/components/GuardiansSection.jsx) | "Parents and guardians", for a student: ParentLinks, ParentLinkCode and GuardianDetails are in it | GlobalSettings | No parent can be linked |
| [GuardianDetails.jsx](../../frontend/src/features/settings/components/GuardianDetails.jsx) | The guardians' names and emails | GuardiansSection | A parent can't ask by their details |
| [ParentLinkCode.jsx](../../frontend/src/features/settings/components/ParentLinkCode.jsx) | Makes the link for a parent | GuardiansSection | The easier way to link is gone |
| [LinkQrCode.jsx](../../frontend/src/features/settings/components/LinkQrCode.jsx) | That link as a QR code. Loaded only when it is needed | ParentLinkCode | The link has to be typed |
| [ParentLinks.jsx](../../frontend/src/features/settings/components/ParentLinks.jsx) | Who is linked, who asks; allow, refuse, remove | GuardiansSection | The student can't say no |
| [WeeklyEmailChoice.jsx](../../frontend/src/features/settings/components/WeeklyEmailChoice.jsx), [useWeeklyEmailChoice.js](../../frontend/src/features/settings/hooks/useWeeklyEmailChoice.js), [WeeklyEmailSwitch.jsx](../../frontend/src/features/settings/components/WeeklyEmailSwitch.jsx) | "What can this parent get?", and changing it later | ParentLinkCode, ParentLinks | The student isn't asked about emails |
| [ConfirmRemoveDialog.jsx](../../frontend/src/features/settings/components/ConfirmRemoveDialog.jsx) | "Are you sure?" before removing a parent | GuardianDetails, ParentLinks | One wrong click removes them |
| [AccountActionsSection.jsx](../../frontend/src/features/settings/components/AccountActionsSection.jsx), [useAccountActions.js](../../frontend/src/features/settings/hooks/useAccountActions.js) | Download your data, delete the account, log out | GlobalSettings, ConsentFirst | The rights in the Privacy Notice have no button |
| [gradesCsv.js](../../frontend/src/features/settings/lib/gradesCsv.js), [downloadFile.js](../../frontend/src/lib/dom/downloadFile.js) | A student's grades as a CSV file, and saving any file the page made | useAccountActions | No download |
| [SettingsIcon.jsx](../../frontend/src/features/settings/components/SettingsIcon.jsx), [buttonStyles.js](../../frontend/src/features/settings/buttonStyles.js) | The icons and the button widths of Settings | The Settings sections | They look different from each other |

</details>

<details>
<summary>A professor's classes and students</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [classes.js](../../frontend/src/services/classes.js) | The calls for classes, the roster, the class record and final grades | AttendanceSettingsCard, ClassGradingSettings, ClassRecord and 12 more | The professor's side is empty |
| [invitations.js](../../frontend/src/services/invitations.js) | The calls for invitations, both sides | ClassInvitations, InvitationCard, InviteStudentsCard and 1 more | No invitations |
| [ProfessorClasses.jsx](../../frontend/src/pages/professor/ProfessorClasses.jsx) | The professor's first page: classes by semester, and New class | App | They land on nothing |
| [ClassList.jsx](../../frontend/src/features/professor/components/ClassList.jsx) | That list | ProfessorClasses | The same |
| [ClassForm.jsx](../../frontend/src/features/professor/components/ClassForm.jsx), [classes.js](../../frontend/src/features/professor/lib/classes.js) | The class form, new or existing, and its checks | ProfessorClasses, ClassSettingsCard | No class can be made |
| [ProfessorClassList.jsx](../../frontend/src/components/layout/ProfessorClassList.jsx) | The classes in the sidebar | RoleMenu | One more click to each class |
| [ProfessorClassDetail.jsx](../../frontend/src/pages/professor/ProfessorClassDetail.jsx) | One class and its tabs | App | No class opens |
| [JoinCodeCard.jsx](../../frontend/src/features/professor/components/JoinCodeCard.jsx), [InviteStudentsCard.jsx](../../frontend/src/features/professor/components/InviteStudentsCard.jsx), [WaitingInvitations.jsx](../../frontend/src/features/professor/components/WaitingInvitations.jsx), [invitations.js](../../frontend/src/features/professor/lib/invitations.js) | The class code; inviting by email; who hasn't answered yet | ProfessorClassDetail, ClassStudents | Students can't get in |
| [ClassStudents.jsx](../../frontend/src/features/professor/components/ClassStudents.jsx), [RosterList.jsx](../../frontend/src/features/professor/components/RosterList.jsx), [OfficialGrades.jsx](../../frontend/src/features/professor/components/OfficialGrades.jsx), [roster.js](../../frontend/src/features/professor/lib/roster.js) | The Students tab: each student with their official grades | ProfessorClassDetail | No list of students |
| [MissingTasksCard.jsx](../../frontend/src/features/professor/components/MissingTasksCard.jsx) | Who has no score for which task | ClassStudents | They have to look for the gaps |
| [FormerStudents.jsx](../../frontend/src/features/professor/components/FormerStudents.jsx), [FormerStudentRecords.jsx](../../frontend/src/features/professor/components/FormerStudentRecords.jsx), [DeletedAccountsNote.jsx](../../frontend/src/features/professor/components/DeletedAccountsNote.jsx), [useFormerStudents.js](../../frontend/src/features/professor/hooks/useFormerStudents.js) | Who left, with the scores the class keeps | ClassStudents, FinalGradesTab | A student who left can't be looked up |
| [ClassSettingsCard.jsx](../../frontend/src/features/professor/components/ClassSettingsCard.jsx), [ClassGradingSettings.jsx](../../frontend/src/features/professor/components/ClassGradingSettings.jsx), [AttendanceSettingsCard.jsx](../../frontend/src/features/professor/components/AttendanceSettingsCard.jsx), [DeleteClassCard.jsx](../../frontend/src/features/professor/components/DeleteClassCard.jsx) | The Class settings tab: details, periods and passing grade, attendance, delete | ProfessorClassDetail | Nothing can be changed after the class is made |
| [ClassSettingsSummary.jsx](../../frontend/src/features/professor/components/ClassSettingsSummary.jsx), [FinalizedNotice.jsx](../../frontend/src/features/professor/components/FinalizedNotice.jsx), [ValueList.jsx](../../frontend/src/features/professor/components/ValueList.jsx) | The same settings to read only, once the class is final, and why | ProfessorClassDetail | Forms that always answer 403 |
| [outcomes.js](../../frontend/src/features/professor/lib/outcomes.js) | Course outcomes, and how many students reached each | ClassGradingSettings, ClassSettingsSummary, RecordSummary and 1 more | No outcomes |
| [hiddenTerms.js](../../frontend/src/features/professor/lib/hiddenTerms.js) | Scores in a term the class no longer shows | ClassGradingSettings, FinalGradesTab | They silently stop counting |
| [attendance.js](../../frontend/src/lib/attendance.js) | From absences to Active, Consult or Drop | AttendanceCard, AttendanceSettingsCard, recordAttendance | No status |

</details>

<details>
<summary>The class record</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [ClassRecord.jsx](../../frontend/src/features/professor/components/ClassRecord.jsx) | The class record: what was typed, what isn't saved yet, and the one Save. 2,220 lines, our longest component | ProfessorClassDetail | No scores for a whole class |
| [record.js](../../frontend/src/features/professor/lib/record.js) | Its logic without React: the sheets, the changes, and what is sent | ClassRecord, ConflictStep, DownloadDialog and 25 more | The same |
| [RecordGrid.jsx](../../frontend/src/features/professor/components/RecordGrid.jsx), [recordGrid.js](../../frontend/src/features/professor/lib/recordGrid.js) | The sheet: choose a cell, type, arrows, copy and paste, undo | ClassRecord | Only a mouse could use it |
| [recordWindow.js](../../frontend/src/lib/recordWindow.js), [useRecordWindow.js](../../frontend/src/hooks/useRecordWindow.js) | Draws only the rows and columns in view | RecordGrid | A class of 200 is slow |
| [RecordRow.jsx](../../frontend/src/features/professor/components/RecordRow.jsx), [RecordCell.jsx](../../frontend/src/features/professor/components/RecordCell.jsx), [RecordCellEditor.jsx](../../frontend/src/features/professor/components/RecordCellEditor.jsx), [RecordTip.jsx](../../frontend/src/features/professor/components/RecordTip.jsx), [recordCells.js](../../frontend/src/features/professor/lib/recordCells.js), [useRecordRows.js](../../frontend/src/features/professor/hooks/useRecordRows.js) | A row, a cell, its text box and its tooltip, and what each cell shows | RecordGrid | The sheet is empty |
| [RecordHeadings.jsx](../../frontend/src/features/professor/components/RecordHeadings.jsx), [RecordFooter.jsx](../../frontend/src/features/professor/components/RecordFooter.jsx), [RecordColumnEdge.jsx](../../frontend/src/features/professor/components/RecordColumnEdge.jsx), [RecordCorner.jsx](../../frontend/src/features/professor/components/RecordCorner.jsx) | The headings, who passed, the edge that changes a width, and the corner | RecordGrid, ClassRecord | Columns without names |
| [RecordBar.jsx](../../frontend/src/features/professor/components/RecordBar.jsx), [RecordBarToggle.jsx](../../frontend/src/features/professor/components/RecordBarToggle.jsx), [RecordToolButton.jsx](../../frontend/src/features/professor/components/RecordToolButton.jsx), [RecordSaveButton.jsx](../../frontend/src/features/professor/components/RecordSaveButton.jsx), [RecordStatusBar.jsx](../../frontend/src/features/professor/components/RecordStatusBar.jsx), [ClassPartsMenu.jsx](../../frontend/src/features/professor/components/ClassPartsMenu.jsx) | The bar above, the bar below, Save, and the class's menu in full screen | ClassRecord | No Save and no way out |
| [RecordDialogs.jsx](../../frontend/src/features/professor/components/RecordDialogs.jsx), [TaskForm.jsx](../../frontend/src/features/professor/components/TaskForm.jsx) | What it asks: leave without saving? And a task's details | ClassRecord | Unsaved scores are lost by one click |
| [RecordFind.jsx](../../frontend/src/features/professor/components/RecordFind.jsx), [useFindStudent.js](../../frontend/src/features/professor/hooks/useFindStudent.js), [recordFind.js](../../frontend/src/features/professor/lib/recordFind.js) | Find a student | ClassRecord | The browser's Find misses rows that aren't drawn |
| [RecordSummary.jsx](../../frontend/src/features/professor/components/RecordSummary.jsx), [SummarySheet.jsx](../../frontend/src/features/professor/components/SummarySheet.jsx) | The Summary sheet: every term and the final grade | ClassRecord | No overview |
| [recordAttendance.js](../../frontend/src/features/professor/lib/recordAttendance.js) | Attendance as columns of the sheet | ClassRecord, ConflictStep, FormerStudentRecords and 12 more | Attendance needs a page of its own |
| [RecordShortcutsHelp.jsx](../../frontend/src/features/professor/components/RecordShortcutsHelp.jsx), [recordShortcuts.js](../../frontend/src/features/professor/lib/recordShortcuts.js) | The keyboard shortcuts, and what they do | ClassRecord, RecordBar | Nobody knows them |
| [taskNames.js](../../frontend/src/features/professor/lib/taskNames.js), [passSummary.js](../../frontend/src/lib/passSummary.js) | No two tasks with one name; how many passed | record, ClassRecord | The API refuses the save and the sheet didn't warn |
| [recordStyles.js](../../frontend/src/features/professor/lib/recordStyles.js), [recordWidths.js](../../frontend/src/features/professor/lib/recordWidths.js), [fittingWidth.js](../../frontend/src/features/professor/lib/fittingWidth.js), [useColumnWidths.js](../../frontend/src/features/professor/hooks/useColumnWidths.js), [useStoredChoice.js](../../frontend/src/features/professor/hooks/useStoredChoice.js), [useStoredSet.js](../../frontend/src/features/professor/hooks/useStoredSet.js) | How it looks, and what this browser remembers: widths, folded columns | ClassRecord and its parts | It starts from zero each time |
| [useSheetDrag.js](../../frontend/src/features/professor/hooks/useSheetDrag.js), [useStableHandlers.js](../../frontend/src/features/professor/hooks/useStableHandlers.js) | Dragging over cells, and handlers that don't make every row draw again | RecordGrid, ClassRecord | Typing in a large class is slow |

</details>

<details>
<summary>Final grades and questions about a score, for both sides</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [FinalGradesTab.jsx](../../frontend/src/features/professor/components/FinalGradesTab.jsx), [TermGradesCard.jsx](../../frontend/src/features/professor/components/TermGradesCard.jsx), [gradeStatus.js](../../frontend/src/features/professor/lib/gradeStatus.js) | The Final grades tab: where each term is, and its next step | ProfessorClassDetail | No term can be released |
| [ReleaseGradesDialog.jsx](../../frontend/src/features/professor/components/ReleaseGradesDialog.jsx), [FinalizeGradesDialog.jsx](../../frontend/src/features/professor/components/FinalizeGradesDialog.jsx), [ReopenGradesDialog.jsx](../../frontend/src/features/professor/components/ReopenGradesDialog.jsx), [UnsavedNote.jsx](../../frontend/src/features/professor/components/UnsavedNote.jsx) | What each step does, said before it does it | FinalGradesTab | A term is locked by one click |
| [QuestionsCard.jsx](../../frontend/src/features/professor/components/QuestionsCard.jsx) | The students' questions, to acknowledge and answer | FinalGradesTab | No term moves forward |
| [questions.js](../../frontend/src/services/questions.js) | The calls for questions and their files | AskAboutScoreDialog, CurrentTermRecords, EvidenceFiles and 3 more | The same |
| [AskAboutScoreDialog.jsx](../../frontend/src/features/term-records/components/AskAboutScoreDialog.jsx), [QuestionDialog.jsx](../../frontend/src/features/term-records/components/QuestionDialog.jsx), [shrinkEvidence.js](../../frontend/src/features/term-records/lib/shrinkEvidence.js) | Asking about a score, seeing the answer, and making a photo small enough to send | CurrentTermRecords, AskTeacher | A wrong score has no way to be told |
| [ScoreQuestionText.jsx](../../frontend/src/components/ScoreQuestionText.jsx), [EvidenceFiles.jsx](../../frontend/src/components/EvidenceFiles.jsx), [questions.js](../../frontend/src/lib/questions.js), [downloadDataUrl.js](../../frontend/src/lib/dom/downloadDataUrl.js) | A question's words, files and status, the same for both sides | QuestionsCard, QuestionDialog | The two sides would read different things |
| [FinalGradeSummary.jsx](../../frontend/src/features/subjects/components/FinalGradeSummary.jsx), [ReleasedGradeCard.jsx](../../frontend/src/features/subjects/components/ReleasedGradeCard.jsx), [CourseGradeCard.jsx](../../frontend/src/features/subjects/components/CourseGradeCard.jsx), [emptyTasks.js](../../frontend/src/features/subjects/lib/emptyTasks.js) | A released grade: the term's, the course's, and why it may be low | SubjectDetail | The student sees a target for a grade that is done |
| [GradeStageBadge.jsx](../../frontend/src/components/GradeStageBadge.jsx) | "Under review" or "Finalized", in words | CourseGradeCard, LinkedStudentCard, OfficialSubjectView and 1 more | A parent takes a grade for final too early |
| [GradeReviewPanel.jsx](../../frontend/src/features/subjects/components/GradeReviewPanel.jsx), [GapTable.jsx](../../frontend/src/features/subjects/components/GapTable.jsx), [review.js](../../frontend/src/lib/review.js) | Why the official grade differs from the student's own, task by task | SubjectDetail | They can only guess |
| [ScoreChangeHistory.jsx](../../frontend/src/features/subjects/components/ScoreChangeHistory.jsx), [ScoreChangeItem.jsx](../../frontend/src/components/ScoreChangeItem.jsx) | Every change to an official score: old, new, who, when, why | SubjectDetail | A score changes and nobody says so |
| [AttendanceCard.jsx](../../frontend/src/features/subjects/components/AttendanceCard.jsx) | The student's own absences | SimpleMore, SubjectDetail | They hear it too late |

</details>

<details>
<summary>Joining a class, updates and menus</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [JoinClassForm.jsx](../../frontend/src/features/subjects/components/JoinClassForm.jsx), [useJoinClass.js](../../frontend/src/features/subjects/hooks/useJoinClass.js), [JoinButton.jsx](../../frontend/src/features/subjects/components/JoinButton.jsx) | Joining a class with its code | EnrolledSubjectsTable | The code has nowhere to go |
| [FoundClass.jsx](../../frontend/src/features/subjects/components/FoundClass.jsx), [OwnSubjectQuestion.jsx](../../frontend/src/features/subjects/components/OwnSubjectQuestion.jsx), [LinkPreview.jsx](../../frontend/src/features/subjects/components/LinkPreview.jsx), [linkPreview.js](../../frontend/src/features/subjects/lib/linkPreview.js) | The class that was found, "do you already track it?", and what merging does | JoinClassForm, InvitationCard | They would have the subject twice |
| [HiddenTasksCard.jsx](../../frontend/src/features/subjects/components/HiddenTasksCard.jsx), [HiddenTaskQuestion.jsx](../../frontend/src/features/subjects/components/HiddenTaskQuestion.jsx), [hiddenTasks.js](../../frontend/src/features/subjects/lib/hiddenTasks.js), [useFocusMissing.js](../../frontend/src/features/subjects/hooks/useFocusMissing.js) | Their own tasks in a term the class doesn't have: where should each go? | SubjectDetail, LinkPreview | Those tasks can't be seen |
| [ClassInvitations.jsx](../../frontend/src/features/subjects/components/ClassInvitations.jsx), [InvitationCard.jsx](../../frontend/src/features/subjects/components/InvitationCard.jsx) | Invitations from professors | StudentDashboard, SubjectMenu | An invitation is never seen |
| [ParentRequestNotices.jsx](../../frontend/src/features/subjects/components/ParentRequestNotices.jsx) | A parent is waiting for an answer | SimpleHome, SimpleSubjects, StudentDashboard and 1 more | The request waits in Settings |
| [ProfessorContact.jsx](../../frontend/src/components/ProfessorContact.jsx), [NotVerifiedBadge.jsx](../../frontend/src/components/NotVerifiedBadge.jsx) | The professor's email, and "Not verified" | SubjectDetail, FoundClass | A made-up professor looks real |
| [UpdatesBell.jsx](../../frontend/src/features/updates/components/UpdatesBell.jsx), [RecentUpdates.jsx](../../frontend/src/features/updates/components/RecentUpdates.jsx), [UpdateFeed.jsx](../../frontend/src/features/updates/components/UpdateFeed.jsx), [UpdateRow.jsx](../../frontend/src/features/updates/components/UpdateRow.jsx), [updateText.js](../../frontend/src/features/updates/lib/updateText.js), [useUpdates.js](../../frontend/src/features/updates/hooks/useUpdates.js), [updates.js](../../frontend/src/services/updates.js) | The bell and Recent Updates: what happened, in words, and where it leads | Header, StudentDashboard | A new score is found by chance |
| [goalUpdate.js](../../frontend/src/features/updates/lib/goalUpdate.js), [useGoalSubjects.js](../../frontend/src/features/updates/hooks/useGoalSubjects.js), [useMovedTargets.js](../../frontend/src/features/updates/hooks/useMovedTargets.js), [useTargetMoves.js](../../frontend/src/features/updates/hooks/useTargetMoves.js) | When a term is final: what the goal for the course needs now | UpdatesBell, UpdateFeed | Later targets still count on the old grade |
| [RoleMenu.jsx](../../frontend/src/components/layout/RoleMenu.jsx), [ProfileMenu.jsx](../../frontend/src/components/layout/ProfileMenu.jsx) | The sidebar of a professor or a parent, and the menu beside the name | Sidebar, Header | Only students have a menu |
| [useTeacherWord.js](../../frontend/src/hooks/useTeacherWord.js) | "Teacher" in Simple view, "professor" in Standard | AskAboutScoreDialog, AttendanceCard, HiddenTaskQuestion and 10 more | The two views mix their words |
| [focusTask.js](../../frontend/src/lib/dom/focusTask.js), [cssColor.js](../../frontend/src/lib/dom/cssColor.js) | Scrolls to a task and marks it; reads a colour token for a chart | The history charts, useSubjectDetail | "Show this task" leads to the top of the page |

</details>

<details>
<summary>Parents</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [parent.js](../../frontend/src/services/parent.js) | The parent's calls | LinkStudentForm, LinkedStudentCard, ParentStudent and 1 more | The parent's side is empty |
| [ParentStudents.jsx](../../frontend/src/pages/parent/ParentStudents.jsx) | The parent's first page: a card for each linked student | App | They land on nothing |
| [LinkedStudentCard.jsx](../../frontend/src/features/parent/components/LinkedStudentCard.jsx), [NewScores.jsx](../../frontend/src/features/parent/components/NewScores.jsx) | One student: subjects, official grades, newest scores | ParentStudents | The same |
| [LinkStudentForm.jsx](../../frontend/src/features/parent/components/LinkStudentForm.jsx), [linkRequest.js](../../frontend/src/features/parent/lib/linkRequest.js), [ParentRequests.jsx](../../frontend/src/features/parent/components/ParentRequests.jsx) | Asking to be linked, and where each request stands | ParentStudents | No student can be added |
| [RemoveLinkDialog.jsx](../../frontend/src/features/parent/components/RemoveLinkDialog.jsx) | "Are you sure?" before removing a student | ParentStudents | One wrong click |
| [OpenParentLink.jsx](../../frontend/src/pages/parent/OpenParentLink.jsx), [parentLink.js](../../frontend/src/lib/parentLink.js), [keptLinkCode.js](../../frontend/src/lib/dom/keptLinkCode.js) | The link a student sent: keeps its code while the parent registers | App, LinkStudentForm | They must type the code again |
| [ParentStudent.jsx](../../frontend/src/pages/parent/ParentStudent.jsx) | One student's subjects, by semester | App | No subject opens |
| [OfficialSubjectView.jsx](../../frontend/src/features/parent/components/OfficialSubjectView.jsx), [portal.js](../../frontend/src/features/parent/lib/portal.js) | One subject, read only, from official scores | ParentStudent | The same |
| [HiddenGrades.jsx](../../frontend/src/features/parent/components/HiddenGrades.jsx) | Said while the student's account is deactivated | LinkedStudentCard, ParentStudent | An empty page with no reason |
| [ParentStudentList.jsx](../../frontend/src/components/layout/ParentStudentList.jsx) | The students in the sidebar | RoleMenu | One more click to each |

</details>

Deeper: [auth.md](features/auth.md), [settings.md](features/settings.md), [professor.md](features/professor.md),
[ACCESSIBILITY_AUDIT.md](../ACCESSIBILITY_AUDIT.md).

[↑ Back to 2.4](#24-lead-frontend-developer) · [Next term: 3.4](#34-lead-frontend-developer) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 2.5 Lead Test Developer

You defend **the proof**: that access is refused when it should be, that OWASP and WCAG were checked,
and what real users did.

**In this section:** [2.5.1 What to know](#251-what-to-know) ·
Walkthroughs: [2.5.2 who may do what](#252-walkthrough-1-the-table-of-who-may-do-what),
[2.5.3 the sign-in](#253-walkthrough-2-the-sign-in-gives-nothing-away),
[2.5.4 the guard in React](#254-walkthrough-3-the-guard-in-react) ·
[2.5.5 Change this line](#255-change-this-line) · [2.5.6 Questions](#256-questions) ·
[2.5.7 Your files](#257-your-files)
<br>**Other terms:** [1.5 Prelim](#15-lead-test-developer) · [3.5 Final](#35-lead-test-developer)
<br>**Your chapters:** [testing.md](testing.md), [qa.md](features/qa.md)

### 2.5.1 What to know

**Access tests**

- [PolicyMatrixTest.php](../../backend/tests/Feature/Policies/PolicyMatrixTest.php) is a table: six
  people (two students, two professors, two parents), every kind of record, every action, and the
  answer each must get ([2.5.2](#252-walkthrough-1-the-table-of-who-may-do-what)).
- [AccessTest.php](../../backend/tests/Feature/Api/AccessTest.php) checks that a route answers only
  the roles it names.
- [HiddenRecordsTest.php](../../backend/tests/Feature/Api/HiddenRecordsTest.php) goes through every route
  that takes a record's id. A record you may not see must answer exactly like one that doesn't exist.
- The course asks for Guest, Standard User and Admin. We have no Admin, so we test **guest, student,
  professor and parent**.

**Try it by hand.** Sign in as Ysa, open the browser's Console and run:

<!-- example -->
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
finding, and its status. It used scripts of our own, ZAP (sends attacks to a running site), semgrep (reads
the code for risky patterns), Gitleaks (looks for passwords in the history), and `npm audit` and
`composer audit`. Know one finding well: what was wrong, how it was found, the fix, and the test that now
covers it. [2.5.3](#253-walkthrough-2-the-sign-in-gives-nothing-away) has one ready.

**The WCAG check** is in [ACCESSIBILITY_AUDIT.md](../ACCESSIBILITY_AUDIT.md), done again on 2027-01-02 on every
screen. It has two halves:

- A tool, axe-core, finds missing labels and low contrast.
- Only a person finds that the order of focus makes no sense. So each screen was also used with the keyboard alone.

**Checking a fix**

1. Read the finding and repeat it on the version before the fix.
2. Repeat it after the fix. It must fail now.
3. Find the test that would catch it if it came back.

[↑ Back to 2.5](#25-lead-test-developer)

### 2.5.2 Walkthrough 1: the table of who may do what

[PolicyMatrixTest.php](../../backend/tests/Feature/Policies/PolicyMatrixTest.php) tests every policy with one test
and one table. First, who is in it:

<!-- excerpt: backend/tests/Feature/Policies/PolicyMatrixTest.php -->
```php
const ACTORS = ['studentA', 'studentB', 'professorA', 'professorB', 'parentA', 'parentB'];
```

- Student A takes professor A's class. Parent A is linked to student A.
- Parent B only asked to be, and nobody said yes.
- Student B and professor B have nothing to do with any of them. They are the strangers.

Then the table. Each row is an action, a record, and six answers in that order: **A** allowed, **3** refused with
403, **4** refused with 404.

<!-- excerpt: backend/tests/Feature/Policies/PolicyMatrixTest.php -->
```php
['view', 'professorEnrolment', 'A4A4A4'],
['update', 'professorEnrolment', 'A43434'],
['delete', 'professorEnrolment', 'A43434'],
['writeOfficialScores', 'professorEnrolment', '34A434'],
```

1. **Read the second row aloud:** student A may change their own subject. Student B gets "not found". Professor A may
   see it but not change it. Professor B: not found. Parent A may only look. Parent B: not found.
2. **The last row** is the opposite: only professor A writes official scores. The student may see them, so the answer
   is 403.
3. **A 4 where you expect a 3** is on purpose: whoever may not see a record isn't told that it exists.

**From rows to tests:**

<!-- excerpt: backend/tests/Feature/Policies/PolicyMatrixTest.php -->
```php
foreach ($rows as [$ability, $record, $answers]) {
    foreach (ACTORS as $i => $actor) {
        $label = sprintf('%s %s by %s', $ability, class_basename($record), $actor);
        yield $label => [$ability, $record, $actor, $answers[$i]];
    }
}
```

4. **Two loops:** each row times six people. `$answers[$i]` is the letter for this person.
5. **`yield`** hands out one case at a time. Each becomes its own test with its own name, such as
   "update professorEnrolment by studentB". A failure tells you exactly who and what.

**The test itself:**

<!-- excerpt: backend/tests/Feature/Policies/PolicyMatrixTest.php -->
```php
it('answers as SPEC.md §6 says', function (string $ability, string $record, string $actor, string $expected) {
    $target = class_exists($record) ? $record : $this->world[$record];
    $response = Gate::forUser($this->world[$actor])->inspect($ability, $target);

    $answer = match (true) {
        $response->allowed() => 'A',
        $response->status() === 404 => '4',
        default => '3',
    };

    expect($answer)->toBe($expected);
})->with('policies');
```

6. **`$this->world`** holds the people and records, made before each test.
7. **`class_exists`**: "create" has no record yet, so its row names a class instead.
8. **`Gate::forUser(…)->inspect(…)`** asks Laravel's policies directly, without a request. That is why more than 300
   cases take seconds. `inspect` gives the whole answer, not only yes or no, so we can see 403 or 404.

**Say it in one breath:** "The spec has a table of who may do what. This is the same table, and the computer checks
every cell of it."

Library facts here: Laravel's [authorization](https://laravel.com/docs/13.x/authorization), Pest's
[datasets](https://pestphp.com/docs/datasets).

[↑ Back to 2.5](#25-lead-test-developer) · The code it tests: [2.3.3](#233-walkthrough-2-two-layers-of-access)

### 2.5.3 Walkthrough 2: the sign-in gives nothing away

Three tests in [AuthTest.php](../../backend/tests/Feature/Api/AuthTest.php). In each, an attacker tries to learn
something.

**Who has an account?**

<!-- excerpt: backend/tests/Feature/Api/AuthTest.php -->
```php
it('gives one message for a wrong password and an unknown email', function (string $email, string $password) {
    $this->postJson('/api/login', ['email' => $email, 'password' => $password])
        ->assertUnprocessable()
        ->assertJsonPath('errors.email.0', 'The email or password is incorrect.');
    $this->assertGuest();
})->with([
    'a wrong password' => ['ana@student.edu', 'Wrong#123'],
    'an unknown email' => ['nobody@student.edu', 'Maroon#123'],
]);
```

1. **Two cases, one expected answer.** That both pass the same lines is the proof: nobody can tell them apart.
2. **`assertGuest()`**: and nobody was signed in on the way.
3. The next test in the file checks the time as well. An unknown email does as much work as a wrong password, so the
   answer isn't faster.

**What is the password?**

<!-- excerpt: backend/tests/Feature/Api/AuthTest.php -->
```php
it('allows 5 tries a minute for one email from one address', function () {
    foreach (range(1, 5) as $n) {
        $this->postJson('/api/login', ['email' => 'ana@student.edu', 'password' => 'Wrong#123'])
            ->assertUnprocessable();
    }

    $this->postJson('/api/login', ['email' => 'ana@student.edu', 'password' => 'Maroon#123'])
        ->assertTooManyRequests()
        ->assertHeader('Retry-After');
    // Another email isn't held back by those tries.
    $this->postJson('/api/login', ['email' => 'other@student.edu', 'password' => 'Wrong#123'])
        ->assertUnprocessable();
});
```

4. **Five tries get a normal 422.** A limit that stops people too early is also a bug.
5. **The sixth has the right password,** and still gets a 429. That is the point: a limit that lets the right one
   through would help the attacker.
6. **`Retry-After`** is the header that says how many seconds to wait. Our form shows it.
7. **The last request** checks that the limit is for that email, not for everyone.

**A finding from the security review, and its test.** RT-8: a sign-in whose email was a *list* crashed the API with a
500 and filled the log.

<!-- excerpt: backend/tests/Feature/Api/AuthTest.php -->
```php
it('refuses an email that isn\'t text, and counts those tries too', function (mixed $email) {
    foreach (range(1, 5) as $n) {
        $this->postJson('/api/login', ['email' => $email, 'password' => 'Maroon#123'])
            ->assertUnprocessable()
            ->assertJsonValidationErrorFor('email');
    }

    $this->postJson('/api/login', ['email' => $email, 'password' => 'Maroon#123'])
        ->assertTooManyRequests();
    $this->assertGuest();
})->with([
    'a list' => [['ana@student.edu']],
    'an object' => [['address' => 'ana@student.edu']],
    'a list in a list' => [[['ana@student.edu']]],
    'a number' => [12],
]);
```

8. **The cause:** the limit made its key from the email and expected text. The form can only send text, but an attacker
   doesn't use the form.
9. **The fix** reads the email only when it is text. **This test** sends four other shapes and wants a polite 422.
10. **"and counts those tries too"**: otherwise an odd shape would be a way around the limit.

**Say it in one breath:** "We test what the attacker sees: the same words, the same time, a stop after five, and no
crash on strange input."

[↑ Back to 2.5](#25-lead-test-developer) · The code it tests: [2.3.2](#232-walkthrough-1-signing-in)

### 2.5.4 Walkthrough 3: the guard in React

[RequireRole.test.jsx](../../frontend/src/app/RequireRole.test.jsx) tests the guard of
[2.4.3](#243-walkthrough-2-the-guard-in-front-of-each-page) without the real pages.

<!-- excerpt: frontend/src/app/RequireRole.test.jsx -->
```jsx
function renderGuard(path) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/" element={<Where />} />
                <Route path="/student/dashboard" element={guarded(["student"], "Student")} />
                <Route path="/professor/classes" element={guarded(["professor"], "Professor")} />
                <Route path="/parent" element={guarded(["parent"], "Parent")} />
                <Route path="/settings" element={guarded(ROLES, "Settings")} />
            </Routes>
        </MemoryRouter>,
    );
}

async function signInAs(user) {
    fakeApi({ "GET /user": () => ({ data: { ...TEST_STUDENT, ...user } }) });
    await loadSession({ force: true });
}
```

1. **`MemoryRouter`** is a router without a browser. `initialEntries` is the address we pretend to type.
2. **The pages are one line of text each.** This test is about the guard, so a mistake in a page can't break it.
3. **`<Where />`** stands for the sign-in page. It prints its own address and the way back.
4. **`signInAs`** makes the pretend API say who we are. `{ ...TEST_STUDENT, ...user }` is the test student with a few
   fields changed.
5. **`force: true`** asks again. The store is outside React and keeps the last user, and here that would be the one from
   the test before.

<!-- excerpt: frontend/src/app/RequireRole.test.jsx -->
```jsx
it.each([
    ["professor", "/student/dashboard", "Professor"],
    ["student", "/parent", "Student"],
    ["parent", "/professor/classes", "Parent"],
])("sends a %s away from another role's page to their own", async (role, path, name) => {
    await signInAs({ role });
    renderGuard(path);
    expect(screen.getByText(`${name} page`)).toBeTruthy();
});

it("sends anyone not signed in to the login page, keeping the way back", async () => {
    fakeApi({ "GET /user": () => ({ status: 401, data: {} }) });
    await loadSession({ force: true });
    renderGuard("/parent");
    expect(screen.getByText("At /, back to /parent")).toBeTruthy();
});
```

6. **`it.each`** is Vitest's dataset: one test, three roles. `%s` puts the role in the name.
7. **Each role tries someone else's page and must land on its own.** Seeing its own page proves both: it didn't stay,
   and it got somewhere useful.
8. **"At /, back to /parent"** checks the address and the remembered page in one line.

**What it doesn't prove:** that the API refuses too. This guard can be changed in the browser. The proof that counts is
[2.5.2](#252-walkthrough-1-the-table-of-who-may-do-what).

**Say it in one breath:** "A pretend API says who you are, a pretend address says where you want to go, and the test reads
where you end up."

Library facts here: [`it.each`](https://vitest.dev/api/#test-each),
[`MemoryRouter`](https://reactrouter.com/api/declarative-routers/MemoryRouter).

[↑ Back to 2.5](#25-lead-test-developer) · The code it tests: [2.4.3](#243-walkthrough-2-the-guard-in-front-of-each-page)

### 2.5.5 Change this line

All of these were tried on 2027-01-02, and everything was put back. In the first four we changed a *test*. In the others
we changed the *app* and looked for the test that notices.

<details>
<summary><b>In the table, let student B change student A's subject: <code>'AA3434'</code>. What happens?</b></summary>

- One test fails: "update professorEnrolment by studentB". The other 318 pass
- The app is right and the table is wrong, and the name says which cell. That is what a good failure looks like
</details>

<details>
<summary><b>In "allows 5 tries", change <code>range(1, 5)</code> to <code>range(1, 6)</code>. What happens?</b></summary>

- It fails: "Expected response status code [422] but received 429"
- So the limit is exactly 5. A test that only checked "blocked in the end" would also pass with a limit of 4
</details>

<details>
<summary><b>In <code>signInAs</code>, delete <code>{ force: true }</code>. What happens?</b></summary>

- 9 of the 14 tests fail. Each one still sees the first user who signed in
- Tests must not remember each other
</details>

<details>
<summary><b>Delete a row of the table. What happens?</b></summary>

- Everything is green, with six tests fewer. Nothing warns you
- So a missing row is found only by a person. Review compares the table with the policies
</details>

<details>
<summary><b>The app forgets to check the role on an address. Which test notices?</b></summary>

- 24 Pest tests, in 14 files. The first is in AccessTest
- No Vitest test: they use a pretend API
</details>

<details>
<summary><b>A professor's answer suddenly has the students' private scores in it. Which test notices?</b></summary>

- Six Pest tests, because they check the exact fields of the answer
- A test that only looked at the screen would miss it: the screen doesn't show it, but the Network tab does
</details>

<details>
<summary><b>A score box loses its <code>aria-label</code>. Which test notices?</b></summary>

- 32 Vitest tests. They find the box by its name, so a missing name breaks them
- This is why we use `getByRole` and `getByLabelText`, not a CSS class
</details>

<details>
<summary><b>The app stops locking the row when a term is finalized. Which test notices?</b></summary>

- None. SQLite ignores that lock, and our tests send one request at a time
- The security review tried it with parallel requests on a copy with the real kind of database. To keep that check,
  CI would need a MySQL database
</details>

<details>
<summary><b>The session ends by itself and the browser keeps the old answers. Which test notices?</b></summary>

- None. We know it, and it belongs on the list of tests to write
- Logging out with the button is tested. So is a second person signing in
</details>

[↑ Back to 2.5](#25-lead-test-developer)

### 2.5.6 Questions

**Access**

<details>
<summary><b>"When is it 401 and when is it 403?"</b></summary>

- 401: we don't know who you are. Signing in may help
- 403: we know who you are, and the answer is no. Signing in again won't help
</details>

<details>
<summary><b>"Why is another student's record a 404 and not a 403?"</b></summary>

- A 403 says "it exists, but not for you". Trying numbers would then show which records exist
- HiddenRecordsTest compares the two answers on every route that takes an id. They must be the same, to the word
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

**How we test hard things**

<details>
<summary><b>"A limit lasts a minute. Does your test wait a minute?"</b></summary>

- No. `$this->travel(61)->seconds()` moves Laravel's clock, and the limit believes it
- See [KnownBrowserTest.php](../../backend/tests/Feature/Api/KnownBrowserTest.php)
</details>

<details>
<summary><b>"Your app sends emails. Do the tests send them?"</b></summary>

- No. `Mail::fake()` catches them, and the test checks who would have got which email
- That a real email arrives, and that its link works, was checked by hand
</details>

<details>
<summary><b>"How do you test two people saving at the same moment?"</b></summary>

- [TwoTabsTest.php](../../backend/tests/Feature/Api/TwoTabsTest.php) makes the other person's change in the middle of
  our request, right after it read the row. The save must then notice it
- It can't test the database's own lock. That was done on a copy with the real kind of database
</details>

**Security and accessibility checks**

<details>
<summary><b>"Which tools did you use for security, and what did they find?"</b></summary>

- `npm audit` found a package with a known problem (RT-12). ZAP found no SQL injection
- The most serious ones came from thinking like an attacker: getting around the sign-in limit (RT-1), or adding a
  student without asking them (RT-3). No tool finds those
</details>

<details>
<summary><b>"Is accessibility part of your automatic tests?"</b></summary>

- Partly. Our component tests find things by role and name, so a button without a name fails
- axe-core ran in the audit, not in CI. Contrast, zoom and the order of focus are checked only in an audit
</details>

<details>
<summary><b>"The tool says zero errors. Is the page accessible?"</b></summary>

- Not yet. A tool can see that a button has a name, not that the name makes sense
- Our most serious finding is an example. At 200% zoom the class record shows no student: you see it at once when you
  zoom in and look
</details>

<details>
<summary><b>"Why test with people who aren't IT students?"</b></summary>

- We know where everything is, so we can't see what is confusing
- Our real users are students, professors and parents
</details>

<details>
<summary><b>"What would you test next?"</b></summary>

- The two gaps in "Change this line": the old answers after a session ends, and the lock on a real MySQL
- And the add-subject refresh of [1.5.5](#155-change-this-line), which only the browser test sees
</details>

[↑ Back to 2.5](#25-lead-test-developer)

### 2.5.7 Your files

The tests the midterm is about. The set-up and the prelim's are in [1.5.7](#157-your-files), and every test file has a line
in [testing.md](testing.md).

<details>
<summary>The tests of the midterm</summary>

| File | What it checks | Without it |
| --- | --- | --- |
| [PolicyMatrixTest.php](../../backend/tests/Feature/Policies/PolicyMatrixTest.php) | Six people, every record, every action: more than 300 tests. [2.5.2](#252-walkthrough-1-the-table-of-who-may-do-what) | A policy can be loosened unseen |
| [AccessTest.php](../../backend/tests/Feature/Api/AccessTest.php) | Each route answers only its roles, and only a usable account | A route without its role check |
| [HiddenRecordsTest.php](../../backend/tests/Feature/Api/HiddenRecordsTest.php) | Someone else's record answers exactly like one that doesn't exist | Record numbers can be tried one by one |
| [AuthTest.php](../../backend/tests/Feature/Api/AuthTest.php) | Register, sign in, sign out, the limits. [2.5.3](#253-walkthrough-2-the-sign-in-gives-nothing-away) | Wrong tries without end |
| [KnownBrowserTest.php](../../backend/tests/Feature/Api/KnownBrowserTest.php) | A browser you used before keeps its own limit | A stranger can keep you out |
| [CountTriesFirstTest.php](../../backend/tests/Feature/CountTriesFirstTest.php), [VisitorAddressTest.php](../../backend/tests/Feature/Api/VisitorAddressTest.php) | Tries at the same moment, and whose address is counted | A limit that a script passes |
| [EmailConfirmationTest.php](../../backend/tests/Feature/Api/EmailConfirmationTest.php), [PasswordResetTest.php](../../backend/tests/Feature/Api/PasswordResetTest.php) | The code for an email, and the link for a forgotten password | A link that works twice |
| [PrivacyConsentTest.php](../../backend/tests/Feature/Api/PrivacyConsentTest.php) | Without a yes, nothing opens | The consent gate has a hole |
| [AccountTest.php](../../backend/tests/Feature/Api/AccountTest.php) | Password, sessions, download and delete | Deleting leaves something behind |
| [SameAccountTest.php](../../backend/tests/Feature/Api/SameAccountTest.php) | Two tabs, two accounts | A save in the wrong account |
| [RequestLimitsTest.php](../../backend/tests/Feature/Api/RequestLimitsTest.php) | Requests that are too large | One request can stop the API |
| [ProfessorClassesTest.php](../../backend/tests/Feature/Api/ProfessorClassesTest.php), [ProfessorClassSettingsTest.php](../../backend/tests/Feature/Api/ProfessorClassSettingsTest.php), [ProfessorRosterTest.php](../../backend/tests/Feature/Api/ProfessorRosterTest.php) | Classes, their settings and their students | A class could show its students' private scores |
| [ProfessorScoresTest.php](../../backend/tests/Feature/Api/ProfessorScoresTest.php), [ClassRecordTest.php](../../backend/tests/Feature/Api/ClassRecordTest.php), [TaskNamesTest.php](../../backend/tests/Feature/Api/TaskNamesTest.php), [AttendanceTest.php](../../backend/tests/Feature/Api/AttendanceTest.php) | Official scores and attendance, one by one and all in one save | Half a save could stay |
| [TwoTabsTest.php](../../backend/tests/Feature/Api/TwoTabsTest.php) | The same record changed at the same moment | The last one silently wins |
| [GradeStatusTest.php](../../backend/tests/Feature/Api/GradeStatusTest.php), [TermGradeStatusTest.php](../../backend/tests/Feature/Api/TermGradeStatusTest.php) | Release, finalize, reopen; what a final term refuses. [2.2.4](#224-walkthrough-3-a-final-term-stays-final) | A final grade can change |
| [ScoreQuestionsTest.php](../../backend/tests/Feature/Api/ScoreQuestionsTest.php), [UpdatesTest.php](../../backend/tests/Feature/Api/UpdatesTest.php) | Questions with photos; Recent Updates | A classmate could read a question |
| [JoinTest.php](../../backend/tests/Feature/Api/JoinTest.php), [ClassInvitationsTest.php](../../backend/tests/Feature/Api/ClassInvitationsTest.php), [HiddenTasksTest.php](../../backend/tests/Feature/Api/HiddenTasksTest.php), [LeavingClassTest.php](../../backend/tests/Feature/Api/LeavingClassTest.php), [RuleAfterLeavingTest.php](../../backend/tests/Feature/Api/RuleAfterLeavingTest.php) | Getting into a class, and out of it, with your scores | Scores get lost on the way |
| [ParentLinksTest.php](../../backend/tests/Feature/Api/ParentLinksTest.php), [ParentLinkRequestTest.php](../../backend/tests/Feature/Api/ParentLinkRequestTest.php), [ParentPortalTest.php](../../backend/tests/Feature/Api/ParentPortalTest.php), [PastSemesterTest.php](../../backend/tests/Feature/Api/PastSemesterTest.php) | Linking a parent, and what they may see | A parent sees private scores |
| [ProfileTest.php](../../backend/tests/Feature/Api/ProfileTest.php), [ProfessorVerificationTest.php](../../backend/tests/Feature/Api/ProfessorVerificationTest.php) | Settings, and verified professors | Anyone is "verified" |
| [RequireRole.test.jsx](../../frontend/src/app/RequireRole.test.jsx), [RequireStudent.test.jsx](../../frontend/src/app/RequireStudent.test.jsx), [roles.test.js](../../frontend/src/app/roles.test.js) | The guard: each role, no account, no consent. [2.5.4](#254-walkthrough-3-the-guard-in-react) | A page flashes before the sign-in |
| [RouteChangeFocus.test.jsx](../../frontend/src/app/RouteChangeFocus.test.jsx) | Focus moves to the new page's heading | A screen reader says nothing |
| [auth.test.js](../../frontend/src/services/auth.test.js) | The store: signing in and out, a session that ended, two tabs | The old user's data stays |
| [gradeStatus.test.js](../../frontend/src/lib/gradeStatus.test.js) | What each status shows the student | A target for a final grade |
| [auth.spec.js](../../frontend/e2e/auth.spec.js), [consent.spec.js](../../frontend/e2e/consent.spec.js), [account.spec.js](../../frontend/e2e/account.spec.js) | Signing in, consent and Settings in a real browser | The parts work, the whole doesn't |
| [professor.spec.js](../../frontend/e2e/professor.spec.js), [parent.spec.js](../../frontend/e2e/parent.spec.js), [semesterEnd.spec.js](../../frontend/e2e/semesterEnd.spec.js), [updates.spec.js](../../frontend/e2e/updates.spec.js) | A professor, a parent, and a term from first score to final | The same |

</details>

Deeper: [testing.md](testing.md), [RED_TEAM_REVIEW.md](../RED_TEAM_REVIEW.md),
[ACCESSIBILITY_AUDIT.md](../ACCESSIBILITY_AUDIT.md).

[↑ Back to 2.5](#25-lead-test-developer) · [Next term: 3.5](#35-lead-test-developer) ·
[↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 2.6 Demo script

**Use it with:** [2.1.2 The checks a request passes](#212-the-checks-a-request-passes) ·
[2.1.4 When a grade is final](#214-when-a-grade-is-final) · [2.7 Still missing](#27-still-missing)
<br>**Other terms:** [1.6 Prelim](#16-demo-script) · [3.6 Final](#36-demo-script)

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
| 10 | Student | Run the two Console lines from [2.5.1](#251-what-to-know) | 403 and 404 |
| 11 | Nobody | Sign in six times with a made-up email | "The email or password is incorrect.", then a limit |
| 12 | Student | Move through a page with the keyboard only | The focus ring |

- **The class record opens in full screen.** The class's name at the top left is its menu to the other
  parts. The arrows at the top right leave full screen.

- **If Ysa isn't in the class record yet,** wait half a minute and reload. The professor's screen
  reuses its last answer for up to 30 seconds.
- **Use a made-up email in step 11.** The limit would otherwise lock a demo account for a while.

Steps 1 to 11 were run in a browser on 2027-01-02, on a test database. Step 12 has to be practised by
hand.

Who explains which step:

| Steps | Who | Explained in |
| --- | --- | --- |
| 1 | FE | [2.4.3 The guard in front of each page](#243-walkthrough-2-the-guard-in-front-of-each-page) |
| 2 and 3 | BE | [professor.md](features/professor.md), and the role check in [2.3.3](#233-walkthrough-2-two-layers-of-access) |
| 4 to 6 | BE, then FE | [professor.md](features/professor.md), [2.2.3 What a student sees](#223-walkthrough-2-what-a-student-sees) |
| 7 and 8 | PM, then BE | [2.2.4 A final term stays final](#224-walkthrough-3-a-final-term-stays-final), [2.3.4 Finalizing a term](#234-walkthrough-3-finalizing-a-term) |
| 9 | FE | [2.4.3 The guard in front of each page](#243-walkthrough-2-the-guard-in-front-of-each-page) |
| 10 | T | [2.5.2 The table of who may do what](#252-walkthrough-1-the-table-of-who-may-do-what) |
| 11 | BE, then T | [2.3.2 Signing in](#232-walkthrough-1-signing-in), [2.5.3 The sign-in gives nothing away](#253-walkthrough-2-the-sign-in-gives-nothing-away) |
| 12 | FE | [2.4.4 Without a mouse or a screen](#244-walkthrough-3-without-a-mouse-or-a-screen) |

[↑ Back to 2.6](#26-demo-script) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 2.7 Still missing

| Role | Missing | Say this if asked |
| --- | --- | --- |
| PM, T | The usability session and its numbers (Weeks 10–11, T-JM-106) | Not done yet, or give the real results |
| PM | The AT2 report (Week 11, T-JM-107) | The security and accessibility parts exist as documents; speed and usability must be added |
| BE | `Cache::remember` (Week 10, T-JM-101) | The browser caches reads for 30 seconds; the API doesn't cache yet |
| BE, FE | Pagination (Weeks 10–11) | Every list is limited to one user's data; score changes would be first |
| FE | What the accessibility audit of 2027-01-02 found (T-JM-239 to T-JM-242) | We know each one, and each has a task. The biggest: the class record shows no student at 200% zoom (T-JM-239) |
| FE | A title for each page (WCAG 2.4.2, Level A) | Known, T-JM-22 |

[Next term: 3.7](#37-still-missing) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

---

# Part 3. Final: it is online, tested automatically, and each of us can explain it

Date of the defense: _not set yet_

**Course weeks 13–17, Audit 3.** A demo on the live site, then a one-on-one code defense. Everything
in Parts 1 and 2 can be asked again.

**Go to your part:** [3.1 Everyone](#31-everyone) · [3.2 PM](#32-project-manager) · [3.3 BE](#33-lead-backend-developer) ·
[3.4 FE](#34-lead-frontend-developer) · [3.5 T](#35-lead-test-developer) · [3.6 Demo](#36-demo-script) ·
[3.7 Still missing](#37-still-missing) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 3.1 Everyone

**In this section:** [3.1.1 From a merge to the live site](#311-from-a-merge-to-the-live-site) ·
[3.1.2 Where it runs](#312-where-it-runs) ·
[3.1.3 Before your one-on-one](#313-before-your-one-on-one) ·
[3.1.4 Read a file you have never seen](#314-read-a-file-you-have-never-seen) ·
[3.1.5 Questions](#315-questions-for-everyone)
<br>**Other terms:** [1.1 Prelim](#11-everyone) · [2.1 Midterm](#21-everyone)

### 3.1.1 From a merge to the live site

```mermaid
flowchart LR
    P["Pull request"] --> C["GitHub Actions:<br/>front end, back end,<br/>end to end"]
    C -- "all three pass" --> M["Merge to main"]
    M --> V["Vercel builds<br/>the React app"]
    M -- "after the checks pass" --> R["Render builds the<br/>API's Docker image"]
    R --> S["start.sh: migrate,<br/>then start Apache"]
```

- **The checks** are explained line by line in [3.2.4](#324-walkthrough-3-the-checks-on-github), the start in
  [3.3.2](#332-walkthrough-1-the-api-starts).
- **The two halves don't finish together.** Vercel takes about a minute, and Render waits for the checks and then builds.
  For a few minutes the new app talks to the old API, so each must still understand the other.

[↑ Back to 3.1](#31-everyone)

### 3.1.2 Where it runs

```mermaid
flowchart LR
    U["Browser"] --> V["Vercel<br/>grade-compute.vercel.app"]
    V -- "/api and /sanctum" --> R["Render, Singapore<br/>Laravel in Docker"]
    R -- "encrypted" --> T[("TiDB Cloud<br/>MySQL-compatible")]
```

- **Same idea as on our computers.** Vercel's rewrite does online what Vite's proxy does locally.
- **Only the settings differ.** The code is the same; secrets are in Render's settings, not in Git.

| | On your computer | Live |
| --- | --- | --- |
| The React app | `npm run dev`, from the source | Files built once, handed out by Vercel |
| `/api` goes to | Port 8000, through Vite's proxy | Render, through Vercel's rewrite |
| The database | MySQL in Laragon | TiDB Cloud |
| Settings | `backend/.env` | Render's settings |
| An error shows | The whole error, with code | "Server Error" |
| Emails | Written in the log | Sent by Resend |

[↑ Back to 3.1](#31-everyone)

### 3.1.3 Before your one-on-one

- [ ] The trace in [1.1](#11-everyone) and the checks in [2.1](#21-everyone), without notes.
- [ ] Every section of your role, in all three parts. Explain each walkthrough with the code open and the
      explanation covered.
- [ ] Every chapter that has your role under "First" in the [README](README.md#who-owns-what): its
      decisions, its self-quiz and its self-check.
- [ ] Your file lists: [PM](#328-your-files), [BE](#337-your-files), [FE](#347-your-files), [T](#357-your-files), and the
      ones of the two terms before. Let someone else pick the file.
- [ ] Every file your own commits touched:

```sh
git log --author="<your name>" --name-only --format="" | sort -u
```

- [ ] For each one: what it does, what calls it, what it calls, and what breaks without it.

[↑ Back to 3.1](#31-everyone)

### 3.1.4 Read a file you have never seen

In the one-on-one the panel opens a file. You can't know all of them by heart, and you don't have to. Do this, aloud:

1. **Its folder.** `features/parent/components/` already says: React, a parent's screen, one piece of it.
2. **The comment at the top.** Nearly every file of ours says there what it is for, and which part of the spec.
3. **What it imports.** That is what it depends on.
4. **What it exports.** That is what others use. Right-click, "Find all references", and you have who.
5. **The one function with the same name as the file.** Read only that one, from top to bottom, and skip the small ones.
6. **Its test.** The names of the tests are a list of what it promises.

Then say: "It takes …, it gives …, … uses it, and without it …". Practise with three files a day from someone else's list.

[↑ Back to 3.1](#31-everyone)

### 3.1.5 Questions for everyone

<details>
<summary><b>"Change this line. What breaks?"</b></summary>

- Say who calls it, then what they would get instead, then which test would fail
- Try it on your computer while you study. It is the quickest way to learn a file. Each role's "Change this line" has
  about thirty of them done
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
- Section 2 of each chapter lists them, and [testing.md](testing.md) has one line for each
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

[↑ Back to 3.1](#31-everyone)

## 3.2 Project Manager

You defend **the delivery**: how work was reviewed, tested, released and documented.

**In this section:** [3.2.1 What to know](#321-what-to-know) ·
Walkthroughs: [3.2.2 the plan for the server](#322-walkthrough-1-the-plan-for-the-server),
[3.2.3 the front door](#323-walkthrough-2-the-front-door),
[3.2.4 the checks](#324-walkthrough-3-the-checks-on-github) ·
[3.2.5 Change this line](#325-change-this-line) · [3.2.6 Questions](#326-questions) ·
[3.2.7 Before the final](#327-before-the-final) · [3.2.8 Your files](#328-your-files)
<br>**Other terms:** [1.2 Prelim](#12-project-manager) · [2.2 Midterm](#22-project-manager)
<br>**Your chapters:** [architecture.md](architecture.md), and as second [database.md](database.md),
[student-extras.md](features/student-extras.md) and [qa.md](features/qa.md)

### 3.2.1 What to know

- **What stops a bad change from reaching `main`.** The branch accepts only pull requests, and the
  three checks must pass. Today it doesn't require another person's approval.
- **What a release is.** A merge to `main`. Vercel and Render do the rest. There is no button to press.
- **How to undo one.** Revert the pull request on GitHub, and the old code goes out the same way. A
  migration needs more care: the database has already changed.
- **The cost.** Everything is on free plans. The price is the slow first visit and small limits.
- **Two sites.** The live one, and a test site with its own database, where testers can break things
  ([qa.md](features/qa.md)).
- **The documents you own:** the README, the AI log, this guide, and the AT3 deck.

[↑ Back to 3.2](#32-project-manager)

### 3.2.2 Walkthrough 1: the plan for the server

[render.yaml](../../render.yaml) tells Render how to run the API. It is in Git, so a change to the server is reviewed
like any other change. The Lead Backend Developer explains the start itself ([3.3.2](#332-walkthrough-1-the-api-starts)).

<!-- excerpt: render.yaml -->
```yaml
services:
    - type: web
      name: compugrade-api
      runtime: docker
      rootDir: backend
      region: singapore
      plan: free
      # A commit on main deploys only once its CI checks have all passed.
      autoDeployTrigger: checksPass
      healthCheckPath: /up
      envVars:
```

1. **`runtime: docker`, `rootDir: backend`**: build the image from `backend/Dockerfile`, and look at nothing else.
2. **`region: singapore`**: near our users, and in the same place as the database. Each request asks the database several
   times, so that distance counts more than the one to the visitor.
3. **`plan: free`**: it costs nothing and sleeps without visitors.
4. **`autoDeployTrigger: checksPass`**: a red check means no release, even if the change is already in `main`.
5. **`healthCheckPath: /up`**: Render asks this address. Only when the new version answers does it get the visitors.

**Settings, and secrets:**

<!-- excerpt: render.yaml -->
```yaml
- key: APP_DEBUG
  value: "false"
# …
- key: APP_KEY
  sync: false
# …
- key: DB_PASSWORD
  sync: false
```

6. **`value`** is for everyone to read. **`sync: false`** means: the name is here, the value is typed in Render's settings.
   So the file shows that there is a password, and not which.
7. **`APP_DEBUG` "false"**: with "true", an error page would show visitors our code and settings.

**Say it in one breath:** "The server is described in a file. It is built only from code that passed the checks, and its
secrets are not in the file."

Facts about Render here: its [Blueprint reference](https://render.com/docs/blueprint-spec).

[↑ Back to 3.2](#32-project-manager)

### 3.2.3 Walkthrough 2: the front door

[vercel.json](../../frontend/vercel.json) decides what happens to each address on our site. The Lead Frontend Developer
explains what it serves ([3.4.1](#341-what-to-know)).

<!-- excerpt: frontend/vercel.json -->
```json
"git": {
    "deploymentEnabled": {
        "*": false,
        "main": true
    }
},
```

1. **Only `main` goes online.** Without this, Vercel would put every branch on an address of its own.

<!-- excerpt: frontend/vercel.json -->
```json
{
    "src": "/api/(.*)",
    "dest": "https://compugrade-api.onrender.com/api/$1",
    "transforms": [
        {
            "type": "request.headers",
            "op": "set",
            "target": {
                "key": "x-origin-secret"
            },
            "args": "$ORIGIN_SECRET",
            "env": ["ORIGIN_SECRET"]
        }
    ]
},
```

2. **`src` to `dest`**: an address that starts with `/api/` is passed on to Render. `$1` is what stood in the brackets.
3. **The browser never learns this.** For it, everything comes from one site, so the sign-in cookie works and no other site
   has to be allowed.
4. **`x-origin-secret`**: Vercel adds a secret to each request, and the API refuses requests without it. Render's address is
   public, and this closes that way in.
5. **`$ORIGIN_SECRET`** is a name again. The value is in Vercel's settings.

<!-- excerpt: frontend/vercel.json -->
```json
{
    "source": "/(.*)",
    "destination": "/index.html"
}
```

6. **Everything else** gets `index.html`. There is no file called `student/subject`; React reads the address and draws
   the page. This rule must come last, because it matches everything.

**Say it in one breath:** "One site outside, two inside. Requests for data go to the API with a secret stamp, and every
other address gets the React app."

Facts about Vercel here: its [project configuration](https://vercel.com/docs/project-configuration).

[↑ Back to 3.2](#32-project-manager)

### 3.2.4 Walkthrough 3: the checks on GitHub

[ci.yml](../../.github/workflows/ci.yml) is what runs on every pull request. The Lead Test Developer explains the tests
themselves ([3.5.1](#351-what-to-know)).

<!-- excerpt: .github/workflows/ci.yml -->
```yaml
on:
    pull_request:
    push:
        branches: [main]

permissions:
    contents: read
```

1. **Twice:** on the pull request, and again on `main` after the merge. Two changes that are fine alone can still break
   each other.
2. **`contents: read`**: these jobs run code from packages we didn't write. They may read our code and change nothing.

<!-- excerpt: .github/workflows/ci.yml -->
```yaml
- name: Install dependencies
  run: npm ci
# …
- name: Audit dependencies
  run: npm audit --audit-level=high

- name: Lint
  run: npm run lint

- name: Format check
  run: npm run format:check

- name: Build
  run: npm run build
# …
- name: Performance budget
  run: node scripts/check-bundle-size.mjs

- name: Test
  run: npm test
```

3. **`npm ci`** installs exactly what `package-lock.json` says, on an empty computer. So "it works on my computer" is
   tested on one that isn't mine.
4. **The steps run in this order, and the first red one stops the job.** The quick ones come first.
5. **Audit:** is a package known to be unsafe? **Lint:** likely mistakes. **Format:** does it look like the rest?
   **Build:** can it be packed? **Budget:** is the first page still small? **Test:** does it still do what we promised?

**Say it in one breath:** "A robot with an empty computer installs, checks, builds and tests every change. If it can't,
nobody merges."

Facts about GitHub here: its [workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax).

[↑ Back to 3.2](#32-project-manager)

### 3.2.5 Change this line

These files can't be tried without changing the live site, so most of these are what the services' own pages say. The ones we ran
say so.

<details>
<summary><b>In render.yaml, change <code>checksPass</code> to <code>commit</code>. What breaks?</b></summary>

- Nothing you see at once. Each merge goes live right away, also one whose tests fail on `main`
</details>

<details>
<summary><b>In vercel.json, delete the last rule (<code>/index.html</code>). What breaks?</b></summary>

- The first page still opens, and clicking through the app works: React changes the address by itself
- A reload on `/student/subject`, or a link to it, is a 404. Mistakes like this are missed when people only click
</details>

<details>
<summary><b>In vercel.json, write a wrong secret name. What breaks?</b></summary>

- Every request for data gets a 403, "Open CompUGrade from its website.", and nobody can sign in
- That is why a changed secret goes into Vercel first, and then into Render ([SETUP.md](../qa/SETUP.md))
</details>

<details>
<summary><b>In start.sh, move <code>app:check-hosting</code> to second place. What breaks? (We ran this one.)</b></summary>

- A Pest test fails: "is the first thing the hosted start runs". It reads the script itself
- So even the start script has a test
</details>

<details>
<summary><b>In App.jsx, load one page without <code>lazy()</code>. What breaks? (We ran this one.)</b></summary>

- The app works and every test passes. The step "Performance budget" goes red: 916 kB for the first page, and 680 are
  allowed
- The page brought the chart library with it. That is why this check exists
</details>

[↑ Back to 3.2](#32-project-manager)

### 3.2.6 Questions

**Releases**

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
<summary><b>"How do you know which version is live?"</b></summary>

- The last merge on `main` with green checks. Render and Vercel each show the commit they run
- "What's new" in the app has the versions in plain words, and [CHANGELOG.md](../../CHANGELOG.md) has them for developers
</details>

<details>
<summary><b>"You merged a bug. Walk me through the next ten minutes."</b></summary>

- How bad is it? If people can't work: revert the pull request. The checks run, and the old code is back
- If it can wait: an issue with steps, a fix with a test that fails first, a pull request
- Was there a migration? Then look at the data before reverting
</details>

<details>
<summary><b>"What does your continuous deployment not check?"</b></summary>

- Whether people understand the screen. Whether the live settings are right. Whether the live database took the change
- That is why there is a smoke test after a release ([3.5.1](#351-what-to-know))
</details>

**Risk**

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

<details>
<summary><b>"The live database is gone. What do you do?"</b></summary>

- TiDB keeps one copy a day, for one day. We restore that
- Our own weekly copy is planned and not made yet, and nobody has tried a restore. Say it as it is
  ([BACKUP_PLAN.md](../BACKUP_PLAN.md))
</details>

<details>
<summary><b>"What if Render stops its free plan?"</b></summary>

- The API is a Docker image, so any host that runs Docker can run it. TiDB speaks MySQL's language
- What changes: the address in vercel.json, and the settings at the new host
</details>

<details>
<summary><b>"Who can see the secrets?"</b></summary>

- Whoever can open Render's and Vercel's settings. That is the owner. They are not in Git, and not in its history
  (Gitleaks looked)
- If one leaks: make a new one there and restart. No code changes
</details>

**The team**

<details>
<summary><b>"What was your biggest mistake in managing this?"</b></summary>

- Have a real one, and what you changed after it. Two that the repository shows: releases that were skipped when two merges came
  close together, and the live site going online before its first own backup
</details>

<details>
<summary><b>"How did you use AI, as a team?"</b></summary>

- Open [ai-log.md](ai-log.md). Each row has what was asked, and how it was checked
- Agents follow the same rules as people ([AGENTS.md](../../AGENTS.md)): one task, a branch, the checks, and a person merges
</details>

<details>
<summary><b>"What would you build next, and why that?"</b></summary>

- Pick from the board, and give a reason a user would understand
- A good order: what is unsafe, what keeps someone out, what many people asked for, what is nice
</details>

[↑ Back to 3.2](#32-project-manager)

### 3.2.7 Before the final

- [ ] The live site works for all three roles, checked the same day.
- [ ] The README's steps work on a computer that has never had the project.
- [ ] Each member added their own rows to [ai-log.md](ai-log.md), and its counts are fresh.
- [ ] The three posts and the 60–90 second video are published, with made-up student data only.
- [ ] Every issue from the other team's testing is closed, or has a reason to stay open.
- [ ] A copy of the live database exists and restoring it was tried once
      ([BACKUP_PLAN.md](../BACKUP_PLAN.md)).

[↑ Back to 3.2](#32-project-manager)

### 3.2.8 Your files

The final's documents. The others are in [1.2.8](#128-your-files) and [2.2.8](#228-your-files).

<details>
<summary>Delivery</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [BACKUP_PLAN.md](../../docs/BACKUP_PLAN.md) | Copies of the live database: how often, where, and how to restore one | The owner | A lost database is lost |
| [ai-log.md](../../docs/defense/ai-log.md) | What AI was used for, and how each piece was checked | The panel | "Did you use AI?" has no honest answer |
| [AI_WORKFLOW.md](../../docs/AI_WORKFLOW.md) | How we work with AI agents | Every member who uses one | Agents and people step on each other |
| [BEHAVIOUR_CHECKLIST.md](../../docs/BEHAVIOUR_CHECKLIST.md) | Everything the app does, to try by hand | The last check before the final | "Did we break something?" is a feeling |
| [README.md](../../docs/qa/README.md) | How a task for testers is written down | `TaskList.php`, and who writes them | Tasks the test site can't read |
| [COVERAGE.md](../../docs/qa/COVERAGE.md) | Which feature is tested by which task | Who plans the testing | A feature nobody ever tried |
| [dependabot.yml](../../.github/dependabot.yml) | Looks for new versions of our packages every week | GitHub | We learn of an unsafe package too late |
| [export/](export/) | The guide as PDFs, one for each term | The team, for studying on paper | Nothing to print |

</details>

Deeper: [architecture.md](architecture.md), [qa.md](features/qa.md).

[↑ Back to 3.2](#32-project-manager) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 3.3 Lead Backend Developer

You defend **the API in production**.

**In this section:** [3.3.1 What to know](#331-what-to-know) ·
Walkthroughs: [3.3.2 the API starts](#332-walkthrough-1-the-api-starts),
[3.3.3 two people save at once](#333-walkthrough-2-two-people-save-at-once),
[3.3.4 the weekly email](#334-walkthrough-3-the-weekly-email) ·
[3.3.5 Change this line](#335-change-this-line) · [3.3.6 Questions](#336-questions) ·
[3.3.7 Your files](#337-your-files)
<br>**Other terms:** [1.3 Prelim](#13-lead-backend-developer) · [2.3 Midterm](#23-lead-backend-developer)
<br>**Your chapters:** [backend.md](backend.md), [database.md](database.md), [auth.md](features/auth.md),
[professor.md](features/professor.md), [parent.md](features/parent.md)

### 3.3.1 What to know

**What happens each time the API starts** ([start.sh](../../backend/docker/start.sh),
[3.3.2](#332-walkthrough-1-the-api-starts))

1. Checks that the secret it shares with Vercel is set. If not, it stops, and Render keeps the old version.
2. `php artisan optimize` stores the settings and routes ready to use.
3. `php artisan migrate --force` applies new migrations.
4. Adds the first data if the database has no accounts, then the demo class.
5. Deletes old records and old password links.
6. Sends the weekly emails that are due, in the background, so the start doesn't wait for them. The free
   plan has no scheduled jobs, so this runs when the server wakes up.
7. Starts Apache.

**Settings that matter** ([render.yaml](../../render.yaml), explained in
[3.2.2](#322-walkthrough-1-the-plan-for-the-server))

| Setting | Why |
| --- | --- |
| `APP_DEBUG=false` | An error page would show code and settings to anyone |
| `sync: false` | The value is typed in Render's settings and never in Git |
| `autoDeployTrigger: checksPass` | A commit that fails its checks isn't deployed |
| `healthCheckPath: /up` | Render sends visitors to a new version only once it answers |

**Only our own site can reach the API.** Render's address is public, so Vercel adds a secret header
and [OnlyThroughVercel.php](../../backend/app/Http/Middleware/OnlyThroughVercel.php) refuses requests
without it. It compares with `hash_equals`, which takes the same time for a nearly right secret as for a
wrong one. Then it takes the visitor's own address from Vercel, so the limits count people and not Vercel.

**TiDB Cloud** speaks MySQL's language, so Laravel uses the same driver and the same migrations.

**A whole class in one save** ([OfficialScores.php](../../backend/app/Support/OfficialScores.php) `writeAll`).
A class of 40 with 48 tasks is 1,920 scores. One query for each took longer than the 30 seconds the host allows, and the
save failed. Now first scores go in up to 500 at a time with one query, and it takes about 7 seconds on the test site. A
changed score still goes alone, because each one adds a row to the history.

[↑ Back to 3.3](#33-lead-backend-developer)

### 3.3.2 Walkthrough 1: the API starts

[start.sh](../../backend/docker/start.sh) is the last line of the [Dockerfile](../../backend/Dockerfile), so it runs on every
release *and* every time the free server wakes up. Everything in it must be safe to run again.

<!-- excerpt: backend/docker/start.sh -->
```sh
set -e

PORT="${PORT:-10000}"
echo "Listen ${PORT}" > /etc/apache2/ports.conf
export PORT

artisan() {
    runuser -u www-data -- php artisan "$@"
}
```

1. **`set -e`**: stop at the first command that fails. The rest of the script trusts that what came before worked.
2. **`${PORT:-10000}`**: Render says which port to use. Without one, 10000.
3. **`artisan()`** is a small function, so the lines below read like the commands you know. `runuser -u www-data` runs them
   as the user the web server runs as, not as root. `"$@"` is "everything that was written after it".

<!-- excerpt: backend/docker/start.sh -->
```sh
artisan app:check-hosting
artisan optimize
artisan migrate --force
artisan app:seed-if-empty
# The demo data must never stop the API from starting.
artisan app:demo-roster || echo "The demo roster could not be added; the API starts without it."
artisan model:prune
artisan auth:clear-resets
(artisan app:email-parents || echo "The weekly emails could not be sent; the next start tries again.") &

exec apache2-foreground
```

4. **`app:check-hosting` first.** It fails without the secret. Then `set -e` stops everything, before the database is touched.
5. **`optimize`** stores the settings. From here on, a changed setting needs a restart.
6. **`migrate --force`**: in production Laravel asks "are you sure?", and nobody is there to answer. Migrations that ran
   already are skipped.
7. **`seed-if-empty`** looks for an account first. So it fills a new database once, and never an existing one.
8. **`|| echo "…"`**: "or else, say this". The line counts as a success, so a mistake in the demo data can't stop the site.
   Look which lines have it and which don't: that is a decision.
9. **`( … ) &`** runs in the background. Fifty emails take a while, and a visitor is waiting for the site.
10. **`exec`** puts Apache in the place of the script. So when Render says "stop", Apache hears it.

**Say it in one breath:** "Check the secret, prepare Laravel, update the database, tidy up, start Apache. If something
important fails, it stops, and the old version stays online."

Facts about Laravel here: [deployment](https://laravel.com/docs/13.x/deployment),
[running migrations](https://laravel.com/docs/13.x/migrations#running-migrations).

[↑ Back to 3.3](#33-lead-backend-developer) · Drills on this code: [3.3.5](#335-change-this-line)

### 3.3.3 Walkthrough 2: two people save at once

Maria has the class record open on a laptop and on a tablet. She changes Ysa's 45 to a 48 on the laptop. The tablet still shows
the 45. There she types a 46 over it, and saves.

**The idea:** the page sends back *when* each score was last changed, as it knew it. If that isn't true any more, the save
is refused. This is called optimistic locking: nobody is kept out, and a clash is noticed.

[OfficialScores.php](../../backend/app/Support/OfficialScores.php) asks the question:

<!-- excerpt: backend/app/Support/OfficialScores.php -->
```php
public static function isStale(?Score $score, ?string $updatedAt): bool
{
    return $score?->officialChangedAt()?->toJSON() !== $updatedAt;
}
```

1. **`?Score`**: there may be no score yet. Then both sides are `null`, which is equal, so nothing is stale.
2. **`?->`** is "if there is one, go on; if not, `null`".
3. **`!==`** compares the two times as text, to the last digit.
4. **Only the *official* score counts.** The student's private score is in the same row. If that counted, a student typing would
   stop the professor's save, and the professor would learn that they typed.

[ClassRecordController.php](../../backend/app/Http/Controllers/Professor/ClassRecordController.php) uses it, inside one
transaction:

<!-- excerpt: backend/app/Http/Controllers/Professor/ClassRecordController.php -->
```php
$locked = OfficialScores::lockAll(array_values(array_filter($entries, fn ($entry) => is_int($entry['taskId']))));
foreach ($entries as $entry) {
    $score = is_int($entry['taskId']) ? $locked->get($entry['taskId'].':'.$entry['enrolmentId']) : null;
    if (is_int($entry['taskId']) && OfficialScores::isStale($score, $entry['updatedAt'])) {
        $conflicts['scores'][] = OfficialScores::cell($entry['taskId'], $entry['enrolmentId'], $score);
    }
    $cells[] = [$entry, $score];
}
// …
if (array_filter($conflicts) !== []) {
    // Nothing has been written: the record shows each newer task, score and mark.
    return response()->json(['message' => OfficialScores::CHANGED, 'current' => $conflicts], 409);
}
```

5. **`lockAll`** reads all the rows with one query and locks them until the save is done. Comparing without the lock would
   leave a moment in which someone else could still write.
6. **`is_int($entry['taskId'])`**: a task made in this same save has no number yet, and so no score that could be old.
7. **It looks at every score before it answers.** The professor sees all the clashes at once, not one after another.
8. **409 with `current`**: "no, and here is what it says now". The page shows the newer scores, and Maria decides.
9. **Nothing was written,** because the check comes before the first write.

**Say it in one breath:** "Each score comes with the time it was last changed. If the database has another time, we save nothing and send
back what is there now."

Facts about Laravel here: [pessimistic locking](https://laravel.com/docs/13.x/queries#pessimistic-locking), which is
what `lockForUpdate` does.

[↑ Back to 3.3](#33-lead-backend-developer) · The lock that protects a term: [2.3.4](#234-walkthrough-3-finalizing-a-term)

### 3.3.4 Walkthrough 3: the weekly email

[WeeklyEmail.php](../../backend/app/Support/WeeklyEmail.php) tells a parent that there are new scores. Two questions: who may
get it, and how does nobody get it twice?

**Who:**

<!-- excerpt: backend/app/Support/WeeklyEmail.php -->
```php
public static function due(): Builder
{
    return Profile::query()
        ->where('grade_notifications', true)
        ->where(fn (Builder $profile) => $profile->whereNull('grades_emailed_at')
            ->orWhere('grades_emailed_at', '<=', now()->subDays(self::EVERY_DAYS)))
        ->whereHas('user', fn (Builder $parent) => $parent
            ->where('role', 'parent')
            ->where('status', 'active')
            ->whereNotNull('email_verified_at')
            ->tap(PrivacyConsent::whereGiven(...)))
        ->whereIn('user_id', self::linksWithNews()->select('parent_links.parent_id'))
        ->orderBy('grades_emailed_at')
        ->orderBy('user_id');
}
```

1. **It reads like a sentence:** parents who want it, who had none in 7 days, whose account is open, confirmed and has
   consent, and who have news.
2. **The `fn` around two conditions** puts brackets around the "or". Without them it would be "wants it and never had one, *or* had one
   long ago", and the second half would forget the first.
3. **`whereHas('user', …)`** asks about the row in another table.
4. **`linksWithNews()`** is a second query inside this one. It holds the *student's* yes: only scores entered after they agreed
   count.
5. **`orderBy('grades_emailed_at')`**: whoever waited longest comes first. At most 50 go out in a day, so the order matters.

**Once:**

<!-- excerpt: backend/app/Support/WeeklyEmail.php -->
```php
// Marked before it is sent, and only by one run, so nobody gets it twice.
if (! self::mark($profile, $last, $now)) {
    $failed[] = $profile->user_id;

    continue;
}
try {
    Mail::to($profile->user->email)->send(new WeeklyScoresMail($profile->user));
    $sent++;
    $failuresInARow = 0;
} catch (Throwable $e) {
    report($e);
    if (self::surelyNotSent($e)) {
        self::mark($profile, $now, $last);
    }
```

6. **Mark first, then send.** If the server stops in between, a parent misses one email. The other way round, they would get it
   twice. We chose the smaller mistake.
7. **`mark($profile, $last, $now)`** changes the time only if it is still `$last`. Two servers can start together;
   only one of them changes the row, and the other goes on to the next parent.
8. **`report($e)`** writes the error in the log, and the loop goes on. One wrong address must not stop forty-nine others.
9. **`surelyNotSent`**: only when we know it didn't go out is the mark taken back. "No answer" isn't "no".

**What is in it:** "There are new scores", and a link to sign in. No name, no subject, no grade. Email can be read on the
way, or by whoever holds the phone.

**Say it in one breath:** "Three people agreed to this email. It is marked before it is sent, so it can be missed once but never
come twice, and it says nothing private."

Facts about Laravel here: [mail](https://laravel.com/docs/13.x/mail),
[`whereHas`](https://laravel.com/docs/13.x/eloquent-relationships#querying-relationship-existence).

[↑ Back to 3.3](#33-lead-backend-developer) · Its chapter: [parent.md](features/parent.md)

### 3.3.5 Change this line

Each of these was tried on 2027-01-02 on a copy of the code, and put back. Two break **no** test. Know why.

<details>
<summary><b>In start.sh, delete <code>set -e</code>. What breaks?</b></summary>

- A failed migration is ignored, Apache starts, and the new code works on an old database
- One test fails, in [CheckHostingTest.php](../../backend/tests/Feature/CheckHostingTest.php). It looks for that line
</details>

<details>
<summary><b>In start.sh, delete <code>|| echo …</code> after the demo class. What breaks?</b></summary>

- No test fails, and nothing happens today
- On the day the demo class can't be added, the whole site stays down, because of made-up students
</details>

<details>
<summary><b>In OnlyThroughVercel, delete the part with <code>hash_equals</code>. What breaks?</b></summary>

- Anyone can call Render's address directly and say they are any visitor they like, so the limits on tries mean nothing
- 12 tests fail. One is "refuses a request that did not come through Vercel"
</details>

<details>
<summary><b>Make <code>isStale</code> always answer false. What breaks?</b></summary>

- The last one to save wins, in silence. A correction from the other tab is gone
- 12 tests fail. One is "saves nothing when a task or a score was saved elsewhere, and answers both as they are now"
</details>

<details>
<summary><b>In <code>writeAll</code>, send every score through <code>write()</code>. What breaks?</b></summary>

- The result is the same, and much slower: one query for each score
- One test fails: "takes at most 100 queries …". It counts queries, because nobody would notice in a small class
</details>

<details>
<summary><b>In <code>write</code>, don't make the <code>ScoreChange</code>. What breaks?</b></summary>

- A score changes and nobody can say when, from what, or why
- 14 tests fail. One is "records each change to a saved score"
</details>

<details>
<summary><b>In <code>due</code>, delete <code>where('grade_notifications', true)</code>. What breaks?</b></summary>

- Parents who pressed "Stop these emails" still get them
- Two tests fail. One is "works without signing in, twice too"
</details>

<details>
<summary><b>In <code>linksWithNews</code>, delete <code>whereNotNull('…weekly_email_agreed_at')</code>. What breaks?</b></summary>

- Nothing, and no test fails. A few lines below, the score's time must be later than the student's yes, and in SQL no time is
  later than NULL
- We keep the line because it says what we mean. Delete the other one, and a test fails at once
</details>

<details>
<summary><b>In <code>parentOf</code>, don't check the signature. What breaks?</b></summary>

- The link in the email is a number and a signature. Anyone could write another number and stop another parent's emails
- Three tests fail, all "refuses a key that isn't right, and changes nobody"
</details>

[↑ Back to 3.3](#33-lead-backend-developer)

### 3.3.6 Questions

**Hosting**

<details>
<summary><b>"Why Docker?"</b></summary>

- The image has the exact PHP version, extensions and Apache settings, so it runs the same anywhere
- [Dockerfile](../../backend/Dockerfile) is the list of steps that builds it
</details>

<details>
<summary><b>"Why does the Dockerfile copy composer.json before the rest of the code?"</b></summary>

- Docker keeps each finished step. If only our code changed, the packages don't have to be installed again
- Copy everything first, and every small change installs everything
</details>

<details>
<summary><b>"A migration fails in production. What happens?"</b></summary>

- `set -e` stops the script, so Apache never starts and the health check fails
- Render keeps the old version running. But a migration that got halfway may have changed a table,
  so check the database before trying again
</details>

<details>
<summary><b>"Two servers start at the same moment. Do they both migrate?"</b></summary>

- On our plan there is one. During a release, the old one is running and only the new one starts
- With more servers we'd add Laravel's `--isolated`, which lets only one of them migrate
</details>

<details>
<summary><b>"Where is the database password?"</b></summary>

- In Render's settings, read through `config/database.php`
- Never in the repository. `render.yaml` lists the name without the value
</details>

<details>
<summary><b>"How do you read an error on the live site, with debug off?"</b></summary>

- The visitor sees only "Server Error". The full error is in Render's log
- Nobody is told by itself. That is still missing ([3.7](#37-still-missing))
</details>

<details>
<summary><b>"Is the way to the database encrypted?"</b></summary>

- Yes, TLS. `MYSQL_ATTR_SSL_CA` in render.yaml names the file that proves it is really TiDB
</details>

<details>
<summary><b>"Your server sleeps. Who deletes the old data then?"</b></summary>

- The start script. A server that sleeps has no clock, so the daily jobs run when it wakes
- If nobody visits for a month, nothing is deleted for a month. On a paid plan Laravel's scheduler does it, and it is already
  written in [console.php](../../backend/routes/console.php)
</details>

**Saving**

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

<details>
<summary><b>"Show me the API doesn't trust the imported file."</b></summary>

- The API never sees the file. The browser reads it, and the scores arrive like typed ones
- So each passes the same checks: the professor's class, the maximum, the term still open
</details>

**Emails**

<details>
<summary><b>"Your demo students have made-up addresses. Where do their emails go?"</b></summary>

- [TestInbox.php](../../backend/app/Support/TestInbox.php) looks at each email as it leaves. One for a demo account goes to one real inbox
  of ours, or nowhere
- No feature has to think of it, and no stranger gets our tests
</details>

<details>
<summary><b>"The email service is down. What happens?"</b></summary>

- For a code or a link: the person is told at once that it couldn't be sent
- For the weekly email: after three failures in a row it stops, and the next start tries again
</details>

[↑ Back to 3.3](#33-lead-backend-developer)

### 3.3.7 Your files

The files of the final. The others are in [1.3.7](#137-your-files) and [2.3.7](#237-your-files).

<details>
<summary>Hosting</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [render.yaml](../../render.yaml) | The API's plan for Render: where, which settings, when it deploys. [3.2.2](#322-walkthrough-1-the-plan-for-the-server) | Render, when it makes or updates the service | Someone sets it all up by hand, and nobody can check it |
| [render.qa.yaml](../../render.qa.yaml) | The same for the test site, with its own database | Render, for the test site | Testers work on real accounts |
| [Dockerfile](../../backend/Dockerfile) | How the image is built: PHP 8.6, Apache, our packages | Render builds it on each deploy | The API has nothing to run in |
| [start.sh](../../backend/docker/start.sh) | What runs at every start. [3.3.2](#332-walkthrough-1-the-api-starts) | The image's start command | No migrations, and no Apache |
| [apache.conf](../../backend/docker/apache.conf) | Apache: serve `public/`, send other paths to Laravel, hide versions | The Dockerfile | Every address but `/` is a 404 |
| [php.ini](../../backend/docker/php.ini) | PHP: requests up to 6 MB, no file uploads, no version shown | The Dockerfile | PHP's own limits decide, with its own messages |
| [console.php](../../backend/routes/console.php) | Our own commands, such as `app:check-hosting` and `app:email-parents`, and the daily clean-up | `php artisan`, `start.sh` | The start script fails at its first line |
| [services.php](../../backend/config/services.php) | Settings of other services: Vercel's secret, Resend's key | `config('services.…')` | The API can't know Vercel's secret |
| [.gitignore](../../backend/bootstrap/cache/.gitignore) | Keeps the folder in Git, without what Laravel writes in it | Git | `artisan optimize` has nowhere to write |

</details>

<details>
<summary>Emails</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [WeeklyEmail.php](../../backend/app/Support/WeeklyEmail.php) | Who gets the weekly email, and sends it. [3.3.4](#334-walkthrough-3-the-weekly-email) | StopWeeklyEmailRequest, WeeklyScoresMail, console | Parents hear nothing, or too much |
| [WeeklyScoresMail.php](../../backend/app/Mail/WeeklyScoresMail.php), [weekly-scores.blade.php](../../backend/resources/views/mail/weekly-scores.blade.php), [weekly-scores-text.blade.php](../../backend/resources/views/mail/weekly-scores-text.blade.php) | The weekly email's words: there are new scores, nothing more | WeeklyEmail | It has nothing to send |
| [WeeklyEmailController.php](../../backend/app/Http/Controllers/Parent/WeeklyEmailController.php) | "Stop these emails", without signing in | api.php | The link in the email does nothing |
| [StopWeeklyEmailRequest.php](../../backend/app/Http/Requests/ParentLink/StopWeeklyEmailRequest.php) | Checks the key in that link | WeeklyEmailController | Anyone could stop anyone's emails |
| [EmailCodeMail.php](../../backend/app/Mail/EmailCodeMail.php), [email-code.blade.php](../../backend/resources/views/mail/email-code.blade.php), [email-code-text.blade.php](../../backend/resources/views/mail/email-code-text.blade.php) | The code that confirms an email | EmailCode | No email can be confirmed |
| [ParentConsentMail.php](../../backend/app/Mail/ParentConsentMail.php), [parent-consent.blade.php](../../backend/resources/views/mail/parent-consent.blade.php), [parent-consent-text.blade.php](../../backend/resources/views/mail/parent-consent-text.blade.php) | Asks a parent to agree. It names nobody | ParentConsent | A student under 18 can't start |
| [PasswordResetMail.php](../../backend/app/Mail/PasswordResetMail.php), [password-reset.blade.php](../../backend/resources/views/mail/password-reset.blade.php), [password-reset-text.blade.php](../../backend/resources/views/mail/password-reset-text.blade.php) | The link that sets a new password | PasswordReset | A forgotten password is a lost account |
| [PasswordChangedMail.php](../../backend/app/Mail/PasswordChangedMail.php), [password-changed.blade.php](../../backend/resources/views/mail/password-changed.blade.php), [password-changed-text.blade.php](../../backend/resources/views/mail/password-changed-text.blade.php) | Says that the password changed | PasswordReset | The owner doesn't notice a stranger's change |
| [layout.blade.php](../../backend/resources/views/mail/layout.blade.php) | The frame around every email | The emails' views | Each email repeats it |
| [SendNow.php](../../backend/app/Support/SendNow.php) | Sends an email someone is waiting for, and tells them when it fails | EmailCode, ParentConsent | "Check your email", and nothing was sent |
| [TestInbox.php](../../backend/app/Support/TestInbox.php) | Emails to demo accounts go to one real inbox, or nowhere | AppServiceProvider | Emails go to addresses that don't exist, or to a stranger's |
| [mail.php](../../backend/config/mail.php) | How emails are sent, and from which address | Laravel's `Mail` | Nothing can be sent |

</details>

Deeper: [backend.md](backend.md), [database.md](database.md), [parent.md](features/parent.md).

[↑ Back to 3.3](#33-lead-backend-developer) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 3.4 Lead Frontend Developer

You defend **the app in production** and its polish.

**In this section:** [3.4.1 What to know](#341-what-to-know) ·
Walkthroughs: [3.4.2 a page that comes later](#342-walkthrough-1-a-page-that-comes-later),
[3.4.3 an Excel file is read](#343-walkthrough-2-an-excel-file-is-read),
[3.4.4 two views](#344-walkthrough-3-two-views-of-one-app) ·
[3.4.5 Change this line](#345-change-this-line) · [3.4.6 Questions](#346-questions) ·
[3.4.7 Your files](#347-your-files)
<br>**Other terms:** [1.4 Prelim](#14-lead-frontend-developer) · [2.4 Midterm](#24-lead-frontend-developer)
<br>**Your chapters:** [class-files.md](features/class-files.md), [student-extras.md](features/student-extras.md),
[grade-rules.md](features/grade-rules.md), [history.md](features/history.md), and every other one you own

### 3.4.1 What to know

- **What the build makes.** `npm run build` turns the source into small files in `dist/`. There
  is no Node server: Vercel only hands out files.
- **Each page is its own file,** loaded when needed ([3.4.2](#342-walkthrough-1-a-page-that-comes-later)). A check in CI
  fails if the first load grows past its limit ([LOAD_PERFORMANCE.md](../LOAD_PERFORMANCE.md)).
- **[vercel.json](../../frontend/vercel.json)** does four jobs ([3.2.3](#323-walkthrough-2-the-front-door) reads it line
  by line):
  1. deploys only `main`
  2. sends `/api` and `/sanctum` to Render, and tells Vercel not to keep copies of the answers
  3. sends every other address to `index.html`, so a reload on `/student/subject` works
  4. adds the security headers
- **The Content-Security-Policy header** says scripts may come only from our own site, so an injected
  script from elsewhere doesn't run.
- **HTTPS** comes from Vercel, with the certificate renewed by itself.

**Excel files** ([class-files.md](features/class-files.md))

- A professor can bring the class record they already have, make a rule from it, and download ours.
- **The file never leaves the browser.** The API gets only what the professor saves.
- **Any layout.** We look at how the sheet is built, not for certain words
  ([3.4.3](#343-walkthrough-2-an-excel-file-is-read)). What we aren't sure of, we ask.
- **The download has formulas,** not only numbers. Change a score in Excel, and the grade follows.

**Simple view** ([student-extras.md](features/student-extras.md)): a second set of screens for a student who wants one grade
and one next step. Same addresses, same data, same maths ([3.4.4](#344-walkthrough-3-two-views-of-one-app)).

[↑ Back to 3.4](#34-lead-frontend-developer)

### 3.4.2 Walkthrough 1: a page that comes later

In [App.jsx](../../frontend/src/app/App.jsx) no page is imported in the normal way:

<!-- excerpt: frontend/src/app/App.jsx -->
```jsx
const SubjectDetail = lazy(() =>
    import("@/pages/student/SubjectDetail").then((m) => ({ default: m.SubjectDetail })),
);
```

1. **`import("…")`** with brackets is a function. It fetches a file *when it is called*, and gives a promise. The build sees
   it and puts the page in a file of its own.
2. **`lazy(…)`** makes a component of that. React calls the function the first time it has to draw it.
3. **`.then((m) => ({ default: … }))`**: `lazy` wants a default export, and our rule is named exports. This line
   translates.

**While it is on its way,** and when it never arrives:

<!-- excerpt: frontend/src/app/App.jsx -->
```jsx
<RouteChangeFocus />
<SignOutGate>
    <Suspense fallback={<PageLoading />}>
        <Outlet />
    </Suspense>
</SignOutGate>
```

4. **`<Outlet />`** is the place where the router puts the page of this address.
5. **`<Suspense fallback>`**: if something inside isn't ready yet, draw this instead. `PageLoading` is the grey
   shape of a page.
6. **If the file can't be fetched,** `lazy` throws while drawing, and Suspense doesn't catch that. This one does,
   [ErrorBoundary.jsx](../../frontend/src/components/ErrorBoundary.jsx):

<!-- excerpt: frontend/src/components/ErrorBoundary.jsx -->
```jsx
export class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error, info) {
        console.error("CompUGrade: a screen failed to render.", error, info.componentStack);
    }

    render() {
        return this.state.hasError ? <ErrorScreen /> : this.props.children;
    }
}
```

7. **A class.** It is the only one in the app. React can catch a drawing error only with these two methods, and hooks have
   nothing like them.
8. **`getDerivedStateFromError`** runs when anything below throws. What it returns becomes the state.
9. **`render`**: normally the children, which is the whole app. After an error, a page with "Reload".
10. **When does this happen in real life?** After a release. Someone has the old app open and clicks on a page whose old
    file is gone. Reload brings the new app, and everything fits again.

**Say it in one breath:** "Each page is a file that is fetched on the first visit. Until it is there, grey shapes. If it
never comes, a page that says Reload."

Library facts here: [`lazy`](https://react.dev/reference/react/lazy),
[error boundaries](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary).

[↑ Back to 3.4](#34-lead-frontend-developer) · Drills on this code: [3.4.5](#345-change-this-line)

### 3.4.3 Walkthrough 2: an Excel file is read

The professor picks a file. [openFile.js](../../frontend/src/features/class-file/lib/openFile.js) is the door:

<!-- excerpt: frontend/src/features/class-file/lib/openFile.js -->
```js
export async function openFile(file) {
    if (file.size > MAX_FILE_BYTES) throw new FileProblem("big");
    return readWorkbook(new Uint8Array(await file.arrayBuffer()));
}
```

1. **`file`** is what the browser gives for a chosen file. We get its contents, and never its place on the disk.
2. **`file.arrayBuffer()`** reads it into memory as bytes. There is no `axios` here: nothing is sent.

**An `.xlsx` is a zip.** Rename one and look: it has XML files inside. So
[zip.js](../../frontend/src/lib/spreadsheet/zip.js) unpacks it, and doesn't trust it:

<!-- excerpt: frontend/src/lib/spreadsheet/zip.js -->
```js
let unpacked = 0;
function count(size) {
    unpacked += size;
    if (unpacked > maxBytes) throw new FileProblem("big");
}
```

3. **A zip bomb** is a small file that unpacks to gigabytes. This counts what really comes out, piece by piece, and stops at
   50 MB. It doesn't believe the size the file claims.

**Which rows are students?** Headings differ: "Name", "Learners' Names", or nothing.
[repeatedRows.js](../../frontend/src/lib/spreadsheet/repeatedRows.js) looks at the formulas instead:

| Cell | Formula | Described as |
| --- | --- | --- |
| F7 | `=B7/B$3` | `B[0]/B3` |
| F8 | `=B8/B$3` | `B[0]/B3` |
| F20 | `=AVERAGE(F7:F18)` | not about its own row |

<!-- excerpt: frontend/src/lib/spreadsheet/repeatedRows.js -->
```js
if (!isElsewhere && Number(row) === ownRow) {
    isForItsRow = true;
    return `${column}[0]`;
}
return `${column}${row}`;
```

4. **A cell on the formula's own row** becomes `B[0]`: "column B, this row". So rows 7 and 8 say the same.
5. **Any other cell** keeps its place, such as `B3`, where the highest score is.

<!-- excerpt: frontend/src/lib/spreadsheet/repeatedRows.js -->
```js
const id = `${column}|${description}`;
if (!groups.has(id)) groups.set(id, []);
groups.get(id).push(row);
```

6. **A `Map`** collects the rows by column and description. Forty rows with the same formula in column F: those are the
   students, whatever the heading says.
7. **Without any formula,** [findStudents.js](../../frontend/src/lib/spreadsheet/findStudents.js) looks for the longest list of
   names instead. And if two columns could be it, it says that it isn't sure, and the professor is asked.

**Say it in one breath:** "The browser unpacks the file with a limit, reads it as text, and finds the students as the rows
that repeat the same formulas. Nothing in the file is run, and nothing is uploaded."

Library facts here: [`File`](https://developer.mozilla.org/en-US/docs/Web/API/File),
[`DecompressionStream`](https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream).

[↑ Back to 3.4](#34-lead-frontend-developer) · The whole way, to saved scores:
[class-files.md §3](features/class-files.md#3-trace-from-a-file-to-saved-scores) · Its test:
[3.5.3](#353-walkthrough-2-files-nobody-has-seen)

### 3.4.4 Walkthrough 3: two views of one app

A student can choose Simple view. The whole switch is [StudentView.jsx](../../frontend/src/app/StudentView.jsx):

<!-- excerpt: frontend/src/app/StudentView.jsx -->
```jsx
export function StudentView({ standard, simple }) {
    return useSimpleView() ? simple : standard;
}
```

1. **`standard` and `simple` are pages,** given as props in App.jsx. Making an element doesn't draw it, so only the chosen one is
   fetched and drawn.
2. **Same address for both.** A link from a friend opens in your own view.

Simple view shows *one* grade where Standard shows two. Which one? [simpleView.js](../../frontend/src/lib/simpleView.js):

<!-- excerpt: frontend/src/lib/simpleView.js -->
```js
export function getShownGrade(enrolment, termKey = null) {
    const { rule } = enrolment;
    const isEntering = showsExpected(enrolment, termKey);
    if (!isEntering || hasTeachersScore(enrolment, termKey)) {
        const official = termKey
            ? calculateOfficialGrade(enrolment, termKey, rule)
            : calculateOfficialFinalGrade(enrolment, rule);
        if (official !== null) return { grade: official, source: "teacher" };
    }
    if (isEntering) {
        const mine = termKey
            ? calculateUnofficialGrade(enrolment, termKey, rule)
            : calculateUnofficialFinalGrade(enrolment, rule);
        if (mine !== null) return { grade: mine, source: "mine" };
    }
    return { grade: null, source: null };
}
```

3. **The teacher's grade first,** as soon as there is one teacher's score.
4. **`hasTeachersScore`** looks unnecessary. It isn't: a rule can count empty tasks as 0. Then the official grade is 0 before
   anyone marked anything, and a student would be told that they are failing.
5. **Otherwise my own,** and only while scores are still being entered. A released term never shows a private grade.
6. **`source`** goes along, because the screen must say whose grade this is.
7. **`calculateOfficialGrade`** is the same function Standard uses ([1.4.5](#145-walkthrough-4-the-grade)). This file chooses a
   grade and never works one out.

**Say it in one breath:** "One component chooses the screen, one function chooses the grade, and the maths is shared. So the
two views can't disagree about the teacher's grade."

Library facts here: [conditional rendering](https://react.dev/learn/conditional-rendering).

[↑ Back to 3.4](#34-lead-frontend-developer) · Its chapter: [student-extras.md](features/student-extras.md)

### 3.4.5 Change this line

Each of these was tried on 2027-01-02 on a copy of the code, and put back.

<details>
<summary><b>In App.jsx, import SubjectDetail without <code>lazy()</code>. What breaks?</b></summary>

- Nothing on the screen, and every test passes
- The first page downloads 916 kB instead of 642, because the chart library comes along. The size check in CI allows 680 and goes
  red
</details>

<details>
<summary><b>In ErrorBoundary, always return <code>this.props.children</code>. What breaks?</b></summary>

- An error in one component leaves a white page, with no way out
- Three tests fail. One is "shows the message and the two ways out instead of a blank page"
</details>

<details>
<summary><b>In zip.js, delete the line that compares with <code>maxBytes</code>. What breaks?</b></summary>

- A file made to do harm fills the memory, and the tab dies
- One test fails: "stops unpacking a small file that swells"
</details>

<details>
<summary><b>In xml.js, skip a <code>&lt;!DOCTYPE</code> instead of refusing it. What breaks?</b></summary>

- A DOCTYPE can define words that stand for other words, ten times each, again and again. Our reader doesn't use them,
  so refusing is a second lock
- One test fails: "refuses a file that defines its own entities"
</details>

<details>
<summary><b>In repeatedRows, find nothing. What breaks?</b></summary>

- Less than you think: the list of names is found as well
- One test fails: "finds the Master's layout, with a student whose name is missing". The formulas are there, the name isn't
</details>

<details>
<summary><b>Match a close name by itself. What breaks?</b></summary>

- "Dela Cruz, Ana" gets the scores of "Dela Cruz, Anna". It looks helpful until it is wrong, and then nobody notices
- 11 tests fail. One is "a close name is suggested, never matched by itself"
</details>

<details>
<summary><b>In gradeFormulas, don't round to 9 decimals. What breaks?</b></summary>

- A computer can work out 74.99999999999999 where 75 is right. In Excel the student would fail, and in the app pass
- One test fails: "don't fail a grade that computers work out a hair under the passing one"
</details>

<details>
<summary><b>In gradeFormulas, leave out <code>ISNUMBER</code>. What breaks?</b></summary>

- An empty score counts as 0 in Excel, and not in the app
- 14 tests fail. They compare each formula's result with the app's grade
</details>

<details>
<summary><b>In writeWorkbook, don't ask <code>isFormulaText</code>. What breaks?</b></summary>

- A name such as `=1+1` turns into a formula when someone edits its cell in Excel. With a worse formula, that is an attack
- Four tests fail. One is "keeps =1+1 a text, also once its cell is edited"
</details>

<details>
<summary><b>In StudentView, always return <code>standard</code>. What breaks?</b></summary>

- The choice in Settings does nothing
- Three tests fail. One is "shows the view the student chose, and changes at once"
</details>

<details>
<summary><b>In <code>getShownGrade</code>, forget <code>hasTeachersScore</code>. What breaks?</b></summary>

- On the first day of class, a student reads "0%, needs help"
- One test fails: "has no teacher's grade before the teacher's first score, with empty tasks as zero"
</details>

[↑ Back to 3.4](#34-lead-frontend-developer)

### 3.4.6 Questions

**The live app**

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

<details>
<summary><b>"Why do your files have names like index-WVxxk26n.js?"</b></summary>

- The letters come from the contents. Change the file, and the name changes
- So a browser may keep a file for a very long time, and still gets the new one after a release
</details>

<details>
<summary><b>"Your policy allows 'unsafe-inline' for styles. Isn't that unsafe?"</b></summary>

- It is weaker. React and our components set some styles directly on elements, and the policy would stop those
- Scripts are the dangerous ones, and for them it isn't allowed
</details>

**Excel**

<details>
<summary><b>"Why didn't you use a library for Excel?"</b></summary>

- Nothing new to download or keep safe, and we need the *formulas*, not only the numbers
- The cost: the code for the format is ours to look after. Say that too
</details>

<details>
<summary><b>"Do you run the formulas in the file? With eval?"</b></summary>

- We work them out, and never run them. [parseFormula.js](../../frontend/src/lib/spreadsheet/parseFormula.js) makes a tree, and
  [formulas.js](../../frontend/src/lib/spreadsheet/formulas.js) walks through it with our own list of functions
- A function that isn't in the list stops it, and the professor is asked
</details>

<details>
<summary><b>"How can a program find the weights in someone's sheet?"</b></summary>

- It tries. Give every task full marks, take them away from one, work out the file's own formulas, and see how far the
  grade drops
- Then 500 made-up students are graded both ways, and the professor sees how many agree
</details>

<details>
<summary><b>"The import finds two students with the same name. What happens?"</b></summary>

- The professor is asked, and sees the email of each. Nothing is chosen in advance
- Nothing is in the class until they have answered every question and pressed Save
</details>

**Simple view and the rest**

<details>
<summary><b>"Why a second set of screens and not one that is simple?"</b></summary>

- A college student plans with weights and a sandbox. A younger one needs one number and one next step
- The screens are two, and everything under them is one
</details>

<details>
<summary><b>"You have only one theme. How hard would a dark one be?"</b></summary>

- All colours are tokens in [index.css](../../frontend/src/index.css), so it is a second set of values there
- The work is in checking the contrast of each pair, and the charts
</details>

<details>
<summary><b>"Which part of the front end would you rewrite?"</b></summary>

- Have your own. An honest one: [ClassRecord.jsx](../../frontend/src/features/professor/components/ClassRecord.jsx) is
  very long, and does the keyboard, the edits and the saving in one file
</details>

[↑ Back to 3.4](#34-lead-frontend-developer)

### 3.4.7 Your files

The files of the final. The others are in [1.4.8](#148-your-files) and [2.4.7](#247-your-files).

<details>
<summary>The build and the small pages</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [vercel.json](../../frontend/vercel.json) | What Vercel does with each address. [3.2.3](#323-walkthrough-2-the-front-door) | Vercel | No API, and every reload is a 404 |
| [vite.config.js](../../frontend/vite.config.js) | The development server's proxy, how the build is split, and the tests' setup | `npm run dev`, `build` and `test` | `/api` leads nowhere on your computer |
| [package.json](../../frontend/package.json) | The packages and the commands | npm | Nothing can be installed |
| [StudentView.jsx](../../frontend/src/app/StudentView.jsx) | One address, two screens: Standard or Simple. [3.4.4](#344-walkthrough-3-two-views-of-one-app) | App | Simple view never shows |
| [useSimpleView.js](../../frontend/src/hooks/useSimpleView.js) | Is Simple view on? | AddTaskForm, AskAboutScoreDialog, InvitationCard and 6 more | Each screen asks in its own way |
| [StandardGoal.jsx](../../frontend/src/app/StandardGoal.jsx) | `/student/goal` in Standard, which has no such page: to My Subjects | App | A link to My Goal ends at "Not found" |
| [SimpleMenu.jsx](../../frontend/src/components/layout/SimpleMenu.jsx) | The menu in Simple view: Home, My Subjects, My Goal | Sidebar | Simple view keeps the long menu |
| [simpleView.js](../../frontend/src/lib/simpleView.js) | Which one grade to show, and the one next step | GoalClosed, GoalQuestion, NextStep and 8 more | Two grades on a screen made to show one |
| [SimpleHome.jsx](../../frontend/src/pages/student/simple/SimpleHome.jsx) | Home: one next step and the subjects | App | The first page of Simple view |
| [SimpleSubjects.jsx](../../frontend/src/pages/student/simple/SimpleSubjects.jsx) | My Subjects as cards | App | No list of subjects |
| [SimpleSubjectDetail.jsx](../../frontend/src/pages/student/simple/SimpleSubjectDetail.jsx) | One subject: the grade, my scores, More | App | No scores can be typed |
| [SimpleGoalPick.jsx](../../frontend/src/pages/student/simple/SimpleGoalPick.jsx), [SimpleGoal.jsx](../../frontend/src/pages/student/simple/SimpleGoal.jsx) | My Goal: pick a subject, then a grade, then the answer | App | The student has no way to plan |
| [Help.jsx](../../frontend/src/pages/Help.jsx) | The Help page, with a search | App | Questions have no answer in the app |
| [SimpleHelp.jsx](../../frontend/src/pages/SimpleHelp.jsx) | The short Help page of Simple view | App | The long one shows |
| [questions.js](../../frontend/src/features/help/questions.js) | Every question and answer, for each role | Help, SimpleHelp | Help is empty |
| [HelpQuestion.jsx](../../frontend/src/features/help/components/HelpQuestion.jsx) | One question that opens | Help, SimpleHelp | Two pages build it twice |
| [Changelog.jsx](../../frontend/src/pages/Changelog.jsx) | "What's new", open to everyone | App | Nobody sees what changed |
| [releases.js](../../frontend/src/features/changelog/releases.js) | The versions and their changes, in plain words | Changelog | An empty page |
| [ReleaseCard.jsx](../../frontend/src/features/changelog/components/ReleaseCard.jsx) | One version on that page | Changelog | Nothing is drawn |

</details>

<details>
<summary>Simple view's cards</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [simpleText.js](../../frontend/src/features/simple-view/lib/simpleText.js) | Simple view's sentences | GoalAnswer, NextStepCard, SimpleCourseGrade and 5 more | Screens word the same thing differently |
| [NextStepCard.jsx](../../frontend/src/features/simple-view/components/NextStepCard.jsx) | Home's one next step, with one button | SimpleHome | Home says nothing to do |
| [SimpleSubjectCard.jsx](../../frontend/src/features/simple-view/components/SimpleSubjectCard.jsx) | A subject as a card | SimpleHome, SimpleSubjects | The list is empty |
| [SimpleSubjectsLoading.jsx](../../frontend/src/features/simple-view/components/SimpleSubjectsLoading.jsx) | Its grey shape while loading | SimpleGoalPick, SimpleHome, SimpleSubjects | The page jumps |
| [SimpleAddSubject.jsx](../../frontend/src/features/simple-view/components/SimpleAddSubject.jsx) | Add a subject: the class code first | SimpleSubjects | No subject can be added |
| [SimpleAddByHand.jsx](../../frontend/src/features/simple-view/components/SimpleAddByHand.jsx) | "I don't have a code": a short form | SimpleAddSubject | A student whose teacher isn't here is stuck |
| [SimpleGrade.jsx](../../frontend/src/features/simple-view/components/SimpleGrade.jsx) | The grade as one ring, with its status in words | SimpleSubjectDetail | No grade |
| [SimpleCourseGrade.jsx](../../frontend/src/features/simple-view/components/SimpleCourseGrade.jsx) | The course's grade once a term is released | SimpleSubjectDetail | Only terms have a grade |
| [SimpleGradeReview.jsx](../../frontend/src/features/simple-view/components/SimpleGradeReview.jsx) | A released term: what to check, or the final grade | SimpleSubjectDetail | A student can't check their grade |
| [SimpleScores.jsx](../../frontend/src/features/simple-view/components/SimpleScores.jsx) | "My scores", by criterion | SimpleSubjectDetail | No tasks |
| [SimpleScoreRow.jsx](../../frontend/src/features/simple-view/components/SimpleScoreRow.jsx) | One task: the teacher's score with a lock, or a box | SimpleScores | No score can be typed |
| [SimpleMore.jsx](../../frontend/src/features/simple-view/components/SimpleMore.jsx) | What is folded away: own tasks, attendance, changes | SimpleSubjectDetail | Simple view loses features |
| [AskTeacher.jsx](../../frontend/src/features/simple-view/components/AskTeacher.jsx) | "Ask my teacher" about a score | SimpleGradeReview, SimpleScores | No questions in Simple view |
| [NeedsRule.jsx](../../frontend/src/features/simple-view/components/NeedsRule.jsx) | A subject whose grading rule is gone | SimpleGoal, SimpleSubjectDetail | A broken page |
| [GoalQuestion.jsx](../../frontend/src/features/simple-view/components/GoalQuestion.jsx) | "What grade do you want?" | SimpleGoal | My Goal has no start |
| [GoalAnswer.jsx](../../frontend/src/features/simple-view/components/GoalAnswer.jsx) | What the goal needs, in one sentence | SimpleGoal | My Goal has no answer |
| [GoalClosed.jsx](../../frontend/src/features/simple-view/components/GoalClosed.jsx) | My Goal for a released term | SimpleGoal | It plans for scores that are in |
| [GoalNotSaved.jsx](../../frontend/src/features/simple-view/components/GoalNotSaved.jsx) | The goal wasn't saved, with Try again | GoalAnswer, SimpleGoal | The student thinks it was |

</details>

<details>
<summary>Reading an Excel file</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [openFile.js](../../frontend/src/features/class-file/lib/openFile.js) | Opens the chosen file in the browser. [3.4.3](#343-walkthrough-2-an-excel-file-is-read) | readRuleFile, useClassImport | No file can be read |
| [zip.js](../../frontend/src/lib/spreadsheet/zip.js) | Opens a zip, which is what an .xlsx is, with a limit on what comes out | readWorkbook | A small file could fill the memory |
| [xml.js](../../frontend/src/lib/spreadsheet/xml.js) | Reads the XML inside it | readWorkbook | The sheets stay unread |
| [readWorkbook.js](../../frontend/src/lib/spreadsheet/readWorkbook.js) | The sheets, cells and formulas, as text and numbers | openFile | There is nothing to search |
| [fileProblem.js](../../frontend/src/lib/spreadsheet/fileProblem.js) | Why a file can't be read, in words | RuleFileDialog, openFile, readWorkbook and 3 more | "Something went wrong" |
| [viewSheet.js](../../frontend/src/lib/spreadsheet/viewSheet.js) | What each cell says, also in merged cells | SheetGrid, findClassRecord, sheetQuestions | Merged headings are lost |
| [findClassRecord.js](../../frontend/src/lib/spreadsheet/findClassRecord.js) | Finds the class record in a sheet, whatever its layout | readRecords, readRules, ruleFromFile and 1 more | Only one layout could be read |
| [findStudents.js](../../frontend/src/lib/spreadsheet/findStudents.js) | Which columns are names, which rows are students | findClassRecord | No students |
| [repeatedRows.js](../../frontend/src/lib/spreadsheet/repeatedRows.js) | Rows that repeat the same formulas | findClassRecord | A sheet with a missing name is read wrong |
| [findHeadings.js](../../frontend/src/lib/spreadsheet/findHeadings.js) | The names of tasks, and the groups above them | findClassRecord | Tasks without names |
| [findGrade.js](../../frontend/src/lib/spreadsheet/findGrade.js) | Which formula is the grade, and what it rests on | findClassRecord, gradeSteps, readRecords | No weights can be found |
| [labels.js](../../frontend/src/lib/spreadsheet/labels.js) | The words class records use, such as "No. of items" | findClassRecord, findGrade, findHeadings and 2 more | Less certain, but it still works |
| [cells.js](../../frontend/src/lib/spreadsheet/cells.js) | A1 and 1:1, back and forth | SheetGrid, SheetItems, checkGrades and 21 more | Every file does it itself |
| [formulas.js](../../frontend/src/lib/spreadsheet/formulas.js) | The calculator for the file's formulas | findGrade, gradeSteps, readRules and 2 more | A rule can't be worked out |
| [parseFormula.js](../../frontend/src/lib/spreadsheet/parseFormula.js) | A formula's text as a tree | findGrade, formulas, gradeSteps and 1 more | The calculator can't read |
| [formulaTokens.js](../../frontend/src/lib/spreadsheet/formulaTokens.js) | A formula's text in pieces | parseFormula, readWorkbook, repeatedRows | No tree |
| [formulaFunctions.js](../../frontend/src/lib/spreadsheet/formulaFunctions.js) | SUM, AVERAGE, IF and the others it knows | formulas | Only + and - work |
| [formulaValues.js](../../frontend/src/lib/spreadsheet/formulaValues.js) | What a cell can hold, and how values compare | findGrade, formulaFunctions, formulas and 4 more | "10" and 10 are different |
| [criterionNames.js](../../frontend/src/lib/criterionNames.js) | "Quizzes" and "Quiz" are the same | conflicts, matchGroups, readRules | A new criterion for each spelling |
| [SpreadsheetField.jsx](../../frontend/src/features/class-file/components/SpreadsheetField.jsx) | Where the professor chooses the file | ImportDialog, RuleFileDialog | No file |
| [FileContents.jsx](../../frontend/src/features/class-file/components/FileContents.jsx) | What was found, sheet by sheet | RuleFileDialog | The professor can't check it |
| [describeUnsure.js](../../frontend/src/features/class-file/lib/describeUnsure.js) | What the app isn't sure of, in words | FileContents, ImportSheets | It would guess in silence |
| [SheetMapDialog.jsx](../../frontend/src/features/class-file/components/SheetMapDialog.jsx) | "Show where things are": the professor points | ImportDialog, RuleFileDialog | An odd layout can't be used at all |
| [SheetGrid.jsx](../../frontend/src/features/class-file/components/SheetGrid.jsx) | The sheet on screen, to point at | SheetMapDialog | Nothing to point at |
| [SheetItems.jsx](../../frontend/src/features/class-file/components/SheetItems.jsx) | The highest scores, when the file doesn't say | SheetMapDialog | Tasks without a maximum |
| [useSheetQuestions.js](../../frontend/src/features/class-file/hooks/useSheetQuestions.js) | Its questions, one at a time | SheetMapDialog | All questions at once |
| [sheetQuestions.js](../../frontend/src/features/class-file/lib/sheetQuestions.js) | What each question asks and marks | SheetMapDialog, readRuleFile, sheetColumns and 2 more | The dialog has no questions |
| [sheetColumns.js](../../frontend/src/features/class-file/lib/sheetColumns.js) | Column widths and the cells in view | SheetGrid | A big sheet is slow |

</details>

<details>
<summary>A rule from a file</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [RuleFileButton.jsx](../../frontend/src/features/grade-rules/components/RuleFileButton.jsx) | "Make a rule from a file" | GradeRules | The feature can't be found |
| [RuleFileDialog.jsx](../../frontend/src/features/grade-rules/components/RuleFileDialog.jsx) | Choose the file, check it, open the editor | RuleFileButton | The button does nothing |
| [RuleChoices.jsx](../../frontend/src/features/grade-rules/components/RuleChoices.jsx) | Which sheet counts, when they are graded differently | RuleChoiceDialog, RuleFileDialog | The app would pick one |
| [SameRuleNote.jsx](../../frontend/src/features/grade-rules/components/SameRuleNote.jsx) | "You already have this rule" | RuleChoiceDialog, RuleFileDialog | Copies of the same rule |
| [RuleFileNote.jsx](../../frontend/src/features/grade-rules/components/RuleFileNote.jsx) | On the new rule: where it came from, and if it gives the same grades | RuleDetailPage | The professor can't judge it |
| [readRuleFile.js](../../frontend/src/features/grade-rules/lib/readRuleFile.js) | Loads all of this only when asked for | RuleFileDialog, useRuleFromImport | Everyone downloads it |
| [readRules.js](../../frontend/src/features/grade-rules/lib/readRules.js) | The rules in a whole file | readRuleFile | Only one sheet |
| [ruleFromFile.js](../../frontend/src/features/grade-rules/lib/ruleFromFile.js) | One rule from one class record, checked with made-up students | readRules | No rule |
| [criteriaFromFile.js](../../frontend/src/features/grade-rules/lib/criteriaFromFile.js) | What each task is worth, by trying scores in the formulas | ruleFromFile | No weights |
| [gradeSteps.js](../../frontend/src/features/grade-rules/lib/gradeSteps.js) | Rounding, tables and scales the file uses | ruleFromFile | The grades differ a little |
| [ruleFileStart.js](../../frontend/src/features/grade-rules/lib/ruleFileStart.js) | What the editor starts from | readRuleFile | An empty editor |

</details>

<details>
<summary>Import into a class</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [RecordImportQuestion.jsx](../../frontend/src/features/professor/components/RecordImportQuestion.jsx) | Save or discard what was typed, before an import | ClassRecord | Typed scores mix with imported ones |
| [useRecordImport.js](../../frontend/src/features/professor/hooks/useRecordImport.js) | Opens the import, and loads its code only then | ClassRecord | Every professor downloads it |
| [ImportDialog.jsx](../../frontend/src/features/professor/import/components/ImportDialog.jsx) | The import, step by step | useRecordImport | No import |
| [useClassImport.js](../../frontend/src/features/professor/import/hooks/useClassImport.js) | The file, what was found, the choices so far | ImportDialog | Each step forgets the one before |
| [readRecords.js](../../frontend/src/features/professor/import/lib/readRecords.js) | The class records in the file | useClassImport | Nothing to match |
| [matchFile.js](../../frontend/src/features/professor/import/lib/matchFile.js) | The file beside the class: everything that fits or not | useClassImport | Nothing is matched |
| [matchTerms.js](../../frontend/src/features/professor/import/lib/matchTerms.js) | Which sheet is which term | ImportSheets, matchFile | Midterm scores in the prelim |
| [matchGroups.js](../../frontend/src/features/professor/import/lib/matchGroups.js) | Which group of tasks is which criterion | matchTasks | A quiz counts as an exam |
| [matchTasks.js](../../frontend/src/features/professor/import/lib/matchTasks.js) | Which column is which task | conflictChoices, describeMatch, matchFile | Every import makes new tasks |
| [matchStudents.js](../../frontend/src/features/professor/import/lib/matchStudents.js) | Which row is which student | matchFile | No scores can go in |
| [closeNames.js](../../frontend/src/features/professor/import/lib/closeNames.js) | Names that are almost the same, only to suggest | matchStudents | The professor searches by hand |
| [matchAttendance.js](../../frontend/src/features/professor/import/lib/matchAttendance.js) | Dates and marks beside the class's | conflictChoices, matchFile | No attendance |
| [readMark.js](../../frontend/src/features/professor/import/lib/readMark.js) | What "P", "L" or "1" means | matchAttendance, matchFile | Marks can't be read |
| [readScore.js](../../frontend/src/features/professor/import/lib/readScore.js) | A cell as a score, or not one | matchFile | "absent" becomes a score |
| [conflicts.js](../../frontend/src/features/professor/import/lib/conflicts.js) | The conflicts, one after another | ConflictStep, ImportDialog, ImportReview and 1 more | The professor meets them all at once |
| [conflictChoices.js](../../frontend/src/features/professor/import/lib/conflictChoices.js) | The choices of one conflict, in words | ConflictChoices, ConflictStep | A question without answers |
| [scoreFacts.js](../../frontend/src/features/professor/import/lib/scoreFacts.js) | What to know before choosing a score: when, why, and the grade each gives | ImportDialog | A blind choice |
| [checkGrades.js](../../frontend/src/features/professor/import/lib/checkGrades.js) | The file's grades beside ours | useClassImport | A wrong rule is noticed too late |
| [buildImport.js](../../frontend/src/features/professor/import/lib/buildImport.js) | The result, as if it had been typed | ImportDialog, scoreFacts, useClassImport | Nothing reaches the class record |
| [pendingImport.js](../../frontend/src/features/professor/import/lib/pendingImport.js) | Keeps the import while a rule is made | ClassRecord, RuleDetailPage, useRecordImport | Start again |
| [useRuleFromImport.js](../../frontend/src/features/professor/import/hooks/useRuleFromImport.js) | Makes the class's rule from the same file | ImportDialog | Two separate jobs |
| [describeMatch.js](../../frontend/src/features/professor/import/lib/describeMatch.js), [describeAttendance.js](../../frontend/src/features/professor/import/lib/describeAttendance.js), [joinCounts.js](../../frontend/src/features/professor/import/lib/joinCounts.js) | What was found, in words: "3 new, 8 renamed" | The import's first screen | Numbers without meaning |
| [ImportCheck.jsx](../../frontend/src/features/professor/import/components/ImportCheck.jsx), [CheckSection.jsx](../../frontend/src/features/professor/import/components/CheckSection.jsx), [ImportSheets.jsx](../../frontend/src/features/professor/import/components/ImportSheets.jsx), [ImportTasks.jsx](../../frontend/src/features/professor/import/components/ImportTasks.jsx), [ImportAttendance.jsx](../../frontend/src/features/professor/import/components/ImportAttendance.jsx), [GradeCheck.jsx](../../frontend/src/features/professor/import/components/GradeCheck.jsx) | The first screen: everything found, before anything changes | ImportDialog | The professor signs blindly |
| [ConflictStep.jsx](../../frontend/src/features/professor/import/components/ConflictStep.jsx), [ConflictChoices.jsx](../../frontend/src/features/professor/import/components/ConflictChoices.jsx) | One conflict, with nothing chosen in advance | ImportDialog | Conflicts can't be settled |
| [ImportReview.jsx](../../frontend/src/features/professor/import/components/ImportReview.jsx) | The last screen: what was chosen, still to change | ImportDialog | No second look |
| [ImportFooter.jsx](../../frontend/src/features/professor/import/components/ImportFooter.jsx) | The buttons, always in view | ConflictStep, ImportDialog | They scroll away |
| [RuleOffer.jsx](../../frontend/src/features/professor/import/components/RuleOffer.jsx), [RuleChoiceDialog.jsx](../../frontend/src/features/professor/import/components/RuleChoiceDialog.jsx), [ImportRuleQuestion.jsx](../../frontend/src/features/professor/import/components/ImportRuleQuestion.jsx) | Making a rule in the middle of an import | ImportDialog, ImportTasks | Tasks without a place stop the import |

</details>

<details>
<summary>Download as Excel</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [DownloadDialog.jsx](../../frontend/src/features/professor/export/components/DownloadDialog.jsx) | "Download as Excel": which sheets | ClassRecord | No download |
| [makeRecordFile.js](../../frontend/src/features/professor/export/lib/makeRecordFile.js) | Makes the file, loaded only when asked for | DownloadDialog | The dialog has no file to give |
| [buildRecordWorkbook.js](../../frontend/src/features/professor/export/lib/buildRecordWorkbook.js) | The sheets: each term, the Summary, the tables | makeRecordFile | An empty file |
| [termSheet.js](../../frontend/src/features/professor/export/lib/termSheet.js) | A term's sheet, as the class record shows it | buildRecordWorkbook | No scores in the file |
| [summarySheet.js](../../frontend/src/features/professor/export/lib/summarySheet.js) | Each term's grade and the final one | buildRecordWorkbook | No final grade |
| [gradeTables.js](../../frontend/src/features/professor/export/lib/gradeTables.js) | The rule's tables, for the formulas to look in | buildRecordWorkbook | Scales don't work |
| [gradeFormulas.js](../../frontend/src/features/professor/export/lib/gradeFormulas.js) | The grades as Excel formulas, equal to ours | summarySheet, termSheet | Dead numbers that don't follow a change |
| [makeSheet.js](../../frontend/src/features/professor/export/lib/makeSheet.js) | A sheet, one cell at a time | gradeTables, summarySheet, termSheet | Three files do it themselves |
| [writeWorkbook.js](../../frontend/src/lib/spreadsheet/writeWorkbook.js) | Writes the .xlsx | makeRecordFile | No file |
| [writeZip.js](../../frontend/src/lib/spreadsheet/writeZip.js) | Packs it as a zip | writeWorkbook | Excel can't open it |
| [cellText.js](../../frontend/src/lib/cellText.js) | Is this text a formula for Excel? | gradesCsv, record, writeWorkbook | A name such as `=1+1` runs as a formula |

</details>

Deeper: [class-files.md](features/class-files.md), [student-extras.md](features/student-extras.md),
[LOAD_PERFORMANCE.md](../LOAD_PERFORMANCE.md).

[↑ Back to 3.4](#34-lead-frontend-developer) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 3.5 Lead Test Developer

You defend **the automatic safety net** and the final checks.

**In this section:** [3.5.1 What to know](#351-what-to-know) ·
Walkthroughs: [3.5.2 a whole app for the tests](#352-walkthrough-1-a-whole-app-for-the-tests),
[3.5.3 files nobody has seen](#353-walkthrough-2-files-nobody-has-seen),
[3.5.4 the test site's tools](#354-walkthrough-3-the-test-sites-tools-stay-out) ·
[3.5.5 Change this line](#355-change-this-line) · [3.5.6 Questions](#356-questions) ·
[3.5.7 Your files](#357-your-files)
<br>**Other terms:** [1.5 Prelim](#15-lead-test-developer) · [2.5 Midterm](#25-lead-test-developer)
<br>**Your chapters:** [testing.md](testing.md), [qa.md](features/qa.md), and as second [backend.md](backend.md) and
[class-files.md](features/class-files.md)

### 3.5.1 What to know

**What runs on every pull request** ([ci.yml](../../.github/workflows/ci.yml), read line by line in
[3.2.4](#324-walkthrough-3-the-checks-on-github))

| Job | Runs | Stops |
| --- | --- | --- |
| Front end | audit, lint, format, build, size limit, Vitest | A broken build, or a known hole in a package |
| Back end | audit, Pint, Pest | A broken endpoint or access rule |
| End to end | Playwright against the API on a fresh database | Parts that work alone but not together |

- On 2027-01-02, CI ran 1,997 Pest tests, 2,791 Vitest tests and 58 Playwright tests.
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

[↑ Back to 3.5](#35-lead-test-developer)

### 3.5.2 Walkthrough 1: a whole app for the tests

The browser tests need a built app, an API and a database with known data. And they must never touch ours.
[playwright.config.js](../../frontend/playwright.config.js) starts all of it:

<!-- excerpt: frontend/playwright.config.js -->
```js
webServer: [
    {
        command: "node e2e/startApi.js",
        url: `http://127.0.0.1:${API_PORT}/up`,
        reuseExistingServer: false,
        timeout: 120_000,
    },
    {
        command: "npm run build && node e2e/startApp.js",
        url: `http://localhost:${APP_PORT}`,
        reuseExistingServer: false,
        timeout: 120_000,
    },
],
```

1. **`command` and `url`**: run this, and wait until that address answers. Only then do the tests begin.
2. **`/up`** is the same health check Render uses.
3. **`reuseExistingServer: false`**: if something already runs there, stop. It could be your own API, with your own data.
4. **`npm run build`**: the tests use the built app, as visitors do, and not the development version.

**Which database?** [ownApi.js](../../frontend/e2e/ownApi.js) says it once, for the API and for every command:

<!-- excerpt: frontend/e2e/ownApi.js -->
```js
export const API_ENV = {
    DB_CONNECTION: "sqlite",
    DB_DATABASE: DATABASE,
    DB_URL: "",
    SANCTUM_STATEFUL_DOMAINS: `localhost:${APP_PORT}`,
    // …
    APP_CONFIG_CACHE: "bootstrap/cache/e2e-config.php",
};
```

5. **These win over `.env`.** A real environment variable is stronger than the file, so `.env` may keep pointing at MySQL.

**And it checks before it deletes.** From [startApi.js](../../frontend/e2e/startApi.js):

<!-- excerpt: frontend/e2e/startApi.js -->
```js
const [driver, name] = JSON.parse(answer.trim().split(/\r?\n/).at(-1));
if (driver !== "sqlite" || name !== DATABASE) {
    throw new Error(
        `Nothing was run: the API uses ${driver} ${name}, not the tests' own database.`,
    );
}
artisan("migrate:fresh", "--seed", "--force");
```

6. **`answer`** comes from Laravel itself: "which database are you using right now?" It doesn't trust the settings above; it asks.
7. **`migrate:fresh` drops every table.** That is why the question comes first. One wrong setting would empty your own database.

**One more line of the config:** `workers: 1`. The tests run one after another, because the API allows each user 60 requests a
minute, also in a test.

**Say it in one breath:** "Playwright builds the app, starts an API on its own port with its own database, makes sure it is the
right one, fills it with the demo data, and then opens a browser."

Library facts here: Playwright's [web server](https://playwright.dev/docs/test-webserver).

[↑ Back to 3.5](#35-lead-test-developer) · A test that uses it: [1.5.4](#154-walkthrough-3-a-browser-test)

### 3.5.3 Walkthrough 2: files nobody has seen

Professors' files all look different. We had two real layouts. How do you test the ones you have never seen? You let the
computer make them up: [findClassRecord.layouts.test.js](../../frontend/src/lib/spreadsheet/findClassRecord.layouts.test.js).

<!-- excerpt: frontend/src/lib/spreadsheet/findClassRecord.layouts.test.js -->
```js
const results = Array.from({ length: LAYOUTS }, (_, index) => {
    const { sheets, truth, options } = makeRandomClassRecord(index + 1);
    const workbook = makeWorkbook(sheets);
    const found = findClassRecord(workbook, workbook.sheets[0]);
    const unsure = new Set(found.parts.flatMap((part) => part.unsure));
    const mistakes = findMistakes(found, truth, options);
    return { seed: index + 1, options, found, unsure, mistakes };
});
```

1. **`makeRandomClassRecord(index + 1)`** makes a sheet: names in one column or two, the highest scores above, below or
   missing, merged headings or not. 200 of them.
2. **`truth`** comes with it: where the names, tasks and grades really are. Whoever made the sheet knows.
3. **`findClassRecord`** is the real code. It gets the sheet, and not the truth.
4. **`findMistakes`** compares the two.

<!-- excerpt: frontend/src/lib/spreadsheet/findClassRecord.layouts.test.js -->
```js
it("reads none wrong without saying so", () => {
    const silent = results.filter(
        ({ found, mistakes, unsure }) =>
            found.parts.length > 0 && mistakes.some(([kind]) => !unsure.has(kind)),
    );
    expect(silent.map(({ seed, mistakes, options }) => ({ seed, mistakes, options }))).toEqual(
        [],
    );
});
```

5. **Read the name of the test again.** It doesn't say "reads all of them right". It may be wrong, if it *says* that it isn't
   sure, because then the professor is asked. Wrong in silence is what must never happen.
6. **`toEqual([])`** and not `toHaveLength(0)`: when it fails, the message shows which seeds, what was wrong, and how the sheet
   was built.

**"Random" and still the same every time,** from [randomClassRecord.js](../../frontend/src/test/randomClassRecord.js):

<!-- excerpt: frontend/src/test/randomClassRecord.js -->
```js
export function makeRandom(seed) {
    let state = seed * 7919 + 17;
    const next = () => {
        state = (state * 1103515245 + 12345) % 2147483648;
        return state / 2147483648;
    };
```

7. **A seed** is a starting number. The same seed gives the same "random" numbers, so layout 57 is the same on every
   computer and every day. With `Math.random()`, a failure could never be repeated.

**Say it in one breath:** "The computer makes 200 class records and knows the right answer for each. Our code reads them. It may
ask, but it may not be wrong in silence."

[↑ Back to 3.5](#35-lead-test-developer) · The code it tests: [3.4.3](#343-walkthrough-2-an-excel-file-is-read)

### 3.5.4 Walkthrough 3: the test site's tools stay out

The test site has a panel and commands that change data. The live site is built from the same code. What keeps them out?

**The guard,** [EnsureQaTester.php](../../backend/app/Http/Middleware/EnsureQaTester.php):

<!-- excerpt: backend/app/Http/Middleware/EnsureQaTester.php -->
```php
public function handle(Request $request, Closure $next): Response
{
    if (! QaSite::enabled() || $request->user()?->qa_tester_id === null) {
        abort(404);
    }

    return $next($request);
}
```

1. **`QaSite::enabled()`** is one line in [QaSite.php](../../backend/app/Support/Qa/QaSite.php): not when `APP_ENV` is
   `production`. Commands and seeders ask the same function.
2. **404, not 403:** on the live site these addresses don't exist, as far as anyone can tell.

**Its test,** in [QaTaskApiTest.php](../../backend/tests/Feature/Qa/QaTaskApiTest.php):

<!-- excerpt: backend/tests/Feature/Qa/QaTaskApiTest.php -->
```php
it('answers 404 to every QA route in production, even for a tester', function (string $method, string $path) {
    app()->detectEnvironment(fn () => 'production');
    // In production the test request would also need a CSRF token; this checks the QA guard.
    $this->withoutMiddleware(PreventRequestForgery::class);

    $this->actingAs($this->student)->json($method, $path, ['feedback' => 'x', 'reason' => 'x'])->assertNotFound();

    expect(QaAssignment::count())->toBe(0);
})->with([
```

3. **`detectEnvironment`** tells Laravel, for this test only, that it is in production. That is how a situation you may never
   try for real is tested.
4. **`withoutMiddleware(…)`** switches off *one other* check. Without this, the request would fail for the wrong reason, and the
   test would pass and prove nothing.
5. **"even for a tester"**: `$this->student` is a tester's account. The strongest case is tried.
6. **`count())->toBe(0)`**: it answered 404, *and* it did nothing.
7. **The list after `with`** has all six addresses, so a new one must be added by hand.

**In the browser as well:** the panel's code is in the build only when `VITE_QA_PANEL` is `true`, and only
[the test site's vercel.json](../../qa-site/vercel.json) sets it.

**Say it in one breath:** "One function says whether testing tools may run here. In production the addresses answer 404, and a test
pretends to be in production to prove it."

[↑ Back to 3.5](#35-lead-test-developer) · Its chapter: [qa.md](features/qa.md)

### 3.5.5 Change this line

All but the last were tried on 2027-01-02 on a copy of the code, and put back.

<details>
<summary><b>In the layout test, change 200 layouts to 1,000. What happens?</b></summary>

- It still passes, and takes longer. We tried it once to be surer, and keep 200 so the tests stay quick
</details>

<details>
<summary><b>In findStudents, always say "I'm sure". Which test notices?</b></summary>

- One: "finds no class record in names beside a small table, or in a price list"
- The 200 layouts don't: where they have that doubt, the reading is right anyway. A random test finds only what its
  generator can make
</details>

<details>
<summary><b>Let QA run in production. Which test notices?</b></summary>

- 12 tests, in six files: the routes, each command and the seeder. Each asks in its own way
</details>

<details>
<summary><b>Send the expected result to the panel. Which test notices?</b></summary>

- Two. One is "never sends the expected result". A tester who knows the answer sees what they expect to see
</details>

<details>
<summary><b>The download writes an empty score as 0. Which test notices?</b></summary>

- 14 tests in [buildRecordWorkbook.test.js](../../frontend/src/features/professor/export/lib/buildRecordWorkbook.test.js). We can't
  start Excel in CI, so [recalculate.js](../../frontend/src/test/recalculate.js) works out each formula and compares it with the
  app's grade
</details>

<details>
<summary><b>The weekly email forgets its limit of 50 a day. Which test notices?</b></summary>

- One: "sends 50 in a day at most, those waiting longest first"
- A person testing by hand would need 51 parents
</details>

<details>
<summary><b>A page gets four times as big. Which test notices?</b></summary>

- None of the tests. The size check after the build does, when the first page needs it
- A page that loads by itself may grow to 500 kB before anything goes red
</details>

<details>
<summary><b>In playwright.config.js, change <code>workers: 1</code> to 4. What happens? (We didn't run this one.)</b></summary>

- Four browsers share the same few accounts, and the API allows 60 requests a minute for each user
- Expect tests that get a 429, now and then. Those are the worst kind
</details>

[↑ Back to 3.5](#35-lead-test-developer)

### 3.5.6 Questions

**The automatic checks**

<details>
<summary><b>"Show me a check that stopped a bad change."</b></summary>

- On GitHub, open Actions and find a red run on a pull request. Say what failed and what fixed it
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
<summary><b>"Your config says retries: 1 in CI. Isn't that hiding such a test?"</b></summary>

- It can. A test that passes the second time is marked "flaky" in the report, so it is still to be seen
- On our computers it is 0, so we meet the problem ourselves
</details>

<details>
<summary><b>"Why not test everything with Playwright?"</b></summary>

- It is slow, and when it fails it doesn't say which part broke
- Many small tests, fewer API tests, and a few browser tests for the main journeys
</details>

<details>
<summary><b>"A browser test fails in CI and not on your computer. How do you find out why?"</b></summary>

- The run keeps the report for 7 days (the last step of the job). Download it and open the trace: every click, with a picture and
  the requests
- Then the usual suspects: a slower computer, another time zone, an empty database
</details>

<details>
<summary><b>"How much of the code do your tests cover?"</b></summary>

- We don't measure a percentage. A line can run in a test that checks nothing
- We break lines instead and see who notices. The ones nobody noticed are written down, in "Change this line"
</details>

**Write one now**

<details>
<summary><b>"Write me a test for this endpoint."</b></summary>

- Arrange: `Enrolment::factory()->create()`. Act: `actingAs($student)->getJson(...)`. Assert:
  `assertOk()` and the fields
- Then the unhappy one: another student gets `assertNotFound()`. Practise both on paper
</details>

<details>
<summary><b>"Write me one for this component."</b></summary>

- `renderAs…` or `render(<X />)`, then `screen.getByRole("button", { name: "Save" })`, click it, and
  `expect(await screen.findByText("Saved"))`
- Find things by role and name. If you can't, the component has an accessibility problem
</details>

<details>
<summary><b>"Here is a bug. What is the first thing you do?"</b></summary>

- Repeat it. Then write a test that fails because of it
- Fix the code until the test passes. Now it can't come back without someone knowing
</details>

**People**

<details>
<summary><b>"What can your testers find that your tests can't?"</b></summary>

- That nobody sees the button, or reads the word as we meant it
- So their tasks never name a button. The panel shows the steps only when they ask, and remembers that they did
</details>

<details>
<summary><b>"A tester breaks their data halfway. What then?"</b></summary>

- `php artisan qa:reset <tester> --from=QA-12` gives them the data as it must be when that task starts
  ([Checkpoints.php](../../backend/app/Support/Qa/Checkpoints.php))
</details>

<details>
<summary><b>"Another team reports 20 problems the day before the final. What do you fix?"</b></summary>

- First: wrong grades, lost data, someone sees what they shouldn't. Then: someone can't go on
- The rest gets an issue and a date. A risky fix on the last day is worse than a known small bug
</details>

[↑ Back to 3.5](#35-lead-test-developer)

### 3.5.7 Your files

The files of the final. The others are in [1.5.7](#157-your-files) and [2.5.7](#257-your-files).

<details>
<summary>The tests of the final</summary>

| File | What it checks | Without it |
| --- | --- | --- |
| [CheckHostingTest.php](../../backend/tests/Feature/CheckHostingTest.php) | The API refuses to start without the secret, and checks that first. It reads `start.sh` itself | Anyone could reach the API past Vercel |
| [WeeklyEmailTest.php](../../backend/tests/Feature/Api/WeeklyEmailTest.php) | Who gets the email, how often, and what it must not say | A grade in an email, or an email without a yes |
| [TestInboxTest.php](../../backend/tests/Feature/TestInboxTest.php) | Emails of demo accounts go to one inbox | Real people get demo emails |
| [SeedIfEmptyTest.php](../../backend/tests/Feature/SeedIfEmptyTest.php) | The first data goes in once, and only into an empty database | A restart could double the data |
| [DemoRosterTest.php](../../backend/tests/Feature/DemoRosterTest.php) | The demo class, and that it can't stop the start | A demo mistake takes the site down |
| [QaTaskApiTest.php](../../backend/tests/Feature/Qa/QaTaskApiTest.php) | The panel's requests, and 404 in production | Testing tools on the live site |
| [QaCommandsTest.php](../../backend/tests/Feature/Qa/QaCommandsTest.php), [QaResetTest.php](../../backend/tests/Feature/Qa/QaResetTest.php), [QaRosterTest.php](../../backend/tests/Feature/Qa/QaRosterTest.php), [QaSeederTest.php](../../backend/tests/Feature/Qa/QaSeederTest.php), [QaAccountsTest.php](../../backend/tests/Feature/Qa/QaAccountsTest.php), [TaskListTest.php](../../backend/tests/Feature/Qa/TaskListTest.php) | The test site's commands, its data and its task list | A tester's data is wrong, and so is their report |
| [findClassRecord.layouts.test.js](../../frontend/src/lib/spreadsheet/findClassRecord.layouts.test.js) | 200 random layouts: read right, or said to be unsure | A new layout is read wrong in silence |
| [readWorkbook.test.js](../../frontend/src/lib/spreadsheet/readWorkbook.test.js) | Real, locked, old, broken and dangerous files | A bad file freezes the page |
| [buildRecordWorkbook.test.js](../../frontend/src/features/professor/export/lib/buildRecordWorkbook.test.js) | The formulas we write give the app's own grades | The file and the app disagree |
| [thereAndBack.test.js](../../frontend/src/features/professor/export/lib/thereAndBack.test.js) | Download, then import: nothing may change | A round trip loses a score |
| [StudentView.test.jsx](../../frontend/src/app/StudentView.test.jsx) | The two views change at once | A reload would be needed |

</details>

<details>
<summary>The test site</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [QaSite.php](../../backend/app/Support/Qa/QaSite.php) | QA runs only where it is allowed: never in production. [3.5.4](#354-walkthrough-3-the-test-sites-tools-stay-out) | Checkpoints, EmailConfirmation, EnsureQaTester and 7 more | Testing tools on real accounts |
| [EnsureQaTester.php](../../backend/app/Http/Middleware/EnsureQaTester.php) | 404 for everyone who isn't a tester | api.php | Anyone finds the panel's addresses |
| [QaTaskController.php](../../backend/app/Http/Controllers/QaTaskController.php) | The panel's requests | api.php | The panel has no tasks |
| [FinishQaTaskRequest.php](../../backend/app/Http/Requests/Qa/FinishQaTaskRequest.php) | Done and Skip need the tester's words | QaTaskController | Answers without a reason |
| [QaProgress.php](../../backend/app/Support/Qa/QaProgress.php) | One task at a time, in order | QaTaskController, console | Two tasks open at once |
| [TaskList.php](../../backend/app/Support/Qa/TaskList.php) | Reads the list in TASKS.md, and refuses a badly written task | console.php | A mistake in the list reaches testers |
| [TaskLoader.php](../../backend/app/Support/Qa/TaskLoader.php) | Puts the list in the database | console.php | The panel is empty |
| [Checkpoints.php](../../backend/app/Support/Qa/Checkpoints.php) | A tester's data as it must be when a task starts | TaskList, console | A tester who breaks something is stuck |
| [QaRoster.php](../../backend/app/Support/Qa/QaRoster.php) | 40 made-up students for a tester's class | Checkpoints, console | A full class can't be tested |
| [QaSeeder.php](../../backend/database/seeders/QaSeeder.php) | The testers' names, from the `QA_TESTERS` setting. They make their own accounts | `db:seed --class=QaSeeder`, by hand | The panel knows no tester |
| [QaTester.php](../../backend/app/Models/QaTester.php), [QaTask.php](../../backend/app/Models/QaTask.php), [QaAssignment.php](../../backend/app/Models/QaAssignment.php) | A tester, a task, and how it went | QaProgress and the controller | Nothing is remembered |
| [qa.php](../../backend/config/qa.php) | Who the testers are, from `.env` | QaSite | Nobody is a tester |
| [QaTaskPanel.jsx](../../frontend/src/features/qa/components/QaTaskPanel.jsx) | The panel in the header, in the test site's build only | Header | Testers don't know what to do |
| [qa.js](../../frontend/src/services/qa.js) | The panel's calls | QaTaskPanel | The panel can't ask |
| [vercel.json](../../qa-site/vercel.json), [README.md](../../qa-site/README.md) | The test site's own front end | Vercel, for the test site | Testers use the live site |

</details>

<details>
<summary>Scripts and helpers</summary>

| File | What it does | Used by | Without it |
| --- | --- | --- | --- |
| [check-bundle-size.mjs](../../frontend/scripts/check-bundle-size.mjs) | Fails when the first page grows past 680 kB | CI, after the build | The app gets slower bit by bit |
| [class-record-speed.mjs](../../frontend/scripts/class-record-speed.mjs) | How fast the class record answers a key | By hand, before and after a change | "It feels slower" can't be proved |
| [measure-record-save.mjs](../../frontend/scripts/measure-record-save.mjs) | How long saving a whole class takes on a site | By hand | The same for saving |
| [screenshots.mjs](../../frontend/scripts/screenshots.mjs) | A picture of every screen at four sizes | `npm run screenshots` | Each screen is checked by hand |
| [randomClassRecord.js](../../frontend/src/test/randomClassRecord.js) | Class records in layouts nobody made. [3.5.3](#353-walkthrough-2-files-nobody-has-seen) | The layout tests | Only the layouts we know are tested |
| [workbook.js](../../frontend/src/test/workbook.js), [spreadsheetFile.js](../../frontend/src/test/spreadsheetFile.js), [zip.js](../../frontend/src/test/zip.js), [readTestFile.js](../../frontend/src/test/readTestFile.js) | Small Excel files, made inside a test | The tests of reading files | A real file for every case |
| [classRecordFiles.js](../../frontend/src/test/classRecordFiles.js), [importFiles.js](../../frontend/src/test/importFiles.js), [importClass.js](../../frontend/src/test/importClass.js), [exportClass.js](../../frontend/src/test/exportClass.js) | Made-up classes and their sheets | The import's and export's tests | Each test builds its own |
| [recalculate.js](../../frontend/src/test/recalculate.js) | What Excel would show, without Excel | buildRecordWorkbook.test.js | Nobody checks the formulas we write |
| [college.xlsx](../../frontend/src/test/files/college.xlsx), [masters.xlsx](../../frontend/src/test/files/masters.xlsx), [google-sheets.xlsx](../../frontend/src/test/files/google-sheets.xlsx), [codes.xlsx](../../frontend/src/test/files/codes.xlsx) | Real files, saved by Excel and Google Sheets, with made-up students | The tests of reading files | We'd test only files we wrote ourselves |
| [locked.xlsx](../../frontend/src/test/files/locked.xlsx), [old.xls](../../frontend/src/test/files/old.xls) | Files that must be refused: one with a password, one from before 2007 | readWorkbook.test.js | Nobody sees what a wrong file does |

</details>

Deeper: [testing.md](testing.md), [qa.md](features/qa.md), [class-files.md](features/class-files.md).

[↑ Back to 3.5](#35-lead-test-developer) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 3.6 Demo script

**Use it with:** [3.1.2 Where it runs](#312-where-it-runs) · [3.7 Still missing](#37-still-missing)
<br>**Other terms:** [1.6 Prelim](#16-demo-script) · [2.6 Midterm](#26-demo-script)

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

Who explains which step:

| Steps | Who | Explained in |
| --- | --- | --- |
| 1 | PM, then T | [3.2.4 The checks on GitHub](#324-walkthrough-3-the-checks-on-github), [3.5.1](#351-what-to-know) |
| 2 | FE | [3.4.1](#341-what-to-know) |
| 3 | BE, for the host | [3.3.2 The API starts](#332-walkthrough-1-the-api-starts); the rest as in [1.6](#16-demo-script) |
| 4 | As in [2.6](#26-demo-script) | [2.6](#26-demo-script) |
| 5 | BE | [parent.md](features/parent.md) |
| 6 | PM or FE | [3.2.3 The front door](#323-walkthrough-2-the-front-door) |
| 7 | BE | [professor.md](features/professor.md) |

[↑ Back to 3.6](#36-demo-script) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

## 3.7 Still missing

| Role | Missing | Say this if asked |
| --- | --- | --- |
| PM | A required review on each pull request (Week 14) | The three checks are required; an approval isn't yet |
| PM, T | Testing by another team (Weeks 15–16, T-JM-109) | Not done yet, or give the real results |
| PM | The posts, the video and the AT3 deck (Weeks 15–17, T-JM-111 and T-JM-110) | Not made yet |
| PM | The README and AI log for the final (Weeks 16–17, T-JM-110 and T-JM-108) | Both exist; they are updated once more at the end |
| T | The smoke test recorded on the live site (Weeks 15–16, T-JM-109) | The steps are in [3.5.1](#351-what-to-know) |
| BE | Alerts when the live API fails | Errors are logged; nobody is told |
| PM | Our own copy of the live database, and trying to restore it | The plan is written ([BACKUP_PLAN.md](../BACKUP_PLAN.md)). Until then there is only TiDB's own copy, kept for one day |

"Still missing" is true for the commit at the top of this page. When something is finished, take its
row out and add what it does to that role's section.

[↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)
