# Testing (Pest, Vitest and Playwright)

- Last checked against: `d0605587`
- Covers: `backend/tests/`, `backend/phpunit.xml`, `frontend/src/test/`, `frontend/e2e/`, `frontend/playwright.config.js`, `frontend/vite.config.js`, `.github/workflows/ci.yml`
- Owner: see [README](README.md#who-owns-what)

**Role guide:** [1.5 Testing, prelim](role-guide.md#15-lead-test-developer) ·
[2.5 Testing, midterm](role-guide.md#25-lead-test-developer) ·
[3.5 Testing, final](role-guide.md#35-lead-test-developer) ·
[1.2 The PM reads a test](role-guide.md#12-project-manager)

How we know the app works, and how we find out when it stops. Three kinds of test, what each one is for,
and every test file by what it protects.

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Where the code is](#2-where-the-code-is) ·
[2.1 Pest files](#21-the-pest-files) · [2.2 Vitest folders](#22-the-vitest-folders) ·
[2.3 Playwright files](#23-the-playwright-files) · [3 Trace](#3-trace-the-life-of-one-test) ·
[3.1 Pest](#31-a-pest-test) · [3.2 Vitest](#32-a-component-test) · [3.3 Playwright](#33-a-browser-test) ·
[3.4 On GitHub](#34-on-github) · [4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) ·
[8 Self-check](#8-self-check)

## 1. What it does

| | Pest | Vitest | Playwright |
| --- | --- | --- | --- |
| Asks | Does the API answer and save the right thing? | Does this function or component do its job? | Can a person do it, in a real browser? |
| Runs | PHP, with a database in memory | JavaScript, with a pretend browser (jsdom) and a pretend API | Chromium, our built app, our real API |
| How many | 1,997 tests in 84 files | 2,791 tests in 189 files | 58 tests in 10 files, 3 of them the set-up |
| Good at | Access, checks, the database | The grade maths, and what the screen shows | The parts fitting together |
| Can't see | The screen | The real API | Why something broke |
| Run | `vendor/bin/pest` in `backend/` | `npm test` in `frontend/` | `npx playwright test` in `frontend/` |

- **Many small tests, few big ones.** A small one is fast and says what broke. A big one is slow, but proves that
  the parts fit.
- **A test has three steps:** prepare the data, do one thing, check the result. Most of ours can be read in that order.
- **Every one of them runs on every pull request** ([3.4](#34-on-github)).

## 2. Where the code is

| File | What it is for |
| --- | --- |
| [phpunit.xml](../../backend/phpunit.xml) | Pest's settings. The database, the emails and the cache are replaced by ones in memory |
| [Pest.php](../../backend/tests/Pest.php) | Feature tests start Laravel; Unit tests don't |
| [TestCase.php](../../backend/tests/TestCase.php) | Sets the clock to 11 November 2026 |
| [factories/](../../backend/database/factories/) | Make a row in one line ([database.md](database.md) §2) |
| [vite.config.js:43-50](../../frontend/vite.config.js#L43-L50) | Vitest's settings: which files are tests, and what runs before them |
| [src/test/setup.js](../../frontend/src/test/setup.js) | The same date for the front end |
| [src/test/browser.js](../../frontend/src/test/browser.js) | A signed-in student, and what jsdom lacks |
| [src/test/api.js](../../frontend/src/test/api.js) | `fakeApi`: the pretend server |
| [playwright.config.js](../../frontend/playwright.config.js) | Starts an API and the app for the browser tests |
| [e2e/ownApi.js](../../frontend/e2e/ownApi.js) | Their own database file and ports |
| [e2e/helpers.js](../../frontend/e2e/helpers.js), [e2e/testData.js](../../frontend/e2e/testData.js) | Steps and records the browser tests share |
| [ci.yml](../../.github/workflows/ci.yml) | Runs all of it on GitHub |

### 2.1 The Pest files

In [backend/tests/](../../backend/tests/). The number is how many tests the file has; one test with a list of inputs counts once for
each input.

**Who may do what** (the midterm's topic)

| File | Tests | Checks |
| --- | --- | --- |
| [PolicyMatrixTest](../../backend/tests/Feature/Policies/PolicyMatrixTest.php) | 319 | Every role against every kind of record: allowed, refused, or "not found" |
| [AccessTest](../../backend/tests/Feature/Api/AccessTest.php) | 14 | Account status and role, before any controller |
| [HiddenRecordsTest](../../backend/tests/Feature/Api/HiddenRecordsTest.php) | 5 | A record you can't see answers exactly as one that doesn't exist |
| [AuthTest](../../backend/tests/Feature/Api/AuthTest.php) | 52 | Register, sign in, sign out, the limits on tries |
| [EmailConfirmationTest](../../backend/tests/Feature/Api/EmailConfirmationTest.php), [PasswordResetTest](../../backend/tests/Feature/Api/PasswordResetTest.php) | 48, 47 | The code by email; a forgotten password |
| [PrivacyConsentTest](../../backend/tests/Feature/Api/PrivacyConsentTest.php) | 50 | No consent, no data; a parent's answer for a student under 18 |
| [ProfessorVerificationTest](../../backend/tests/Feature/Api/ProfessorVerificationTest.php) | 37 | The school's code for professors |
| [SameAccountTest](../../backend/tests/Feature/Api/SameAccountTest.php), [KnownBrowserTest](../../backend/tests/Feature/Api/KnownBrowserTest.php) | 13, 15 | Two accounts in one browser; sign-in limits for a browser we know |
| [CountTriesFirstTest](../../backend/tests/Feature/CountTriesFirstTest.php), [VisitorAddressTest](../../backend/tests/Feature/Api/VisitorAddressTest.php) | 5, 25 | Tries sent together can't pass a limit; the visitor's real address is the one that counts |
| [RequestLimitsTest](../../backend/tests/Feature/Api/RequestLimitsTest.php), [CheckHostingTest](../../backend/tests/Feature/CheckHostingTest.php) | 20, 10 | Too large a request; the hosted API won't start without its secret |

**The student's work** (the prelim's topic)

| File | Tests | Checks |
| --- | --- | --- |
| [EnrolmentTest](../../backend/tests/Feature/Api/EnrolmentTest.php) | 25 | Subjects: list, open, add, remove |
| [ScoresTest](../../backend/tests/Feature/Api/ScoresTest.php) | 33 | Custom tasks, scores, targets, the sandbox |
| [RulesTest](../../backend/tests/Feature/Api/RulesTest.php), [RuleSettingsTest](../../backend/tests/Feature/Api/RuleSettingsTest.php) | 28, 18 | Rules and their settings |
| [ChangeRuleTest](../../backend/tests/Feature/Api/ChangeRuleTest.php), [RuleAfterLeavingTest](../../backend/tests/Feature/Api/RuleAfterLeavingTest.php) | 18, 5 | Moving a subject to another rule; keeping a copy of a professor's rule |
| [CourseGoalTest](../../backend/tests/Feature/Api/CourseGoalTest.php) | 24 | The goal for the course |
| [ScoreQuestionsTest](../../backend/tests/Feature/Api/ScoreQuestionsTest.php) | 51 | A question about a score, with evidence |
| [UpdatesTest](../../backend/tests/Feature/Api/UpdatesTest.php) | 17 | Recent Updates |
| [JoinTest](../../backend/tests/Feature/Api/JoinTest.php), [HiddenTasksTest](../../backend/tests/Feature/Api/HiddenTasksTest.php), [LeavingClassTest](../../backend/tests/Feature/Api/LeavingClassTest.php) | 35, 22, 24 | Joining a class, what happens to your own tasks, leaving |
| [ProfileTest](../../backend/tests/Feature/Api/ProfileTest.php), [AccountTest](../../backend/tests/Feature/Api/AccountTest.php) | 39, 22 | Settings; password, sessions, export, deleting the account |

**The professor's work**

| File | Tests | Checks |
| --- | --- | --- |
| [ProfessorClassesTest](../../backend/tests/Feature/Api/ProfessorClassesTest.php), [ProfessorClassSettingsTest](../../backend/tests/Feature/Api/ProfessorClassSettingsTest.php) | 18, 13 | Classes and their settings |
| [ProfessorRosterTest](../../backend/tests/Feature/Api/ProfessorRosterTest.php), [ClassInvitationsTest](../../backend/tests/Feature/Api/ClassInvitationsTest.php) | 2, 19 | The list of students; inviting by email |
| [ProfessorScoresTest](../../backend/tests/Feature/Api/ProfessorScoresTest.php), [ClassRecordTest](../../backend/tests/Feature/Api/ClassRecordTest.php) | 30, 44 | Official scores one by one, and the class record's one save |
| [TaskNamesTest](../../backend/tests/Feature/Api/TaskNamesTest.php), [AttendanceTest](../../backend/tests/Feature/Api/AttendanceTest.php) | 19, 9 | No two tasks with one name; attendance |
| [TermGradeStatusTest](../../backend/tests/Feature/Api/TermGradeStatusTest.php), [GradeStatusTest](../../backend/tests/Feature/Api/GradeStatusTest.php) | 116, 73 | Release, finalize, reopen: for each term, and for the class |
| [PastSemesterTest](../../backend/tests/Feature/Api/PastSemesterTest.php) | 22 | What can still change after the semester |
| [TwoTabsTest](../../backend/tests/Feature/Api/TwoTabsTest.php) | 38 | The same record changed twice at the same moment |

**The parent's work**

| File | Tests | Checks |
| --- | --- | --- |
| [ParentLinksTest](../../backend/tests/Feature/Api/ParentLinksTest.php), [ParentLinkRequestTest](../../backend/tests/Feature/Api/ParentLinkRequestTest.php) | 26, 34 | Linking, from the student's side and from the parent's |
| [ParentPortalTest](../../backend/tests/Feature/Api/ParentPortalTest.php) | 10 | A parent reads official grades, and nothing more |
| [WeeklyEmailTest](../../backend/tests/Feature/Api/WeeklyEmailTest.php) | 63 | The weekly email |

**Everything else**

| File | Tests | Checks |
| --- | --- | --- |
| [ErrorFormatTest](../../backend/tests/Feature/Api/ErrorFormatTest.php), [MalformedRequestsTest](../../backend/tests/Feature/Api/MalformedRequestsTest.php) | 6, 39 | Errors are JSON without details; strange input never gives a 500 |
| [Feature/Models/](../../backend/tests/Feature/Models/) | 81 | Each model's relations and defaults, and the clean-up of old accounts |
| [Unit/](../../backend/tests/Unit/) | 79 | The rule maths (the same answers as the browser's), matching tasks, common passwords, naming a browser |
| [DatabaseSeederTest](../../backend/tests/Feature/DatabaseSeederTest.php), [LevelTemplateSeederTest](../../backend/tests/Feature/LevelTemplateSeederTest.php), [DemoRosterTest](../../backend/tests/Feature/DemoRosterTest.php), [DemoSemesterTest](../../backend/tests/Feature/DemoSemesterTest.php), [SeedIfEmptyTest](../../backend/tests/Feature/SeedIfEmptyTest.php) | 5, 4, 17, 10, 2 | The demo data |
| [CopyGradeStatusesTest](../../backend/tests/Feature/CopyGradeStatusesTest.php), [RetireAdministratorTest](../../backend/tests/Feature/RetireAdministratorTest.php) | 10, 11 | Two migrations that change data |
| [AccountCommandsTest](../../backend/tests/Feature/AccountCommandsTest.php), [CheckRulesCommandTest](../../backend/tests/Feature/CheckRulesCommandTest.php), [TestInboxTest](../../backend/tests/Feature/TestInboxTest.php) | 21, 8, 20 | Commands on the server; demo emails go to one inbox |
| [Feature/Qa/](../../backend/tests/Feature/Qa/) | 130 | The test site's tools ([qa.md](features/qa.md)) |

### 2.2 The Vitest folders

A test file sits next to what it tests: `grades.js` and `grades.test.js`.

| Folder in [frontend/src/](../../frontend/src/) | Files | Checks |
| --- | --- | --- |
| `lib/` | 36 | The maths and the rules: grades, rules, the sandbox, history, Excel files. No screen |
| `services/` | 12 | What is sent to the API, the words for each error, the shared answers |
| `hooks/`, `app/` | 4, 8 | Reading and saving; who may open which address |
| `pages/` | 30 | A whole page with a pretend API |
| `features/professor/` | 42 | The class record, importing and downloading a file, final grades |
| `features/` (the others) | 45 | Forms, dialogs and the logic of each feature |
| `components/` | 11 | The shared parts |
| `test/` | 1 | [tokens.test.js](../../frontend/src/test/tokens.test.js): the colours have enough contrast |

### 2.3 The Playwright files

| File | Tests | The story |
| --- | --- | --- |
| [setup.js](../../frontend/e2e/setup.js) | 3 | Registers two students, signs in Ysa, and keeps the sessions for the others |
| [subjects.spec.js](../../frontend/e2e/subjects.spec.js) | 6 | A subject from adding it to removing it; the sandbox; another rule |
| [account.spec.js](../../frontend/e2e/account.spec.js) | 3 | Copy a rule, edit it, delete it; Settings; download your grades |
| [auth.spec.js](../../frontend/e2e/auth.spec.js) | 4 | Register, sign out, a wrong password, coming back to the page you wanted |
| [consent.spec.js](../../frontend/e2e/consent.spec.js) | 2 | The Privacy Notice; a student under 18 |
| [newScreens.spec.js](../../frontend/e2e/newScreens.spec.js) | 4 | Joining a class, merging tasks, score changes, guardians |
| [parent.spec.js](../../frontend/e2e/parent.spec.js) | 4 | A parent links and reads |
| [professor.spec.js](../../frontend/e2e/professor.spec.js) | 24 | Classes, the class record, importing and downloading a file |
| [semesterEnd.spec.js](../../frontend/e2e/semesterEnd.spec.js) | 3 | A term from a question to final, and reopened |
| [simpleView.spec.js](../../frontend/e2e/simpleView.spec.js) | 1 | A subject, a score and a goal in Simple view |
| [updates.spec.js](../../frontend/e2e/updates.spec.js) | 4 | The bell, and the menu beside the name |

## 3. Trace: the life of one test

```mermaid
flowchart TD
    A["A change in the code"] --> V["Vitest: one function or component<br/>pretend browser, pretend API"]
    A --> P["Pest: one request<br/>real API code, SQLite in memory"]
    A --> E["Playwright: one story<br/>real browser, real API, SQLite file"]
    V --> G["Pull request: three jobs on GitHub"]
    P --> G
    E --> G
    G -- "one fails" --> R["Red: fix it before it is merged"]
    G -- "all pass" --> M["Merged to main, and deployed"]
```

### 3.1 A Pest test

Explained line by line in [1.5.2](role-guide.md#152-walkthrough-1-a-pest-test). Around it:

1. Pest reads [phpunit.xml:20-38](../../backend/phpunit.xml#L20-L38). From here on `DB_CONNECTION` is `sqlite` and the emails go nowhere.
2. `TestCase` starts Laravel and sets the date ([TestCase.php:16-21](../../backend/tests/TestCase.php#L16-L21)).
3. `RefreshDatabase` builds the tables once, and puts each test in a transaction that is undone at the end. So no test
   sees another's rows.
4. Factories make the rows, `actingAs` signs in, `putJson` sends the request through the routes, the middleware, the
   controller and the database.
5. The test checks the status code, the JSON, and then the row.

### 3.2 A component test

Explained in [1.5.3](role-guide.md#153-walkthrough-2-two-vitest-tests). Around it:

1. `// @vitest-environment jsdom` on its first line asks for a pretend browser. Without it the test runs in plain Node, which is faster
   ([vite.config.js:44-46](../../frontend/vite.config.js#L44-L46)).
2. `setupBrowserTests()` starts the pretend API and signs in a student ([browser.js:16-38](../../frontend/src/test/browser.js#L16-L38)).
3. `fakeApi` takes the place of the part of Axios that sends requests. A route the test didn't list answers 404
   ([api.js:1-20](../../frontend/src/test/api.js#L1-L20)).
4. The test draws the component, finds things as a user does (by label or by the text on a button), and clicks.
5. It checks what the screen says, and what was sent (`server.calls`).

### 3.3 A browser test

Explained in [1.5.4](role-guide.md#154-walkthrough-3-a-browser-test). Around it:

1. Playwright starts two programs ([playwright.config.js:43-56](../../frontend/playwright.config.js#L43-L56)): the API on port 8099 with a new database, and our
   built app on port 5199.
2. `setup.js` runs first and saves three sessions, so the tests don't sign in each time
   ([playwright.config.js:34-42](../../frontend/playwright.config.js#L34-L42)).
3. The tests run one after the other, because the API limits how often one account may ask
   ([playwright.config.js:18-21](../../frontend/playwright.config.js#L18-L21)).
4. A failed test leaves a trace: every step with a picture, and the requests
   ([playwright.config.js:32](../../frontend/playwright.config.js#L32)).

### 3.4 On GitHub

[ci.yml](../../.github/workflows/ci.yml) has three jobs. They start together, on every pull request and on every push to `main`:

| Job | Steps, in order |
| --- | --- |
| Front end ([ci.yml:25-66](../../.github/workflows/ci.yml#L25-L66)) | Known security problems in packages, lint, formatting, build, the size of the download, Vitest |
| Back end ([ci.yml:68-105](../../.github/workflows/ci.yml#L68-L105)) | Known security problems in packages, formatting (Pint), Pest |
| End to end ([ci.yml:111-161](../../.github/workflows/ci.yml#L111-L161)) | Playwright. If it fails, its report is kept for 7 days |

The cheap checks come first, so a mistake shows early. Render deploys the API only from a commit whose checks passed.

## 4. Decisions and why

- **SQLite for the tests.** It needs no set-up, is made again in a moment, and no test can touch real data. What it
  can't show is in the last question of [database.md](database.md#5-likely-questions).
- **One fixed date.** A subject belongs to a semester, and a past semester is closed. With the real date, tests would
  fail in January for no good reason.
- **A pretend API in the component tests.** The test decides what the API answers, so it can also try "no internet", an error, or an
  answer that never comes.
- **Few browser tests.** They are slow, so each tells a whole story. The details are checked below them.
- **The browser tests have their own database and ports.** They once used the developer's own; now they can't
  ([ownApi.js:1-3](../../frontend/e2e/ownApi.js#L1-L3)).
- **The rule maths is tested twice with the same numbers,** in PHP and in JavaScript, because both sides check a rule's weights.
  The grade itself is worked out only in the browser.
- **Access is tested as a table.** [PolicyMatrixTest](../../backend/tests/Feature/Policies/PolicyMatrixTest.php) has one row for each action, record and person, with
  the answer the spec gives. A new kind of record gets its rows there.

## 5. Likely questions

<details>
<summary><b>"Why three tools? Isn't one enough?"</b></summary>

- Each sees something the others can't: the database, the screen, and both together
- Example: after Add subject, the list has to be read again. We took that line out to see. Pest and Vitest passed,
  Playwright failed
- And the other way around: when a browser test fails, it doesn't say which part is wrong
</details>

<details>
<summary><b>"How do you know a test really tests something?"</b></summary>

- Break the code on purpose, and see it fail. Each role's "Change this line" has examples, with the real numbers
- For a bug we write the test first. It fails, we fix the code, it passes
</details>

<details>
<summary><b>"A test fails only on GitHub. What do you look at?"</b></summary>

- Which job and which step, in the pull request's checks
- For a browser test: download the report. It has each step, with a picture
- What is different there: a slower computer, a new database, PHP 8.6
- Not: run it again until it passes. A test that sometimes fails is a problem by itself
</details>

<details>
<summary><b>"What is a mock? Where do you use one?"</b></summary>

- A stand-in for something real that would be slow or unpredictable
- `fakeApi` is ours. jsdom can't scroll or play a sound, so those are stand-ins too
- We don't replace our own code. The component, its hook and its service are the real ones
</details>

<details>
<summary><b>"What isn't tested?"</b></summary>

- Other browsers than Chromium. Copy and paste in Safari is still to be tried by hand (T-JM-99)
- How it looks. No test compares pictures
- A screen reader, by a program. Tests look for labels and headings, which is a part of it
- Many people at the same moment. We measured how fast the first visit is ([LOAD_PERFORMANCE.md](../LOAD_PERFORMANCE.md)),
  not a hundred of them together
</details>

<details>
<summary><b>"How much of the code is covered?"</b></summary>

- We don't measure a percentage. 100% would only say that each line ran, not that its result was checked
- What we can show: every endpoint for each role, every model, and the grade maths with numbers worked out by hand
</details>

<details>
<summary><b>"What is the difference between a test and QA?"</b></summary>

- A test checks that the code does what we wrote down
- QA is a person who uses the app and says what is confusing. They work on a site of their own ([qa.md](features/qa.md))
</details>

## 6. Security and QA notes

- **No test writes to a real database.** Three things keep it that way: [phpunit.xml:26-28](../../backend/phpunit.xml#L26-L28),
  [ownApi.js:16-24](../../frontend/e2e/ownApi.js#L16-L24), and CI, which has no password to any of ours.
  **Never take the `DB_` lines out of `phpunit.xml`:** `RefreshDatabase` would empty the database in your `.env`.
- **No test sends an email.** `MAIL_MAILER` is `array`, and the email service's key is empty.
- **Known gap:** no component test notices when the list isn't read again after Add subject. Only the browser test does.
- **Missing papers:** the written Test Plan (T-JM-103).

## 7. AI provenance

| Path | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `backend/tests/` | 137 | all | Jun Mari Manla, 2026-11-28 |
| `frontend/src/test/` | 33 | all | Jun Mari Manla, 2026-11-28 |
| `frontend/e2e/` | 57 | all | Jun Mari Manla, 2026-11-30 |

Written with Claude Code together with the features they test. Method and limits: [ai-log.md](ai-log.md).

## 8. Self-check

- [ ] Say what each of the three tools can see that the others can't.
- [ ] Read one Pest test aloud: prepare, do, check.
- [ ] Say why the tests' date is fixed.
- [ ] Say what stops a test from emptying our own database.
- [ ] Explain what `fakeApi` takes the place of.
- [ ] Name the three jobs on GitHub, and what each runs.
- [ ] Break one line on purpose, and say which test will fail before you run it.
- [ ] Name two things we don't test.

[↑ Back to the top](#testing-pest-vitest-and-playwright) · [Role guide: 1.5](role-guide.md#15-lead-test-developer)
