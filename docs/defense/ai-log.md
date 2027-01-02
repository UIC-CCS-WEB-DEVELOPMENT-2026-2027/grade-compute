# AI use log

The CC013.23 Code Defense rule: every student must be able to explain every line they submit in a
one-on-one defense, or the work earns no credit (`docs/archive/LARAVEL_PLAN.md` §8). This log records
where AI tools were used, so each owner knows which code to study hardest. Using AI is allowed;
not being able to explain the result is what costs marks.

## 1. What git can tell us

Counted on 2027-01-02, at commit `850689d8` on `main`.

| Measure | Value |
| --- | --- |
| Commits (merges left out) | 1,449 |
| Commits with a `Co-Authored-By: Claude …` trailer | 1,306 (830 Claude Opus 5.5, 441 Claude Opus 5.6, 33 Claude Sonnet 5.6, 2 Claude Fable 5.2) |
| First and last commit with a Claude trailer | 2026-11-11 and 2027-01-02 |
| Git author of every commit with a Claude trailer | Jun Mari Manla (Claude Code sessions on that machine) |
| Commits without a trailer | 143: Jun Mari Manla 52 (44 + 8 as "Jun Mari S. Manla"), Lian Dumangas 40 (39 + 1 as "Lian2108"), LerasanReyian 20, Kit Jasper M. Caballero 13, Marco Liu 5 (3 + 2 as "Marco C. Liu"), Dependabot 13 |

```mermaid
pie showData title Commits on main (merges left out)
    "With a Claude trailer" : 1306
    "Without a trailer, by the team" : 130
    "Dependabot" : 13
```

How to read it:

