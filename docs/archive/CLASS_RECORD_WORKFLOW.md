# The class-record run: T-JM-89, T-JM-86, T-JM-87, T-JM-88 and T-JM-90, unattended

One Claude Code session builds the demo roster and the class record, from T-JM-89 to T-JM-88,
then archives and updates the docs (T-JM-90), without the owner. The owner gives input only at
the **start** (the prompt in §10) and at the **end** (the spec sitting in §6 and the
pull-request numbers in §9). This file is the run's rulebook: the session reads it in full
before anything else. It follows the role workflow's pattern (`docs/roles/WORKFLOW.md`,
finished), with the differences in §1.

## 1. Owner decisions for this run (2026-12-02)

- **Scope:** the four build tasks on `docs/BOARD.md` (`roles`), built exactly as their approved
  spec text says: `docs/proposals/demo-roster-spec.md` (T-JM-89) and
  `docs/proposals/class-record-spec.md` (T-JM-86 to T-JM-88). **Not in the run:** Excel import and
  export, a warning on the app's own links for unsaved changes (it needs a data router; the
  approved text covers closing and reloading only), and anything else on the board.
- **Clean-up last (owner request, 2026-12-02):** after the spec sitting, T-JM-90 archives the
  documents the run has finished with and updates the docs that describe what changed (§7). It
  takes over T-JM-85's `AGENTS.md` §4 test counts; T-JM-85 keeps its other two items.
- **The spec text is already approved** (steps 1–2 of `AGENTS.md` §2). The run builds against it
  and doesn't draft new behaviour. Where the text leaves a detail open, pick the **simplest option
  consistent with the rest of the app and the spec**, and list it under "Choices made without
  asking". Where the approved text turns out to be wrong or impossible to build, don't change it:
  build the nearest thing that works, and list the difference with a proposed correction for the
  owner.
- **Missing templates:** if the template "College, outcomes-based (CO1–CO3)" isn't in the database
  (a hosted database made before T-JM-64), `app:demo-roster` first runs `LevelTemplateSeeder`,
  which only adds what is missing.
- **`backend/docker/start.sh`** may change as T-JM-89 says (running `app:demo-roster` after
  `app:seed-if-empty`). It reaches production only when the owner merges the pull request.
- **No new dependency.** Copying, pasting, undo and the shortcuts use the browser's own
  clipboard and keyboard events. If a task turns out to need a dependency, it skips that part,
  records why, and goes on.
- **Standing permissions:** the run may start and stop the local API and Vite servers itself;
  run `php artisan migrate`, `php artisan migrate:fresh --seed` and `php artisan app:demo-roster`
  on the local `webdev2` database (`migrate:fresh` erases local data); claim tasks and take or
  free locks on `main`; push its own task branches.
- **Claims:** every task is claimed on `main` for **June-05** when it starts, even while earlier
  ones are still claimed (the one-claim rule is waived for this run).
- **Locks:** LOCK-data and LOCK-spec are taken once, before the first seeder change, and held for
  the whole run. They are freed on the last branch at the very end (§9).
- **Spec edits at the end, on each task's own branch** (§6): each task's pull request carries its
  own spec edits, as its board block says, but they are written in one sitting with the owner
  after the last task is built.
- **Pull requests:** stacked, one per task, opened and merged by the owner after the run, in the
  order of §3.

## 2. What the run must never do

- Ask the owner anything, or wait for input, before the spec sitting (§6).
- Edit `SPEC.md` or `spec/` before the spec sitting, or work around a permission prompt in any
  way.
- Create, change or delete anything in the cloud (Render, TiDB, Vercel), run a command against a
  hosted database, or change `render.yaml`, `render.qa.yaml` or `frontend/vercel.json`.
- Open, merge or close a pull request; push to `main` anything but claims and locks; force-push;
  rewrite pushed history; delete a branch.
- Put a password or key in code. Add a dependency (above).
- Change the students' screens: the class record is the professor's. The student's Subject Detail,
  attendance card and score history stay as they are.
- Break a rule in `AGENTS.md` §5–§8. Every rule there applies to every task.

## 3. Order, branches and stacking

The first branch starts from `main` after PR #262 (these five tasks and this file) is merged. Each
later branch starts from the previous one's, so each pull request shows only its own task. When an
earlier branch gets a later commit, merge it into the next branches (merge, never rebase).

| # | Task | Branch | Spec text |
| --- | --- | --- | --- |
| 1 | T-JM-89 · Demo roster: 40 students with Prelim scores | `Manla_feat-demo-roster` | `demo-roster-spec.md` C1–C5 |
| 2 | T-JM-86 · The class record, one sheet per term | `Manla_feat-class-record` | `class-record-spec.md` A1, A2, A4 (first two bullets), A5, A6, A9 |
| 3 | T-JM-87 · Attendance on the term sheets | `Manla_feat-record-attendance` | `class-record-spec.md` A1 and A6 (the `[T-JM-87]` parts), A3, A7, A8, A9 |
| 4 | T-JM-88 · Working faster in the class record | `Manla_feat-record-shortcuts` | `class-record-spec.md` A1 and A3 (the `[T-JM-88]` parts), A4 (the rest), A9 |
| 5 | T-JM-90 · Docs and archive after the class-record run | `Manla_docs-record-cleanup` | none: no spec change (§7) |

