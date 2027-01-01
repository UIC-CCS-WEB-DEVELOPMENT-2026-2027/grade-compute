# Spec text for the student workflow (T-JM-187 to T-JM-193, T-1, T-2)

The exact changes to `SPEC.md` and `spec/` for changes 2 to 8 of the student workflow review
(2026-12-30). **Approved by the owner twice, and written in the spec with the task that built each
part, from 2026-12-30 to 2027-01-01.** Kept as a record: where it differs, the spec is right. Change 1, the
sandbox bug (T-JM-186), needed no spec change.

Each part is written as built, and goes into the spec in its own task's pull request, so the spec
never describes something the app doesn't do yet.

## Decisions

The owner chose the recommended answer to all three (2026-12-30), and the text below follows them.

| # | Question | Recommended | The other choice |
| --- | --- | --- | --- |
| D1 | When a student changes a subject's rule, what happens to tasks whose criterion isn't in the new rule? | The student chooses where each group of tasks goes. A criterion with the same name is chosen for them | The tasks stay saved but stop counting. Simpler to build, but moving from one template to another would lose most of the grade |
| D2 | Does the bell remember what the student has already seen? | Yes, in one new column, `profiles.updates_seen_at` (a migration, LOCK-data), so it is the same on every device | No: the bell only opens the list, with no dot. No migration |
| D3 | Where does the whole-course goal go? | On the sandbox page, under the term's plan, where the student already plans | On Subject Detail, which is already the longest page |

## 1. T-JM-187: Add subject asks for the grading rule

**Why:** a new student's form starts on the first rule in the list, so any subject can be saved with
"Standard IT Rule (70/30)" without the student noticing.

The "After" text was reworded on 2026-12-30 ("this semester", "With none yet"), because the form only
sees this semester's subjects. Its first approval: the owner, 2026-12-30.

**`spec/features.md` F4, Fields.** Before:

> - **Fields:** subject code, subject name, professor name, section, grading rule. The rule picker starts on the rule of the student's most recently added subject.

After:

> - **Fields:** subject code, subject name, professor name, section, grading rule. The rule picker starts on the rule of the student's most recently added subject this semester. With none yet, it starts on "Choose a rule" and the student must choose: "Please choose a grading rule.", as in Simple view (F29).

## 2. T-JM-188: open on the latest term with a score

**Why:** Standard always opens on Prelim, also during Finals. Simple view already opens on the latest
term.

**`spec/features.md` F7.** Before:

> - term tabs (`?term=`)

After:

> - term tabs (`?term=`). Without `?term=` it opens on the last term that has a score, official or the student's own, or the first term. A score saved in another term doesn't move the student off the open one

**`spec/features.md` F2.** Before:

> - all-subjects grade-history chart: term switch, subject chips, and clicking a point opens that task

After:

> - all-subjects grade-history chart: term switch, starting on the last term that has a score in any of the subjects, subject chips, and clicking a point opens that task

**`spec/features.md` F9, Where.** The sandbox opened from the sidebar has the same problem. Add at the end of the line:

> Without `?term=` it opens on the same term as Subject Detail (F7).

## 3. T-JM-189: a task and its score in one step

**Why:** a score needs its task added first, then another box further down the page. Two scores
take 10 taps and 13 fields for a new student.

**`spec/features.md` F8.** Before:

>   - the student can add custom tasks

After:

>   - the student can add custom tasks: criterion, name, maximum score and, if they have it, their score. **Save** closes the form; **Save and add another** keeps it open on the same criterion, ready for the next name

**`spec/features.md` F8, Saving.** Add at the end of the paragraph:

> A custom task added with a score is saved first, then its score. If only the score fails, the task shows with the score still in its box, the reason, and Try again.

**`spec/features.md` F29, Subject Detail, More.** Before:

> - **More** holds attendance, changed scores and adding an own task.

After:

> - **More** holds attendance, changed scores and adding an own task, with its score if they have it (F8).

## 4. T-JM-190: your next step on the Standard Dashboard

**Why:** the page promises "Your subjects, progress, and next step." and shows no next step.

**`spec/features.md` F2.** Add after the current-semester badge:

