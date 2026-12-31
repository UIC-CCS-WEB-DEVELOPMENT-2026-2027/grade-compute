# The Code Defense Guide by role, and the course's 40 deliverables

Design, 2026-12-31. The guide itself is written: [role-guide.md](../defense/role-guide.md). **The board
tasks in section 7 still wait for the owner.** Nothing here changes app code or the spec.

## 1. Why

The professor's Deliverables Sheet (CC013.23) splits the course into four Lead roles with ten tasks
each: Project Manager (PM), Backend (BE), Frontend (FE) and Test (T). A fifth member is Support. A
task counts as Done only after a live demo to a 3rd- or 4th-year BSCS/BSIT student, who signs, dates
and writes remarks on the team's one printed sheet. The instructor audits the sheet in Weeks 5, 11
and 16.

The guide in `docs/defense/` is organised by feature. A Lead can't open it and see their ten tasks,
what proves each one, and what to study.

## 2. Goals and limits

- **One document, divided into Prelim, Midterm and Final** (owner, 2026-12-31). Each part holds what
  that term's codebase defense needs: what to know about the code, by role, with questions.
- Each Lead finds their section and knows what to explain, what to show and what is still missing.
- The PM's sections also run the process: the weekly board update, the signatures and the audits.
- **One person per role, no names** (owner, 2026-12-31). The guide says "Lead Backend Developer".
- The feature chapters stay the place for a feature in full. The role guide explains only what a
  defense asks for, and links to them for the rest.
- Not in this work: the GitHub Projects board, which the owner will do later with help; and the
  refresh of the feature chapters, which comes later in the session (section 6).

## 3. Approaches

| | Approach | Trade-off |
| --- | --- | --- |
| **A (chosen by the owner)** | One document on top of the feature chapters: three parts by term, each with a section per role | Easy to print and to hand to one person. It is long, so each part starts with a table of who reads what |
| B | One page per role in `docs/defense/roles/` | Shorter pages, but five files, and a term's content is spread over all of them |
| C | Reorganise the whole guide by role | Most features cross BE, FE and T, so each trace would be cut up or copied three times |

## 4. What was added

- **[role-guide.md](../defense/role-guide.md).** Each part has: what everyone must know, a section for
  PM, BE, FE and T with what to know and folded questions, a demo script, and what is still missing.
  Support studies the section of the Lead they help.
- **The guide's README:** a "Start here" link, a role for each chapter in place of names, and a note
  that the chapters are behind the code.
- **Checked:** every link, every diagram, and the local demo steps in a browser on a test database.

Found while checking:

- **IT101 can't be used in a demo from January.** Its semester ends on 31 December and it becomes
  read-only for the student. The scripts use a new subject and a new class.
- **The old chapters say a write without the CSRF token gets a 419.** Laravel 13 also accepts a write
  the browser marks as same-origin, so that is true only for another site.

Still to do: the `defense-update` skill and the PDF study pack should use the role guide in place of
the three `rehearsal/` files. That goes with the chapter refresh (section 6).

## 5. Where the 40 tasks stand

Checked against `main` at `579f8187`. "Built" means the work exists. It says nothing about the
signature, which every task still needs.

### PM

| # | Week | Status | Proof, or what is missing |
| --- | --- | --- | --- |
| 1 Repository and Kanban | 1 | Built | The class organisation's repository; the Projects board, where merged pull requests move to Done by themselves (owner). To check: the Peer Review column |
| 2 Charter and reviewers | 1 | On paper | Page 1, signatures, 1–2 reviewers |
| 3 Personas and journeys | 3 | Not started | T-JM-104. `docs/qa/TASKS.md` already has step-by-step scripts to build on |
| 4 Weekly board, Prelim signatures | 1–5 | On paper | The PM page's weekly checklist |
| 5 Midterm tickets | 7–9 | Partly | The work is on `docs/BOARD.md`; it needs cards |
| 6 Usability session | 10 | Not started | T-JM-106 |
| 7 AT2 report | 11 | Not started | T-JM-107 |
| 8 Reviews and CI | 14 | Partly | A ruleset requires a pull request and the three CI jobs. No review is required, and none of the last 30 merged pull requests has one |
| 9 UAT and showcase | 15–16 | Not started | T-JM-109, T-JM-111 |
| 10 README, AI log, deck | 16–17 | Partly | README and `ai-log.md` exist; T-JM-108, T-JM-110 |

### BE

