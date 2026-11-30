# Empty states — findings and draft wording (T-JM-20)

Agreed with the owner on 2026-11-30 (ES1 to ES5); not the spec yet. T-JM-20's first step: every list and screen checked for its
three empty cases, against the NN/g article, with wording to agree before the per-area PRs. The
agreed wording then goes into `SPEC.md` through `AGENTS.md` §2. Checked on 2026-11-30 on `main`
(after PR #166), with a brand-new student (no subjects), Ysa's seed data, and broken data, at 1440.

## Decisions (owner, 2026-11-30)

| # | Question | Decision |
| --- | --- | --- |
| ES1 | One shared pattern? | **Agreed. Yes:** a small `EmptyState` component in `frontend/src/components/`, composed from shadcn's `Empty` (title, one line of description, at most two actions), in its own first PR (`shared`). Every screen then uses it |
| ES2 | The wording in §3? | **Agreed: as drafted.** It follows the rules in §1 |
| ES3 | The Dashboard's "Recent Updates" shows made-up professor updates to every account, including a new one (§2, D4) | **Decided (owner, 2026-11-30): remove the made-up updates.** The recommendation was to leave them to T-1 (the real feed); the owner chose to take them out. Until T-1 builds the real feed, the card shows ES1's empty state |
| ES4 | Current Term Records says "No AT records for Midterm yet." once per criterion (§2, T1) | **Agreed. One message for the term** when it has no tasks at all; the per-criterion line stays when only some criteria are empty |
| ES5 | The "failed to load" case | **Agreed. Built with the API (T-JM-6)**, one area at a time, with `spec/api.md` §4's messages ("CompUGrade can't be reached" with "Try again"). Today the data is in the browser, so a screen can't fail to load except through damaged data, which the error boundary (T-25) and the "not found" messages already cover |

`docs/proposals/` is outside T-JM-20's listed Areas: this draft follows the other review drafts
there, and changes no code.

## 1. The rules (from the NN/g article)

Kate Kaplan, "Designing Empty States in Complex Applications: 3 Guidelines" (Nielsen Norman
Group, 2021):

1. **Say what's happening (system status).** An empty area must say whether nothing exists,
   nothing matches, or something went wrong. Never show "nothing here" while data is still
   loading (the article calls that "particularly harmful"): loading has its own state (T-JM-6:
   `Skeleton` or a spinner).
2. **Teach in place (learning cues).** One line on what the area will show and how it fills, at
   the moment the student sees it, instead of a tutorial.
3. **Give the way forward (direct pathways).** A button for the next step (Add subject, New rule,
   Clear search, Try again), not just a sentence describing it.

And: "Do not default to totally empty states." Every area says something.

House style for the wording: a short title that states the fact, one sentence that says how it
fills or what to do, one button. No blame ("You have no…"), no exclamation marks, the same
words as the buttons they point to.

## 2. Findings

N = never had data, R = no results (search or filter), F = failed to load or not found.

| # | Screen and area | Case | What it shows today | Finding |
| --- | --- | --- | --- | --- |
| D1 | Dashboard, Prelim Grade History | N | "Add a subject below and its grade history will show here." | Good message; no button (the button is further down the page) |
| D2 | Dashboard and My Subjects, Enrolled Subjects table | N | An empty table with its headers, then "No subjects yet. Use + Add subject to add your first one." | Says what to do, but inside a table with empty columns, and the button is above it |
| D3 | Enrolled Subjects, search or "Needs attention" with no match | R | "No subjects match this filter." | States the fact; no way to clear the filter from there |
| D4 | Dashboard, Recent Updates | N | Made-up updates ("Prof. Ana Cruz posted an official grade…") for every account, even a new one | Misleading for a new student. To be removed (ES3) |
| D5 | My Subjects, a semester with no subjects | N | The same as D2 | Doesn't say which semester is empty |
| S1 | Subject Detail, a term with no tasks yet | N | "No AT records for Midterm yet." for each criterion, gauges showing "—" and "0 official assessments recorded" | Repetitive (ES4); doesn't say that the professor's tasks appear here or that the student can add one (the "Add Custom Task" button is below) |
| S2 | Subject Detail, a class the student isn't in, or an unknown id | F | "Subject not found. This subject is not available for your account." | No way back on the page (the sandbox's version has "Back to My Subjects") |
| S3 | Subject Detail, a class whose rule was deleted | F | "This subject's grading rule no longer exists. Choose another rule on the Grade Rules page." | Says what to do; no link to Grade rules |
| B1 | Sandbox, a class the student isn't in | F | "Sandbox unavailable. This subject is not available for your account." with "Back to My Subjects" | Good |
| B2 | Sandbox, a term with no tasks | N | A full plan ("Score at least 90% on each of your 3 tasks left this term") built on one assumed task per criterion | Works, but doesn't say the tasks are assumed until step 2 |
| G1 | Grade rules, no rules at all | N | "No rules yet. Create one to start tracking how your grades add up." | Good; with the back end the templates mean it's rarely seen. "New rule" is at the top, not in the message |
| G2 | Rule page, unknown rule | F | "Rule not found. This rule may have been deleted. Go back to see all rules." with an "All rules" link at the top | Good; the link could sit in the message |
| X1 | Every screen, data that can't be read | F | The app-wide error screen with "Reload" (T-25) | Good |

