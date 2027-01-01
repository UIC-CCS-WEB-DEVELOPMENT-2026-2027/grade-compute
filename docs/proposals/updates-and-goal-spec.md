# Spec text for Recent Updates and the course goal (T-1, T-2, and a follow-up)

Two parts, each with its own two approvals (`AGENTS.md` §2). The owner approved both twice on
2027-01-01, with A1 and B1 to B6 from **"Changes found while building"** at the end. Part A is written
on T-1 and T-2's branch, and Part B on T-JM-214's. B7 and B8 have the first approval only (2027-01-01).
The "Before" texts are those of `main` at `e24be137`.

- **Part A** changes the text of T-1 and T-2 that the owner approved twice on 2026-12-30
  (`student-workflow-spec.md`, section 6), because grades are now released and finalized per term.
  Everything in that section that isn't named here stays as approved. Its T-JM-192 parts are done.
- **Part B** is the follow-up the owner asked for on 2026-12-31: when a term's grade becomes final,
  the grades needed are worked out again and the student is told (T-JM-214).

## Part A. T-1 and T-2, per term

**`spec/features.md` F2a**, the sentence above the table. Approved text:

> Each opens its subject at that task, or at its final grade.

New text:

> Each opens its subject at that task, or at that term's grade.

**`spec/features.md` F2a**, the table. Approved rows:

> | Final grades released | "Your final grade in IT101 is ready to check." |
> | Final grades finalized | "Your final grade in IT101 is final." |
> | Final grades reopened | "Your professor reopened the grades in IT101." |

New rows:

> | A term's grades released | "Your Midterm grade in IT101 is ready to check." |
> | A term's grades finalized | "Your Midterm grade in IT101 is final." With the last term: "Your Finals grade in IT101 is final, and so is your final grade." |
> | A term's grades reopened | "Your professor reopened the Midterm grades in IT101." |
> | The same for a whole class: one with one grading period, or a move from before terms had their own status | "Your final grade in IT101 is ready to check.", "Your final grade in IT101 is final." or "Your professor reopened the grades in IT101." |

**`spec/api.md` §5.3**, the `GET /api/updates` row. Add at the end of "Returns":

> `term` is null for a move of the whole class. A `finalized` one has `courseFinal`: whether the class's last term became final with it

**`spec/api.md` §6.** Add a row after the Sidebar's:

> | Recent Updates, the bell (F2a, F13) | `updates` | `updates/seen` |

**`SPEC.md` §11.** New line, with the date it is written:

> F2a, F13, F23, §2, `spec/api.md` §5.3 and §6, and `spec/data-model.md` §5: Recent Updates shows what happened in the student's classes, the bell opens it, and the menu beside the name works (T-1 and T-2, owner approved).

## Part B. What a final term changes for the student's goal

### How it works

- **The goal is saved** once the student types it. Today it is forgotten when the page closes.
- **A target set with "Use as my &lt;term&gt; target" follows the goal.** It changes when the goal
  changes, and when a term becomes final. A target the student typed never changes by itself.
- **The new numbers are worked out in the student's browser**, the next time they open the app after
  the professor finalized the term, because the API doesn't compute grades.
- **Only a professor's class has final terms.** In the student's own subject the button works as it
  does today, and its text doesn't promise a change.

### The text

**`spec/features.md` F9, Whole course.** Before:

> "What final grade do you want?" starts on the rule's passing grade and isn't saved.

After:

> "What final grade do you want?" starts on the rule's passing grade, and is saved for the subject once the student types one.

**`spec/features.md` F9, Whole course.** Add after the paragraph that starts with "A term whose grades are released":

>   In a professor's class, a target set with that button **follows the goal**: it changes when the student changes the goal, and when a term's grade becomes final (F2a). It stays as it is while the goal is out of reach or already reached. A target the student types follows nothing. The page says which it is:
>
>   | When | Says |
>   | --- | --- |
>   | Before the button is used | "Sets your Finals target to 96%, to reach your goal of 85% for the course. It changes by itself when a term's grade becomes final, and we'll tell you." |
>   | The target follows the goal | "Your Finals target is 96%. It changes by itself to fit your goal of 85%." |
>   | The student typed the target | "You set this target yourself, so it won't change by itself. We'll ask you first if you need a different one." |
>
>   In the student's own subject, which has no final terms, it says only "Sets your Finals target to 96%, to reach your goal of 85% for the course." and then "Your Finals target is 96%."

