# The role workflow: professor, administrator and parent, in one unattended run

One Claude Code session builds every role workspace, from T-JM-58 to T-JM-80, without the owner.
The owner gives input only at the **start** (the prompt in §9) and at the **end** (the spec
approvals and the pull-request numbers). This file is the run's rulebook: the session reads it in
full before anything else.

## 1. Owner decisions for this run (2026-12-02)

- **Scope:** the professor, administrator and parent workspaces as their role specs describe,
  **with every T-JM-61 addition** (rule settings, school-level templates, class settings, course
  outcomes, attendance, the spreadsheet-like grid with paste and the summary row). **Not in the
  run:** Excel import and export (on the back burner, with PhpSpreadsheet), the Code Defense Guide
  refresh (later, after the owner's backup reminder), the homepage hero (T-12), notifications,
  chat and tickets.
- **T-JM-58 first:** the day-by-day QA tasks and the writing guide come before the roles, so each
  role task adds its QA tasks as it goes.
- **No new dependency.** Nothing in this run needs one. If a task turns out to need one, it skips
  that part, records why in the summary, and goes on.
- **Standing permissions:** the run may start and stop the local API and Vite servers itself; run
  `php artisan migrate:fresh --seed` on the local `webdev2` database (it erases local data);
  claim tasks and take or free locks on `main`; push its own task branches.
- **Claims:** every task is claimed on `main` for **June-05** when it starts, even while earlier
  ones are still claimed (the one-claim rule is waived for this run).
- **Locks:** LOCK-data and LOCK-spec are taken once, before the first migration or spec draft,
  and held for the whole run. They are freed on the last branch at the very end (§8).
- **Spec approvals at the end:** every spec change is drafted first, built against, and applied
  only in T-JM-80, the last task, where the owner approves it (§6).
- **Pull requests:** stacked, one per task, opened and merged by the owner after the run, in the
  order of §3.

## 2. What the run must never do

- Ask the owner anything, or wait for input, before the end. When a choice isn't decided by the
  spec, the board or this file, pick the **simplest option consistent with the rest of the app
  and spec**, and list it in the summary under "Choices made without asking".
- Edit `SPEC.md` or `spec/` before T-JM-80, or work around a permission prompt in any way.
- Create, change or delete anything in the cloud (Render, TiDB, Vercel), or change how production
  deploys (`render.yaml`, `frontend/vercel.json`).
- Open, merge or close a pull request; push to `main` anything but claims and locks; force-push;
  rewrite pushed history; delete a branch.
- Put a password or key in code. Add a dependency (above).
- Break a rule in `AGENTS.md` §5–§8. Every rule there applies to every task.

## 3. Order, branches and stacking

Each branch starts from the previous one's branch, so each pull request shows only its own task.
When an earlier branch gets a later commit, merge it into the next branches (merge, never rebase).

| # | Phase | Task | Branch |
| --- | --- | --- | --- |
| 1 | 0. QA groundwork | T-JM-58 · QA tasks day by day, with a writing guide | `Manla_feat-qa-days` |
| 2 | 1. Foundations | T-JM-62 · Role-aware routing, landing pages and sidebars | `Manla_feat-role-routing` |
| 3 | | T-JM-63 · Rule settings in the grading engine | `Manla_feat-rule-settings` |
| 4 | | T-JM-64 · Template rules for every school level | `Manla_feat-level-templates` |
| 5 | 2. Professor | T-JM-65 · Classes | `Manla_feat-prof-classes` |
| 6 | | T-JM-66 · Roster and missing tasks | `Manla_feat-prof-roster` |
| 7 | | T-JM-67 · Tasks, official scores and the grid | `Manla_feat-prof-grid` |
| 8 | | T-JM-68 · Class settings and course outcomes | `Manla_feat-prof-settings` |
| 9 | | T-JM-69 · Attendance | `Manla_feat-prof-attendance` |
| 10 | | T-JM-70 · Rule pages and the impact warning | `Manla_feat-prof-rules` |
| 11 | 3. Administrator | T-JM-71 · Overview, approvals, the activity-log record | `Manla_feat-admin-approvals` |
| 12 | | T-JM-72 · Verification requests | `Manla_feat-admin-requests` |
| 13 | | T-JM-73 · Accounts | `Manla_feat-admin-accounts` |
| 14 | | T-JM-74 · Classes and subjects | `Manla_feat-admin-classes` |
| 15 | | T-JM-75 · Parent links and the activity log | `Manla_feat-admin-parent-links` |
| 16 | 4. Parent | T-JM-76 · The link variant and linking a student | `Manla_feat-parent-link` |
| 17 | | T-JM-77 · Linked students and official subjects | `Manla_feat-parent-portal` |
| 18 | 5. Wrap-up | T-JM-78 · QA for every role | `Manla_feat-qa-roles` |
| 19 | | T-JM-79 · End-to-end tests and screenshots for every role | `Manla_test-e2e-roles` |
| 20 | | T-JM-80 · Apply the role workflow's spec changes | `Manla_docs-roles-spec` |

**If a task can't be finished:** commit and push what works, mark the rest in the summary under
"Stopped or skipped, and why", and go on with the next task only if it doesn't depend on the
unfinished part. Never leave a branch with failing checks: revert the unfinished part instead.

## 4. Each task, step by step

1. Read the task's block on `docs/BOARD.md`, every spec file its "Spec" line names, and the parts
   of `docs/roles/SPEC_CHANGES.md` earlier tasks wrote.
2. Claim it on `main` (`docs/TEAM_WORKFLOW.md` §3), then create its branch from the previous
   task's branch (§3).
3. **Draft first:** before code that depends on it, write the exact spec text the task needs into
   `docs/roles/SPEC_CHANGES.md` (§6): new endpoints' details, new columns, every user-facing
   message and empty state, and what becomes `[BUILT]`. Build against that draft.
4. Build test-first where there's logic. New code in `frontend/src/lib/` and
   `frontend/src/services/` gets Vitest tests; back-end code gets Pest tests; a new screen gets a
   component test of its main states.
5. Migrations only with `php artisan make:migration`; never edit one that has run; update the
   seeders and factories to match.
6. Add the task's QA tasks to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes (role
   tasks only), keeping its rule-checking test green.