**If a task can't be finished:** commit and push what works, list the rest under "Stopped or
skipped, and why", and go on with the next task only if it doesn't depend on the unfinished part.
Never leave a branch with failing checks: revert the unfinished part instead.

## 4. Each task, step by step

1. Read the task's block on `docs/BOARD.md`, its approved spec text (§3), and the spec sections
   that text changes, as they are now.
2. Claim it on `main` (`docs/TEAM_WORKFLOW.md` §3), then create its branch from the previous
   task's branch (§3).
3. Build test-first where there's logic. New code in `frontend/src/lib/`,
   `frontend/src/services/` and `frontend/src/features/professor/lib/` gets Vitest tests;
   back-end code gets Pest tests; a new or changed screen gets a component test of its main
   states.
4. Grade maths stays in `frontend/src/lib/` (`AGENTS.md` §6). The computed columns need each
   task's percentage and each criterion's grade, not only the term grade: export them from
   `lib/` with tests, and have the class record call them. Components never redo the maths.
5. Migrations only with `php artisan make:migration`; never edit one that has run; update the
   seeders and factories to match.
6. Add the task's QA tasks to `docs/qa/TASKS.md` as `docs/qa/WRITING_TASKS.md` describes,
   keeping its rule-checking test green (`vendor/bin/pest tests/Feature/Qa`). Code that the
   task replaces is deleted, with its tests (`AGENTS.md` §6: no unused files or exports); the
   end-to-end tests that used it are updated.
7. Run the common checks (§5), commit (one logical change per commit, files staged by name,
   `type(scope): summary`), and push the branch.
8. Write the task's notes for the summary (§8) as you go: what it does, checks and results,
   choices made without asking, anything skipped, bugs found elsewhere.

**Notes per task:**

- **T-JM-89:** production has no Faker: the names and the made-up Prelim scores and marks live
  in `backend/database/seeders/data/demo-roster.json`, so every run gives the same data. The
  roster students' random password is made at run time and never written anywhere. Sessions
  have no term until T-JM-87, whose migration puts them on the first term (Prelim), which is
  where they belong; T-JM-87 then sets the term in the seeder.
- **T-JM-86:** the class record replaces the Scores tab's per-criterion grids, the Class summary
  card and the attainment card. Check the computed columns against the undergraduate sheet's
  formulas, in the task's own test, with made-up scores: each task `score / items × 60 + 40`,
  TLA 30% and AT 70% within a CO, the outcomes' mean for 70%, the exam for 30%. The end-to-end
  professor test that pastes into the grid uses the demo roster: its setup runs
  `php artisan app:demo-roster` against the end-to-end database, without changing
  `DatabaseSeeder`.
- **T-JM-87:** the Attendance tab and its components go; the student's attendance card and
  `GET /api/enrolments/{id}/attendance` stay as they are.
- **T-JM-88:** every shortcut also has a way to do it by touch, or a screen-reader
  announcement, as its board block says. The naming rule for **+ add next** and the
  next-meeting date rule are pure functions in `frontend/src/features/professor/lib/`, with
  tests for their edge cases (no number in the title, an empty group, fewer than two sessions,
  a date the class already has).

## 5. The common checks, for every task

- In `frontend/`: `npm run lint`, `npm run format:check`, `npm run build`,
  `node scripts/check-bundle-size.mjs`, `npm test`. If the bundle check fails, load the class
  record on demand as other heavy screens do, rather than raising the budget.
- In `backend/`: `vendor/bin/pint --test`, `vendor/bin/pest`.
- End-to-end, for a task that changes a flow they cover: `npx playwright test` in `frontend/`.
- Every screen the task adds or changes, checked in a real browser (Playwright from a scratch
  script, against the running API and Vite) at **375, 768, 1024 and 1440** wide, with **Easier
  reading off and on**: no horizontal scroll on the page (the sheet scrolls inside its own area),
  nothing clipped or overlapping, no text under 14px except the 12px caption role, touch targets
  of at least 44px below 1024. Check the class record with the demo roster's 40 students. Fix
  what fails.
- Behaviour outside the task stays as it is (`AGENTS.md` §3). A bug found elsewhere goes in the
  summary, not in the branch.
- Wait at least a minute between Playwright or screenshot runs: the API allows 5 sign-ins a
  minute per email and 60 requests a minute.
- If the CPU is busy with something else (an earlier test timing out), wait and re-run before
  treating a failure as real.

## 6. The spec sitting, at the end

When T-JM-88 is built and its checks pass, the session shows the owner the approved edits as a
short list (id and one line each, from §3's table) and any differences found while building
(§1), each with its proposed correction. The owner says which to apply, including any
corrections. Then, task by task, in §3's order:

1. Switch to the task's branch and apply its edits with the normal file-edit tool. Each edit's
   permission prompt from `.claude/settings.json` is the owner's second confirmation (steps 3–4
   of `AGENTS.md` §2; owner decision, as in the role workflow). Never work around it.