**`spec/features.md` F2a.** Add after the table:

> **When a term's grade becomes final and the student has saved a goal** (F9), the update gives the grade and what they need now:
>
> | When | Says after "Your Midterm grade in IT101 is final: 78%." |
> | --- | --- |
> | A target that follows the goal changed | "To reach 85%, you now need 98% in Finals. Your Finals target changed from 96% to 98%." |
> | A target the student typed is too low | "To reach 85%, you now need 98% in Finals. Change your Finals target from 90% to 98%?", with **Change to 98%** and **Keep 90%** |
> | No target has to change | "To reach 85%, you now need 98% in Finals." |
> | The goal is already reached | "You've already reached 50%, whatever you score next." |
> | The goal is out of reach | "85% is out of reach. The highest final grade you can still get is 82%." The targets stay |
>
> - With two terms left, it says what each needs, as the sandbox does, and one answer covers both targets: **Change both** or **Keep both**.
> - After the answer it says "Your Finals target changed from 90% to 98%." or "You kept 90% for Finals."
> - Only the newest one asks. When another term becomes final, or this one is reopened, the older update loses its buttons.
> - Without a saved goal it says only that the grade is final.
> - Nothing is emailed.

**`spec/grading-rules.md` §4, Whole course.** Add at the end:

> - **A target that follows the goal** takes its term's grade needed, when the goal changes or a term becomes final and the status is `required`. A typed target is **too low** when it is below its term's grade needed.

**`spec/data-model.md` §5, `enrolments`.** Add after `desired_final_grade`:

> | `course_goal` | decimal(5,2), null | The final grade the student wants for the course (F9). Null until they type one |

**`spec/data-model.md` §5, `term_plans`.** Add after `sandbox_desired_final_grade`:

> | `follows_goal` | boolean, default false | Whether the sandbox's target follows the course goal (F9). Typing a target turns it off |
> | `goal_change` | json, null | What the last final term did to this target: `{changeId, from, to, answer}`, with the move's id in `grade_status_changes` and `answer` one of `followed`, `changed`, `kept`, or null while it is asked (F2a) |

**`spec/api.md` §5.4, `PATCH /api/enrolments/{id}`.** Before:

> | `PATCH /api/enrolments/{id}` | its student | `desiredFinalGrade` | the record | 422: "Enter a target grade from 0 to 100." |

After:

> | `PATCH /api/enrolments/{id}` | its student | any of `desiredFinalGrade`, `courseGoal` | the record | 422: "Enter a target grade from 0 to 100."; "Enter a final grade from 0 to 100." |

**`spec/api.md` §5.4, `PATCH /api/enrolments/{id}/terms/{term}`.** In "Accepts", before:

> any of `desiredFinalGrade`, `sandboxDesiredFinalGrade`,

After:

> any of `desiredFinalGrade`, `sandboxDesiredFinalGrade` (it turns `followsGoal` off unless that is sent too), `followsGoal`, `goalChange`,

**`spec/api.md` §5.3, the `GET /api/updates` row.** Add after Part A's sentence:

> Every move has its `changeId`

**`SPEC.md` §11.** New line, with the date it is written and the task's number:

> F2a, F9, `spec/grading-rules.md` §4, `spec/api.md` §5.3 and §5.4, and `spec/data-model.md` §5: the course goal is saved, and when a term's grade becomes final the student is told what they need now, and their target changes or asks (T-JM-n, owner approved).

## Order of work

1. T-1 with T-2, one branch on top of `Manla_feat-term-finalizing`, with the `profiles.updates_seen_at`
   migration.
2. The follow-up, a branch on top of it, with one migration for its three columns.

Both need LOCK-data and LOCK-spec, which T-JM-209 to T-JM-211 hold now. They merge last, after
T-JM-204.

## Changes found while building

