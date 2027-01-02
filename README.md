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
| `npx playwright test` | The end-to-end tests: the built app in Chromium against an API and a fresh SQLite database of their own, so your database is never touched |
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
* **Dashboard:** semester overview, Recent Updates from your classes, an all-subjects grade history chart and the enrolled subjects table.
* **My Subjects:** every subject with a semester picker with your past semesters, status filters and search; **Add subject** (your own subject) or **Join with a class code** (a professor's class). If you already track that class yourself, joining merges your matching tasks into the professor's, and you choose what happens to the rest.
* **Subject Detail:** term tabs, gauges, Current Term Records (tasks by criterion, scores saved as you leave the box), the grade history, and the history of changes to your official scores. You can ask your professor about a score, with a photo or PDF. Once the professor releases a term's grades, it shows that term's official grade and what to check before it's final, and the final grade so far.
* **Target Grade Sandbox:** set a target and expected scores, then see the exact score you need on each remaining task. Save a goal for the whole course, and each term's target can follow it as grades become final. Sandbox values are drafts and never change your real scores.
* **Grade Rules:** rules shown as bar, pie or table thumbnails; the drag-and-type pill editor, the formula, duplicate and delete.
* **Settings:** profile and photo, password, signed-in sessions, notifications, **Display** (Easier reading and Simple view), parents and guardians (link codes, guardian details, Allow or Decline a parent's request), download your data, or only your scores and grades for a spreadsheet, and delete your account.
* **Simple view:** bigger text and simpler student screens for younger students or anyone who wants less on the screen, chosen in Settings or when registering. It has one next step on Home, plain words for grades, and My Goal in three steps. The grades are the same.

**Everywhere**
* A **Help** page for each role, with topics and a search.
* A **bell** for students with what's new in their classes, and a menu beside your name with Settings, Help and Log out.
* A collapsible sidebar, phone and tablet layouts with 44px touch targets, keyboard support, empty states that say what to do next, "Starting the server…" while the free host wakes up, and an error screen and a "Not found" page.

### Built: professors and parents
Each role signs in to its own landing page and sidebar.
* **Professor workspace:** classes with join codes, a roster with each student's missing tasks, the class record (one sheet per term and a Summary sheet, with scores and attendance, spreadsheet shortcuts and paste from Excel or Google Sheets), Excel and Google Sheets files (make a rule from a class record file, import its tasks, scores and attendance, and download the class record with its grades as formulas), official score changes with their history, each term's grades, released for review and then finalized, students' questions about a score, grading periods and course outcomes, and their own grade rules. Professors can use it as soon as they register ([`spec/roles/professor.md`](spec/roles/professor.md)).
* **Parent portal:** link a student with a code or with guardian details once the student agrees, then a read-only view of their official subjects and grades ([`spec/roles/parent.md`](spec/roles/parent.md)).

**Public**
* **What's new** (`/changelog`): every version of the app, in words for users, linked from the page footer and the login page.

---

## 📝 Changelog

### [1.8.0] – 2027-01-02
**Summary:** A professor can start from the class record they already keep in Excel or Google Sheets,
and take CompUGrade's out as one; a student can download their grades for a spreadsheet.

#### Added
- Make a rule from a file: a professor's class record (`.xlsx`) becomes a grading rule, read from its
  headings and formulas, with a check of whether both give the same grades. Nothing is saved before
  the professor saves it (#422)
- Import a file into the class record: its tasks and scores, in any layout with students in rows and
  scores in columns. Everything that differs from the class is asked one at a time, with the grade
  each answer gives, and nothing changes before Save (#424)
- Show where things are: for a file CompUGrade can't read by itself, the professor points at the
  names, the scores and the grade (#423)
- When a file's tasks don't fit the class's rule, a rule can be made from the file on the way, and the
  import goes on (#425)
- Attendance comes in with the same file, for a class that takes it (#427)
- Download the class record as an Excel file whose grades are formulas, so changing a score there
  changes the grade. It can be imported again (#426)
- A student downloads all their scores and grades as a CSV file for Excel or Google Sheets, in
  Settings (#420)

Files are read and made in the browser: they are never uploaded.

#### Fixed
- A grade of exactly a half always rounds up. About one student in 300 got one point less under a rule
  that rounds (#419)
- Saving many scores for a large class is much faster. On the test site such a save could fail after
  30 seconds (#421)

Earlier versions (1.7.0 what's new and a goal for the course, 1.6.0 each term final on its own, 1.5.0 a new look and Simple view, 1.4.0 the end of a semester, 1.3.0 merged tasks and no administrator, 1.2.0 the class record, 1.1.0 role workspaces, 1.0.0 going live, 0.1.x clean-up, 0.0.x the first build) are in [`CHANGELOG.md`](CHANGELOG.md). The app shows the same list for users at [`/changelog`](https://grade-compute.vercel.app/changelog).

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
    │                      # parent/, settings/, plus Help, Changelog, Privacy,
    │                      # Consent, StopEmails and NotFound
    ├── features/          # auth, subjects, term-records, grade-rules, sandbox, history,
    │                      # settings, simple-view, help, professor, class-file,
    │                      # parent, updates, privacy, changelog, qa
    ├── components/        # ui/ (shadcn), layout/, history-chart/, shared parts
    ├── hooks/             # useApiData, useApiAction, useSession, useSidebarState, ...
    ├── lib/               # Grade computation and other plain logic (no React)
    ├── services/          # Calls to the API (one Axios instance in api.js)
    └── index.css          # The only stylesheet
backend/                   # The Laravel API (run php, composer and artisan here)
├── app/                   # Controllers, requests, resources, models, policies, Support/, Mail/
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
| `/reset-password` | Set a new password, from the link in an email |
| `/changelog` | What's new |
| `/privacy` | The Privacy Notice |
| `/link` | A parent opens a student's link or QR code |
| `/consent` | A parent answers the consent email for a student under 18 |
| `/stop-emails` | A parent stops the weekly emails, from the link in one |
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

The first seven addresses are open to everyone. Every other route needs a signed-in account of its role: someone not signed in is sent to the sign-in page, and another role to its own landing page. An unknown address shows the "Not found" page.

---

## 💾 Data
Every account and record is stored by the API in its database, and the React app reads and writes it through `frontend/src/services/`. Grades are still computed in the browser, by the plain functions in `frontend/src/lib/`. The endpoints are listed in [`spec/api.md`](spec/api.md) and the tables in [`spec/data-model.md`](spec/data-model.md) §5.

The browser keeps only display choices: the sidebar's minimised state and the rule-card thumbnail (`localStorage`), a copy of the Display preference so the first screen draws with it, and the API's answers from the last 30 seconds for the open tab (`sessionStorage`).