| # | Week | Status | Proof, or what is missing |
| --- | --- | --- | --- |
| 1 Data model and ERD | 1 | Built | `spec/data-model.md`; the ER diagram in `architecture.md` |
| 2 MySQL and Laravel | 1–2 | Built | `backend/`; `php artisan db:show` |
| 3 Migrations, seeders, factories | 2 | Built | 44 migrations, 17 factories; `php artisan migrate:fresh --seed` |
| 4 Eloquent | 3 | Built | One-to-many and many-to-many, scopes, `with()`, `preventLazyLoading` |
| 5 CRUD endpoints | 4 | Built | Form Requests; `spec/api.md` §4 for status codes |
| 6 Related entities, Resources | 4 | Built | `backend/app/Http/Resources/` |
| 7 API docs and contract tests | 4 | Partly | `spec/api.md` is the documentation. No Postman or Bruno collection: T-JM-100 |
| 8 CORS and integration | 5 | Built | See "To explain" |
| 9 Sanctum, RBAC, OWASP | 7–8 | Built | Policies, `$fillable` on all 25 models, named rate limits |
| 10 Pagination, indexes, cache, cloud | 10, 15–16 | Partly | Indexes, TiDB Cloud and Render are done. No `Cache::remember`: T-JM-101. No pagination: section 7 |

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
| 8 WCAG 2.2 AA | 9 | Partly | Audited 2026-11-28 and mostly fixed. Every page still has the same title (T-JM-22, `proposed`). The redesign and the professor and parent screens came after the audit |
| 9 Pagination, usability fixes | 10–11 | Partly | Search and filters exist; the rest waits for section 7 and T-JM-106 |
| 10 Vercel, polish, UAT | 15–16 | Partly | Live with HTTPS; UAT is T-JM-109 |

### T

| # | Week | Status | Proof, or what is missing |
| --- | --- | --- | --- |
| 1 Tools and Test Plan | 4 | Partly | Pest and Playwright work. Missing: T-JM-100 (collection), T-JM-103 (plan) |
| 2 CRUD checks, defects as Issues | 5 | Partly | End-to-end tests cover the flows. No Issue updated since 2026-11-12 |
| 3 Access tests, 401 and 403 | 7 | Built | `AccessTest.php`, `PolicyMatrixTest.php`; see "To explain" |
| 4 OWASP Top 10 | 8 | Built | `docs/RED_TEAM_REVIEW.md` has the ten categories, the findings and the fixes |
| 5 WCAG audit | 9 | Partly | As FE 8: a new audit of today's screens |
| 6 Usability numbers | 10–11 | Not started | T-JM-106 |
| 7 Pest tests | 13 | Built | `vendor/bin/pest` |
| 8 Playwright tests | 13 | Built | `npx playwright test` |
| 9 CI on pull requests | 14 | Built | `.github/workflows/ci.yml` and the ruleset |
| 10 Smoke test, UAT, regression | 15–16 | Not started | T-JM-109 |

### To explain, not to fix

- **CORS (BE 8):** `config/cors.php` allows no other site. The app and the API share one address
  (Vite's proxy, Vercel's rewrite), so the browser never needs the permission.
- **Factories (BE 3):** the tests use them; the seeders don't, because Faker is installed only for
  development and the seeders also run on the hosted API.
- **Auth Context (FE 7):** the signed-in user is a small store read with `useSyncExternalStore`, not
  a React Context. It does the same job.
- **No Admin (T 3):** the instructor suggested removing the role (`remove-admin-role.md`). The access
  tests use guest, student, professor and parent.

## 6. Order

1. **Board tasks,** once the owner says so (section 7).
2. **The role guide.** Written. It links to files, not to line numbers, so waiting branches don't break
   it.
3. **The chapter refresh** (`/defense-update feature`), after the finished branches are merged. Every
   feature chapter's code has changed since 2026-12-03, and 14 claimed tasks would change it again.
   `features/admin.md` is removed then.
4. **GitHub Projects,** with the owner. One thing to settle there: a merged pull request goes straight
   to Done, but the course allows Done only after the reviewer signs. Sending merged cards to Peer
   Review would fix that.

## 7. For the owner to decide

1. **Bring back the course tasks.** T-JM-100 to T-JM-111 were drafted on 2026-12-09 on
   `Manla_docs-board-checklist`, which was never merged, so the live board doesn't have them. Proposed:
   - add ten of them as they are, without the administrator persona in T-JM-104
   - leave out T-JM-102 (the ruleset exists) and T-JM-105 (`RED_TEAM_REVIEW.md` covers it)
   - add two: this guide, and a new accessibility audit
2. **Pagination.** The sheet asks for it (BE 10, FE 9); `spec/api.md` §7 says "No pagination: every
   list is bounded by one user's own data". Recommended: paginate one list that can grow, the official
   score changes of a class, through the spec protocol. Not needed before Week 10.
3. **Reviews.** PM 8 asks for code reviews. Requiring one approval is a setting on the ruleset, but
   then no pull request merges until a teammate approves it. Recommended: turn it on by Week 14.