> - **Your next step** (T-JM-190): one card above the grade history, with one thing to do and one button. It shows the first that applies, in Simple view's order (F29):
>
> | When | Says | Button |
> | --- | --- | --- |
> | No subjects | "Add your first subject." | Add subject |
> | A final grade is under review (F27) | "Check your final grade in &lt;code&gt;." | Open &lt;code&gt; |
> | A subject that isn't closed is below passing, the lowest first | "&lt;code&gt; is below passing. See what you need." | Open the sandbox (that subject's) |
> | No subject has a score | "Add your first score." | Open &lt;code&gt; |
> | Every subject is closed | "Every subject this semester is closed." | My Subjects |
> | Otherwise | "Plan the grade you want." | Target Grade Sandbox (its subject picker) |
>
>   "Below passing" is the status in the subjects table, from the expected grade, so the card and the table always agree. Simple view uses the grade it shows instead (F29).

## 5. T-JM-191: a student changes their own subject's rule

**Why:** a subject saved with the wrong template can't be moved to another rule. The student has to
remove it and lose its scores.

**`spec/features.md` F7.** Add after the link to the sandbox:

> - **Change rule** (T-JM-191), on the student's own subject while it is open (F27). The dialog lists the rules the student can use. Once one is chosen it shows:
>   - each term's expected grade and the final one, now and with the new rule
>   - each criterion that has tasks, and the criterion they move to. One with the same name is chosen to start with; for the others the student picks one, or "Don't count these"
>   - how many tasks stop counting, if any
>
>   **Change rule** saves it and **Cancel** changes nothing. No task or score is deleted: tasks that don't count stay saved, and the next Change rule lists them under "Not counted now". Targets and draft scores stay; upcoming counts and expected percentages start again, because they belong to the old criteria. A subject in a professor's class follows the professor's rule and has no button.

**`spec/api.md` §5.4.** Add a row after `PATCH /api/enrolments/{id}`:

> | `PATCH /api/enrolments/{id}/rule` | its student | `computationRuleId`; `moves`: `{criterionKey: newCriterionKey or null}`, one for each criterion that has tasks (null: not counted) | the record. The rule and the tasks change together or not at all (T-JM-191) | 403: "Your professor chooses this class's rule."; 403 when the subject is closed (§5.10); 422: a rule the student can't use; 422 (`moves`): "The tasks changed since you opened this. Look at the change again." |

**`spec/api.md` §6, the Subject Detail row.** Add `rules` to its reads and
`PATCH enrolments/{id}/rule` to its writes.

## 6. T-1, T-2 and T-JM-192: updates, the bell and the menu

**Why:** the Dashboard's updates card is always empty, the bell and the arrow beside the name do
nothing, and Settings has three notification switches that nothing reads.

**`spec/features.md` F2a.** Replace the whole section:

> ### F2a. Recent Updates — [BUILT] (T-1)
>
> What happened in the student's professors' classes in the last 14 days, newest first, at most 30.
> The Dashboard's card shows the newest five, and the bell (F13) all of them. Each opens its subject
> at that task, or at its final grade.
>
> | What happened | Says |
> | --- | --- |
> | A first official score | "New score in IT101: Quiz 1, 18 out of 20." Several in one class on one day are one update: "3 new scores in IT101: Quiz 1, Quiz 2 and Exam." |
> | A changed official score | "Your score changed in IT101: Quiz 1, from 15 to 18." or "Your score was removed in IT101: Quiz 1." |
> | Final grades released | "Your final grade in IT101 is ready to check." |
> | Final grades finalized | "Your final grade in IT101 is final." |
> | Final grades reopened | "Your professor reopened the grades in IT101." |
> | A question answered (F28) | "Your professor answered your question about Quiz 1 in IT101." |
>
> The student's own changes aren't updates, a class the student left has none, and nothing is
> emailed. With no updates, F23's "No updates yet". Simple view shows them only in the bell, and says
> "teacher".
>
> - **Files:** `frontend/src/features/updates/`, `frontend/src/pages/student/StudentDashboard.jsx`

**`spec/features.md` F13.** Replace the "Header" and "Known issues (AUDIT B13)" lines:

> - **Header:** user initials.
>   - **The bell** (T-2), for a student: opens Recent Updates (F2a). A dot, and "2 new" for screen readers, mark updates since the student last opened it, on any device.
>   - **The menu beside the name** (T-2), for every role: Settings, Help and Log out.

**`spec/features.md` F14.** Remove this line:

>   - Notifications (toggles, saved at once)

and add in its place:

>   - No Notifications section (T-JM-192): nothing sends notifications yet, so there is no switch for them. The saved choices stay on the account (`spec/data-model.md` §5)

