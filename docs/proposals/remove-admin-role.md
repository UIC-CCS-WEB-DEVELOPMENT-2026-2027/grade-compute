# Proposal: remove the administrator role, and link a student's own subject by merging tasks

Written 2026-12-23 from a design conversation with the owner, who approved it the same day.
**None of this is the spec.** Each
change to `SPEC.md` or `spec/` goes through the protocol in `AGENTS.md` §2. The end of the
semester and the grade review are a second, separate proposal:
[`semester-end-review.md`](semester-end-review.md). Build this one first.

## 1. Why

The course instructor suggested removing the administrator role. CompUGrade's goals
(`SPEC.md` §1: transparency, strategic learning, standard grading expectations) are all about
students, and the administrator never sees grades, so none of them changes. What changes is who
does the administrator's jobs: each one moves to someone else, to a server command, or to the
system itself.

**Goals**

- No `admin` role, no administrator workspace, no administrator accounts.
- Every job the administrator did has a new owner (§3), or is dropped on purpose.
- A student who joins a professor's class with its code, and already tracks that subject
  themselves, ends up with **one** task list: no duplicates of the professor's tasks (§4).

**Non-goals**

- Email password reset and device-only parent accounts: future tasks (§9).
- The end of the semester, finalizing grades and the review: the second proposal.
- The redesign (Figma Make): after this and the second proposal are decided.

**Anti-goals** (it fails even if it works)

- A student's official grade ends up computed from a task the professor didn't make, or a
  student's own score shows as if it were official.
- A professor sees a student's own scores. `SPEC.md` §6 forbids it, and merging must not leak
  them.
- Anything a student typed is deleted without the student choosing it.

## 2. Approaches considered

| Question | Options | Chosen |
| --- | --- | --- |
| Who vouches for professors | (a) active at registration, trust comes from the class code; (b) only a school email domain may register as a professor; (c) a server command makes professor accounts | (a). Google Classroom does the same for personal accounts: anyone over 13 can create a class, and only school accounts need an administrator's check |
| How a student's own subject reaches the professor's class | (a) the student still joins with the class code; (b) the system finds the professor's class by subject code, section and professor name, with no code | (a). The professor controls who joins their roster, and a wrong match is close to impossible |
| What happens to the student's tasks when they link | (a) they become custom tasks next to the professor's (today); (b) matching tasks merge into the professor's; the rest the student decides | (b). Owner: custom copies beside the official tasks look like duplicates and confuse the student |
| How tasks are matched | (a) exact match only, the student pairs the rest; (b) the system guesses close names | (a). A guess could merge "Quiz 1" with "Quiz 11" unnoticed |
| Forgotten passwords | (a) a server command; (b) an email reset link | (a) now; (b) is a future task (§9) |
| Parents | (a) keep accounts; (b) device-only accounts | (a) now; (b) is a future task (§9) |

## 3. Each administrator job, and where it goes

| Job today (`spec/roles/admin.md`) | After |
| --- | --- |
| §3 Approve professor accounts | Gone. A professor's account is `active` at registration. The `pending` status and the "waiting for approval" page go |
| §5 Verify a student's own subject (verification requests, propose a link, reject) | Gone. Joining with the class code is the only way a subject becomes official (§4). The requests list on My Subjects goes |
| §8 Approve parent links | Gone. The student's agreement approves a link: a link code (A) is the agreement, and B and C wait for the student's **Allow**, which approves them at once. All three ways stay, and **every parent may use any of them** (the random A/B assignment ends) |
| §8 Remove a parent link | The student and the parent can each remove their own links already. Nothing new |
| §4 Deactivate, reactivate, temporary password | Server commands (§6) |
| §4 New administrator | Gone |
| §7 Fix a subject's code or name | The professor fixes the subject of their own classes, in class settings (`spec/roles/professor.md` §8). For a mistake in a subject shared by other classes: a server command (§6) |
| §6 Browse classes and rosters | Gone. Professors see their own classes; nobody needs the whole college |
| §9 Activity log | Kept, slimmed down: it records the server commands (§6) and nothing else. Entries are still deleted after two years |

`SPEC.md` §6's access table loses its Administrator column. "Set by an administrator" in the
account statuses becomes "set by a server command".

## 4. Linking a student's own subject when they join

This replaces `spec/roles/professor.md` §6. It starts only one way: the student joins a
professor's class with its code (Add subject).

**Which subject of theirs.** The system looks at the student's own subjects in the class's semester
and academic year, for the same subject code or the same title (owner decision, 2026-12-23), both
compared ignoring capitals, spaces and punctuation, so "cs 301" finds "CS301". A same code comes
before a same title.

