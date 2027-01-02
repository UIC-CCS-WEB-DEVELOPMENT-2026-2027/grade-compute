# CompUGrade — Team Workflow

How several developers work on different features at the same time without stepping on each
other. The to-do tracker is [`docs/BOARD.md`](https://github.com/UIC-CCS-WEB-DEVELOPMENT-2026-2027/grade-compute/blob/board/docs/BOARD.md), on the `board` branch (§3).

## 1. The idea in one paragraph

Merge conflicts come from two people changing the same lines at the same time. So: **claim before
you code**, so two people never pick the same task; **stay in your area**, so two tasks rarely touch
the same files; **lock the few files everyone shares**; and **keep branches short**, so there is
little time for them to drift apart.

## 2. The board

`docs/BOARD.md`, on the `board` branch, holds every task. A task is a small block:

```md
### T-3 · Conversational sandbox copy

- State: todo
- Areas: features/sandbox
- Spec: F18
- Done when: the sandbox result messages use the encouraging wording approved in SPEC.md
```

- **State** is the only line that changes once a task exists. It is always one of:
  - `proposed` — written down, not yet approved by the owner; nobody works on it
  - `todo` — approved, free to claim
  - `claimed by <github-username> on <YYYY-MM-DD>, branch <branch-name>`
  - `done in PR #<n>`
  - `blocked: <reason>` or `dropped: <reason>`
- **Areas** are the folders the task will change (see §4). Check them before you claim.
- Blocks are **never moved, reordered or reformatted**, and done blocks stay where they are. Each
  block is separated from the next by lines nobody edits, so two people changing two different
  tasks never touch neighbouring lines, and Git merges their edits without a conflict.
- New tasks go at the **end of their area's section**. Number them with your initials,
  `T-<initials>-<n>` (for example `T-AB-4`), so two people adding tasks never pick the same ID.
  If two new blocks still conflict, keep both.

## 3. Claiming a task (on the `board` branch), then branching out

The board has a branch of its own, `board`, which is never merged. No pull request contains
`docs/BOARD.md`, so the board can't conflict with your work (owner decision, 2026-12-24). Read it
on GitHub (the link at the top of this file), or keep it open in a folder beside the project. Set
that folder up once, from the project's folder:

```sh
git fetch origin
git worktree add ../grade-compute-board board
```

A claim is a tiny commit made on `board` and pushed at once. Whoever pushes first owns the task.
The push itself is the lock.

```sh
cd ../grade-compute-board
git pull --rebase

# Edit docs/BOARD.md: change only your task's State line, e.g.
#   - State: claimed by your-github-name on 2026-11-20, branch Lastname_feat-sandbox-copy

git add docs/BOARD.md
git commit -m "chore(board): claim T-3"
git push
```

- **The push is rejected?** Someone else pushed first. Run `git pull --rebase`.
  - It applies cleanly: run `git push` again.
  - It conflicts on your task's State line: they claimed the same task. Run `git rebase --abort`
    and `git reset --hard origin/board`, then pick another task.
- **Then branch out** from an up-to-date `main`, in the project's folder:

  ```sh
  git switch main
  git pull
  git switch -c Lastname_feat-sandbox-copy
  ```

Rules for claims:

- Claim commits change **only `docs/BOARD.md`**, and only your own task's State line.
- Nobody commits directly on `main`. Every change there goes through a pull request.
- **One claimed task per person at a time.** Finish or release it before you claim another.
- **Before you claim, read the Areas of every `claimed` task.** If one shares an area with yours,
  talk to that person first, or pick something else.
- **Releasing** a task you can't finish: set its State back to `todo` the same way, with commit
  message `chore(board): release T-3`.
- **Stale claims:** a claim with no pushed commits on its branch for 7 days may be released by
  the owner.
- **Your AI agent can claim for you.** Ask it to, and give it your GitHub username and the branch
  name. It follows these same steps (`AGENTS.md` §8), and the claim is still yours: it counts as
  your one claimed task.

## 4. Areas: who can work where at the same time

After the clean-up, each feature lives in its own folder. Tasks in different areas almost never
conflict, so they can run side by side.

The React app is in `frontend/` and the Laravel API in `backend/`; everything else stays at the
root.

| Area | Folders |
| --- | --- |
| `auth` | `frontend/src/features/auth/`, `frontend/src/pages/auth/` |
| `subjects` | `frontend/src/features/subjects/components/{EnrolledSubjectsTable,AddSubjectForm}.jsx`, `frontend/src/pages/student/SubjectMenu.jsx`, `frontend/src/lib/subjects.js` |
| `term-records` | `frontend/src/features/term-records/`, `frontend/src/lib/scores.js`, `frontend/src/lib/grades.js` |
| `subject-detail` | `frontend/src/pages/student/SubjectDetail.jsx` and its test, `frontend/src/features/subjects/hooks/useSubjectDetail.js`, `frontend/src/features/subjects/components/CelebrationDialog.jsx`, `frontend/src/lib/celebration.js` |
| `sandbox` | `frontend/src/features/sandbox/`, `frontend/src/pages/student/TargetGradeSandboxPage.jsx`, `frontend/src/lib/sandbox.js`, `frontend/src/lib/courseGoal.js`, `frontend/src/lib/coursePlanText.js`, `frontend/src/lib/targets.js` |
| `grade-rules` | `frontend/src/features/grade-rules/`, `frontend/src/pages/student/GradeRules.jsx`, `frontend/src/pages/student/RuleDetailPage.jsx`, `frontend/src/lib/rules.js`, `frontend/src/lib/ruleSettings.js`. Professors use the same two pages |
| `history` | `frontend/src/features/history/`, `frontend/src/components/history-chart/`, `frontend/src/hooks/usePointHover.js`, `frontend/src/lib/history.js` |
| `dashboard` | `frontend/src/pages/student/StudentDashboard.jsx` |
| `settings` | `frontend/src/features/settings/`, `frontend/src/pages/settings/`, `frontend/src/services/profile.js` |
| `simple-view` | `frontend/src/features/simple-view/`, `frontend/src/pages/student/simple/`, `frontend/src/lib/simpleView.js` (F29) |
| `updates` | `frontend/src/features/updates/`, `frontend/src/services/updates.js` |
| `professor` | `frontend/src/features/professor/`, `frontend/src/pages/professor/`, `frontend/src/services/classes.js`, `frontend/src/services/invitations.js`, `frontend/src/hooks/useRecordWindow.js`, `frontend/src/lib/recordWindow.js` |
| `class-file` | `frontend/src/features/class-file/`, `frontend/src/lib/spreadsheet/` (reading and writing Excel files) |
| `parent` | `frontend/src/features/parent/`, `frontend/src/pages/parent/`, `frontend/src/services/parent.js`, `frontend/src/lib/parentLink.js` |
| `privacy` | `frontend/src/features/privacy/`, `frontend/src/pages/{Privacy,Consent,StopEmails}.jsx`, `frontend/src/pages/auth/ConsentFirst.jsx`, `frontend/src/services/consent.js`, `frontend/src/lib/consent.js` (F31) |
| `help` | `frontend/src/features/help/`, `frontend/src/pages/Help.jsx`, `frontend/src/pages/SimpleHelp.jsx` (F30) |
| `changelog` | `frontend/src/features/changelog/`, `frontend/src/pages/Changelog.jsx`, `CHANGELOG.md` |
| `qa` | `frontend/src/features/qa/`, `frontend/src/services/qa.js`, `docs/qa/`, `qa-site/`, `render.qa.yaml` (the QA test site, F25) |
| `layout` | `frontend/src/components/layout/`, `frontend/src/components/SandboxSubjectPicker.jsx` |
| `shared` | `frontend/src/components/` (outside `ui/`, `layout/` and `history-chart/`), `frontend/src/hooks/` (outside `usePointHover.js`), `frontend/src/lib/` files not listed above, `frontend/src/services/` files not listed above |
| `tooling` | `.github/`, `frontend/scripts/`, `frontend/e2e/`, `frontend/playwright.config.js`, `frontend/eslint.config.js`, `frontend/.prettierrc.json`, `frontend/vite.config.js`, `.gitattributes` |
| `backend-data` | `backend/database/` (migrations, factories, seeders), `backend/app/Models/` |
| `backend-api` | `backend/routes/`, `backend/app/Http/` (controllers, Form Requests, API Resources, middleware), `backend/app/Policies/`, `backend/app/Support/`, `backend/app/Mail/` and `backend/resources/views/mail/` |
| `backend-config` | `backend/config/`, `backend/bootstrap/`, `backend/app/Providers/`, `backend/composer.json`, `backend/composer.lock`, `backend/.env.example`, `backend/phpunit.xml`, `backend/tests/Pest.php`, `backend/tests/TestCase.php`, and the other files at the top of `backend/` |

- **Back-end tests** live in `backend/tests/` and belong to the area of the code they test.
- **`backend/routes/api.php` is shared by every endpoint task.** Add a resource's routes next to
  related ones, one resource per PR, as with routes in `frontend/src/app/App.jsx`.

- **`shared` is high-risk.** A change there affects every area that imports it. Keep it to its
  own small PR and get it merged before you build on it. Don't change a shared component's props in
  a feature PR.
- If a feature needs a new shared helper, put it in your feature folder first (AGENTS.md §5:
  files move to a shared folder only when a second feature needs them).
- Don't fix, tidy or reformat code outside your task's areas in the same PR. Write it down as a
  new task instead.

## 5. Shared files: locks and rules

A few files are touched by almost every feature. They are handled in one of two ways.

**Locked files** (one person at a time; the locks are at the bottom of `BOARD.md`). Take the lock
on `board` exactly like a claim (§3), make the change in a **small PR of its own**, get it merged
quickly, then free the lock.

| Lock | Files | Why it must be one at a time |
| --- | --- | --- |
| `LOCK-data` | `backend/database/migrations/`, `backend/database/seeders/` | Two migrations written at the same time can change the same table in clashing ways, and run in the wrong order |
| `LOCK-deps` | `frontend/package.json`, `frontend/package-lock.json` | The lockfile almost never merges cleanly |
| `LOCK-spec` | `SPEC.md`, `spec/` | Changes go through the owner's protocol in AGENTS.md §2 anyway |

**Rule files** (anyone can change them, following these rules):

| Files | Rules |
| --- | --- |
| `frontend/src/index.css` | Add a token **inside its group** (colours with colours, spacing with spacing), never at the end of the file. Never reorder or reformat existing tokens. Token additions go in a small PR merged before the feature PR that uses them |
| `frontend/src/app/App.jsx` | One route per PR. Add it next to related routes, not at the end |
| `frontend/src/components/ui/` | Add shadcn components only through the shadcn CLI, in their own commit. Before adding one, check that it isn't already there or claimed |
| `docs/BOARD.md` (on `board`) | Only your own task's State line, as in §3. Never add the file to `main` or a task's branch |

**`frontend/package-lock.json` conflict anyway?** Don't edit it by hand. Take `main`'s copy
(`git checkout --theirs frontend/package-lock.json` during a merge of `main` into your branch),
run `npm install` in `frontend/`, and commit the regenerated file.

## 6. While you work

- **Branch names:** `<Lastname>_<type>-<short-name>` (owner decision, 2026-11-24):
  - `<Lastname>` is your last name, capitalised, written the same way on every branch
  - `<type>` is one of the commit types in AGENTS.md §8: `feat`, `fix`, `refactor`, `style`,
    `test`, `chore`, `docs`
  - `<short-name>` is a few lowercase words joined by hyphens
  - For example `Manla_feat-sandbox-copy` or `Manla_docs-error-handling-tasks`. Branches made
    before this rule keep their names.
- **Keep branches short:** aim to open the PR within 5 days. Split a big task into
  several tasks on the board rather than keeping one long branch.
- **Bring in `main` every day you work** (merge, not rebase, so you never need to force-push):

  ```sh
  git fetch origin
  git merge origin/main
  ```

  Small conflicts resolved daily are easy. One big conflict after two weeks is not.
- **Format before every commit.** Run `npm run format` in `frontend/`. A change in `backend/` also
  needs `vendor/bin/pint` (it fixes the formatting), and `vendor/bin/pint --test` and
  `vendor/bin/pest` to pass, run in `backend/`. With the whole team on the same Prettier
  settings, nobody's commit reformats someone else's lines. Never reformat a file you aren't
  otherwise changing.
- **Moves and renames go in their own PR**, announced to the team, merged quickly. A file moved in
  one branch and edited in another is the hardest conflict to resolve.
- **Commits** follow AGENTS.md §8: `type(scope): summary`, one task per commit. Types: `feat`, `fix`, `refactor`, `style`, `test`, `chore`,
  `docs`.

## 7. Pull requests

1. Before opening: `npm run lint`, `npm run format:check`, `npm run build` and `npm test` all pass.
   A change in `backend/` also needs `vendor/bin/pint --test` and `vendor/bin/pest` to pass, run
   in `backend/`.
2. Once the PR is merged, set your task's State to `done in PR #<n>` on `board`, and free any lock
   you held, the same way as a claim (§3).
3. The description says which task it closes (`T-3`), what changed, and which screens were checked
   at 375, 768, 1024 and 1440 px.
4. Keep PRs under about 400 changed lines where you can. Small PRs get reviewed and merged faster,
   which also means fewer conflicts for everyone else.
5. **Merge with "Create a merge commit"**, not squash or rebase: those rewrite the commits, so a
   branch built on top of this one would conflict with its own work.
6. Whoever merges second brings in `main` (§6), re-runs the checks and pushes. The first PR is
   never held back for the second.
7. **The owner reviews and merges every PR** (Jun Mari Manla), then deletes the branch.

**CI checks step 1.** The GitHub Actions workflow in `.github/workflows/ci.yml` runs the same four
checks on Node 22, Pint and Pest on PHP 8.6, and the end-to-end tests (Playwright), for every pull request and every push to `main`. A PR with a failing run isn't
merged: fix it and push again. Still run the checks locally before you open the PR, because CI
confirms them and doesn't replace them. The screenshots aren't part of CI, so the
screen checks in step 3 stay manual.

## 8. AI tools

- Which kind of AI tool you have, and the workflow for each kind: `docs/AI_WORKFLOW.md`.
- An agent that can see the repo (Claude Code, Codex, Cursor, …) follows `AGENTS.md`. Tell it the
  task ID and its areas, and that it may change only those folders.
- A chat model that can't see the repo gets `docs/ai-context/CONTEXT_PACK.md` and the template in
  `docs/ai-context/PROMPT_TEMPLATE.md`.
- **An agent may claim or release a task** for the developer who asks, following §3 (`AGENTS.md`
  §8), and mark it done and free its lock after the merge. It pushes those commits to `board`, and
  nothing to `main`.
- **An agent may push its own task branch** (owner decision, 2026-11-28). It never force-pushes,
  and never opens, merges or closes a PR: a person opens it and the owner merges it (§9,
  decision 6).
- Agents change other parts of `BOARD.md` (the tasks' text, other people's States) only when the
  owner asks, also on `board` (owner decisions, 2026-11-24 and 2026-12-24).

## 9. Decisions (owner, 2026-11-13)

| # | Decision |
| --- | --- |
| 1 | A claim with no pushed commits for 7 days is stale; the owner may release it |
| 2 | Board claims are pushed straight to the `board` branch (until 2026-12-24, to `main`). An AI agent may make that push for the developer who asks (§3, §8) |
| 3 | The area table in §4 matches the folders after the clean-up and its follow-ups |
| 4 | Open the PR within 5 days of branching |
| 5 | Commit types: `feat`, `fix`, `refactor`, `style`, `test`, `chore`, `docs` (`AGENTS.md` §8) |
| 6 | The owner reviews and merges every PR |
| 7 | CI (T-18) is the first task after the team docs are merged |
| 8 | Line endings: `.gitattributes` (T-17) in its own PR right after CI, while no other branch is open |
| 9 | `proposed` tasks stay proposed until the owner approves each one (with `SPEC.md` updated through its protocol) |
| 10 | Old branches: the 20 already merged into `main` are deleted; `SettingsniMarco` and `SubjectDetail(Add-on)`, built on pre-clean-up code, are closed without merging. Anything still wanted from them becomes a board task |
| 11 | Branch names: `<Lastname>_<type>-<short-name>`, for example `Manla_feat-sandbox-copy` (§6; owner decision, 2026-11-24) |
| 12 | An AI agent may push its own task branch; it never opens, merges or closes a PR (§8; `AGENTS.md` §8; owner decision, 2026-11-28) |
| 13 | The board lives on its own branch, `board`, so no pull request can conflict with it (§3; owner decision, 2026-12-24) |
