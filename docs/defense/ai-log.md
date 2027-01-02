# AI use log

The CC013.23 Code Defense rule: every student must be able to explain every line they submit in a
one-on-one defense, or the work earns no credit (`docs/archive/LARAVEL_PLAN.md` §8). This log records
where AI tools were used, so each owner knows which code to study hardest. Using AI is allowed;
not being able to explain the result is what costs marks.

## 1. What git can tell us

Counted on 2026-12-03, at commit `e4aa8de` on `main`.

| Measure | Value |
| --- | --- |
| Commits (merges left out) | 881 |
| Commits with a `Co-Authored-By: Claude …` trailer | 745 (743 Claude Opus 5.5, 2 Claude Fable 5.2) |
| First and last commit with a Claude trailer | 2026-11-11 and 2026-12-03 |
| Git author of every commit with a Claude trailer | Jun Mari Manla (Claude Code sessions on that machine) |
| Commits without a trailer | 136: Jun Mari Manla 51 (43 + 8 as "Jun Mari S. Manla"), Lian Dumangas 39, LerasanReyian 20, Kit Jasper M. Caballero 13, Marco Liu 5 (3 + 2 as "Marco C. Liu"), Dependabot 8 |

```mermaid
pie showData title Commits on main (merges left out)
    "With a Claude trailer" : 745
    "Without a trailer, by the team" : 128
    "Dependabot" : 8
```

How to read it:

- **From 2026-11-11** the clean-up job (PR #118, #119) and everything since were done with Claude
  Code agents, including the whole Laravel back end (from 2026-11-28) and the professor,
  administrator and parent workspaces (2026-12-01 to 2026-12-02). Most current files have
  Claude-trailer commits even where a teammate wrote the first version.
- **Before 2026-11-11** commits have no trailer. That does **not** prove no AI was used: ChatGPT,
  Copilot, Gemini and chat tools leave no trace in git. Each member adds their own entries below.
- **Extracted files** (first committed on 2026-11-11 or later, such as `useAuthForm.js` or
  `accounts.js`) hold logic that is older than the file. `git log --follow` can't see across an
  extraction; look at the file they came from (named in each chapter's AI provenance section).
- **A trailer counts commits, not lines.** A commit may change one line or a thousand.

To check one file yourself:

```sh
git log --follow --format='%h %ad %an%n  %(trailers:key=Co-Authored-By,valueonly)' --date=short -- frontend/src/lib/grades.js
```

## 2. The course's AI rules, and where we stand

| Rule (CC013.23) | Today |
| --- | --- |
| No hard-coded keys; secrets in `.env`, never committed | `backend/.env` is git-ignored; `.env.example` lists the names; the hosted secrets live only in Render's settings |
| No raw SQL; use Eloquent | No `DB::raw`, `DB::select`, `whereRaw` or similar in `backend/app`, `routes` or `database` (searched on 2026-12-03); tables only through migrations |
| Explain every line in the defense | This guide; each chapter's trace, self-quiz and self-check |
| Every member pushes verifiable commits | See the counts above; the README's "Who owns what" assigns chapters |

## 3. Log

Add a row whenever an AI tool writes or substantially changes code or docs you commit. Newest first.

| Date | Who | Tool | What it did | Files or PR | Checked by (how) |
| --- | --- | --- | --- | --- | --- |
| 2027-01-02 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Rewrote the eight other feature chapters and the glossary against `850689d8`, and added one for Excel files and one for Simple view, Recent Updates and Help (T-JM-235) | `docs/defense/features/`, `docs/defense/glossary.md` | Every link checked by `check-links.mjs` and read against its claim; every diagram drawn; the worked grade example run again with the real functions. Owner review: not yet |
| 2027-01-02 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Rewrote the chapters on the architecture, the back end, sign-in, parents and Settings against `850689d8`, and removed the administrator's (T-JM-234) | `docs/defense/architecture.md`, `backend.md`, `features/auth.md`, `features/parent.md`, `features/settings.md` | Every link checked by `check-links.mjs` and read against its claim; every diagram drawn. Owner review: not yet |
| 2027-01-02 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Checked the role guide against `850689d8`: finalizing a term, consent, emails and the counts (T-JM-231) | `docs/defense/role-guide.md`, `docs/proposals/role-guide.md` | Links checked; diagrams drawn; the demo steps run again in a browser on a test database. Owner review: not yet |
| 2026-12-31 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Wrote the guide for the three defenses, by role | `docs/defense/role-guide.md`, `docs/defense/README.md` | Links checked by `check-links.mjs`; diagrams drawn locally; the local demo steps run in a browser. Owner review: not yet |
| 2026-12-03 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | Rewrote this guide for the API and the role workspaces, with diagrams, worked examples and self-quizzes (T-JM-91) | `docs/defense/` | Every link checked by `check-links.mjs`; every Mermaid diagram rendered; the worked examples run with the real functions |
| 2026-12-02 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | The class record, attendance and shortcuts; the demo roster (T-JM-86 to T-JM-90) | PRs up to #267 | CI (lint, tests, Pest, end-to-end); owner review |
| 2026-12-01 to 2026-12-02 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | The professor, administrator and parent workspaces (the role workflow, T-JM-58 to T-JM-80) | PRs #238 to #257 | CI; owner review |
| 2026-12-01 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | The QA test site, its task list and panel (T-JM-45, T-JM-46, T-JM-51) | `backend/app/Support/Qa/`, `frontend/src/features/qa/`, `docs/qa/` | Pest; owner review |
| 2026-11-28 to 2026-12-01 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | The Laravel API, the database, accounts, the React switch-over to the API, hosting (T-JM-17, T-JM-3, T-JM-4, T-JM-5, T-JM-6, T-JM-8) | `backend/`, `frontend/src/services/` | Pest, CI; owner review |
| 2026-11-28 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | Wrote the first pass of this guide and the `defense-update` skill (T-JM-15) | `docs/defense/`, `.claude/skills/defense-update/` | Every link checked by `check-links.mjs` |
| 2026-11-28 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | Moved the React app into `frontend/` (T-JM-14) | PR #134 | CI; lint, format, build, tests and screenshots |
| 2026-11-11 to 2026-11-13 | Jun Mari Manla | Claude Code (Claude Opus 5.5; 2 commits Claude Fable 5.2) | The codebase and UI clean-up | PR #118, PR #119 | Owner review at each gate; tests and screenshots |
| | | | _Members: add your own entries, including earlier ones_ | | |
