# The Code Defense Guide by role, and the documents to bring up to date

Plan, first written 2026-12-31, updated 2027-01-02 against `main` at `850689d8` (PR #429). The role
guide is written: [role-guide.md](../defense/role-guide.md). **The owner approved the whole plan on
2027-01-02,** without waiting for the database backup. The tasks are on the board. A spec change still
needs its own two approvals (`AGENTS.md` §2).

## 1. Where things stand

- **The code moved a lot.** 226 commits and PRs #383 to #429 since the role guide was written: parents'
  weekly emails, the Privacy Notice and consent, grades finalized per term, Recent Updates and the bell,
  the class record's own grid, and class record files going in and out. Every branch is merged, so
  nothing holds up the refresh any more.
- **The spec, the changelog, the behaviour checklist and the QA tasks kept up.** The defense guide, the
  team guides and the older reviews did not.

The four biggest problems:

1. **The defense chapters teach code that is gone.** All 14 were last checked on 2026-12-03. One
   describes the removed administrator role. The link checker finds 43 problems in them.
2. **The demo class is closed to the demo student.** IT101 ended with the first semester on 31 December,
   so Ysa can't enter a score in it at any audit (section 4, D1).
3. **The role guide itself was 226 commits old.** Its nine fixes are made (section 4, A1).
4. **Ten course tasks had no board task.** They have one now (section 3).

## 2. What the guide is

- **One document, in three parts: Prelim, Midterm and Final** (owner, 2026-12-31). Each part holds what
  that term's codebase defense needs, with a section for PM, BE, FE and T, folded questions, a demo
  script and what is still missing.
- **One person per role, no names** (owner, 2026-12-31). Support studies the section of the Lead they
  help.
- The feature chapters stay the place for a feature in full. The role guide links to them.
- Two other shapes were considered: a page per role (a term's content would be spread over five files)
  and the whole guide by role (each trace would be cut up or copied three times).
- Not in this work: the GitHub Projects board, which comes later with the owner.

## 3. Where the 40 course tasks stand

"Built" means the work exists. It says nothing about the signature, which every task still needs.
T-JM-100 to T-JM-111 were drafted in December. Ten of them are on the board since 2027-01-02.

### PM

| # | Week | Status | Proof, or what is missing |
| --- | --- | --- | --- |
| 1 Repository and Kanban | 1 | Built | The class organisation's repository and Projects board. To check: the Peer Review column |
| 2 Charter and reviewers | 1 | On paper | Page 1, signatures, 1–2 reviewers |
| 3 Personas and journeys | 3 | Not started | T-JM-104. `docs/qa/TASKS.md` already has step-by-step scripts to build on |
| 4 Weekly board, Prelim signatures | 1–5 | On paper | The role guide's weekly checklist |
| 5 Midterm tickets | 7–9 | Partly | The work is on `docs/BOARD.md`; it needs cards |
| 6 Usability session | 10 | Not started | T-JM-106 |
| 7 AT2 report | 11 | Not started | T-JM-107 |
| 8 Reviews and CI | 14 | Partly | The ruleset requires a pull request and three CI jobs, but no review. 1 of 322 merged pull requests has one |
| 9 UAT and showcase | 15–16 | Not started | T-JM-109, T-JM-111 |
| 10 README, AI log, deck | 16–17 | Partly | T-JM-108, T-JM-110. The README and the AI log are behind (section 4) |

### BE

| # | Week | Status | Proof, or what is missing |
| --- | --- | --- | --- |
| 1 Data model and ERD | 1 | Built | `spec/data-model.md`. The ER diagram in `architecture.md` needs the new tables |
| 2 MySQL and Laravel | 1–2 | Built | `backend/`; `php artisan db:show` |
| 3 Migrations, seeders, factories | 2 | Built | 54 migrations, 18 factories; `php artisan migrate:fresh --seed` |
| 4 Eloquent | 3 | Built | One-to-many and many-to-many, scopes, `with()`, `preventLazyLoading` |
| 5 CRUD endpoints | 4 | Built | 109 routes, Form Requests; `spec/api.md` §4 for status codes |
| 6 Related entities, Resources | 4 | Built | `backend/app/Http/Resources/` |
| 7 API docs and contract tests | 4 | Partly | `spec/api.md` is the documentation. No Postman or Bruno collection: T-JM-100 |
| 8 CORS and integration | 5 | Built | See "To explain" |
| 9 Sanctum, RBAC, OWASP | 7–8 | Built | 13 policies, named rate limits, `$fillable` on 26 of 27 models (the other allows none) |
| 10 Pagination, indexes, cache, cloud | 10, 15–16 | Partly | Indexes and hosting are done. No `Cache::remember`: T-JM-101. No pagination: section 7 |

### FE

| # | Week | Status | Proof, or what is missing |
| --- | --- | --- | --- |
| 1 Folder structure | 1 | Built | `AGENTS.md` §5 |
| 2 Router, menus, layouts | 2 | Built | `App.jsx`; the sidebar for each role |
| 3 Responsive | 3 | Built | `npm run screenshots` at 375, 768, 1024 and 1440 |
| 4 Axios client | 5 | Built | `services/api.js` |
| 5 Live data, no mock JSON | 5 | Built | `useApiData`; seed JSON is left only in `src/test/` |
| 6 Forms to the API | 5 | Built | `useApiAction` |
| 7 Auth state, protected routes | 7 | Built | `useSession`, `RequireRole`; see "To explain" |
| 8 WCAG 2.2 AA | 9 | Partly | The 2026-11-28 audit's main fixes are merged. Open: page titles (T-JM-22) and touch targets (T-JM-82). Newer screens were never audited |
| 9 Pagination, usability fixes | 10–11 | Partly | Search and filters exist; the rest waits for section 7 and T-JM-106 |
| 10 Vercel, polish, UAT | 15–16 | Partly | Live with HTTPS; UAT is T-JM-109 |

### T

| # | Week | Status | Proof, or what is missing |
| --- | --- | --- | --- |
| 1 Tools and Test Plan | 4 | Partly | Pest and Playwright work. Missing: T-JM-100 (collection), T-JM-103 (plan) |
| 2 CRUD checks, defects as Issues | 5 | Partly | The tests cover the flows. 34 Issues are open and none has changed since 2026-11-12: bugs went to the board |
| 3 Access tests, 401 and 403 | 7 | Built | `AccessTest.php`, `PolicyMatrixTest.php`; see "To explain" |
| 4 OWASP Top 10 | 8 | Built | `docs/RED_TEAM_REVIEW.md`. Imports, consent and the emails came after it |
| 5 WCAG audit | 9 | Partly | As FE 8: a new audit of today's screens |
| 6 Usability numbers | 10–11 | Not started | T-JM-106 |
| 7 Pest tests | 13 | Built | 1,985 pass in CI |
| 8 Playwright tests | 13 | Built | 58 pass in CI |
| 9 CI on pull requests | 14 | Built | `.github/workflows/ci.yml` and the ruleset |
| 10 Smoke test, UAT, regression | 15–16 | Not started | T-JM-109 |

Vitest has 2,791 tests in 189 files. All three totals are from the CI run on `7afd1a3c`, 2027-01-02.

### To explain, not to fix

- **CORS (BE 8):** `config/cors.php` allows no other site. The app and the API share one address
  (Vite's proxy, Vercel's rewrite), so the browser never needs the permission.
- **Factories (BE 3):** the tests use them; the seeders don't, because Faker is installed only for
  development and the seeders also run on the hosted API.
- **Auth Context (FE 7):** the signed-in user is a small store read with `useSyncExternalStore`, not
  a React Context. It does the same job.
- **No Admin (T 3):** the instructor suggested removing the role (`remove-admin-role.md`). The access
  tests use guest, student, professor and parent.

## 4. What is outdated

**Wrong** means a reader would say or do something false. **Incomplete** means true, but newer work is
missing. **Old** means a record of its day that doesn't say so. The last column is the task in section 5.

### A. The Code Defense Guide, `docs/defense/`

"Behind" counts the commits to the code a chapter covers since it was last checked.

| # | File | Behind | State | What to do | Task |
| --- | --- | --- | --- | --- | --- |
| A1 | `role-guide.md` | – | Done (T-JM-231) | The nine fixes below this table | 231 |
| A2 | `architecture.md` | 66 | Wrong | Routes, folders, ER diagram. A write without the CSRF token isn't always a 419: Laravel 13 also accepts one the browser marks as same-origin | 234 |
| A3 | `backend.md` | 76 | Wrong | The same 419 answer, every line link, the middleware and the emails | 234 |
| A4 | `features/admin.md` | Role removed | Wrong | Delete. 30 of the 43 link problems are here | 234 |
| A5 | `features/auth.md` | 33 | Wrong | Drop professor approval; add email codes, the forgotten password and the consent screen | 234 |
| A6 | `features/parent.md` | 27 | Wrong | Linking no longer goes through an administrator; add the link and its QR code, consent and the weekly email | 234 |
| A7 | `features/settings.md` | 34 | Wrong | Moved files; add downloading grades and the privacy choices | 234 |
| A8 | `features/professor.md` | 88 | Wrong | Write again: the grid, finalizing per term, saving a whole class, attendance conflicts | 235 |
| A9 | `features/subjects.md` | 54 | Wrong | Verification requests are gone; add invitations and hidden tasks | 235 |
| A10 | `features/grade-maths.md` | 27 | Incomplete | Halves round up, empty tasks as zero, released terms, hidden tasks | 235 |
| A11 | `features/grade-rules.md` | 20 | Incomplete | Changing a subject's rule, a rule from a file | 235 |
| A12 | `features/term-records.md` | 27 | Incomplete | Questions about a score, a term that is closed | 235 |
| A13 | `features/sandbox.md` | 22 | Incomplete | The saved course goal | 235 |
| A14 | `features/qa.md`, `features/history.md` | 23, 11 | Incomplete | Check again, fix the line links | 235 |
| A15 | No chapter at all | – | Incomplete | Two new ones: `class-files.md` (import, export, a rule from a file) and `student-extras.md` (updates and the bell, Simple view, Help, What's new) | 235 |
| A16 | `glossary.md` | – | Wrong | "Verification request", "Parent link" and "Activity log" still describe the administrator's work | 235 |
| A17 | `README.md` | – | Wrong | Its table calls the chapters "Up to date". Set each row as its chapter is done | 234, 235 |
| A18 | `rehearsal/` (3 files) | – | Wrong | Move what the role guide lacks into it, then delete | 236 |
| A19 | `diagrams/roles-routes.drawio.svg` | – | Wrong | Shows `/admin` and the Administrator. Check `architecture.drawio.svg` at the same time | 236 |
| A20 | `export/` (3 PDFs), three slide decks | – | Wrong | Make again from the new chapters | 236 |
| A21 | `.claude/skills/defense-update/`: `SKILL.md`, `build-study-pack.py`, `make-decks.py` | – | Wrong | They read `rehearsal/` and `admin.md`, and a slide says "93 routes". Use the role guide | 236 |
| A22 | `ai-log.md` | – | Incomplete | It says 881 commits, 745 with Claude. Today: 1,449 and 1,306. Add the rows since 2026-12-03 | 236 |

**The role guide's nine fixes (A1)**

1. Counts: 109 routes, 27 models, 54 migrations, 18 factories, and the test totals in section 3.
2. "`$fillable` on every model": `ClassTermGrade` has none on purpose; only `GradeStatus` writes it.
3. `RequireRole` has one more step: an account nobody agreed to the Privacy Notice for sees only the
   screen that asks.
4. Grades: a released term counts official scores only. A rule can count empty tasks as zero, so "an
   exam nobody has taken doesn't count as zero" needs "unless the rule says so". Halves round up.
5. A 409 now also covers attendance, and a whole class saves in a few queries.
6. Finalizing a term isn't mentioned. The midterm and final parts need it.
7. Consent and the emails to parents aren't mentioned. They belong with security in the midterm part.
8. The OWASP page says what the review covered. Name what came after it.
9. Run the three demo scripts again. The professor's class record is a new grid since they were tried.

### B. Team guides and lists

All in task 232.

| # | File | State | What to do |
| --- | --- | --- | --- |
| B1 | `AGENTS.md` §4, §5 | Wrong numbers | Tests: 2,791, 1,985 and 58, not 2,253, 1,978 and 51. Only `@playwright/test` is installed now. The tree lacks `features/updates`, `changelog` and `parent`, and newer `lib/`, `services/` and middleware |
| B2 | `README.md` | Incomplete | Five addresses: `/reset-password`, `/link`, `/privacy`, `/consent`, `/stop-emails`. Three folders: `class-file`, `privacy`, `updates` |
| B3 | `docs/DEVELOPER_GUIDE.md` | Wrong | §7 says a claim is pushed to `main`; it goes to `board`. The phone row explains a feature that is gone. §1 sends people to `AUDIT.md` for known bugs; they are on the board |
| B4 | `docs/AGENT_GUIDE.md` | Wrong | Names `services/migrations.js`, which is gone. Runs `npm install` at the root. Its checks leave out Pint and Pest |
| B5 | `docs/AI_WORKFLOW.md` | Wrong | "The four checks" in five places. CI also runs the back end and the end-to-end tests |
| B6 | `docs/TEAM_WORKFLOW.md` §4 | Incomplete | No Area for `professor`, `parent`, `help`, `changelog`, `class-file`, `privacy`, `simple-view` or `updates` |
| B7 | `docs/ai-context/` (3 files) | Incomplete | The pack lacks four feature folders and six addresses. The prompt template checks only the front end. The README says the facts were last checked on 2026-11-13 |
| B8 | `backend/README.md` | Incomplete | The middleware row lacks newer checks; no `app/Mail/` |

### C. Reviews and plans

| # | File | State | What to do | Task |
| --- | --- | --- | --- | --- |
| C1 | `docs/ACCESSIBILITY_AUDIT.md` | Wrong | Says "Nothing here is fixed", but most of it is. It covers 14 screens from before the redesign. Mark the fixes; audit today's screens | 238 |
| C2 | `docs/RED_TEAM_REVIEW.md` | Wrong | Says emails aren't confirmed and T-JM-177 will fix it. That has been live since 2026-12-30. Add a dated note; a new test is the owner's choice | 232 |
| C3 | `docs/BACKUP_PLAN.md` | Incomplete | Names `BREACH_PROCEDURE.md`, which was never written. The first copy and the restore test aren't done (T-JM-221) | 232 |
| C4 | `docs/LOAD_PERFORMANCE.md` §3 | Old | The script reads `services/db.json`, which is gone. Say so beside it | 232 |
| C5 | `docs/AUDIT.md`, `docs/project_details.md` | Old | Add a note at the top: the app as it was on 2026-11-11. Don't move them: the spec, `AGENTS.md` and nine code files point there | 232 |
| C6 | `docs/proposals/`: 28 finished files | Old | Move to `docs/archive/proposals/`. Stay: this plan, `privacy-review.md`, `consent.md` (open points) and `meeting-week1.md`. Three tests name `ui-redesign.md` in comments | 237 |
| C7 | `docs/proposals/README.md` | Incomplete | The index lacks the December and January plans | 237 |

### D. Code files

| # | File | State | What to do | Task |
| --- | --- | --- | --- | --- |
| D1 | `SchoolClassSeeder.php`, `DemoRosterSeeder.php` | Wrong since 1 January | IT101 and CS301 are fixed to the first semester of 2026-2027, which closes them to students. Use the current semester instead. The tests' date is frozen in November, so they should keep their answers; the end-to-end tests use the real date and need a run | 233 |
| D2 | `DatabaseSeeder.php`, `UserSeeder.php`, `SchoolClassSeeder.php` | Wrong comments | They name `db.json` and `localAccountStore.js`, which are gone | 233 |
| D3 | `frontend/src/app/RequireRole.jsx` | Wrong comment | It says a new professor waits for approval. That step is gone | 233 |

No other outdated code file was found. This looked for comments that name missing files, for the removed
administrator role and for dates in the demo data. Old migrations and the tests that refuse the role still
name it, and should. It was not a review of the code itself.

### E. The spec

Only the owner can approve a change here, one at a time (`AGENTS.md` §2).

- `spec/data-model.md` §5, "Seed data": the demo classes' semester, together with D1.
- `spec/api.md` §7, "No pagination", if the owner wants pagination (section 7).

### Checked and up to date

`SPEC.md` and the rest of `spec/`, `CHANGELOG.md`, `docs/BEHAVIOUR_CHECKLIST.md`, `docs/qa/`,
`qa-site/README.md`.

## 5. The work, in order

Each row is one board task and one pull request. The numbers follow T-JM-230, the last one used.

| Order | Task | What it does | Needs |
| --- | --- | --- | --- |
| 1 | **T-JM-231** The role guide | A1, then push this branch | – |
| 2 | **T-JM-232** Team guides and notes | B1 to B8, C2 to C5 | – |
| 3 | **T-JM-233** Demo classes in the current semester | D1, D2, and the demo steps in the checklist and the role guide | LOCK-data, a spec change |
| 4 | **T-JM-234** Chapters 1: what every request shares | A2 to A7 | After 231 |
| 5 | **T-JM-235** Chapters 2: the features | A8 to A16 | After 234 |
| 6 | **T-JM-236** Study pack | A18 to A22 | After 235; before Audit 1 in Week 5 |
| 7 | **T-JM-237** Archive finished plans | C6, C7 | – |
| 8 | **T-JM-238** New accessibility audit | C1; then T-JM-22 and T-JM-82 | By Week 9 |

- **Week 5 comes first.** If time is short, 231, 233 and 234 are what the Prelim defense needs.
- **Checks.** The guide's link checker must find nothing after 235 and 236. Task 233 runs Pint, Pest
  and the end-to-end tests. The others change documents, so they run the format check and the links.

**The course tasks** keep their drafted numbers:

| By | Tasks |
| --- | --- |
| Week 3 | T-JM-104 personas and journeys, without the administrator |
| Week 4 | T-JM-100 API collection, T-JM-103 Test Plan |
| Week 10 | T-JM-101 `Cache::remember`, T-JM-106 usability test |
| Week 11 | T-JM-107 AT2 report |
| Weeks 15–17 | T-JM-108 AI log, T-JM-109 smoke test and UAT, T-JM-110 README and deck, T-JM-111 showcase |

Left out: T-JM-102, because the ruleset exists, and T-JM-105, because `RED_TEAM_REVIEW.md` covers it.

## 6. After that

**GitHub Projects,** with the owner. One thing to settle there: a merged pull request goes straight to
Done, but the course allows Done only after the reviewer signs. Sending merged cards to Peer Review
would fix that.

## 7. What the owner decided

On 2027-01-02 the owner approved the plan as written ("go ahead with everything"):

1. **The board:** T-JM-231 to T-JM-238 and the ten course tasks are added.
2. **The backup:** the chapters don't wait for it. It stays on T-JM-221's list.
3. **The demo classes (233):** the seeders use the current semester. The live site's IT101 isn't seeded
   again, so Maria changes its semester once, in Class settings.
4. **Deleting** `features/admin.md` and the three `rehearsal/` files. Git keeps them.
5. **Pagination** (BE 10, FE 9): one list that can grow, the official score changes of a class, by
   Week 10. It changes `spec/api.md` §7, so its exact wording comes to the owner first.
6. **Reviews** (PM 8): one approval on each pull request, by Week 14. It is a setting on the ruleset. From
   then on, no pull request merges until a teammate approves it.
