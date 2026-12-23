# Proposal: the UI redesign and Simple view

Written 2026-12-24 from a design conversation with the owner, who approved it the same day. Built as
[`ui-redesign-plan.md`](ui-redesign-plan.md) says.
**None of this is the spec.** Each change to `SPEC.md` or `spec/` goes through the protocol in
`AGENTS.md` §2.

Source design: Figma Make, "Redesign Ideas (Copy)"
(https://www.figma.com/make/IOgXdUhbeCSKquZ6tJEfvw/). It has a **Standard** version of every screen
and a **Junior** version of four. In the app, Junior is called **Simple view** (§5).

Marks used below: **[Owner]** is a decision the owner made on 2026-12-24. **[Proposed]** is a call
made while writing this document, for the owner to check. §12 lists every one.

## 1. Why

- The app works, but its screens carry a lot at once. The redesign gives them a calmer, more
  consistent look.
- CompUGrade is meant for elementary and high-school students as well as college students
  (`SPEC.md` §2). Today a ten-year-old gets the same screens as a college student: criteria weights,
  two gauges, a plan chart and a planning table.

**Goals**

- Every screen in the new look, with **every feature the app has today still there in Standard**.
- A Simple view that a younger student can use without help: read a grade, enter a score, set a goal
  and see what they need.
- The same grades in both. Simple view changes what is shown, never how a grade is worked out.

**Non-goals**

- New grading rules, new roles, a dark theme, or a new logo or name.
- A Simple view for professors or parents.
- Redesigning how the class record works. It was rebuilt on 2026-12-03 and only gets the new colours.

**Anti-goals: the redesign has failed if**

- a Standard user can't find something they could do before
- Simple view shows a number that differs from Standard's for the same thing, or a number that
  depends on a setting the student can't see
- the new look brings back small or pale text

## 2. Approaches considered

| Question | Options | Chosen |
| --- | --- | --- |
| How Simple view turns on | (a) the student chooses; (b) automatically from the class's school level; (c) a separate kind of account | (a) **[Owner]**. (b) would also contradict `SPEC.md` §2, which says a school level never changes the app's screens |
| How Simple view is built | (a) its own page layouts over the same data, saving and grade code; (b) the Standard pages with parts hidden; (c) the Standard pages with bigger text | (a) **[Proposed]**. (c) doesn't make anything simpler. (b) puts two designs in every file, so a change to one can break the other |
| How the redesign goes live | (a) one area at a time, each merged to `main`, which deploys it; (b) everything on one redesign branch, merged to `main` once at the end | (b) **[Owner]**. Users see one change, never a mix of old and new. The cost is keeping the branch up to date with `main` (§8.1) |
| Fonts | (a) keep Khand and General Sans; (b) the Figma's Manrope and DM Sans | (a) **[Owner]**. `AGENTS.md` §7 allows only those two, they carry the brand, and new font files would go over the 200 kB font budget |

## 3. The look

An evolution of today's design: the same blue, yellow and white, with a darker ink, rounder cards and
a narrower sidebar. Everything goes through the tokens in `frontend/src/index.css`, so most of the new
look arrives on every screen in one step.

### 3.1 Tokens that change

| Token | Today | New | Contrast, measured |
| --- | --- | --- | --- |
| `--foreground`, `--official` and the other `#2c2c2c` text tokens | `#2c2c2c` | `#202638` | 13.8 on the page, 13.4 on the sidebar |
| `--primary` and its copies (`--secondary-foreground`, `--accent-foreground`, `--sidebar-primary`, `--criteria-1`) | `#406093` | `#3c64a1` | 5.4 on the page; white on it, 6.0 |
| `--background` | `#f4f7f9` | `#f2f5f9` | — |
| `--secondary`, `--accent` | `#e6edf9` | `#eaf0f9` | primary on it, 5.2 |
| `--border` | `#e2e8f0` | `#dce3ed` | decoration only |
| `--sidebar`, `--highlight` | `#fff799` | `#fff49a` | primary on it, 5.3 |
| `--sidebar-accent` (the active item) | white at 42% | `#fffbd1` | primary on it, 5.7 |
| `--destructive` | `#ab4f44` | `#a84d42` | 4.6 on `--warning-soft`, where today's is 4.46 and misses AA |
| `--criteria-3` and its `-on` | `#4c8ce4`, white text | `#5594e8`, `#202638` text | 4.9, where today's is 3.4 and misses AA |
| `--radius` (controls) | 8px | 10px | — |
| `--radius-xl` (cards) | 12px | 16px | — |
| `--sidebar-width` | 310px | 264px | — |
| The class record's tints that use the primary colour | from `#406093` | from `#3c64a1` | check every pair again |

### 3.2 Where the Figma isn't copied

The rules in `AGENTS.md` §7 win over the drawing:

- **Text size.** Most Standard text in the Figma is 7 to 13px. The app keeps its roles: 14px at least,
  and 12px only for chart axes, badges and eyebrow labels.
- **Pale text.** These Figma pairs miss AA (4.5), so today's tokens stay: green text (3.7), coral on
  coral (4.39), the logout button (2.79), light grey on white (2.77), muted on the page (4.44) and
  yellow on yellow (4.25).
- **Touch size.** 44px at least on phones, tablets and touch screens.
- **Bell.** The Figma draws a red dot on it. The bell does nothing yet (T-2), so it gets no dot.
- **Sample data.** Names, grades and counts in the Figma are examples and are never copied.

## 4. Standard: nothing is lost

**Rule [Owner]: every feature on a screen today is on the redesigned screen.** Where the Figma leaves
one out, it is added in the new style. Each task's pull request copies its rows from the table below
as a checklist, compares them with the screen's section in `spec/`, and ticks each one. If the spec
lists something this table missed, the spec wins and it stays.

| Screen | Must still be there (bold: missing or reduced in the Figma) |
| --- | --- |
| Frame: sidebar, header, footer | subject list with codes, Remove subject and its confirmation; the sandbox's subject picker; **the icon-only sidebar and its pop-out**, Ctrl/⌘+B; the phone menu; loading, error and empty lines; the What's new link; **the QA task button on the test site** |
| Dashboard | semester badge; all-subjects history chart with term switch, subject chips and click-to-task; **the chart's table view**; subjects table with filter, search and Add subject; Recent Updates' empty state |
| My Subjects | semester picker with past semesters; **the "Your own subject" badge**; Add subject by hand and by class code; **linking an own subject while joining, with its preview**; **past semesters read-only** |
| Subject Detail | term tabs; target; official and expected gauges; term records with scores, custom tasks and the official breakdown; history chart with the plan line; score changes; **every attendance session**, not only a count; **the target-reached celebration**; `?task=` and `?term=` links |
| Subject Detail, end of semester (F27) | **final grade under review and finalized; "Check before <date>"; the grade review; the reopened reason; the two task groups; the closed messages** |
| Questions about a score (F28) | **the More menu; the form with evidence; the question's status; See your question** |
| Sandbox | target; upcoming tasks and expected % for each criterion; draft scores; all five results; plan chart; score needed on each task; saving, and Try again; **the closed message** |
| Grade Rules | list, search, duplicate, delete with replacement; pill editor with **three levels and dragging**; pie, table and formula views; the rule's real settings: **conversion (none, linear base, table), component totals, empty tasks, rounding, passing grade, grade scale, descriptors**. The Figma's own options ("Zero-based", "Transmuted (50-base)", "2 decimal places") aren't the app's and aren't used |
| Settings | every section in F14, with **guardian email, removing a linked parent, when a link code stops working, and the password asked before deleting an account** |
| Sign-in | the four forms' checks and messages; **the try-it hero, editable, for student and professor; the demo-account hint; Choose a new password** |
| Professor | classes; students and missing tasks; join code; class settings; **the Final grades tab; the questions list**; the class record with **course outcomes, sorting, collapsing, the header menus, change history, paste and the keyboard shortcuts** |
| Parent | linking by code, **by guardian details, and by name with student number**; requests; official grades; **"Under review" and "Final" badges** |
| Not drawn in the Figma | **Not found, the error screen, What's new**: they take the new tokens and keep their content |

**Left out because the app already dropped them:** the ten admin pages, "Requests awaiting
verification" and "Waiting for the school to confirm".

### 4.1 New things the Figma adds

| Item | Decision |
| --- | --- |
| Help page, replacing the Help pop-up | **Build [Owner]** (§4.2) |
| Weekly summary, default grading period, grade display setting | **Not now [Owner]** |
| My Subjects tiles: total, on target, needs attention | **Left out [Owner].** Each term has its own target, so "on target" has no single meaning for a whole subject, and the table already has a "needs attention" filter with its count |

### 4.2 The Help page

`/help`, for a signed-in account of any role **[Proposed]**. Today's Help is the student's only.
It has a search box, topic cards and questions that open. Settings' own Help button leads to it too,
which also fixes Help opening only from Security (AUDIT B2).

- Each role sees its own questions. Answers describe only what the app does.
- Today's pop-up promises "Export your gradebook anytime as a CSV", which doesn't exist. The page
  leaves that sentence out, so T-3 closes by its second option **[Proposed]**.
- Simple view has its own short version (§5.4).

## 5. Simple view

### 5.1 Turning it on

- **Settings, Display:** a second switch, **Simple view**, off by default. "Bigger text and simpler
  screens, one thing at a time." It works together with Easier reading.
- **Creating a student account:** after choosing Student, "How should your screens look?" with
  **Standard** (chosen) and **Simple**, and "You can change this anytime in Settings."
- It changes the open screen at once. The addresses are the same in both views, so links and
  bookmarks work in either, and switching keeps the student's place.
- **Nothing is deleted by switching.** Draft scores, expected percentages and the sandbox's own target
  stay saved, and are there again in Standard.
- It is saved on the account, as Easier reading is: `display_preferences` gets
  `"view": "simple"`. No migration. A professor's or parent's screens ignore it.

### 5.2 Rules for every Simple screen

- One main task per screen, and one main button.
- Every button has an icon and words. Sentences are short and kind.
- Text is 16px or larger, with 14px only for small labels. Controls are 48px or taller.
- A colour never carries a meaning alone.
- Error messages from the API are shown as they are, even where they say "professor" **[Proposed]**.

| Standard says | Simple view says |
| --- | --- |
| Official grade | Teacher's grade |
| Expected grade | Grade with my scores |
| Target grade | My goal |
| Passing | Doing well |
| Below passing | Needs help |
| No grades yet | No scores yet |
| Professor | Teacher |

**Status follows the teacher's grade [Owner]**, because that is the grade on the card. Standard's
follows the expected grade, so the same subject can say "Needs help" in one view and "Passing" in the
other. Each is right for the grade beside it. If the rule has its own words, such as DepEd's
"Connecting", Subject Detail shows them on a small line: "Your school calls this Connecting."
**[Proposed]**

**With no teacher's grade yet**, the card shows "Grade with my scores" instead, and the status follows
that. A subject the student added themselves never gets a teacher's grade, so without this it would
say "No scores yet" forever. "No scores yet" means there is no score of either kind **[Proposed]**,
found while writing the plan.

### 5.3 What is in and what is out [Owner]

| Item | In Simple view |
| --- | --- |
| Term tabs | Yes |
| Adding a subject without a class code | Yes, as a small link |
| Removing a subject; past semesters | Yes, inside My Subjects |
| Final grade status, the grade review, asking about a score | Yes, in simple words |
| "You already reached it" and "can't be reached" results | Yes |
| Grade with my scores | One small line |
| Attendance, score changes, adding own tasks | Folded under **More** |
| Help | Yes, a short version |
| Charts, search, filters, weights, draft scores, upcoming-task counts | No. They are one switch away in Standard |
| Grade Rules in the menu | No |

### 5.4 The screens

**Menu:** Home, My Subjects, My Goal, then Settings, Help and Log out. The sidebar is 320px wide.

**Home** (`/student/dashboard`)

```
Hi, Lian!
┌ Your next step ─────────────────────────────┐
│ Ethics needs a little help.   [ Open Ethics ]│
└──────────────────────────────────────────────┘
┌ Ethics ───────────── Teacher's grade 72.4 ──┐
│ Needs help                         [ Open ]  │
└──────────────────────────────────────────────┘
```

"Your next step" is the first line that applies **[Proposed]**:

1. No subjects: "Add your first subject."
2. A final grade is under review: "Check your grade in Ethics."
3. A grade shown is below passing in a subject that is still open, the lowest first: "Ethics needs a little help."
4. No subject has a score yet: "Add your first score."
5. Every subject is closed: "You're all done for this semester!" It opens My Subjects.
6. Otherwise: "You're doing well! See what you need for your goal." It opens My Goal.

**My Subjects** (`/student/subject`): the same cards, each with a small **More** that holds Remove.
Then **Add a subject**, and "See older subjects" for past semesters, which stay read-only.

- **Add a subject** asks "What is your class code?", then **Find my class**, then **Join**. If the
  student already tracks that class themselves, the linking question and its preview appear here too.
- **"I don't have a code"** opens a short form: subject name, code, teacher, section (filled in when
  known) and "How is it graded?". See §5.5, rule 4.

**Subject Detail** (`/student/subject/:id`)

```
Ethics · Teacher Ana Lim            [ Plan my goal ]
( Prelim )  Midterm   Finals
        Teacher's grade  72.4   ◔  goal 85
        Grade with my scores: 73.1
My scores
┌ Quiz 1        15 / 20   🔒 From your teacher ┐
┌ Quiz 2     [ 18 ] / 20   [ Save my score ]   ┐
▸ More: attendance, changed scores, add my own task
```

- It opens on the latest term that has a score, or the first term if none has one **[Proposed]**.
  Standard keeps opening on the first.
- Scores are grouped under their criterion's name, without weights.
- "Grade with my scores" is a small line, shown only when it differs from the teacher's grade. With no
  teacher's grade it takes the gauge (§5.2).
- **Save my score** answers "Score saved!". Leaving the box also saves, as in Standard, so a typed
  score is never lost.
- A teacher's task in a teacher's class has **Ask my teacher**: the same form, evidence and statuses as
  F28.
- **Under review:** "Your final grade is ready to check", with the date if there is one, then each
  task to check: "Your teacher has 15. You wrote 18." The points breakdown is under More.
  **Finalized:** "Final grade" with a lock, and nothing to type in.
- The celebration works as in Standard.

**My Goal:** three steps.

1. "Which subject?" at a new address, `/student/goal`. In Standard that address goes to My Subjects.
   Subjects that are closed aren't offered.
2. "What grade do you want?" at the sandbox's address: the subject's passing grade, 80, 85, 90, and
   **Another number** (0 to 100). The Figma's fixed 75 becomes the rule's own passing grade.
3. The answer:

| Result | Says |
| --- | --- |
| Needed, 90 or less | "You need 88 or more out of 100 on your next 2 tasks." "You can do this!" |
| Needed, above 90 | The same sentence, then "That's a big goal. You can try a smaller one too." |
| Already reached | "You already reached your goal!" |
| Can't be reached | "This goal is too far for this term. The highest you can get is 82." |
| No tasks left | "All your tasks have scores. Your grade is 84." |

Below the answer, each open task shows its own number: "Quiz 3: 18 out of 20." Then **Try another
goal**. Needed numbers are rounded **up** to a whole number, so scoring what is shown always reaches
the goal.

**Settings** keeps every section and gets the Simple menu and larger controls. Its wording isn't
simplified in this round **[Proposed]**. **Help** has about six short questions, such as "What is my
teacher's grade?" and "How do I add my score?".

### 5.5 Rules that keep Simple view's numbers right

The code showed four places where hiding a control isn't enough. Rules 2 and 4 are **[Owner]**; 1 and 3
are **[Proposed]**.

1. **One goal, two stored targets.** Subject Detail and the sandbox each store a target for a term.
   My goal reads and writes Subject Detail's (`desiredFinalGrade`), and passes it to the plan. The
   sandbox's own target is never read or changed.
2. **The plan ignores hidden settings.** Draft scores, upcoming counts and expected percentages set in
   Standard would change the answer with nothing on screen to explain it. Simple view plans from the
   saved scores alone, through one pure, tested function in `frontend/src/lib/sandbox.js`.
3. **Guessed tasks are named.** The plan counts one task for a criterion that has none yet, such as
   the exam. The answer says so: "This counts 1 Exam your teacher hasn't added yet."
4. **A subject added by hand needs the right rule.** Today's form starts on the student's last rule, or
   on the first in the list, which can be a college rule. In Simple view the picker lists the shared
   templates. It starts on the last one used, and otherwise the student must choose. Only one DepEd
   template exists so far (English, Filipino, Math, Science, AP, GMRC/VE), so the form says: "Not sure?
   Ask your teacher for a class code." The other DepEd subject groups are still to be added
   (`spec/grading-rules.md` §4).

A rule that was deleted still leads to the Grade Rules page, which opens in its Standard layout.

## 6. How it is built

- **Choosing the view:** `view` joins `reading` in `useDisplayPreferences.js`. Each student address
  shows its Standard or its Simple page. Simple pages load only when used, so the entry script stays
  within its 350 kB budget.
- **Simple pages** go in `frontend/src/pages/student/simple/`, their parts in
  `frontend/src/features/simple-view/`.
- **Shared, never copied:** the hooks that read data, `frontend/src/lib/` for every grade, and the
  existing dialogs. Saving a score lives inside `CurrentTermRecords.jsx` today; it moves to a hook
  that both views use, in its own commit, with its tests passing before and after.
- **New pure functions, with tests:** the next step (§5.4) and the plan without hidden settings
  (§5.5).
- **Back end:** `UpdateProfileRequest` allows `view: simple`. Registering accepts the same optional
  `displayPreferences`, so the choice is saved with the account and not in a second request that could
  fail alone.
- **No new dependency and no migration.**

## 7. Spec changes needed

Each is written out word for word and confirmed through the protocol in the first task.

| File | Change |
| --- | --- |
| `SPEC.md` §1 | The audience line: high-school and elementary students are no longer only a future phase, because Simple view is for them |
| `SPEC.md` §2, §7 | Simple view exists and is the student's choice; a school level still changes no screens |
| `spec/features.md` | New F29 (Simple view) and F30 (Help page). F1 (the choice when registering), F13 (menu, Help), F14 and F21 (the switch). A pointer to F29 in F2 to F5, F7 to F9, F12, F27 and F28 |
| `spec/roles/parent.md` §3 | The student's status uses the expected grade in Standard and the teacher's grade in Simple view |
| `spec/api.md` §5.1, §5.2; `spec/data-model.md` §5 | `view` in `displayPreferences`; registering accepts it |
| `spec/api.md` §6 | The table of what each student screen reads and writes: the Simple view pages, and My goal |

`AGENTS.md` §5 (the new folders) and `docs/BEHAVIOUR_CHECKLIST.md` (a Simple view section) change with
the tasks that need them.

## 8. Tasks, in order

Each is one board task and one pull request. The board is on the `board`
branch, and is edited only when the owner asks.

| # | Task | Depends on |
| --- | --- | --- |
| 1 | Spec text for this proposal, and the board tasks | This document merged |
| 2 | Tokens, sidebar, header, footer, and shared parts (cards, tables, badges, gauge) | 1 |
| 3 | Dashboard and My Subjects | 2 |
| 4 | Subject Detail, term records, grade review, questions | 2 |
| 5 | Sandbox | 2 |
| 6 | Grade Rules | 2 |
| 7 | Settings and sign-in | 2 |
| 8 | Help page | 2 |
| 9 | Professor workspace; the class record gets colours only | 2 |
| 10 | Parent portal | 2 |
| 11 | Simple view: the saved setting, the menu, Home and My Subjects | 3, 7 |
| 12 | Simple view: Subject Detail | 4, 11, and T-JM-127 on `main` |
| 13 | Simple view: My Goal and Help; then the switch appears in Settings | 5, 8, 12 |
| 14 | Simple view when registering | 13 |
| 15 | The launch: documents, the full check, and the merge into `main` | 2 to 14 |

Tasks 11 and 12 come before the switch exists, so they are checked by setting the value directly.

### 8.1 One launch at the end [Owner]

- **Task 1 goes to `main`** as usual: it is documents only, and marks the new spec text `[PLANNED]`.
- **Tasks 2 to 14 go to a redesign branch**, `Manla_feat-ui-redesign`, made from `main` after task 1.
  Each task still has its own branch and pull request, opened into the redesign branch instead of
  `main`. CI runs on every pull request, whatever branch it goes into.
- **Only `main` deploys**, on Vercel and on Render, so the live site keeps today's look until the end.
- **`main` is merged into the redesign branch** before each task starts. Fixes for the live site still
  go to `main`. New features on student screens wait until the launch, or they would be built twice.
- **The launch** is one pull request from the redesign branch to `main`, once tasks 2 to 14 are done,
  the whole of `docs/BEHAVIOUR_CHECKLIST.md` has been walked through, and the owner has tried every
  role. It is a merge commit, so one revert brings the old look back. There is no migration to undo.
- This is an exception to `docs/TEAM_WORKFLOW.md`'s short branches into `main`, for the redesign only.

## 9. How each task is checked

- Its keep-list (§4) ticked in the pull request, with before and after screenshots at 375, 768, 1024
  and 1440.
- Easier reading on: no sideways scroll or clipped text at those widths and at 320.
- Contrast measured for every new colour pair, 4.5 at least for text.
- Lint, format, build with the size check, unit tests and the end-to-end tests.
- For Simple view: a test that both views show the same teacher's grade for the same record, and that
  drafts and hidden settings don't change its plan.
- Before Simple view is announced, two or three younger students try four things without help: find a
  grade, save a score, set a goal, and join a class **[Proposed]**.

## 10. Risks

- **A long branch drifts from `main`.** Merging `main` in before each task and holding back other
  student-screen work keep conflicts small (§8.1).
- **A big launch hides problems until late.** Each task is checked on its own (§9), and the whole app
  once more before the launch.
- **Saving many scores quickly.** Each score saved on Subject Detail makes the page read its data
  again: 7 requests in a professor's class, so the ninth save in a minute would pass the limit of 60.
  Today's screen has this too. T-JM-127 fixes it for every screen, before task 12.
- **The defense guide and QA tasks** describe today's screens. Both need an update afterwards, as
  tasks of their own.
- **Younger children and privacy.** Simple view invites students under 18. Their consent to use the
  app is a future task, T-JM-128 **[Owner]**, not part of the redesign. It should be settled before
  Simple view is promoted to elementary schools.

## 11. Left to the builder

- Exact spacing inside each card, icons, and small wording changes that keep the meaning in §5.2.
- How the shared parts are split into components.
- The Help page's questions, checked against the spec.

## 12. For the owner to check

**Decided by the owner, 2026-12-24:** Standard loses nothing; the student turns Junior on; the table in
§5.3; status from the teacher's grade; the Help page instead of the pop-up; weekly summary, default
grading period and grade display not now; the student picks the template for a subject added by hand;
Simple view's plan ignores settings made in Standard; the name Simple view; the fonts stay; one launch
at the end; no My Subjects tiles; consent for younger students is a future task.

**Calls made while writing, approved with the document.** The one marked new came with the plan:

1. My goal is Subject Detail's target, and guessed tasks are named (§5.5).
2. Help is for every role, and drops the CSV promise, which closes T-3 (§4.2).
3. What "Your next step" picks, and Subject Detail opening on the latest term with a score (§5.4).
4. Settings keeps its Standard wording, and API messages keep the word "professor" (§5.2, §5.4).
5. The rule's own status words on a small line (§5.2).
6. Simple view is tried by a few younger students before it is announced (§9).
7. **New:** with no teacher's grade, Simple view shows the grade with the student's own scores (§5.2),
   and Home has a line for when every subject is closed (§5.4).