These change or add to the texts above, so they need both approvals too.

### Part A (T-1, T-2)

**A1. `spec/api.md` §5.3, the `GET /api/updates` row.** The screen needs the class's terms to write
"Midterm" or "Term 2". Approved:

> `{updates: [{kind, at, enrolmentId, subjectCode, term, tasks:

New:

> `{updates: [{kind, at, enrolmentId, subjectCode, gradingPeriods, term, tasks:

### Part B (T-JM-214)

**B1. `spec/features.md` F9 and `spec/data-model.md` §5, `course_goal`.** The button also works while
the goal is still the rule's passing grade, and a target can only follow a goal that is saved.
Approved:

> and is saved for the subject once the student types one.

> Null until they type one

New:

> and is saved for the subject once the student types one or uses it for a target.

> Null until they type one or use it for a target

**B2. `spec/features.md` F9, the table.** Without a saved goal nothing can ask, so the page doesn't
promise it. Approved:

> | The student typed the target | "You set this target yourself, so it won't change by itself. We'll ask you first if you need a different one." |

New:

> | The student typed the target, and a goal is saved | "You set this target yourself, so it won't change by itself. We'll ask you first if you need a different one." |

**B3. `spec/features.md` F2a, the list under the table.** What the goal needs is worked out from
today's grades, so an older update can't keep saying it. Approved:

> - With two terms left, it says what each needs, as the sandbox does, and one answer covers both targets: **Change both** or **Keep both**.

> - Only the newest one asks. When another term becomes final, or this one is reopened, the older update loses its buttons.

New:

> - With two terms left, it says what each needs, as the sandbox does, and one answer covers both targets: "Change your Midterm target from 80% to 87.5% and your Finals target from 70% to 87.5%?", with **Change both** and **Keep both**.

> - Only the newest one says what is needed, and asks. When another term becomes final, the older update keeps only its grade. When this one is reopened, it says only "Your Midterm grade in IT101 is final."
> - These are the sandbox's targets (F9). One typed on Subject Detail (F7) stays as it is.
> - The browser does this from the updates, so a target stays as it is when the student doesn't open the app for 14 days.

**B4. `spec/data-model.md` §5, `goal_change`.** An open question is worked out from today's numbers
each time, so nothing is stored for it. Approved:

> with the move's id in `grade_status_changes` and `answer` one of `followed`, `changed`, `kept`, or null while it is asked (F2a)

New:

> with the move's id in `grade_status_changes` and `answer` one of `followed`, `changed` or `kept` (F2a). Null until one happens, also while it is asked

**B5. `spec/api.md` §5.4, `PATCH /api/enrolments/{id}/terms/{term}`.** A late save from another tab
must not undo what the student just typed. Add at the end of "Returns":

> A `goalChange` whose `answer` is `followed` is saved only while the target still follows the goal and is still its `from`; otherwise the plan comes back unchanged

**B6. `spec/api.md` §6, the table of screens.** What each screen reads and writes. Before:

> | Sandbox (F9) | `enrolments/{id}` | `PATCH enrolments/{id}/terms/{term}` |

> | Recent Updates, the bell (F2a, F13) | `updates` | `updates/seen` |

After:

> | Sandbox (F9) | `enrolments/{id}`, `updates` | `PATCH enrolments/{id}` (`courseGoal` only), `PATCH enrolments/{id}/terms/{term}` |

> | Recent Updates, the bell (F2a, F13) | `updates`, `enrolments` | `updates/seen`, `PATCH enrolments/{id}/terms/{term}` |

**B7. Where a new goal is sent.** Two sentences name only the terms' request. Add at the end of each:

- `spec/features.md` F9, **Saving**:

  > A new goal is sent at the same time, in `PATCH /api/enrolments/{id}`.

- `spec/api.md` §6, **The sandbox saves together**:

  > A new goal for the course is sent at the same time, in `PATCH enrolments/{id}`.

**B8. `SPEC.md` §11, Part B's line.** B6 and B7 also change §6 of the API spec. Approved:

> `spec/api.md` §5.3 and §5.4,

New:

> `spec/api.md` §5.3, §5.4 and §6,
