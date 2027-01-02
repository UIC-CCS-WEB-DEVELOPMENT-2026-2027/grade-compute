# Code Defense Guide

A study guide for the CC013.23 one-on-one Code Defense: each of us must explain every line we
submit, or that work earns no credit (`docs/archive/LARAVEL_PLAN.md` §8). This guide maps the real code,
chapter by chapter, with a link to the lines behind every claim.

It is not the spec. `SPEC.md` says what CompUGrade should do; this guide explains the code as it is.

## Start here

**[role-guide.md](role-guide.md)** is what to study for each defense: prelim, midterm and final, with a
section for each role (PM, BE, FE and T), a demo script and what is still missing. Each role's section has
code walkthroughs, "change this line" drills, questions, and a list of the files that role answers for. The
chapters below explain one feature each, for when you need more.

**Finding your way:** the links at the top of a section jump to its parts, **↑ Back** returns to its top, and
every chapter links back to the role sections that use it.

## How to use it

1. **Read your role's section** for the coming defense in [role-guide.md](role-guide.md).
2. **Everyone** knows [architecture.md](architecture.md), [backend.md](backend.md), the grade maths in
   [features/grade-maths.md](features/grade-maths.md), and the score-entry trace in
   [features/term-records.md](features/term-records.md).
3. **Each Lead** goes deep on their own chapters (see "Who owns what"), starting with the code
   their own commits touched (each chapter's section 7).
4. **Study with the pictures first.** Each chapter has a diagram of its trace (Mermaid, drawn by
   GitHub and VS Code's Markdown preview); [diagrams/](diagrams/) holds the two overview pictures,
   which open in draw.io for editing.
5. **Quiz yourself.** Each chapter's likely questions are folded: read the question, answer out
   loud, then open it to check. Then do the self-check without notes and open the links to check.
6. In the defense, **answer in your own words**. The answers are bullet points on purpose: they are
   things to know, not lines to memorise. Someone who asks "and what if you remove this line?" wants to see that
   you understand it: practise with "Change this line" in your section.
7. 1–2 weeks before a defense, run its demo script in [role-guide.md](role-guide.md), and study its
   slide deck and PDF study pack (below).

## Study pack and slide decks

Both are made from this guide by the `defense-update` skill, never edited by hand, and made fresh
before each defense (Trigger B).

| Defense | PDF study pack (download) | Slide deck |
| --- | --- | --- |
| Prelim | [export/prelim.pdf](export/prelim.pdf) | [Prelim deck](https://claude.ai/artifact/XCMEcDco15jSJ9UPeM9jRE) |
| Midterm | [export/midterm.pdf](export/midterm.pdf) | [Midterm deck](https://claude.ai/artifact/HK2T4fcTT883gCLq2ajGQe) |
| Final | [export/final.pdf](export/final.pdf) | [Final deck](https://claude.ai/artifact/31FM2F8v1Brq2xS6F73YGt) |

- **The PDF** has a cover, the contents, the role guide up to that term, then every chapter with its
  diagrams. The questions are numbered, with the answers at the chapter's end, and every code link opens
  the file on GitHub. It prints well.
- **The deck** has what that defense asks and who defends what, each role's walkthroughs, the architecture, the
  main trace, the request checks, the worked grade maths, the demo script, what is still missing, and quiz
  slides and "change this line" drills whose answer appears on a click. It downloads as PowerPoint or PDF. The decks start private to the owner, who shares
  them with the team.

## Status

> **Every chapter was checked on 2027-01-02.** Some say `850689d8` and some `d0605587`: between those two, only
> the demo data, its tests and documents changed. All three parts of the role guide have the walkthroughs,
> drills and file lists, and the PDFs and slides were made from them the same day.

| Chapter | Covers (short) | Last checked against | Status |
| --- | --- | --- | --- |
| [role-guide.md](role-guide.md) | The three defenses, by role | `d0605587` | Up to date |
| [architecture.md](architecture.md) | `app/`, `services/api*`, `auth.js`, the data hooks, configs, routes, migrations | `850689d8` | Up to date |
| [backend.md](backend.md) | Routes, middleware, Form Requests, policies, Resources, models, `Support/` | `d0605587` | Up to date |
| [database.md](database.md) | Every table, the migrations, seeders and factories | `d0605587` | Up to date |
| [testing.md](testing.md) | Pest, Vitest, Playwright and the checks on GitHub | `d0605587` | Up to date |
| [features/grade-maths.md](features/grade-maths.md) | `lib/` grade maths, rule settings, the API's checks | `d0605587` | Up to date |
| [features/auth.md](features/auth.md) | Sign-in, registration, email codes, a forgotten password, consent | `850689d8` | Up to date |
| [features/subjects.md](features/subjects.md) | Dashboard, My Subjects, Subject Detail, add, join, link, the grade review | `850689d8` | Up to date |
| [features/term-records.md](features/term-records.md) | Score entry, custom tasks, questions about a score | `850689d8` | Up to date |
| [features/grade-rules.md](features/grade-rules.md) | The rule pages and editor, `RuleController` | `850689d8` | Up to date |
| [features/sandbox.md](features/sandbox.md) | The sandbox, the course goal, term plans | `d0605587` | Up to date |
| [features/history.md](features/history.md) | Grade-history charts | `850689d8` | Up to date |
| [features/settings.md](features/settings.md) | Settings, password, sessions, photo, guardians, export, delete | `850689d8` | Up to date |
| [features/professor.md](features/professor.md) | Classes, roster, the class record, attendance, final grades | `850689d8` | Up to date |
| [features/class-files.md](features/class-files.md) | Excel files: a rule from a file, import, download | `850689d8` | Up to date |
| [features/parent.md](features/parent.md) | Parent links, the read-only portal, the weekly email | `850689d8` | Up to date |
| [features/student-extras.md](features/student-extras.md) | Simple view, Recent Updates, Help, What's New | `850689d8` | Up to date |
| [features/qa.md](features/qa.md) | The QA test site and task panel | `850689d8` | Up to date |
| [glossary.md](glossary.md), [ai-log.md](ai-log.md) | Terms; AI use | — | Up to date |

"Last checked against" is the commit on `main` whose code the chapter was checked against. The
exact paths are in each chapter's "Covers" line.

## Who owns what

One person per role. "First" explains the chapter in full; "second" can stand in. Everyone still knows
the architecture, the back end and the main trace. In the one-on-one, each person also explains every
file their own commits touched, whatever this table says.

| Chapter | First | Second |
| --- | --- | --- |
| architecture.md | PM | BE |
| backend.md | BE | T |
| database.md | BE | PM |
| testing.md | T | BE |
| features/grade-maths.md | FE | PM |
| features/auth.md | BE | FE |
| features/subjects.md | FE | BE |
| features/term-records.md | FE | T |
| features/grade-rules.md | FE | BE |
| features/sandbox.md | FE | PM |
| features/history.md | FE | T |
| features/settings.md | FE | BE |
| features/professor.md | BE | FE |
| features/parent.md | BE | PM |
| features/class-files.md | FE | T |
| features/student-extras.md | FE | PM |
| features/qa.md | T | PM |

## The chapter template

Every chapter starts with:

```md
# <Title>

- Last checked against: `<short sha on main>`
- Covers: `<path>`, `<path>`, …
- Owner: see [README](../README.md#who-owns-what)

**Role guide:** [<role>, <term>](../role-guide.md#…) · …

**In this chapter:** [1 What it does](#1-what-it-does) · …
```

and has these sections, in this order:

1. **What it does**: in plain words, what a user sees.
2. **Where the code is**: a table of files (front end and back end), and the test files.
3. **Trace**: one action end to end, from the click to the database and back, each step linked to
   its lines, **with a Mermaid diagram** of it (a `sequenceDiagram` for a request, a `flowchart` for
   a decision, a `stateDiagram-v2` for something with states). The grade maths also keeps a
   **worked example** whose numbers come from running the functions.
4. **Decisions and why**: each choice, with the reason. A reason the code, the spec or an owner
   decision doesn't state is left out, not guessed.
5. **Likely questions**: a self-quiz. Each question is a folded block, answers as bullet points:

   ```md
   <details>
   <summary><b>"The question?"</b></summary>

   - answer bullet, with a link
   </details>
   ```

6. **Security and QA notes**: input checks, access checks, known gaps (with their board tasks), tests.
7. **AI provenance**: who and what wrote the code, from git ([ai-log.md](ai-log.md)).
8. **Self-check**: tick-boxes to answer out loud.

It ends with a link to its top and one to the role guide.

## The role guide's template

Each role has one section per term, `## <part>.<role> <name>`, and each section has, in this order:

1. **What to know**: the short version.
2. **Walkthroughs**: real code, then a table or list that explains it line by line. One action or one file each.
3. **Change this line**: a folded question for each change, with what happens. Make the change on a copy, run
   the tests, and write down what you saw. If nothing fails, say that too, and why.
4. **Questions**: folded, as in the chapters.
5. **Your files**: folded tables of every file the role answers for in that term: what it does, what uses it, and
   what stops working without it. Each source file is in one list only.

Headings are numbered (`### 1.3.2 Walkthrough 1: …`), so each has an address of its own. Every section starts
with links to its parts, the next term and its chapters, and every part ends with **↑ Back**.

## Rules for writing it

- **Every claim links to the file and lines it describes**, as
  `[file.js:12-20](../../../frontend/src/lib/file.js#L12-L20)`.
  - The role guide links to files and names the function instead. It covers the whole app, so line
    numbers there would go stale with almost every merge.
- **Code in the guide is copied, not retyped.** Put `<!-- excerpt: backend/app/… -->` on the line above the code
  block, with the file's path from the repository's root. The checker compares it with the file. Where lines are left
  out, write `// …`. Code that isn't ours gets `<!-- example -->`.
- **Never describe code that isn't there.** Planned work is called planned and named by its board task.
- **Bullets, not prose to memorise.**
- **Known bugs are stated plainly**, with their board task. Hiding one in a defense is worse than knowing it.
- **Ideas and fixes don't go here.** Bugs found while writing become board tasks (`AGENTS.md` §3).
- **Diagrams:** Mermaid inside the chapter for traces and flows; draw.io (`diagrams/*.drawio.svg`,
  plain-text labels, white background) only for the overview pictures. Every box names something
  that exists in the code. In a Mermaid `sequenceDiagram`, a message can't contain `;` or `#`.
- Check every link before committing:
  `node .claude/skills/defense-update/scripts/check-links.mjs` (add `--print` to see the first line each link points to). It checks that every
  file, line and heading a link names is there, and that every excerpt is still in its file.
- Check every Mermaid diagram renders: `npx -y @mermaid-js/mermaid-cli -i <chapter>.md -o <scratch>/out.md`
  (run on your own machine; never paste the diagrams into an online renderer).

## Keeping it up to date

The Claude Code skill [`defense-update`](../../.claude/skills/defense-update/SKILL.md) does it, inside a board task:

- **Trigger A, a major feature was merged:** `/defense-update feature`. It updates the chapters
  whose "Covers" paths changed since their "Last checked against" commit, and adds a chapter for a
  new feature folder.
- **Trigger B, a defense is 1–2 weeks away:** `/defense-update defense <prelim|midterm|final>`. It
  re-checks every chapter, refreshes that term's part of the role guide, and makes the PDF and the slides
  again.

Without Claude Code, follow the same steps in the skill file by hand.
