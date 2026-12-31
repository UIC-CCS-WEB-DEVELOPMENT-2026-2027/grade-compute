# CompUGrade
**Academic Grade Tracking and Prediction Platform**

🚀 **[Live app: grade-compute.vercel.app](https://grade-compute.vercel.app/)**

> **AI Disclosure:** The codebase for this project, as well as this README documentation, were developed with the assistance of Artificial Intelligence tools. AI was utilized for system architecture planning, UI/UX prompt generation, hierarchical logic formulation, and React component generation.

---

## 📖 Overview
CompUGrade addresses a critical gap in student life: **grade transparency**. Even when professors share their syllabus and grading formulas, students often struggle to accurately compute their real-time academic standing, leading to anxiety and reactive studying.

CompUGrade replaces manual computation and static Learning Management Systems (LMS) with an automated hierarchical grading engine. It lets students self-report scores, track their exact current standing, see how their grade has moved over time, and use a predictive **Target Grade Sandbox** to find out precisely what they need on future tasks to reach their goal.

What the app does is specified in [`SPEC.md`](SPEC.md) and [`spec/`](spec/); the rules for people and AI tools working on it are in [`AGENTS.md`](AGENTS.md); the tasks are on [`docs/BOARD.md`](https://github.com/UIC-CCS-WEB-DEVELOPMENT-2026-2027/grade-compute/blob/board/docs/BOARD.md), on its own `board` branch.

### The Team
*   Manla, Jun Mari
*   Caballero, Kit Jasper
*   Dumangas, Lian
*   Lerasan, Reyian
*   Liu, Marco

---

## 🚀 Getting Started

The repository has two apps:

| Folder | What it is | Runs on |
|---|---|---|
| `frontend/` | The React app (Vite) | `http://localhost:5173` |
| `backend/` | The Laravel API, which stores every account and record | `http://127.0.0.1:8000` |

**Requirements:** Node.js 20.19+ or 22.12+ (required by Vite 8); PHP 8.3+, Composer 2 and MySQL 8 (Laragon on Windows).

1. **The API**, once: set it up as [`docs/DEVELOPER_GUIDE.md`](docs/DEVELOPER_GUIDE.md) §2 describes (`composer install`, `.env`, the `webdev2` database), then in `backend/`:
   ```bash
   php artisan migrate:fresh --seed   # the tables and the demo data (erases local data)
   php artisan serve
   ```
2. **The React app**, in a second terminal, in `frontend/`:
   ```bash
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173`. Vite forwards `/api` and `/sanctum` to the API, so the browser only talks to one address.

Start Laragon's MySQL first; the API can't run without it.

### Scripts

In `frontend/`:

| Script | What it does |
|---|---|
| `npm run dev` | Starts the development server with hot reload |
| `npm run build` | Builds the production site into `frontend/dist/` |
| `npm run preview` | Serves the built `frontend/dist/` folder locally |
| `npm run lint` | Checks the code with ESLint (including React Hooks rules) |
| `npm run format` / `npm run format:check` | Formats the code with Prettier, or checks that it is formatted |
| `npm test` | Runs the unit and component tests (Vitest) |
| `npm run test:related -- <files>` | Runs only the tests that import the given files. A quick check while working; it doesn't replace `npm test` before a commit |
| `npx playwright test` | The end-to-end tests: the built app in Chromium against the API, which it starts or reuses |
| `npm run screenshots [folder]` | Screenshots of every screen at 375, 768, 1024 and 1440px wide, signed in through the running API (default folder `docs/screenshots/`, which git ignores) |

In `backend/`:

| Command | What it does |
|---|---|
| `php artisan serve` | Starts the API |
| `php artisan migrate:fresh --seed` | Rebuilds the local database with the demo data |
| `vendor/bin/pest` | Runs the API's tests (on an in-memory SQLite database) |
| `vendor/bin/pint` / `vendor/bin/pint --test` | Formats the PHP code, or checks that it is formatted |

Before every commit, `npm run lint`, `npm run format:check`, `npm run build` and `npm test` must pass in `frontend/`. A change in `backend/` also needs `vendor/bin/pint --test` and `vendor/bin/pest` to pass, run in `backend/`.

### Demo accounts
The seed data (`php artisan migrate:fresh --seed`) makes these accounts, all with the password `password123`:

| Role | Email | What they can do today |
|---|---|---|
| Student | `ysa@student.edu` | Everything below |
| Professor | `maria@faculty.edu` | Their classes and join codes, each class's students, the class record (scores and attendance on one sheet per term), class settings and their own rules. Teaches IT101 BSIT-2A, with Ysa enrolled |
| Parent | `parent@compugrade.edu` | Their linked students' official subjects and grades, read only. Linked to Ysa |

`php artisan app:demo-roster` adds a demo class to Maria's account: CS301 BSCS-3A with 40 made-up students and Prelim scores, to try the class record with a full class (production and the test site run it on every start).

You can also register a new account from the sign-in page. Each student only sees their own subjects and scores.

---

## ✨ Features

### Built: the student experience
**Grading engine**
* **Flexible grade computation rules:** grades are calculated from nested criteria (for example 70% Classwork / 30% Exams, with Classwork split into 70% Assessment Tasks and 30% Teaching Learning Activities). Weights only count criteria that already have scores, so missing work doesn't drag the grade to zero. Rules belong to the person who makes them; templates can be duplicated.
* **3-state grading:** *Empty* tasks aren't counted, *Self-reported* scores give an instant expected grade, and *Official* scores from the professor always override them.
* **Term and final grades:** Prelim, Midterm and Finals by default (a professor can set one period or Term 1–3 for a class), with the final grade computed from the terms.
* **Rule settings and templates:** a rule can convert grades (linear or a table), round them, and set a passing grade, a grade scale and descriptors. Read-only templates for college and for DepEd's subject groups can be duplicated.

**Student pages**
* **Dashboard:** semester overview, an all-subjects grade history chart and the enrolled subjects table.
* **My Subjects:** every subject with a semester picker with your past semesters, status filters and search; **Add subject** (your own subject) or **Join with a class code** (a professor's class). If you already track that class yourself, joining merges your matching tasks into the professor's, and you choose what happens to the rest.
* **Subject Detail:** term tabs, gauges, Current Term Records (tasks by criterion, scores saved as you leave the box), the grade history, and the history of changes to your official scores. You can ask your professor about a score, with a photo or PDF. Once the professor releases a term's grades, it shows that term's official grade and what to check before it's final, and the final grade so far.
* **Target Grade Sandbox:** set a target and expected scores, then see the exact score you need on each remaining task. Sandbox values are drafts and never change your real scores.
* **Grade Rules:** rules shown as bar, pie or table thumbnails; the drag-and-type pill editor, the formula, duplicate and delete.
* **Settings:** profile and photo, password, signed-in sessions, notifications, **Display** (Easier reading and Simple view), parents and guardians (link codes, guardian details, Allow or Decline a parent's request), download your data, and delete your account.
* **Simple view:** bigger text and simpler student screens for younger students or anyone who wants less on the screen, chosen in Settings or when registering. It has one next step on Home, plain words for grades, and My Goal in three steps. The grades are the same.

**Everywhere**
* A **Help** page for each role, with topics and a search.
* A collapsible sidebar, phone and tablet layouts with 44px touch targets, keyboard support, empty states that say what to do next, "Starting the server…" while the free host wakes up, and an error screen and a "Not found" page.

### Built: professors and parents
Each role signs in to its own landing page and sidebar.
* **Professor workspace:** classes with join codes, a roster with each student's missing tasks, the class record (one sheet per term and a Summary sheet, with scores and attendance, spreadsheet shortcuts and paste from Excel or Google Sheets), official score changes with their history, each term's grades, released for review and then finalized, students' questions about a score, grading periods and course outcomes, and their own grade rules. Professors can use it as soon as they register ([`spec/roles/professor.md`](spec/roles/professor.md)).
* **Parent portal:** link a student with a code or with guardian details once the student agrees, then a read-only view of their official subjects and grades ([`spec/roles/parent.md`](spec/roles/parent.md)).

**Public**
* **What's new** (`/changelog`): every version of the app, in words for users, linked from the page footer and the login page.

---

## 📝 Changelog

### [1.6.0] – 2026-12-31
**Summary:** Each grading term is released and finalized on its own, emails can be confirmed and
passwords reset, and everyone agrees to a Privacy Notice.

#### Added
- Each grading term is released for review, finalized and reopened on its own, in any order. The
  final grade is the average of the terms, is final once every term is, and shows as "Final grade so
  far" until every term is released; parents see each term's status
- A Privacy Notice that everyone agrees to; a parent or guardian agrees for a student under 18
- Confirm your email with a 6-digit code, which can be skipped; joining classes, inviting, new
  classes and parent links wait for it
- Reset a forgotten password through a link sent by email
- Students and parents see a professor's email and "Not verified" until the professor types the
  school's code
- Students accept an invitation to a class, and can leave a class without losing their records; a
  professor sees former students and can allow them to rejoin
- A student gives a parent a link as a QR code, a link or a code, and a parent's request shows above
  the subjects
- A parent can get one email a week about new official scores, if the student agrees, and can stop
  it from the email
- Parents see "Grade so far" until every term's grades are released, and new scores on each student's card
- The Dashboard shows one next step
- The sandbox plans a final grade for the whole course
- A student moves their own subject to another grading rule and chooses where its tasks count
- A task can be added with its score, and "Save and add another" keeps the form open
- A preview of Standard and Simple when a student creates an account
- Class record: one bar that can be hidden, fill by dragging, Cut, Find a student, and column widths

#### Changed
- A released term counts official scores only, its sandbox closes, and the grade review is about
  that term; a finalized term can't be changed, and its class record sheet is read-only
- A term a class doesn't show doesn't count in the final grade, with a warning before the change and
  before release
- A class's task names can't repeat within a term
- A first subject asks for its grading rule
- Subject Detail, the sandbox and the grade history open on the last term with a score
- The class record draws only what's in view, so a large class stays fast, and has a plainer look
- A parent is linked with a link code or guardian details; a declined request can only be followed
  by a link code

#### Removed
- Settings' notification switches that did nothing
- Linking a parent by the student's name and student number

#### Fixed
- Official scores always fit their task's maximum, and a lowered maximum is checked against official
  scores only; a student's own score above it is kept and doesn't count
- Grading rules are checked before they are saved, and a rule that can't be read says what to do
- A score typed just before the sandbox opens, or while a subject loads, is saved and counted
- A score typed in the class record is kept when another cell is pressed, the record stays open when
  a right-clicked column is gone, the chosen cell shows its border, and Alt+Down opens a heading's
  menu
- Passwords that start or end with a space work, and a malformed email gets a normal message
- The account export matches what the screens show
- The product name is spelled CompUGrade

#### Security
- Signing in, passwords, sessions, links and requests are safer, and private information stays more
  private

Earlier versions (1.5.0 a new look and Simple view, 1.4.0 the end of a semester, 1.3.0 merged tasks and no administrator, 1.2.0 the class record, 1.1.0 role workspaces, 1.0.0 going live, 0.1.x clean-up, 0.0.x the first build) are in [`CHANGELOG.md`](CHANGELOG.md). The app shows the same list for users at [`/changelog`](https://grade-compute.vercel.app/changelog).

---

## 🛠 Tech Stack
* **Front end:** React 19 with Vite, JavaScript; React Router; Recharts; Axios
* **UI:** shadcn/ui on Base UI (`frontend/src/components/ui/`), lucide icons, Tailwind CSS v4; fonts Khand (headings) and General Sans (body)
* **Design system:** design tokens, text roles and control sizes in `frontend/src/index.css`, the only stylesheet, used through Tailwind utilities
* **Back end:** Laravel 13 (PHP 8.3+) with Sanctum's cookie sign-in; MySQL 8 locally, TiDB Cloud when hosted
* **Tests:** Vitest with React Testing Library, Playwright Test (end to end), Pest (API)
* **Hosting:** the React app on Vercel (`frontend/vercel.json`), the API on Render in Docker (`render.yaml`, `backend/Dockerfile`). A QA test site runs alongside, set up the same way (`render.qa.yaml`, `qa-site/`, [`docs/qa/`](docs/qa/))

---

## 📂 Project Structure
Each feature has its own folder, so team members working on different features rarely touch the same files. The full layout and its rules are in [`AGENTS.md`](AGENTS.md) §5.

```text
frontend/                  # The React app (run npm commands here)
├── e2e/                   # End-to-end tests (Playwright Test)
├── scripts/               # Screenshots and the bundle-size check
└── src/
    ├── app/               # App.jsx (routes), main.jsx, the route guards, roles.js
    ├── pages/             # One page per route: auth/, student/, professor/,
    │                      # parent/, settings/, plus Help, Changelog and NotFound
    ├── features/          # auth, subjects, term-records, grade-rules, sandbox, history,
    │                      # settings, simple-view, help, professor, parent,
    │                      # changelog, qa
    ├── components/        # ui/ (shadcn), layout/, history-chart/, shared parts
    ├── hooks/             # useApiData, useApiAction, useSession, useSidebarState, ...
    ├── lib/               # Grade computation and other plain logic (no React)
    ├── services/          # Calls to the API (one Axios instance in api.js)
    └── index.css          # The only stylesheet
backend/                   # The Laravel API (run php, composer and artisan here)
├── app/                   # Controllers, requests, resources, models, policies, Support/
├── database/              # Migrations, factories, seeders
├── routes/                # api.php (the API), console.php (Artisan commands)
└── tests/                 # Pest: Feature/ and Unit/
SPEC.md, spec/             # What the app does
docs/                      # Guides, reviews and QA (the task board is on the `board` branch)
```

### Routes
| URL | Page |
|---|---|
| `/` | Sign in / Register |
| `/changelog` | What's new (open to everyone) |
| `/student/dashboard` | Dashboard |
| `/student/subject` | My Subjects |
| `/student/subject/:subjectId` | Subject Detail (`?term=prelim\|midterm\|finals`) |
| `/student/subject/:subjectId/sandbox` | Target Grade Sandbox |
| `/student/goal` | My Goal, in Simple view (Standard opens My Subjects) |
| `/student/rules` | Grade Rules |
| `/student/rules/new`, `/student/rules/:ruleId` | Create / view / edit a rule |
| `/settings` | Account Settings (every role) |
| `/help` | Help (every role) |
| `/professor/classes`, `/professor/classes/:classId` | A professor's classes and one class |
| `/professor/rules`, `/professor/rules/new`, `/professor/rules/:ruleId` | A professor's grade rules |
| `/parent`, `/parent/students/:studentId` | A parent's linked students and one student |

Every route except `/` and `/changelog` needs a signed-in account of its role: someone not signed in is sent to the sign-in page, and another role to its own landing page. An unknown address shows the "Not found" page.

---

## 💾 Data
Every account and record is stored by the API in its database, and the React app reads and writes it through `frontend/src/services/`. Grades are still computed in the browser, by the plain functions in `frontend/src/lib/`. The endpoints are listed in [`spec/api.md`](spec/api.md) and the tables in [`spec/data-model.md`](spec/data-model.md) §5.

The browser keeps only display choices: the sidebar's minimised state and the rule-card thumbnail (`localStorage`), a copy of the Display preference so the first screen draws with it, and the API's answers from the last 30 seconds for the open tab (`sessionStorage`).