2. Add the task's `SPEC.md` §11 line (`docs/proposals/*-spec.md`, A9 or C5), dated the day it's
   applied and ending "(T-JM-n, owner approved, 2026-12-02)".
3. Commit (`docs(spec): T-JM-n's approved spec text`), merge the branch forward into every later
   branch (merge, never rebase), and push them.

A later task's edits change text an earlier task wrote (the `[T-JM-87]` and `[T-JM-88]` parts of
A1, A3, A4 and A6): apply each part on its own task's branch, after the merge from the branch
before, so each pull request shows only its own part. The `[T-JM-n]` tags themselves are never
written into the spec. A declined edit is left out and listed.

## 7. Clean-up: T-JM-90, after the spec sitting

The run's last task archives what the run has finished with and brings the docs up to date
(owner request, 2026-12-02). Claim it with the others, branch `Manla_docs-record-cleanup` from
`Manla_feat-record-shortcuts` after its spec commit. No code, no behaviour and no spec changes.

1. **Archive, in a move-only commit** (`git mv`; `AGENTS.md` §8: a commit that moves files changes
   nothing else), `docs(archive): …`:
   - `docs/class-record/WORKFLOW.md` → `docs/archive/CLASS_RECORD_WORKFLOW.md`
   - `docs/roles/WORKFLOW.md` → `docs/archive/ROLES_WORKFLOW.md` (the role run, finished)
   - `docs/proposals/class-record-spec.md` and `docs/proposals/demo-roster-spec.md` →
     `docs/archive/proposals/`

   Folders left empty go. Anything else that looks finished is listed in the summary for the
   owner, not moved.
2. **Fix the links, in a separate commit:** every link or path to a moved file, found with a
   search outside `docs/archive/`: `docs/proposals/README.md` (each row says it was applied, by
   which task, and links to the archived file), `docs/BOARD.md` (the Spec lines that name the
   moved files; nothing else on the board changes), `AGENTS.md`, and the other guides.
3. **Update the docs that describe what changed, in a separate commit:** search `docs/` (outside
   `docs/archive/` and `docs/defense/`), `AGENTS.md` and `README.md` for the Scores tab, the
   Attendance tab, the per-criterion grid, the Class summary card, `official-scores` as the
   professor's save, and the seed data, and make each say what the app does now. At least:
   - `AGENTS.md` §4: the test counts from a run on this branch (Vitest, Pest and end-to-end, with
     the date) and the `docs/` folders; §5 if a folder changed
   - `docs/BEHAVIOUR_CHECKLIST.md`: the professor's section, for the class record, attendance on
     the sheets and the shortcuts
   - `docs/qa/SETUP.md` and `docs/qa/README.md`, if T-JM-89 and the class-record tasks left
     anything out (`qa:roster`)
   - `docs/DEVELOPER_GUIDE.md`, `docs/AGENT_GUIDE.md`, `docs/AI_WORKFLOW.md` and `docs/ai-context/`,
     where they name what changed

   Where it's unclear whether a passage should change, leave it and list it in the summary.
4. **Not touched:** `SPEC.md` and `spec/` (done in §6), `docs/defense/` (its own skill, run only
   after the owner's backup reminder), the contents of `docs/archive/`, and the run's notes
   outside the repository.
5. Lint, format check and tests pass; commit and push; add its notes to `run-notes.md`.

## 8. The final summary

When T-JM-90 is done, stop with one summary, in this order:

1. Each task: branch, what it does, the checks run and their results.
2. The spec edits applied, and any declined or corrected.
3. The files archived and the docs updated (T-JM-90), and the passages left for the owner.
4. Choices made without asking.
5. Stopped or skipped, and why; bugs found outside the tasks.
6. What the owner needs to do: the order to open and merge the pull requests (§3); what happens
   on the next deploy (the demo class appears on Maria's account in production and on the test
   site); and on the test site, `qa:roster <tester>` for each tester who reaches the QA tasks that
   need it, then `qa:tasks-load`.

Then ask for the pull-request numbers (§9).

## 9. After the pull-request numbers

With the numbers, on the **last branch** (`Manla_docs-record-cleanup`): set every task's State to
"done in PR #n", free LOCK-data and LOCK-spec, commit (`chore(board)`), and push. The owner
merges the pull requests in order, so the board is right once the last one is merged. If that
branch is already merged, make the commit on a new branch from `main` instead.

## 10. The prompt to start the run

The prompt is kept with the run's notes, outside the repository
(`c:/Users/J M/Manla_HTML/record-run/PROMPT.md`), because it names local paths. In short: read
this file, `AGENTS.md`, `SPEC.md`, the spec files the tasks change, `docs/TEAM_WORKFLOW.md`
§3–§5, `docs/qa/README.md`, `docs/qa/WRITING_TASKS.md`, both approved proposals and the five
board blocks; then follow this workflow exactly, unattended, until the spec sitting.
