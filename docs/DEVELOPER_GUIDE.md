# CompUGrade — Developer Guide

Start here if you are joining the work on CompUGrade. This guide walks you through how we work
together and how to use AI tools on this codebase. The details live in other files; this one tells
you which file answers which question, and how the pieces fit.

## 1. What to read, and when

| File | What it answers | Read it |
| --- | --- | --- |
| `README.md` | How to install and run the app | Once, to set up |
| `SPEC.md` | What the app does: features, grading rules, data model | Before any task that touches a feature. **Never edit it** (see §5) |
| `AGENTS.md` | The coding rules: folders, naming, styling, components, accessibility | Once in full, then whenever you're unsure. Every AI agent reads it too |
| `docs/TEAM_WORKFLOW.md` | How we work in parallel: claiming tasks, areas, locks, branches, PRs | Once in full before your first task |
| [`docs/BOARD.md`](https://github.com/UIC-CCS-WEB-DEVELOPMENT-2026-2027/grade-compute/blob/board/docs/BOARD.md), on the `board` branch | The to-do tracker: every task and who is on it | Every time you pick up work |
| `docs/AI_WORKFLOW.md` | Which kind of AI tool you have, and the workflow for each kind | Before you use any AI tool (§4) |
| `docs/AGENT_GUIDE.md` | How to use an AI agent that can see the repo (Claude Code, Codex, Cursor, …) | Before you use one (§4.1) |
| `docs/ai-context/` | How to get usable code from a chat AI that can't see the repo | Before you use one (§4.2) |
| `docs/AUDIT.md` | Known bugs (§12) and why things are the way they are | When something looks wrong |

## 2. Setting up

Follow "Getting Started" in `README.md`: Node.js 20.19+ or 22.12+, then, in `frontend/`,
`npm install` and `npm run dev`. The React app lives in `frontend/`: run every `npm` command there.

Then set your editor to format with the project's Prettier on save. Use the Prettier extension;
it picks up `frontend/.prettierrc.json` by itself. This matters for merge conflicts: if everyone
formats the same way, nobody's commit rewrites someone else's lines.

### The back end

The Laravel 13 API lives in `backend/`: run every `php`, `composer` and `artisan` command there.
It runs on **Laragon**, as the course's setup guide says, not on Laravel Herd or XAMPP.

1. Install **Laragon Full** (PHP 8.3+, Composer 2.6+, MySQL 8) and press **Start All**.
2. Open a new terminal and check that Laragon's PHP comes first: `php -v` shows 8.3 or later, and
   `where php` (PowerShell: `Get-Command php -All`) lists `C:\laragon\bin\php\…` first. If Herd's
   or XAMPP's PHP comes first, move Laragon's PHP folder above it in the Windows `Path` (or remove
   the other one), then open a new terminal.
3. Create the database once, in Laragon's **Terminal**: `mysql -u root -e "CREATE DATABASE IF NOT
   EXISTS webdev2"`. Tables are only ever made by migrations (step 4), never by hand in MySQL
   Workbench, which is for looking only.
4. In `backend/`:
   ```
   composer install
   copy .env.example .env
   php artisan key:generate
   php artisan migrate
   ```
   `.env` holds your local settings and keys. It is never committed; `.env.example` is.
5. Run `php artisan serve` (the API, on `http://127.0.0.1:8000`), and in a second terminal
   `npm run dev` in `frontend/`. The Vite dev server forwards `/api` and `/sanctum` to the API, so
   the browser sees one site, as Sanctum's sign-in needs.

Before every commit in `backend/`, `vendor/bin/pint --test` (formatting) and `vendor/bin/pest`
(tests) must pass, as lint, format check, build and tests do in `frontend/`. `vendor/bin/pint`
fixes the formatting. In PowerShell, write `.\vendor\bin\pint` and `.\vendor\bin\pest`.

### Account commands

Closing an account, letting it back in, recovering a forgotten password and fixing a subject's
name are done with server commands (`SPEC.md` §6), run in `backend/`:

```
php artisan account:deactivate ysa@student.edu
php artisan account:reactivate ysa@student.edu
php artisan account:temporary-password ysa@student.edu
php artisan subject:rename IT101 "Computer Sistems" --new-name="Computer Systems"
```

People who forgot their password reset it themselves with **Forgot password?** (T-JM-125).
`account:temporary-password` is for someone who can't open their email, or a site without an email key.

Each one says whose account and which database it will change, and asks first. The password is
typed twice, hidden. Give it to the person privately; they must choose their own when they next
sign in. Every change goes in the `audit_logs` table.

`php artisan rules:check` changes nothing. It lists the saved grading rules that the app wouldn't
save today, each with the reason, for example a rule saved before a check was added. A subject with
a rule that can't be read shows a message instead of its grades until its owner fixes the rule.

**On the live site (the owner only).** Render's free plan has no shell, so the commands run on
your computer against the hosted database:

1. In TiDB Cloud, check that your IP address is on the cluster's access list.
2. Make `backend/.env.production-db`. Git ignores it. Copy the values from the API's environment
   settings in Render's dashboard:
   ```
   APP_ENV=production
   DB_CONNECTION=mysql
   DB_HOST=
   DB_PORT=4000
   DB_DATABASE=compugrade
   DB_USERNAME=
   DB_PASSWORD=
   MYSQL_ATTR_SSL_CA=C:/laragon/etc/ssl/cacert.pem
   SESSION_DRIVER=database
   ```
3. Add `--env=production-db` to the command:
   `php artisan account:temporary-password ysa@student.edu --env=production-db`
4. Read the question before you answer. It must name the database `compugrade`. If it names
   `webdev2`, the file wasn't found and you are on your own computer's database.
5. Delete `backend/.env.production-db` when you're done: it holds the live database's password.

## 3. A task from start to finish

Here is the whole loop. `docs/TEAM_WORKFLOW.md` has the full rules for each step.

**1. Pick a task.** Open [`docs/BOARD.md`](https://github.com/UIC-CCS-WEB-DEVELOPMENT-2026-2027/grade-compute/blob/board/docs/BOARD.md) on the `board` branch. Choose a task whose State is
`todo`. Check the **Areas** of every task that is already `claimed`. If one shares an area with
yours, talk to that person first.

**2. Claim it on `board`.** The board has its own branch, open in a folder beside the project. Set it
up once with `git fetch origin` and `git worktree add ../grade-compute-board board`. Change only
your task's State line, then commit and push straight away:

```sh
cd ../grade-compute-board
git pull --rebase
# edit docs/BOARD.md:  - State: claimed by your-github-name on 2026-11-20, branch Lastname_feat-sandbox-copy
git add docs/BOARD.md
git commit -m "chore(board): claim T-6"
git push
```

If the push is rejected, run `git pull --rebase`. If that conflicts on your State line, someone
claimed the task before you: run `git rebase --abort` and `git reset --hard origin/board`, then
pick another task.

**3. Branch out** in the project's folder, from an up-to-date `main`: `git switch main`, `git pull`,
then `git switch -c Lastname_feat-sandbox-copy`.

**4. Work inside your areas.** Only change the folders listed in your task's Areas. Need a shared
file (a token in `frontend/src/index.css`, a route in `App.jsx`, a new dependency, a data
change)? Check `TEAM_WORKFLOW.md` §5. Some of those need a lock or a small PR of their own first.

**5. Bring in `main` every day you work:** `git fetch origin` then `git merge origin/main`.

**6. Before every commit:** `npm run format` (in `frontend/`). Before opening the PR:
`npm run lint`, `npm run format:check`, `npm run build`, `npm test`. All four must pass. A change
in `backend/` also needs `vendor/bin/pint --test` and `vendor/bin/pest` to pass, run in `backend/`
(§2).

**7. Open the PR.** Say which
task it closes and which screen widths you checked (375, 768, 1024, 1440). Keep it small.

**8. After the merge:** delete your branch. On `board`, set your task's State to `done in PR #<n>` and
free any lock you held.

## 4. Using AI tools

**`docs/AI_WORKFLOW.md`** tells you which of three kinds your tool is (an agent, an editor
assistant or a chat model) and walks through a task with each. Two of them need a setup of their
own, described below.

### 4.1 Agents that can see the repo

Claude Code, Codex, Cursor, Copilot in agent mode and similar tools open files themselves. Most of
them read `AGENTS.md` from the repo root automatically. If yours doesn't, tell it to read
`AGENTS.md` first.

When you give an agent a task, tell it three things:

- the task ID from the board and what "done" means
- the **Areas** it may change, and that everything else is off limits
- that it may push its own branch, but you open the PR

An agent can also claim the task for you if you ask it to. Give it your GitHub username and the
branch name; it follows `docs/TEAM_WORKFLOW.md` §3. Apart from claiming a task and marking
it done, agents edit `docs/BOARD.md` only when the owner asks. They may push their own task branch
and those board commits to `board`, but never push anything to `main`, never force-push, and never open or merge a PR. People do that.

**`docs/AGENT_GUIDE.md`** has the details: setup per tool, a task prompt to copy, running two
agents at once, and how to check what an agent did.

### 4.2 Chat models that can't see the repo

A chat model (ChatGPT, Gemini or Claude in a browser, without file access) only knows what you
paste into it. Without context it will guess, and the guesses are usually wrong for this project:
TypeScript instead of JavaScript, Radix instead of Base UI, made-up colours and components.

So every request is three things, pasted in this order:

1. **The context pack:** the whole of `docs/ai-context/CONTEXT_PACK.md`. It tells the model the
   stack, the folder layout, the numbered rules (R1–R25), and every token and component it may use.
2. **The task block** from `docs/ai-context/PROMPT_TEMPLATE.md`, filled in: what to build, what
   "done" means, which files it may change.
3. **The files** the task needs. The template has a table of what to paste for each kind of
   task. Paste only what's needed.

Start a new chat for each task.

**Never use the answer as-is.** Go through the checklist at the end of `PROMPT_TEMPLATE.md`:

- paste the files in and run format, lint, build and tests
- read the model's **Assumptions**, **Rule exceptions** and **Needs** lists and check each one
  against the real code
- search for the usual mistakes: hard-coded colours, arbitrary values like `w-[347px]`, hand-built
  buttons, `localStorage` in a component, changed wording
- look at the screen at all four widths

If the answer breaks a rule, reply with the rule number and the line ("R10: `w-[347px]` on line
42") and ask for the complete file again. Don't patch it by hand in the chat.

For anything bigger than a small change, have a repo-aware agent review the diff before you open
the PR. It can spot duplicated code and side effects that the chat model couldn't see.

## 5. Rules that catch people out

The full list is in `AGENTS.md` §5–7. These are the ones broken most often:

- **No hard-coded colours or arbitrary values.** Use tokens (`bg-primary`, `text-muted-foreground`)
  and the Tailwind scale. Never `#406093`, `text-[13px]` or `w-[347px]`. If a value is missing,
  ask for a token.
- **Text sizes come from roles:** `type-page-title`, `type-section-title`, `type-card-title`,
  `type-body`, `type-small`, `type-caption`. Not `text-sm` or `font-bold` on their own.
- **Use shadcn/ui** (`@/components/ui/…`) for buttons, inputs, dialogs, cards and so on. Never build
  your own button. New shadcn components are added with the shadcn CLI.
- **No new `.css` files.** `frontend/src/index.css` is the only stylesheet.
- **Grade maths lives in `frontend/src/lib/`** as pure functions. Components call them;
  components never calculate grades themselves.
- **Named exports and `@/` imports:** `export function Foo()` and `import { Foo } from "@/…"`.
  No `export default`, no `../../`.
- **The front end holds no keys or passwords.** Every `VITE_*` variable in a `frontend/.env` file
  is copied into the JavaScript the browser downloads, where anyone can read it. Keys and
  passwords live in `backend/.env`, which is never committed.
- **Don't change wording, grade calculations or the stored data shape** unless your task says so.
- **`SPEC.md` is protected.** Only the owner changes it, through the protocol in `AGENTS.md` §2.
  If your task needs a SPEC change, ask the owner.
- **Found a bug?** Write it down as a new task on the board (or tell the owner). Don't fix it
  inside an unrelated PR.

## 6. When something goes wrong

| Problem | What to do |
| --- | --- |
| My claim push was rejected | `git pull --rebase`, then push again. A conflict on your State line means someone else got the task first (§3, step 2) |
| Merge conflict in my feature branch | Resolve it, then run format, lint, build and tests again (and Pint and Pest, for a change in `backend/`). If it's in someone else's area, ask them how their side should look |
| Conflict in `frontend/package-lock.json` | Don't edit it by hand. Take `main`'s copy, run `npm install` in `frontend/`, commit the result (`TEAM_WORKFLOW.md` §5) |
| Lint or format check fails | Run `npm run format` first, then read the lint message. It usually names the rule |
| The AI's code doesn't fit the project | Check you pasted the whole context pack. Then reply with the rule number it broke and ask for the full file again |
| On my phone, Settings says "Could not verify your current password" or "Could not create a verification code" | Not a bug. The password and verification features use browser features (`crypto.subtle`, `crypto.randomUUID`) that only work on HTTPS or `localhost`. Opening the dev server by its network address (`http://192.168.x.x:5173`) is plain HTTP, so they fail there. Test them on `localhost` or on the deployed site (HTTPS) |
| Two tasks need the same file | Talk to each other. Usually one person lands a small PR first, and the other builds on it |
| A task is bigger than it looked | Split it: add new tasks to the board, finish the first part, and release or narrow your claim |
| I can't finish my task | Set its State back to `todo` on `board` (`chore(board): release T-6`) so someone else can take it |

## 7. Words used in these docs

| Word | Meaning |
| --- | --- |
| **Area** | A group of folders that belongs to one feature (`TEAM_WORKFLOW.md` §4). Tasks in different areas can run side by side |
| **Claim** | Marking a task as yours on the board, by pushing a one-line change to `main` |
| **Lock** | A claim on a shared file that only one person may change at a time (data shape, dependencies, SPEC) |
| **Token** | A named design value in `frontend/src/index.css` (a colour, size or shadow) that components use instead of raw values |
| **Text role** | One of the `type-*` classes that set font, size and line height together |
| **Context pack** | The file you paste into a chat AI so it knows this project |
| **Owner** | The project owner, Jun Mari Manla, who approves tasks and SPEC changes and reviews and merges every PR |

## 8. Questions

Ask in the team group chat. Announce moves, renames and any lock held for more than a day there
too, so nobody builds on a file that is about to change.
