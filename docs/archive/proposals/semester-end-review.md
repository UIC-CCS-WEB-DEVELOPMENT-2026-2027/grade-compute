# Proposal: the end of the semester, the grade review and questions about scores

Written 2026-12-23 from a design conversation with the owner, who approved it the same day.
**None of this is the spec.** Each
change to `SPEC.md` or `spec/` goes through the protocol in `AGENTS.md` §2. Build it after
[`remove-admin-role.md`](remove-admin-role.md).

## 1. Why

Today CompUGrade doesn't know when a semester or a class is over:

- the current semester is worked out from today's date, and nothing closes when it ends
- My Subjects lets a student pick only the current semester, so last semester's subjects can't
  be opened (F3), though the data is kept
- there is no posted final grade: it is recalculated each time from the term grades, and a
  professor can change official scores at any time
- a student's own scores keep counting wherever an official score never came, so the expected
  grade can differ from what the school records

The owner's experience: grades aren't changed after they are submitted, but they are sometimes
submitted months after the semester ends. Students should see their final grades **before**
the professor submits them, so they can check them and raise a mistake while it can still be
fixed.

**Goals**

- A professor's class has a clear life: entering scores, then under review, then finalized and
  locked.
- During the review, the student can see at a glance what to check: missing official scores,
  where their own scores differ, and why the official grade differs from what they expected.
- A student can ask the professor about one score, with details, their own score and photo or
  file evidence, and see the answer, all in the app. The professor has seen every question before
  the grades go under review.
- Past semesters stay visible to the student as history.

**Non-goals**

- Submitting grades to the registrar, or exports. That happens outside the app (T-JM-35, the
  registrar research).
- Changing a grade while it is finalized. A professor who must fix one reopens the class first (§3).
- Notifications by email.

**Anti-goals**

- A finalized subject that still shows two grades, or a number that isn't the official grade.
- A professor seeing a student's own scores without the student choosing to send them.
- A review that feels like an accusation. The wording stays supportive (`SPEC.md` §7).

## 2. Approaches considered

| Question | Options | Chosen |
| --- | --- | --- |
| Fixing a mistake found in the review | (a) the professor can still edit while under review, then finalizes; (b) finalizing locks at once and **Reopen** fixes it | (a) is the normal way. For an emergency after finalizing, the class's professor can reopen it, with a reason (owner decision, 2026-12-23) |
| Where a student asks about a score | (a) an "Ask about this" button on each score; (b) an item in each task's **More** menu | (b). Owner: possible at any time, but not too explicit |
| How the app knows grades are under review | (a) the professor presses **Release for review**; (b) worked out from every score being filled | (a). An empty score can be on purpose (an absence, an INC), and tasks can be added late |
| The expected grade after release | (a) keep it beside the official grade; (b) hide it | (b), from release onward. After release it would only repeat or contradict the official grade |
| Questions about a score | (a) in the app; (b) outside it, with "talk to your professor before <date>" | (a). Like Gradescope's regrade requests and Google Classroom's private comments, the professor gets one list instead of scattered messages |
| Who sees a question | (a) only the class's professor; (b) every teacher of the class | (a). A class has one professor |
| Where evidence files are stored | (a) the database, with limits, as profile photos are; (b) a file storage service (R2, S3) | (a) for now. (b) needs a new Composer package (`league/flysystem-aws-s3-v3`) and secrets, both the owner's approval |

## 3. A professor's class: three states

```
Entering scores ──[Release for review]──▶ Under review ──[Finalize]──▶ Finalized 🔒
                                              ▲                          │
                                              └──────[Reopen]────────────┘
```

Only the class's professor moves it.

- **Release for review** (class settings or the class record). It first checks the record and
  warns without blocking, for example "4 students have no score for Finals Exam. Release
  anyway?". It can set **Review until** (a date, optional). Releasing is per class, for every
  student in it at once.
- **Every question must be acknowledged first** (§7; owner decision, 2026-12-23). While one isn't,
  releasing is refused: "Acknowledge 2 questions from your students first." Finalizing asks the same,
  for questions sent during the review.
- **Under review:** the professor can still add tasks and enter and change official scores. Each
  change shows in the student's official score changes card (T-JM-54), as today.