- **Same code:** the link is required, as today. A student can't have two subjects with one code in
  one semester (`spec/data-model.md` §5; `POST /api/enrolments/join` answers "Confirm the link to
  join this class."). The student goes straight to the preview below.
- **Same title, another code:** the link is suggested, not required, because two different subjects
  can share a title.
- **Neither:** nothing is suggested, but the student can still pick one of their own subjects this
  semester. With no own subject at all, the question isn't asked.

```
Do you already track this class yourself?
  ( • ) Yes: CS310 Systems Analysis      ← suggested: same title
  (   ) Yes, another one: [ choose one of my subjects ▾ ]
  (   ) No, just join
```

Choosing one leads to the preview below.

**Matching tasks.** A student task matches a professor task when all of these are equal: the term,
the criterion, the maximum score, and the title compared ignoring capitals, spaces and punctuation.
Each professor task takes at most one student task. If two student tasks match the same professor
task, neither is matched automatically; both go to the student to pair.

**The preview.** Before anything changes, the student sees:

```
Link CS301 to Prof. Reyes's class
  Merged (4)        Quiz 1   18/20 → Prof. Reyes's Quiz 1
                    Quiz 2   15/20 → Prof. Reyes's Quiz 2
                    …
  Not matched (1)   Q3 Limits 9/10 → [ Pair with… ▾ | Keep as my own task | Remove ]
  Also changes      The rule becomes Prof. Reyes's. Your targets carry over.
                                                          [ Cancel ]  [ Link ]
```

No official score shows here: a student has none in a class they haven't joined yet.

For each unmatched task the student picks one of three (the default is **Keep as my own task**):

- **Pair with…** one of the professor's tasks in the same term that nothing else is paired with.
  The criterion may differ, because a student's own rule often names its criteria differently. A task whose maximum score differs can still be paired. The student's score is kept only
  if it's no more than the professor's task's maximum. Otherwise the preview says "Your score
  (22) is more than this task's 20, so it won't carry over."
- **Keep as my own task:** it becomes a custom task in the professor's class, as today.
- **Remove:** the task and the score the student entered are deleted. This is the one exception
  to "nothing the student typed is deleted", because the student chooses it.

**What linking does** (it replaces today's §6 steps 2–5):

1. The class's rule and task list become the professor's. The student's own class is replaced by
   an enrolment in the professor's class.
2. **A merged or paired task:** the student's score becomes their `student_reported_score` on the
   professor's task (`scores` row). When the professor posts an official score, that is what shows
   and counts. The student's score stays saved underneath, but it doesn't count. This is how every professor task already works
   (`spec/grading-rules.md` §1).
3. **Kept tasks:** custom tasks, under the same criterion if the professor's rule has it. Under a
   criterion the professor's rule doesn't have, they stay saved but don't count (as today).
4. Targets carry over. Sandbox plans carry over for the criteria the professor's rule also has.
   Sandbox draft scores are dropped, because they belonged to the old tasks (as today).
5. Nothing of the student's own scores becomes visible to the professor.

The whole link is one transaction: a failure changes nothing.

**Words.** The app already uses "draft scores" for the sandbox's what-if numbers. In the student's
words, what they typed in their own subject is "your score" or "your own scores".

## 5. Renamed and removed on the student's side

- "Not verified" becomes **"Your own subject"**, everywhere a student's own subject is marked.
- My Subjects loses the "Requests awaiting verification" card and the "Link proposed" offer.
- F4's "a request is made each time a student adds a subject" goes.

## 6. Server commands

Run in `backend/` by whoever runs the server. Production's free Render plan has no shell
([docs](https://render.com/docs/free)), so there they are run from the owner's computer, connected
to the hosted database with a settings file that is never committed. Each writes an activity log
entry with the actor recorded as "a server command", and asks for confirmation unless
`--force` is given.

| Command | Does |
| --- | --- |
| `php artisan account:deactivate <email>` | Deactivates the account and signs out its sessions |
| `php artisan account:reactivate <email>` | Reactivates it |
| `php artisan account:temporary-password <email>` | Asks for a password that meets F1's rules (hidden input), sets it, sets `mustChangePassword` and signs out its other sessions. The password is never logged |
| `php artisan subject:rename <code> <name> --new-code= --new-name=` | Fixes a shared subject's code or name, with the same uniqueness rule as today. It takes both, because one code can have several names |

The "Choose a new password" screen
(F1) stays, and its line changes from "An administrator set a temporary password…" to "A
temporary password was set for your account…".

## 7. Data changes (LOCK-data)

A new migration (never an edited one) and matching seeders, with `spec/data-model.md` §5
updated through the protocol:

- **No enum column is narrowed.** TiDB's documentation doesn't say that values can be removed from an
  enum, and production runs on it, so the migration changes rows only. The app's own lists
  (`User::ROLES`, `User::STATUSES`, `ParentLink::STATUSES`) lose `admin` and `pending`, and tests
  check that nothing writes them.
- `profiles.parent_link_variant`: dropped. `parent_links.method` stays, as the way each request
  came in.
- `verification_requests`: kept as history, with a new `closed_at`. Nothing reads or writes it.
- `school_classes.status`: a student's own subject stays `pending` and a professor's class
  `verified`, as today; `rejected` is no longer used.
- `parent_links.status`: `pending` (waiting for an administrator) is no longer used. Allowing a B or
  C request, or using a link code, makes it `approved`.
- `audit_logs`: `user_id` is nullable already; a new `source` says who acted: `admin` for the old
  entries, `command` for the new ones.

**Existing rows, in the same migration, in this order** (owner decisions, 2026-12-23):

1. Professors with status `pending` become `active`.
2. Every parent link with status `pending` or `waiting_for_student` becomes `rejected`, with the
   note "The school approval step was removed. Ask the student for a new link." (owner approved).
3. Open verification requests (`pending`, `link_proposed`) get a `closed_at`. Student-made classes
   marked `rejected` go back to `pending`, the student's own subject.
4. Administrator accounts are deleted, with their sessions. Rows that point at them keep pointing at
   nothing (null on delete). Only `school_classes.created_by` would refuse, and administrators can't
   make classes; the migration stops with a clear message if one ever did.

Run it on a copy of the TiDB data first (`docs/BACKUP_PLAN.md`). Production and the QA site both
have administrator accounts.

## 8. What else changes

- **Front end:** `frontend/src/pages/admin/`, `frontend/src/features/admin/`,
  `frontend/src/services/admin.js`, the admin routes and guard, the admin sidebar, the admin
  option in the role menu, `PendingApproval`, the admin landing in `NotFound`, and their tests.
- **Back end:** `app/Http/Controllers/Admin/`, `app/Http/Requests/Admin/`, the `Admin*`
  resources, the admin routes in `routes/api.php`, the admin parts of every policy, the
  verification request controller's admin side, `ClassLinker`'s proposal path, and their Pest
  tests.
- **Seeders:** `UserSeeder` makes no administrators; `ParentLinkSeeder` uses no `pending` links.
- **QA site:** `QaSeeder` makes only the administrator accounts today, so it changes most; drop
  `admin` from `QA_ROLES`, the admin checkpoints in `qa:reset`, and the admin tasks in
  `docs/qa/TASKS.md` (29 mentions). A tester's parent link is approved by their own student
  account's agreement.
- **End-to-end and screenshots:** `frontend/e2e/admin.spec.js` goes; `parent.spec.js` approves
  through the student; `scripts/screenshots.mjs` drops the admin screens.
- **Spec files** (through the protocol, one change at a time): `SPEC.md` §1 (audience), §2, §6,
  D11, "Where things are"; `spec/roles/admin.md` (removed, or kept as a stub that says it was
  removed and when); `spec/roles/professor.md` §1, §2, §6, §8; `spec/roles/parent.md` §1, §2;
  `spec/features.md` F1, F3, F4, F14, F20, the empty-state table and the not-found page;
  `spec/api.md` §5.1, §5.3, §5.7, §5.8; `spec/data-model.md` §5.
- **Docs:** `AGENTS.md` §5 (the admin folders), `PRODUCT.md`, the defense guide (through
  `defense-update`), `docs/proposals/README.md`, and T-JM-35's "the first administrator".
- **Redesign:** `make-plan/MAKE_PROMPTS.md` (79 mentions), `MAKE_GAPS.md` and
  `starter/Shell.tsx`: take the admin screens out before generating anything.

## 9. Future tasks (not in this proposal)

- **Email password reset.** It needs an email service (a new outside service, the owner's
  approval). It replaces `account:temporary-password` for everyday use.
- **Device-only parent accounts.** A parent links with a code and stays signed in on that browser
  through a long-lived, http-only cookie set by the API (never browser storage), with no email or
  password; they can add an email later to keep their access. It can't use link way B, which
  matches the parent's email. Build it after email reset.

## 10. Tasks

T-JM-112 to T-JM-118 on `docs/BOARD.md`, one stacked pull request each, merged in order. The step by
step is in [`remove-admin-role-plan.md`](remove-admin-role-plan.md).

## 11. Left to the builder

- How the preview looks at 375 px. It must stay one column, with each unmatched task's choice as a
  select or radio group.
