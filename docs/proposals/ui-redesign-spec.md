# Spec text for the redesign, Simple view and the Help page

The exact changes to `SPEC.md` and `spec/` for T-JM-129, approved twice and applied on 2026-12-24
(`AGENTS.md` §2). It follows [`ui-redesign.md`](ui-redesign.md), approved 2026-12-24.

**Everything new is `[PLANNED]`.** Sentences about today's screens stay as they are until the launch
(T-JM-143). That task proposes the second set of changes: the tags become `[BUILT]`, and the lines
the redesign makes untrue are corrected (F1, F13, F14, F21, `SPEC.md` §2 and §6, and the menus in
`spec/roles/`).

## 1. `SPEC.md`

**"Where things are"**, two places: `F1–F28` becomes `F1–F30`.

**§1, Audience.** Before:

> - **Secondary:** professors and faculty, and parents and guardians (`[BUILT]`); high-school and elementary students, and school counsellors (future phases, `[PLANNED]`).

After:

> - **Secondary:** professors and faculty, and parents and guardians (`[BUILT]`); high-school and elementary students, with Simple view (F29, `[PLANNED]`); school counsellors (a future phase, `[PLANNED]`).

**§2, "Every school level".** Add at the end of the paragraph:

> Simple view (F29, `[PLANNED]`) is the student's own choice at any school level; a class never turns it on.

**§7.** Add as the last item:

> - **One thing at a time:** Simple view gives younger students bigger text and simpler screens, with the same grades — `[PLANNED]` (F29).

**§11.** Add as the last line:

> - **2026-12-24:** §1, §2, §7, F29 and F30 (`spec/features.md`), §5 (`spec/data-model.md`), `spec/api.md` §5.1, §5.2 and §6, and `spec/roles/parent.md` §3: Simple view, the Help page, and reading again only what a save changed, all `[PLANNED]` (T-JM-129, owner approved).

## 2. `spec/features.md`

**Under "## 3. Features"**, add before F1:

> **Simple view** (F29, `[PLANNED]`) shows F2 to F5, F7 to F9, F12, F13, F27 and F28 in its own simpler
> way. Those sections describe the Standard view.

**At the end of the file**, add:

