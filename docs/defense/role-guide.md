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

Each term builds on the one before, and the final asks about everything. The walkthroughs are in the
prelim part so far; T-JM-244 and T-JM-245 add them for the midterm and the final.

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
| [LevelTemplateSeeder.php](../../backend/database/seeders/LevelTemplateSeeder.php) | Built-in rules for each school level | DatabaseSeeder | Only one built-in rule |
| [SubjectSeeder.php](../../backend/database/seeders/SubjectSeeder.php) | IT101 and GE101 | DatabaseSeeder | The demo class has no subject |
| [SchoolClassSeeder.php](../../backend/database/seeders/SchoolClassSeeder.php) | The two classes, with Ysa's tasks and scores, in the semester of the day you seed | DatabaseSeeder | Ysa has no subjects |
| [ParentLinkSeeder.php](../../backend/database/seeders/ParentLinkSeeder.php) | The parent's approved link to Ysa | DatabaseSeeder | The parent sees nobody |
| [DemoRosterSeeder.php](../../backend/database/seeders/DemoRosterSeeder.php) | A class of 40 made-up students, for a full class record | `app:demo-roster` | No big class to show |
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

## 2.1 Everyone

[Prelim: 1.1](#11-everyone) · [Final: 3.1](#31-everyone) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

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

[Prelim: 1.2](#12-project-manager) · [Final: 3.2](#32-project-manager) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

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

[Prelim: 1.3](#13-lead-backend-developer) · [Final: 3.3](#33-lead-backend-developer) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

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

[Prelim: 1.4](#14-lead-frontend-developer) · [Final: 3.4](#34-lead-frontend-developer) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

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

[Prelim: 1.5](#15-lead-test-developer) · [Final: 3.5](#35-lead-test-developer) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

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

[Prelim: 1.6](#16-demo-script) · [Final: 3.6](#36-demo-script) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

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

[Prelim: 1.7](#17-still-missing) · [Final: 3.7](#37-still-missing) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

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

[Prelim: 1.1](#11-everyone) · [Midterm: 2.1](#21-everyone) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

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

[Prelim: 1.2](#12-project-manager) · [Midterm: 2.2](#22-project-manager) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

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

[Prelim: 1.3](#13-lead-backend-developer) · [Midterm: 2.3](#23-lead-backend-developer) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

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

[Prelim: 1.4](#14-lead-frontend-developer) · [Midterm: 2.4](#24-lead-frontend-developer) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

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

[Prelim: 1.5](#15-lead-test-developer) · [Midterm: 2.5](#25-lead-test-developer) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

You defend **the automatic safety net** and the final checks.

### What to know

**What runs on every pull request** ([ci.yml](../../.github/workflows/ci.yml))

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

[Prelim: 1.6](#16-demo-script) · [Midterm: 2.6](#26-demo-script) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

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

[Prelim: 1.7](#17-still-missing) · [Midterm: 2.7](#27-still-missing) · [↑ All parts](#codebase-defense-prelim-midterm-and-final-by-role)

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