**`spec/features.md` F21.** Two places: "after Notifications" becomes "after Security", and "The switch
saves at once, like the Notifications toggles." becomes "The switch saves at once."

**`spec/features.md` F23, the Recent Updates row.** Before:

> | Dashboard, Recent Updates (F2a) | No updates yet | Your professors' posted grades will show here. | — | [BUILT] |

After:

> | Dashboard and the bell, Recent Updates (F2a) | No updates yet | New scores and final grades from your professors show here. | — | [BUILT] |

**`spec/api.md` §5.3.** Add two rows:

> | `GET /api/updates` | student | — | `{updates: [{kind, at, enrolmentId, subjectCode, term, tasks: [{id, title, score, maxScore}], from, to}], unseen}`: the last 14 days in the student's professors' classes, newest first, at most 30. `kind` is `new_scores`, `changed_score`, `released`, `finalized`, `reopened` or `answered` | — |
> | `POST /api/updates/seen` | student | — | 204. The updates so far count as seen | — |

**`spec/data-model.md` §5, `profiles`.** Add after `display_preferences` (D2):

> | `updates_seen_at` | timestamp, null | When the student last opened Recent Updates (F2a). Null means never |

**`spec/data-model.md` §5, `profiles`, `email_notifications`.** Before:

> The three Settings toggles (F14), with today's defaults

After:

> Three notification choices, with their defaults. Settings doesn't show them while nothing uses them (F14)

**`SPEC.md` §2, "Features the UI already points to".** Before:

> - **Features the UI already points to:** a real "Recent Updates" feed, and the header bell and
>   profile menu (AUDIT B13). Not built yet (T-1, T-2). The CSV export (T-3) isn't built either; Help
>   no longer mentions it (F30).

After:

> - **Features the UI already points to:** the "Recent Updates" feed, and the header's bell and
>   profile menu (AUDIT B13), are built (T-1, T-2; F2a, F13). The CSV export (T-3) isn't; Help no
>   longer mentions it (F30).

## 7. T-JM-193: a goal for the whole course

**Why:** the sandbox plans one term at a time, so no screen says what the terms left need for the
course's final grade.

**`spec/features.md` F9.** Add after "What it shows":

> - **Whole course** (T-JM-193), a section under the term's plan when the class has more than one term. "What final grade do you want?" starts on the rule's passing grade and isn't saved. Each term shows its grade as "done" or "so far", or "No scores yet". Then one answer:
>
> | Result | Says |
> | --- | --- |
> | Needed | "You need an average of 86.25% in Midterm and Finals." With one term left: "You need 86.25% in Finals." If one of them can't reach it: "The most you can still get in Midterm is 80%, so Finals needs more." |
> | Already reached | "You've already reached 75%, whatever you score next." |
> | Out of reach | "75% is out of reach. The highest final grade you can still get is 72.4%." |
> | No terms left | "Every term is done. Your final grade is 84%." |
>
>   **Use as my &lt;term&gt; target** sets the open term's sandbox target to the grade needed. Simple view leaves this section out.

**`spec/grading-rules.md` §4.** Add after "Sandbox":

> **Whole course** (`sandbox.js`, `getCoursePlan`; T-JM-193)
>
> - Each of the class's terms has its sandbox plan, as the student has set it, draft scores and upcoming tasks included. A term is **done** when its plan is `complete`, and **open** otherwise.
> - The average needed on the open terms is `(N × goal − Σ done grades) / open terms`, with `N` the class's terms, rounded up to 2 decimals. A rule that rounds to a whole number needs half a point less than a whole goal.
> - **Status:**
>   - `complete`: no open terms
>   - `reached`: the final grade is at or above the goal with every open term at its lowest
>   - `impossible`: it is below the goal with every open term at its highest
>   - otherwise `required`

## 8. The Changelog, `SPEC.md` §11

One line per task, on the day it is applied, for example:

> - **2026-12-30:** F4: with no subject yet this semester, Add subject asks the student to choose a rule (T-JM-187, owner approved).

## Order of work

One task and one branch at a time, smallest first: T-JM-187, T-JM-188, T-JM-190, T-JM-189, then
T-1 with T-2 and T-JM-192, then T-JM-191, then T-JM-193. LOCK-spec is held by T-JM-183 today, so the
first one starts when that is merged. Only D2's column needs LOCK-data.