> ### F29. Simple view — [PLANNED] (T-JM-139 to T-JM-142)
>
> A second way to see the student's screens, for younger students or anyone who wants less on the
> screen. The usual screens are called **Standard**. Simple view changes what is shown, never how a
> grade is worked out: the same record has the same teacher's grade in both.
>
> **Turning it on**
>
> - **The student chooses** (owner decision, 2026-12-24). Settings, Display has a second switch,
>   **Simple view**, off by default: "Bigger text and simpler screens, one thing at a time." Only a
>   student has it. It works together with Easier reading (F21).
> - **Creating a student account** asks "How should your screens look?", with **Standard** (chosen) and
>   **Simple**, and "You can change this anytime in Settings."
> - It is saved on the account, and applied before the first screen draws, as F21 says for Easier
>   reading. A professor's or parent's screens ignore it.
> - It changes the open screen at once, and the addresses are the same in both views. Nothing is
>   deleted by switching: draft scores, expected percentages and the sandbox's target are there again
>   in Standard.
>
> **Every Simple screen** has one main task and one main button. Buttons have an icon and words. Text
> is 16px or larger, with 14px only for small labels, and controls are at least 48px tall. Its short,
> kind sentences may end in an exclamation mark, unlike F23's. The API's messages, Settings and
> Standard screens it leads to (a deleted rule opens Grade Rules) keep their own wording.
>
> | Standard says | Simple view says |
> | --- | --- |
> | Official grade | Teacher's grade |
> | Expected grade | Grade with my scores |
> | Target grade | My goal |
> | Passing | Doing well |
> | Below passing | Needs help |
> | No grades yet | No scores yet |
> | Professor | Teacher |
>
> **The grade shown and its status.** A card shows the teacher's grade. With none, it shows the grade
> with the student's own scores, but not once the final grades are released (F27). The status is that
> of the grade shown (owner decision, 2026-12-24), so it can differ from Standard's, which follows the
> expected grade. "No scores yet" means there is no grade to show. If the rule has its own descriptors,
> Subject Detail adds "Your school calls this &lt;descriptor&gt;."
>
> **Left out** (one switch away in Standard): charts, search, filters, weights, draft scores,
> upcoming-task counts, and Grade Rules in the menu.
>
> **Menu:** Home, My Subjects, My Goal, Settings, Help and Log out.
>
> **Home** (`/student/dashboard`): "Hi, &lt;first name&gt;!", one next step, and a card for each subject
> of the current semester with its grade, status and **Open**. The next step is the first that applies:
>
> 1. No subjects: "Add your first subject."
> 2. A final grade is under review: "Check your grade in &lt;subject&gt;."
> 3. The grade shown is below passing in a subject that isn't closed, the lowest first:
>    "&lt;Subject&gt; needs a little help."
> 4. No subject has a score: "Add your first score."
> 5. Every subject is closed: "You're all done for this semester!" It opens My Subjects.
> 6. Otherwise: "You're doing well! See what you need for your goal." It opens My Goal.
>
> **My Subjects** (`/student/subject`): the same cards, each with **More**, which holds Remove (F5).
> "See older subjects" opens past semesters (F27).
>
> - **Add a subject** asks "What is your class code?", then **Find my class** and **Join**, with F4's
>   linking question and preview when they apply.
> - **I don't have a code** opens a short form: subject name, code, teacher, section and "How is it
>   graded?". It lists only the shared template rules, starting on the one the student used last.
>   With none used before, the student must choose: "Please choose a grading rule." It adds "Not
>   sure? Ask your teacher for a class code."
>
> **Subject Detail** (`/student/subject/:subjectId`)
>
> - Without `?term=` it opens on the last term that has a score, or the first term.
> - A gauge shows the grade, with a marker at my goal. "Grade with my scores" is a small line, shown
>   when it differs from the teacher's grade.
> - **My scores:** tasks under their criterion's name. A teacher's score is locked, "From your
>   teacher". The others have a box and **Save my score**, which answers "Score saved!". Leaving the
>   box saves too (F8).
> - **Ask my teacher** on a teacher's task is F28, with its form, evidence and statuses.
> - **More** holds attendance, changed scores and adding an own task.
> - **Under review:** "Your final grade is ready to check", the date if there is one, and each task to
>   check: "Your teacher has 15. You wrote 18." or "Your teacher has no score. You wrote 18." Where
>   the points come from is under More. **Finalized:** "Final grade" with a lock. A closed subject says
>   why, as F27 does.
>
> **My Goal**, in three steps
>
> 1. `/student/goal`, "Which subject?", lists the subjects whose sandbox is open. In Standard this
>    address opens My Subjects.
> 2. The sandbox's address asks "What grade do you want?": the rule's passing grade, 80, 85 and 90
>    (none below passing), or **Another number** from 0 to 100.
> 3. The answer:
>
> | Result | Says |
> | --- | --- |
> | Needed, 90 or less | "You need 88 or more out of 100 on your next 2 tasks." "You can do this!" |
> | Needed, above 90 | The same first sentence, then "That's a big goal. You can try a smaller one too." |
> | Already reached | "You already reached your goal!" |
> | Can't be reached | "This goal is too far for this term. The highest you can get is 82." |
> | No tasks left | "All your tasks have scores. Your grade is 84." |
>
> - Each open task shows its own number, "Quiz 3: 18 out of 20." Numbers needed are rounded up, so
>   scoring them always reaches the goal. The highest possible grade is rounded down.
> - **My goal is Subject Detail's target** for the term (F7). The sandbox's own target is never read
>   or changed.
> - **The plan uses saved scores alone** (owner decision, 2026-12-24): draft scores, upcoming counts and
>   expected percentages set in Standard are ignored, and kept.
> - A criterion with no task yet counts as one, and the answer says so: "This counts 1 Exam your
>   teacher hasn't added yet."
>
> **Help** (F30) shows about six short questions in place of the full page.
>
> ### F30. Help page (`/help`) — [PLANNED] (T-JM-136)
>
> - For a signed-in account of any role, from **Help** in the sidebar and from Settings' "Help &
>   Resources" on every section. It replaces both Help pop-ups.
> - It has a search box, topics, and questions that open to their answers. Each role sees its own:
>   - **Student:** Subjects and tasks, Grades and targets, Account settings
>   - **Professor:** Classes and students, Scores and final grades, Account settings
>   - **Parent:** Linking a student, Reading grades, Account settings
> - A search with no match says "No matching questions", with **Show all questions**.
> - Answers describe only what the app does. The CSV export that the old pop-up promised isn't
>   mentioned.

## 3. `spec/roles/parent.md` §3

Before: "The student's own status uses the expected grade."

After: "The student's own status uses the expected grade; in Simple view (`[PLANNED]`) it uses the grade
shown on the card (F29)."

## 4. `spec/data-model.md` §5, `profiles`, `display_preferences`

Before: "F21's choices, for example `{"reading": "easier"}`."

After: "F21's choices, for example `{"reading": "easier"}`, and Simple view, `{"view": "simple"}`
(F29, `[PLANNED]`)."

## 5. `spec/api.md`

**§5.1, `POST /api/register`, Accepts.** Add at the end:

> ; `displayPreferences`, optional, as in §5.2 `[PLANNED]` (T-JM-142)

**§5.2, `PATCH /api/profile`, Accepts.** Before: "(an object; each key given replaces its saved value,
the others stay)". After:

> (an object; each key given replaces its saved value, the others stay: `reading`, and `view` `[PLANNED]` (T-JM-139))

**§6**, add after "Reads are shared and reused, to stay inside §3's limits":

> - **A save reads again only what it changed** `[PLANNED]` (T-JM-127). Each write names the records it
>   changed, and only the open screens that show them read again: at once after the first save, then
>   at most once every 5 seconds while more saves follow, and once more after the last. The screen that
>   saved shows the API's answer at once. A write that names nothing refreshes every open screen.
>   A screen that can't refresh keeps its data and says "This page may be out of date.", with **Try
>   again**.

**§6, "Which endpoints each student screen uses".** Add two rows:

> | Simple view's Home, My Subjects and Subject Detail (F29) `[PLANNED]` | as the Standard screens at the same addresses; attendance and score changes only once More is open | as the Standard screens |
> | My Goal (F29) `[PLANNED]` | `enrolments`, `enrolments/{id}` | `PATCH enrolments/{id}/terms/{term}` (`desiredFinalGrade` only) |