7. Run the common checks (§5), commit (one logical change per commit, files staged by name,
   `type(scope): summary`), and push the branch.

## 5. The common checks, for every task

- In `frontend/`: `npm run lint`, `npm run format:check`, `npm run build`,
  `node scripts/check-bundle-size.mjs`, `npm test`.
- In `backend/`: `vendor/bin/pint --test`, `vendor/bin/pest`.
- Every screen the task adds or changes, checked in a real browser (Playwright from a scratch
  script, against the running API and Vite) at **375, 768, 1024 and 1440** wide, with **Easier
  reading off and on**: no horizontal scroll, nothing clipped or overlapping, no text under 14px
  except the 12px caption role, touch targets of at least 44px below 1024. Fix what fails.
- Behaviour outside the task stays as it is (`AGENTS.md` §3). A bug found elsewhere goes in the
  summary, not in the branch.
- Wait at least a minute between Playwright or screenshot runs: the API allows 5 sign-ins a
  minute per email and 60 requests a minute.
- If the CPU is busy with something else (an earlier test timing out), wait and re-run before
  treating a failure as real.

## 6. Spec changes: drafted as you go, applied at the end

`docs/roles/SPEC_CHANGES.md` holds every spec edit of the run, grouped by task, each with:
its id (`T-JM-65/1`), the file and section, the exact **Before** and **After** text, and the
reason. Write it from the role specs, `spec/api.md` and the owner's decisions; never invent
behaviour the spec doesn't describe or this file doesn't decide.

In **T-JM-80**, at the end of the run, the session shows the owner a short list of every edit (id
and one line each) and asks which to apply. That answer is the owner's first approval. Each edit
is then written with the normal file-edit tool, and its permission prompt from
`.claude/settings.json` is the second confirmation. Each edit gets its dated `SPEC.md` §11 line
ending "(T-JM-n, owner approved, 2026-12-02)". A declined edit is left out and listed. The draft
file is deleted in the same commit as the last edit.

## 7. The final summary

When T-JM-80's edits are in, stop with one summary, in this order:

1. Each task: branch, what it does, the checks run and their results.
2. The spec edits applied, and any declined.
3. Choices made without asking.
4. Stopped or skipped, and why; bugs found outside the tasks.
5. What the owner needs to do: the order to open and merge the pull requests (§3), and any
   steps on the test site (for example `QA_ROLES=student,professor,admin,parent` and
   `QA_PASSWORD` in `backend/.env.qa`, then `QaSeeder` and `qa:tasks-load`).

Then ask for the pull-request numbers (§8).

## 8. After the pull-request numbers

With the numbers, on the **last branch** (`Manla_docs-roles-spec`): set every task's State to
"done in PR #n", free LOCK-data and LOCK-spec, commit (`chore(board)`), and push. The owner
merges the pull requests in order, so the board is right once the last one is merged (owner
decision, 2026-12-02: one board commit at the end instead of one per branch).

## 9. The prompt to start the run

Paste this as the first message of a new Claude Code session in the repository:

> Run the role workflow in `docs/roles/WORKFLOW.md` from start to finish, unattended. Read
> `AGENTS.md`, `SPEC.md`, every file in `spec/`, `docs/TEAM_WORKFLOW.md` §3–§5,
> `docs/qa/README.md`, and `docs/roles/WORKFLOW.md` in full first, then follow the workflow
> exactly: its owner decisions in §1 are my standing approvals for this run, and its §2 lists what
> you must never do. Don't ask me anything until T-JM-80, where you show me the drafted spec
> changes to approve. End with the summary in §7 and ask me for the pull-request numbers.