- **From 2026-11-11** the clean-up job (PR #118, #119) and everything since were done with Claude
  Code agents, including the whole Laravel back end (from 2026-11-28), the professor and parent
  workspaces (from 2026-12-01), the redesign and everything in section 3. Most current files have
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
| No raw SQL; use Eloquent | No `DB::raw`, `DB::select`, `whereRaw` or similar in `backend/app`, `routes` or `database` (searched on 2027-01-02); tables only through migrations |
| Explain every line in the defense | This guide; each chapter's trace, self-quiz and self-check |
| Every member pushes verifiable commits | See the counts above; the README's "Who owns what" assigns chapters |

## 3. Log

Add a row whenever an AI tool writes or substantially changes code or docs you commit. Newest first.

| Date | Who | Tool | What it did | Files or PR | Checked by (how) |
| --- | --- | --- | --- | --- | --- |
| 2027-01-02 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Deepened the role guide's final part in the same way: hosting, emails, class files, Simple view and the test site, for each role; a check that every source file is in one role's list; the PDFs and slides made again (T-JM-245) | `docs/defense/`, `.claude/skills/defense-update/` | Links, headings, excerpts and file lists checked by `check-links.mjs`; the drills' changes made on copies and the tests run. Owner review: not yet |
| 2027-01-02 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Deepened the role guide's midterm part in the same way: signing in, access, security, accessibility and final grades, for each role; corrected the order of the API's checks (T-JM-244) | `docs/defense/` | Links, headings and excerpts checked by `check-links.mjs`; the drills' changes made on copies and the tests run. Owner review: not yet |
| 2027-01-02 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Deepened the role guide's prelim part: code walkthroughs, "change this line" drills, questions and file lists for each role; new chapters on the database and on testing; links between sections; a check that the code in the guide is still in its file (T-JM-243) | `docs/defense/`, `.claude/skills/defense-update/` | Links, headings and excerpts checked by `check-links.mjs`; the drills' changes made on a copy and the tests run; the database examples run on a test database. Owner review: not yet |
| 2027-01-02 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Made the study pack again: the role guide replaces the rehearsal files, the overview pictures show today's roles and routes, and the PDFs and slides were rebuilt (T-JM-236) | `docs/defense/`, `.claude/skills/defense-update/` | Links checked; diagrams drawn; the new demo steps run in a browser on a test database; every slide and the PDFs looked at. Owner review: not yet |
| 2027-01-02 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Rewrote the eight other feature chapters and the glossary against `850689d8`, and added one for Excel files and one for Simple view, Recent Updates and Help (T-JM-235) | `docs/defense/features/`, `docs/defense/glossary.md` | Every link checked by `check-links.mjs` and read against its claim; every diagram drawn; the worked grade example run again with the real functions. Owner review: not yet |
| 2027-01-02 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Rewrote the chapters on the architecture, the back end, sign-in, parents and Settings against `850689d8`, and removed the administrator's (T-JM-234) | `docs/defense/architecture.md`, `backend.md`, `features/auth.md`, `features/parent.md`, `features/settings.md` | Every link checked by `check-links.mjs` and read against its claim; every diagram drawn. Owner review: not yet |
| 2027-01-02 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Checked the role guide against `850689d8`: finalizing a term, consent, emails and the counts (T-JM-231) | `docs/defense/role-guide.md`, `docs/proposals/role-guide.md` | Links checked; diagrams drawn; the demo steps run again in a browser on a test database. Owner review: not yet |
| 2027-01-02 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Brought the team guides up to date with the code (T-JM-232) | `docs/` guides, `docs/ai-context/` | Links checked. Owner review: not yet |
| 2027-01-01 to 2027-01-02 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Class record files: reading Excel files, a rule from a file, bringing in tasks, scores and attendance, downloading the class record and the grades (T-3, T-JM-222 to T-JM-230) | PRs #419 to #428 | CI on every pull request; merged by the owner |
| 2027-01-01 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Fixes and steadier tests after the features: tasks with no score, conflicts in attendance, the end-to-end tests' own database (T-JM-83, 85, 98, 146, 147, 149, 215 to 220) | PRs #407 to #418 | CI on every pull request; merged by the owner |
| 2026-12-31 to 2027-01-01 | Jun Mari Manla | Claude Code (Claude Opus 5.6 and Claude Sonnet 5.6) | Finalizing each term: releasing, finalizing and reopening a term's grades (T-JM-209 to T-JM-211) | PRs #400 to #402 | CI on every pull request; merged by the owner |
| 2026-12-30 to 2027-01-01 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | The student's side: choosing and changing a rule, a task with its score, the course goal, the next step, a parent's link, Recent Updates (T-JM-186 to T-JM-191, T-JM-193, T-JM-195, T-JM-214, T-1, T-2) | PRs #376, #380, #387 to #391, #404 to #406 | CI on every pull request; merged by the owner |
| 2026-12-30 to 2027-01-01 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | The class record's own grid: drawing only what is in view, filling, finding, column widths, and fixes for lost scores (T-JM-198 to T-JM-204, T-JM-207, T-JM-208, T-JM-212) | PRs #377, #378, #382 to #384, #386, #395 to #399, #403 | CI on every pull request; merged by the owner |
| 2026-12-31 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Wrote the guide for the three defenses, by role | `docs/defense/role-guide.md`, `docs/defense/README.md` | Links checked by `check-links.mjs`; diagrams drawn locally; the local demo steps run in a browser. Owner review: not yet |
| 2026-12-30 to 2026-12-31 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Parents see grades as the student does; the Privacy Notice and consent; the weekly email (T-JM-128, T-JM-192, T-JM-194, T-JM-196) | PRs #374, #392 to #394 | CI on every pull request; merged by the owner |
| 2026-12-26 to 2026-12-31 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Package updates for security advisories, the audits in CI, and no skipped deploys (T-JM-178 to T-JM-181, T-JM-205, T-JM-213) | PRs #363, #365 to #367, #379, #385 | CI on every pull request; merged by the owner |
| 2026-12-30 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Confirming an email with a code, a forgotten password, and the preview of both views when registering (T-JM-125, T-JM-177, T-JM-182 to T-JM-185, T-JM-197) | PRs #368 to #373, #375, #381 | CI on every pull request; merged by the owner |
| 2026-12-26 to 2026-12-27 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | The security review and its fixes, with the move to Laravel 13 and PHP 8.6 (T-JM-44, T-JM-152 to T-JM-172, T-JM-175, T-JM-176) | PRs #333 to #356, #362 | CI on every pull request; merged by the owner |
| 2026-12-24 to 2026-12-25 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | The redesign, Simple view and the Help page; saving from two tabs at once (T-JM-129 to T-JM-145, T-JM-148, T-JM-150, T-JM-151) | PRs #309 to #311, #327, #329, #331, #332 | CI on every pull request; merged by the owner |
| 2026-12-23 to 2026-12-24 | Jun Mari Manla | Claude Code (Claude Opus 5.6) | Removed the administrator role; a semester's end, reviewing grades and questions about a score (T-JM-112 to T-JM-124) | PRs #292 to #307 | CI on every pull request; merged by the owner |
| 2026-12-03 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | The Changelog page, the demo on the sign-in page, keeping unsaved changes, and the class record's new look (T-JM-93 to T-JM-97) | PRs #271 to #284 | CI on every pull request; merged by the owner |
| 2026-12-03 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | Built the PDF study packs and the slides, with the scripts that make them (T-JM-92) | `docs/defense/export/`, `.claude/skills/defense-update/scripts/` | Made from the checked guide; merged by the owner (PR #270) |
| 2026-12-03 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | Rewrote this guide for the API and the role workspaces, with diagrams, worked examples and self-quizzes (T-JM-91) | `docs/defense/` | Every link checked by `check-links.mjs`; every Mermaid diagram rendered; the worked examples run with the real functions |
| 2026-12-02 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | The class record, attendance and shortcuts; the demo roster (T-JM-86 to T-JM-90) | PRs up to #267 | CI (lint, tests, Pest, end-to-end); owner review |
| 2026-12-01 to 2026-12-02 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | The professor, administrator and parent workspaces (the role workflow, T-JM-58 to T-JM-80) | PRs #238 to #257 | CI; owner review |
| 2026-12-01 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | The QA test site, its task list and panel (T-JM-45, T-JM-46, T-JM-51) | `backend/app/Support/Qa/`, `frontend/src/features/qa/`, `docs/qa/` | Pest; owner review |
| 2026-11-28 to 2026-12-01 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | The Laravel API, the database, accounts, the React switch-over to the API, hosting (T-JM-17, T-JM-3, T-JM-4, T-JM-5, T-JM-6, T-JM-8) | `backend/`, `frontend/src/services/` | Pest, CI; owner review |
| 2026-11-28 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | Wrote the first pass of this guide and the `defense-update` skill (T-JM-15) | `docs/defense/`, `.claude/skills/defense-update/` | Every link checked by `check-links.mjs` |
| 2026-11-28 | Jun Mari Manla | Claude Code (Claude Opus 5.5) | Moved the React app into `frontend/` (T-JM-14) | PR #134 | CI; lint, format, build, tests and screenshots |
| 2026-11-11 to 2026-11-13 | Jun Mari Manla | Claude Code (Claude Opus 5.5; 2 commits Claude Fable 5.2) | The codebase and UI clean-up | PR #118, PR #119 | Owner review at each gate; tests and screenshots |
| | | | _Members: add your own entries, including earlier ones_ | | |