- **Finalize** asks for confirmation ("This locks the final grades of <code> <section>. Students see
  them as final."). It can be done before the review date. If questions are acknowledged but not yet
  answered (§7), it says how many first.
- **Finalized:** tasks, official scores, attendance, the roster, the settings and the rule of the
  class can't be changed by anyone through the app. The API refuses with 403 and a message. A rule is
  shared, so a rule used by a finalized class can't be edited or deleted either; the professor
  duplicates it instead.
- **Reopen** puts a finalized class back under review. It asks for a **reason** (required, up to 200
  characters), which its students see with the date. Every move is kept as history.

## 4. The end of the semester

The semester's dates still come from the calendar, as today.

- **The student's own subjects** stay editable after their semester (owner decision).
- **Subjects in a professor's class** become read-only **for the student** once their semester has
  passed. The student can't add or change their own scores or custom tasks there. The professor is
  not locked out by the date; only finalizing locks the professor.
- **My Subjects** lets the student choose past semesters, read-only for professors' classes, as
  their history. Today only the current semester can be chosen.

## 5. What the student sees, by state

| | Entering scores | Under review | Finalized |
| --- | --- | --- | --- |
| Main grade | Expected grade (as today) | **Final grade, under review**, with the review date if set | **Final grade** 🔒 |
| Expected grade | shown | hidden | hidden |
| Target sandbox | open | closed for this subject | closed |
| Their own scores and custom tasks | count toward the expected grade | shown under "Not in the official grade"; still editable until the semester has passed, never counted | the same, read-only |
| Review panel (§6) | — | shown | kept, read-only, as a record |

**Which tasks count.** From release onward, the subject's tasks are in two groups:

```
Official grade                              Not in the official grade
Quiz 1     17/20  🔒 Official               Quiz 2 (your score)  15/20
Quiz 2     —      🔒 Official, no score     Practice set 1        9/10   your own task
Midterm    41/50  🔒 Official
```

The official group shows exactly what the professor counted, including tasks with no official
score, which count as the rule says. The other group holds the student's own scores on the
professor's tasks and their custom tasks: visible and muted, never counted. Each row carries a
word as well as the `official` or `self-reported` colour, so colour is never the only signal.
While entering scores, each row is labelled the same way ("Official", "Your score", "Your own
task"), with no grouping.

## 6. The review panel

Shown on the subject's page while under review. Everything in it is the student's own data and
visible only to them.

```
CS301 · Final grade under review · check before Dec 15
Official 84.4   (with your own scores: 88.4)

Where the 4.0 points come from
  Missing official scores        −2.0   Quiz 4, Lab 6     [see]
  Official ≠ your score          −0.8   Midterm Exam      [see]
  Your own tasks (not counted)   −1.2   Practice set 1–3

Check first
  ⚠ Quiz 4: you entered 18/20 · no official score        [see]
  ⚠ Midterm Exam: your score 45/50 · official 41/50      [see]

Changed since release (2)                                [see all]
```

1. **The gap.** The final grade **with the student's own scores** beside the official one. This isn't
   the expected grade they saw before: that one already uses an official score wherever there is one,
   so it can't show where the two differ. The gap is split by going from one grade to the other in
   three steps, so the parts always add up: first official scores replace the student's own
   (differences), then scores with no official score go (missing), then custom tasks go (your own
   tasks). The split is a pure function in `frontend/src/lib/`, with tests.
2. **Check first:** the tasks most worth checking, largest effect on the final grade first, so a
   2-point gap on a 40% exam comes before a 5-point gap on a 5% quiz. Missing official scores
   where the student had a score come first among equals: they are the likeliest real mistake.
3. **Changed since release:** official score changes after the release date, from the existing
   changes card.
4. With no gap and nothing to check: "Your official grade matches your own scores. Nothing to
   check."

## 7. Asking about a score

At any time until the grades are finalized (owner decision, 2026-12-23), on a professor's task. Not
on custom tasks, nor on subjects the student added themselves.

**Where it is.** Each of the professor's tasks has a small **More** menu (⋯) at the end of its row,
with **Ask about this score**. There is no button on the page itself, and the review panel only leads
to the task's row ("see").

**The student** gives:

- **Details** (required, up to 1000 characters): what they think is wrong.
- **Include my score (18/20)**, a checkbox, on by default, shown only if they have one. This is the
  only way the professor ever sees a student's own score, and it's the student's choice.
- **Evidence**, optional, up to 3 files: JPG, PNG or PDF. Photos are shrunk in the browser to
  about 1600 px and 500 KB; a PDF over 1 MB is refused. Above the picker: "Check that the photo
  shows only your own work. Cover other students' names or scores."
- One open question per task; after the professor's reply they can ask again. After sending, the
  task shows the question's status, and the menu's item becomes **See your question**.

**The professor**, on the class record:

- A **Questions (n)** list for the class, the open ones first: the student, the task, the details,
  the score they included, the evidence (opened in a viewer), and the date.
- The task's cell for that student is marked while a question isn't acknowledged.
- **Acknowledge:** "I've read this question and its evidence." It is needed before the class can go
  under review, or be finalized (§3). It doesn't answer the question. Replying acknowledges it too.
- **Reply** (up to 1000 characters). The student sees any change to the score in the official score
  changes card, as today.

**Statuses** (the student sees them on the task): **Sent**, **Seen by your professor**,
**Answered**, and **Closed when grades were finalized** for one that never got a reply.

**Kept for:** questions and replies stay as long as the class. Evidence files are deleted one year
after the class was finalized (owner decision, 2026-12-23), by the same daily job as the activity
log. By then the professor has acknowledged every one of them, because finalizing needs it. In a class
that is never finalized, they go two years after they were sent, as activity log entries do (my
call, so a photo is never kept for good).

## 8. Data changes (LOCK-data)

A new migration, the seeders and `spec/data-model.md` §5, through the protocol:

- `school_classes`: `grade_status` (`entering`, `under_review`, `finalized`, default `entering`),
  `released_at`, `review_until` (date, null), `finalized_at`. Student-made classes stay `entering`.
- `grade_status_changes`: the class, `from_status`, `to_status`, `reason` (null except for Reopen),
  `changed_by`, timestamps.
- `score_questions`: the task, the enrolment, `details`, `included_score` (null, a copy made at
  sending, so later edits don't change it), `acknowledged_at`, `reply`, `replied_at`, timestamps. The
  status is worked out from these, not stored.
- `score_question_files`: the question, the file name, the type, the size and the content, **one file
  per row**. TiDB allows 6 MiB per row by default
  ([docs](https://docs.pingcap.com/tidb/stable/tidb-limitations/)), and a 1 MB file is about 1.4 MB
  as the text that profile photos are stored as. The limit on the hosted plan isn't documented there,
  so the first file is tried on the QA site before production.

## 9. Who may read and write what (`SPEC.md` §6, new rows)

| Record | Student | Professor | Parent |
| --- | --- | --- | --- |
| A class's grade status | its students: read | its professor: read; release, finalize, reopen | linked parents: read (the portal shows "under review" or the final grade) |
| Score questions and their files | their own: read, create until finalized | their classes': read, acknowledge, reply | no |

## 10. Spec files affected

`SPEC.md` §6 (the access table) and §7 (wording); `spec/features.md` F2 and F3 (grades on the Dashboard and My Subjects, past semesters), F6, F7,
F8 and F9 (what counts, the subject page, its task groups, the closed sandbox), F12 (the
celebration on a finalized grade), F23 (new empty states);
`spec/grading-rules.md` (what counts once released); `spec/roles/professor.md` (the three states,
release, finalize, the questions list); `spec/roles/parent.md` (what a parent sees under review);
`spec/api.md` (release, finalize, questions, files, the 403s on a finalized class);
`spec/data-model.md` §5.

## 11. Tasks

T-JM-119 to T-JM-124 on `docs/BOARD.md`, one stacked pull request each, merged in order. The step by
step is in [`semester-end-review-plan.md`](semester-end-review-plan.md).

## 12. Left to the builder

- How the review panel and the two task groups fit at 375 px.
- The exact wording, kept to the app's supportive tone, except the lines quoted above.

## Sources consulted

- Grade appeals start informally with the instructor, within a set window, and post-posting
  changes are rare: [Wayne State](https://clas.wayne.edu/students/policies/grade-appeal),
  [Toronto Metropolitan](https://www.torontomu.ca/senate/appeals/grade-appeals.html),
  [Indiana University Southeast](https://bulletins.iu.edu/ius/2023-2024/policies/grading-system/grade-appeals-process.shtml).
- Per-question regrade requests with instructor-set dates and status tracking:
  [Carnegie Mellon, Gradescope](https://www.cmu.edu/canvas/gradescope/howtos/regraderequests/index.html),
  [UW–Madison, Gradescope](https://kb.wisc.edu/153847).
- Private comments on an assignment, seen by every teacher of the class, continued in the grading
  view: [Google Classroom Help](https://support.google.com/edu/classroom/answer/16643267?hl=en_).
- Releasing grades deliberately: [UW–Madison, Canvas posting policy](https://kb.wisc.edu/wiscel/94443).
- The S3 driver needs `league/flysystem-aws-s3-v3`:
  [Laravel docs, Filesystem](https://github.com/laravel/docs/blob/13.x/filesystem.md).
