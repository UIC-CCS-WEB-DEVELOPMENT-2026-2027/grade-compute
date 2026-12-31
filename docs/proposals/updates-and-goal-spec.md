# Spec text for Recent Updates and the course goal (T-1, T-2, and a follow-up)

Two parts, each with its own two approvals (`AGENTS.md` §2). **Neither is approved yet.** The
"Before" texts are those of `Manla_feat-term-finalizing` at `20e2d29f`, which both parts are built on.

- **Part A** changes the text of T-1 and T-2 that the owner approved twice on 2026-12-30
  (`student-workflow-spec.md`, section 6), because grades are now released and finalized per term.
  Everything in that section that isn't named here stays as approved. Its T-JM-192 parts are done.
- **Part B** is the follow-up the owner asked for on 2026-12-31: when a term's grade becomes final,
  the grades needed are worked out again and the student is told. It needs a board task of its own.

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