Not checked here, for the per-area PRs: the sidebar's subject list for a new student, the sandbox
subject picker with no subjects, the rule dialogs' subject lists, and Settings' sessions list.

## 3. Draft wording

Each with the shared pattern (ES1): **title**, description, [button].

| # | Title | Description | Button |
| --- | --- | --- | --- |
| D1 | No grade history yet | Each subject's Prelim grade shows here after its first scored task. | [Add subject] |
| D2 | No subjects yet | Add the subjects you're taking this semester to track their grades. | [Add subject] |
| D3 | No subjects match | Try another search, or show all subjects. | [Clear search] / [Show all subjects] |
| D3b | Nothing needs attention | Subjects below 75% or missing a target show here. | — |
| D4 | No updates yet | Your professors' posted grades will show here. | — |
| D5 | No subjects in *Second Semester 2026–2027* | Add a subject for this semester, or pick another one above. | [Add subject] |
| S1 | No *Midterm* tasks yet | Your professor's tasks show here when they're posted. You can also add your own. | [Add custom task] |
| S2 | This subject isn't available | It may have been removed, or it belongs to another account. | [Back to My Subjects] |
| S3 | This subject's grading rule was deleted | Choose another rule for it on the Grade rules page. | [Go to Grade rules] |
| B2 | (a note above the plan, not an empty state) | No *Midterm* tasks yet, so this plan assumes one task per criterion. Change it in step 2. | — |
| G1 | No rules yet | A rule says how each part of your work adds up to your grade. | [New rule] |
| G2 | This rule isn't available | It may have been deleted. | [All rules] |
| F (each area, with T-JM-6) | *Your subjects* couldn't be loaded | Check your connection and try again. (`spec/api.md` §4's "You're offline" or "CompUGrade can't be reached" when that's the cause) | [Try again] |

D3b's "below 75% or missing a target" must match what "Needs attention" actually filters on;
that is checked in the subjects PR. S2 and G2 may become T-JM-21's "Not found" page instead (its
404 case), so they wait for T-JM-21's decision.

## 4. Order of the PRs, once agreed

1. `shared`: the `EmptyState` component (ES1), with a test.
2. One PR per area: `subjects` (D2, D3, D5), `dashboard` (D1), `term-records` (S1), `subject-detail`
   (S2, S3), `sandbox` (B2), `grade-rules` (G1, G2). Each with its `SPEC.md` wording, checked at
   375, 768, 1024 and 1440.
3. The F rows, with each area's move to the API (T-JM-6).
