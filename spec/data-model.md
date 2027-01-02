# CompUGrade — Specification, §5

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11.

## 5. Data model

Every account and record lives in the API's database (below). Until T-JM-6 the app kept its data
in the browser (`localStorage` `compugrade_db`, seeded from `db.json`); that database and its seed
file are gone, and the shape they had is kept in `docs/AUDIT.md` §6. The tests' fixture
`frontend/src/test/seedDb.json` still uses it, because `frontend/src/lib/` reads the same record
shape.

### Storage and tables

The tables are built (T-JM-3), and the React app reads and writes them through the API
(T-JM-6); the browser storage above is gone. The role workspaces use their tables too
(T-JM-62 to T-JM-77).

**Storage**

- One MySQL database: MySQL 8 on Laragon locally (`webdev2`), TiDB Cloud (MySQL-compatible) when
  hosted. Only the Laravel API (`backend/`) reads and writes it, through Eloquent.
- Tables are created only by migrations in `backend/database/migrations/`.
- Naming (the course's rules): plural lowercase table names; an `id` that is `BIGINT UNSIGNED`
  auto-increment; `created_at` and `updated_at` (`timestamps()`) on every table; a foreign key is
  named `<parent>_id`, or says its role (`professor_id`, `created_by`).
- Times are stored in UTC (owner decision, CP3, 2026-11-29).

#### Tables

**`users`** (Laravel's, with nine columns added)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `name` | string(100) | |
| `email` | string, unique | Stored in lowercase |
| `email_verified_at` | timestamp, null | When the email was confirmed (T-JM-177) or a reset link sent to it was used (T-JM-125); null until then. Set when the account is made for demo accounts and, on the test site, `@qa.test` ones. The code itself is only in the cache, hashed, for 15 minutes |
| `password` | string | A bcrypt hash (Laravel's `hashed` cast). Never plain text |
| `role` | enum: `student`, `professor`, `parent` | `admin` is no longer used (T-JM-117). The enum still lists it, because TiDB doesn't document removing a value |
| `status` | enum: `active`, `deactivated` | Every new account is `active`. `pending` is no longer used, and stays in the enum as `admin` does |
| `deactivated_at` | timestamp, null | Set when a server command deactivates the account, cleared on reactivation. The two-year deletion counts from it (`SPEC.md` §6) |
| `must_change_password` | boolean, default false | Set by a temporary password (`SPEC.md` §6, Server commands) |
| `verified_at` | timestamp, null | Professors only (T-JM-171): when they typed the right professor code. Cleared when they change their name |
| `privacy_accepted_at` | timestamp, null | When the person agreed to the Privacy Notice themselves (T-JM-128). Null for a student under 18, and until an account made before is asked |
| `privacy_notice_version` | string(20), null | The version of the Privacy Notice they accepted |
| `is_minor` | boolean, null | Students only: whether they said they are under 18 (T-JM-128). Null until asked |
| `qa_tester_id` | foreign key to `qa_testers`, null, set null on delete | Test site only (`SPEC.md` §2): the QA tester the account belongs to. Set when the account is made, if its email is `<lastname>.<role>@qa.test` for a tester who tests that role, or one of the tester's roster students made by `qa:roster` (`<lastname>.s01@qa.test` …). Always null with `APP_ENV=production` |
| `remember_token` | string, null | Laravel's |
| timestamps | | |

**`profiles`** (one per user: what Settings shows, F14)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `user_id` | foreign key to `users`, unique, cascade on delete | |
| `username` | string(30), null, unique | |
| `phone` | string(30), null | |
| `student_number` | string(30), null | Students only |
| `program` | string(100), null | Students only |
| `year_level` | string(30), null | Students only |
| `program_section` | string(30), null | Students only. A new student gets `New Student`, as today |
| `bio` | string(500), null | |
| `photo` | mediumText, null | A data URL, at most 300 KB (owner decision, CP3, 2026-11-29) |
| `email_notifications` | boolean | This and `system_notifications`: two notification choices, with their defaults. Settings doesn't show them while nothing uses them (F14) |
| `system_notifications` | boolean | |
| `grade_notifications` | boolean | A parent's switch for the weekly email (F14) |
| `grades_emailed_at` | timestamp, null | The parent's last weekly email |
| `display_preferences` | json, null | F21's choices, for example `{"reading": "easier"}`, and Simple view, `{"view": "simple"}` (F29). Null or a missing key means the default (off). One column for every display option, so a later option needs no migration |
| `updates_seen_at` | timestamp, null | When the student last opened Recent Updates (F2a). Null means never |
| timestamps | | |

**`computation_rules`**

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `user_id` | foreign key to `users`, null, cascade on delete | The owner. Null for a template rule, which everyone can read and duplicate |
| `rule_name` | string(100) | Unique among the rules the owner can see (their own and the templates), ignoring case: today's check, over all rules, now covers the owner's. At most 100 characters, a new limit (the editor has none today) |
| `tags` | json | `["Graduate"]`, `["Undergraduate"]` or both |
| `schools` | json | A list of school names |
| `criteria` | json | The tree `{id, name, weight, children}` (owner decision, CP3, 2026-11-29) |
| `effective_multipliers` | json | `{leafId: fraction}`, checked by the API to match the tree's leaves and add up to 1 |
| `settings` | json, null | The rule settings (`spec/grading-rules.md` §4): `conversion` (`none`, `linear`, `table`), `conversionBase` (0–99, linear only), `conversionTable` (`[{min, grade}]`, table only), `componentTotals`, `emptyTasks` (`skip`, `zero`), `rounding` (`none`, `whole`), `passingGrade` (0–100), `gradeScale` (`[{min, value}]`), `descriptors` (`[{min, label}]`). Stored with every default filled in; null means today's behaviour. Duplicate copies it (T-JM-63) |
| `copied_from_rule_id` | foreign key to `computation_rules`, null, set null on delete | Set by Duplicate. Replaces `isCopy` |
| timestamps | | |

**`subjects`** (the shared catalogue of codes and names)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `subject_code` | string(20) | |
| `subject_name` | string(100) | |
| `created_by` | foreign key to `users`, null, set null on delete | Who added it first |
| timestamps | | |

Unique on (`subject_code`, `subject_name`), ignoring case: a matching pair is reused (F4). There
is no default rule (owner decision, CP3, 2026-11-29).

**`school_classes`** (one section of a subject in one semester; owner decision, CP3, 2026-11-29)

The model is `SchoolClass`, because `class` is a reserved word in PHP.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `subject_id` | foreign key to `subjects`, restrict on delete | |
| `professor_id` | foreign key to `users`, null, restrict on delete | Set for a professor's class; null for a student-made one |
| `professor_name` | string(100), null | The name a student typed for a student-made class |
| `created_by` | foreign key to `users`, restrict on delete | The professor, or the student who added it. A professor with classes can't be deleted; a student's own classes are deleted before their account is (`SPEC.md` §6) |
| `program_section` | string(30) | |
| `semester` | enum: `first`, `second`, `summer` | |
| `academic_year` | string(9) | For example `2026-2027` |
| `units` | unsignedTinyInteger, default 3 | 1 to 10 |
| `grading_periods` | string(30), default `prelim-midterm-finals` | `prelim-midterm-finals`, `whole-course` or `three-terms` (`spec/roles/professor.md` §8, T-JM-68) |
| `school_level` | string(20), null | `college`, `senior-high`, `junior-high` or `elementary`; only suggests templates |
| `course_outcomes` | json, null | The class's course outcomes, each `{criterionKey, label, passingMark, target}` (`spec/roles/professor.md` §9); null for none |
| `attendance` | json, null | The attendance settings, `{absentWeight, lateWeight, consultAfter, dropAfter}`; null when the class doesn't take attendance (`spec/roles/professor.md` §10, T-JM-69) |
| `computation_rule_id` | foreign key to `computation_rules`, restrict on delete | A rule in use can't be deleted without a replacement (F10) |
| `status` | enum: `verified`, `pending`, `rejected` | A professor's class is `verified`, and a student-made one, the student's own subject, is `pending`; a link replaces it with an enrolment in the professor's class (`spec/roles/professor.md` §6). `rejected` is no longer used (T-JM-117) |
| `join_code` | string(8), null, unique | Professor's classes only. Null when turned off |
| `grade_status` | enum: `entering`, `under_review`, `finalized`, default `entering` | `[BUILT]` (T-JM-120, as are the next three). The class as a whole, worked out from the terms it shows (`class_term_grades`) and saved with each move: `entering` while a term is, `finalized` once every term is, otherwise `under_review`. A student-made class stays `entering` |
| `released_at` | timestamp, null | The latest release of its terms, once all are released |
| `review_until` | date, null | The latest review date of its terms, once all are released |
| `finalized_at` | timestamp, null | When the last term was finalized; null unless every term is |
| timestamps | | |

**`enrolments`** (one student in one class: today's `studentRecords[]` entry)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key to `school_classes`, cascade on delete | |
| `student_id` | foreign key to `users`, cascade on delete | |
| `desired_final_grade` | decimal(5,2), null | The record-level target (`targetGradeSandbox.desiredFinalGrade`) |
| `course_goal` | decimal(5,2), null | The final grade the student wants for the course (F9). Null until they type one or use it for a target |
| timestamps | | |

Two more columns record that a student is no longer in a professor's class (T-JM-161): `ended_at`
(timestamp, null) and `ended_by` (string(10), null: `student` when they left, `professor` when they
were removed, which stops the class code for them, `allowed` once the professor lets them rejoin).
Both are null while the student is in the class, and joining again clears them. An ended enrolment
keeps its scores, changes, questions, attendance, custom tasks and plans, and counts nowhere.

Unique on (`school_class_id`, `student_id`). A student may be in two classes of the same subject in
different semesters (a retake, or an irregular schedule). Add subject refuses a second class with
the same subject code in the same semester and academic year; that check is the API's, not a
unique index (`spec/api.md` §5.3).

**`class_invitations`** (T-JM-161; a professor's invitation to a student, by email)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key to `school_classes`, cascade on delete | |
| `email` | string | Stored in lowercase, whether or not an account has it |
| `declined_at` | timestamp, null | Hides it from the student. The professor isn't told |
| timestamps | | `created_at` is when it was sent |

Unique on (`school_class_id`, `email`). Accepting or cancelling deletes the row.

**`deleted_student_accounts`** (T-JM-161; tells a professor that a student's account is gone)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key to `school_classes`, cascade on delete | One row for each class of a professor the student was or had been in |
| timestamps | | `created_at` is when the account was deleted. Nothing says whose it was |

**`term_plans`** (a student's targets and sandbox settings for one term:
`targetGradeSandbox.terms[term]`)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `enrolment_id` | foreign key to `enrolments`, cascade on delete | |
| `term` | enum: `prelim`, `midterm`, `finals` | |
| `desired_final_grade` | decimal(5,2), null | Subject Detail's term target |
| `sandbox_desired_final_grade` | decimal(5,2), null | The sandbox's target |
| `follows_goal` | boolean, default false | Whether the sandbox's target follows the course goal (F9). Typing a target turns it off |
| `goal_change` | json, null | What the last final term did to this target: `{changeId, from, to, answer}`, with the move's id in `grade_status_changes` and `answer` one of `followed`, `changed` or `kept` (F2a). Null until one happens, also while it is asked |
| `criteria` | json, null | `{leafId: {upcoming, expected}}` |
| `draft_scores` | json, null | `{taskId: "typed text"}`, the sandbox's draft scores (§4 note) |
| timestamps | | |

Unique on (`enrolment_id`, `term`). The legacy sandbox keys (`upcomingAT`, `upcomingTLA`,
`expectedExamScore`) aren't kept: the data starts fresh.

**`tasks`**

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key to `school_classes`, cascade on delete | |
| `enrolment_id` | foreign key to `enrolments`, null, cascade on delete | Set for a custom task: it belongs to that student only. Replaces `isCustomTask` |
| `term` | enum: `prelim`, `midterm`, `finals` | |
| `criterion_key` | string(60) | The id of a leaf criterion in the class's rule. Replaces `type`. A student's own task that stopped counting when they changed the rule (F7, T-JM-191) keeps its old id; if the new rule has a criterion with that id, `~` comes before it, cut to 60 characters. No criterion's id starts with `~`, so the task counts nowhere until the student moves it. |
| `sequence_number` | unsignedSmallInteger, null | Null for custom tasks |
| `title` | string(100) | |
| `description` | string(255), null | |
| `max_score` | unsignedInteger | Above 0 |
| `created_by` | foreign key to `users`, cascade on delete | |
| timestamps | | `created_at` is today's `createdAt` |

A class's tasks (no `enrolment_id`) are the professor's, and every enrolled student has them. In a
student-made class, the student's tasks are custom tasks.

**`scores`** (one task's scores for one student; owner decision, CP3, 2026-11-29)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `task_id` | foreign key to `tasks`, cascade on delete | |
| `enrolment_id` | foreign key to `enrolments`, cascade on delete | |
| `official_score` | unsignedInteger, null | Written only by the class's professor |
| `official_scored_at` | timestamp, null | Set when first entered, kept on change, cleared with the score |
| `official_scored_by` | foreign key to `users`, null, set null on delete | |
| `student_reported_score` | unsignedInteger, null | Written only by the student |
| `student_scored_at` | timestamp, null | The same rule as today's `studentScoredAt` |
| timestamps | | |

Unique on (`task_id`, `enrolment_id`). A missing row means no score of either kind. Scores are
whole numbers from 0 to the task's `max_score` (`spec/grading-rules.md` §4). After the
professor lowered the maximum, a student's own score or a former student's official score can be above
it; it then doesn't count (F8, `spec/roles/professor.md` §3).

**`score_changes`** (the history of official score changes; `spec/roles/professor.md` §5)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `score_id` | foreign key to `scores`, cascade on delete | |
| `old_score` | unsignedInteger | The official score before the change |
| `new_score` | unsignedInteger, null | Null when the score was cleared |
| `changed_by` | foreign key to `users`, null, set null on delete | |
| `reason` | string(200), null | Optional, typed by the professor |
| timestamps | | `created_at` is when the change was made |

A row is written only when a saved official score changes or is cleared; entering a first score
isn't a change. Rows are never edited.

**`class_term_grades`** `[BUILT]` (T-JM-209; the grade status of one term of a class)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key to `school_classes`, cascade on delete | |
| `term` | enum: `prelim`, `midterm`, `finals` | Unique with `school_class_id` |
| `status` | enum: `entering`, `under_review`, `finalized` | `spec/roles/professor.md` §15. No row means `entering` |
| `released_at` | timestamp, null | When the term was released for review; kept by a reopening |
| `review_until` | date, null | The date students see. Nothing happens by itself when it passes |
| `finalized_at` | timestamp, null | Cleared by a reopening |
| timestamps | | |

A term the class doesn't show keeps its row and doesn't count in the class's status. If the terms
don't add up to the class's own `grade_status`, every term has the class's status and dates, and the
next move writes them to the terms. The grade itself isn't stored: it is worked out from the rule and
the scores, which are locked.

**`grade_status_changes`** `[BUILT]` (T-JM-120; every move of a term's grade status)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key to `school_classes`, cascade on delete | |
| `term` | enum: `prelim`, `midterm`, `finals`, null | The term that moved (T-JM-209). Null is the whole class: the moves made before terms had their own status |
| `from_status` | string(20) | |
| `to_status` | string(20) | |
| `reason` | string(200), null | Required for a reopening, null for the others |
| `changed_by` | foreign key to `users`, null, set null on delete | |
| timestamps | | `created_at` is when it moved. Rows are never edited |

**`score_questions`** `[BUILT]` (T-JM-123; a student's question about one score, F28)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `task_id` | foreign key to `tasks`, cascade on delete | |
| `enrolment_id` | foreign key to `enrolments`, cascade on delete | |
| `details` | string(1000) | |
| `included_score` | unsignedInteger, null | A copy of the student's own score when they sent it; null when they didn't include it |
| `acknowledged_at` | timestamp, null | |
| `reply` | string(1000), null | |
| `replied_at` | timestamp, null | |
| timestamps | | `created_at` is when it was sent |

The status isn't stored: it is `answered` with a reply, else `closed` once its task's term is
finalized, else `seen` once acknowledged, else `sent`. A task has at most one question without a
reply per student.

**`score_question_files`** `[BUILT]` (T-JM-123; the evidence, one file per row)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `score_question_id` | foreign key to `score_questions`, cascade on delete | At most 3 per question |
| `name` | string(255) | The file's name |
| `type` | string(50) | `image/jpeg`, `image/png` or `application/pdf`, checked from the content |
| `size` | unsignedInteger | In bytes, at most 1 MB |
| `content` | mediumText | A data URL, as `profiles.photo` is. Read only when the file is opened |
| timestamps | | |

The activity log's daily job deletes a file one year after its class's `finalized_at`, or two years
after `created_at` while the class isn't finalized. The question and the reply stay.

**`class_sessions`** (a class's sessions for attendance; `spec/roles/professor.md` §10)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key to `school_classes`, cascade on delete | |
| `term` | enum: `prelim`, `midterm`, `finals`, default `prelim` | The term's sheet the session is on (T-JM-87). Sessions made before it are on the class's first term, `prelim`, through the default |
| `held_on` | date | Unique per class |
| timestamps | | |

**`attendance_marks`** (a student's mark for one session)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `class_session_id` | foreign key to `class_sessions`, cascade on delete | |
| `enrolment_id` | foreign key to `enrolments`, cascade on delete | |
| `status` | enum: `present`, `late`, `absent` | No row: not marked |
| timestamps | | |

Unique on (`class_session_id`, `enrolment_id`). Attendance never changes a grade.

**`verification_requests`** (history only: nothing writes it since T-JM-117, and only the account export reads it)

Until 2026-12-23 a student-made class waited here for an administrator to link it to its
professor's class. The rows are kept.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `school_class_id` | foreign key to `school_classes`, cascade on delete | The student's class, or the professor's once linked. Removing the subject removes the request |
| `requested_by` | foreign key to `users`, cascade on delete | |
| `requested_professor_name` | string(100), null | |
| `status` | enum: `pending`, `link_proposed`, `linked`, `rejected` | As it was when the request was decided or closed |
| `proposed_class_id` | foreign key to `school_classes`, null, set null on delete | The professor's class that was proposed |
| `note` | string(200), null | |
| `decided_by` | foreign key to `users`, null, set null on delete | Null once the administrator's account was deleted |
| `decided_at` | timestamp, null | |
| `closed_at` | timestamp, null | Set by T-JM-117's migration on the requests still open |
| timestamps | | |

**`parent_links`**

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `parent_id` | foreign key to `users`, cascade on delete | |
| `student_id` | foreign key to `users`, cascade on delete | |
| `relationship` | string(30) | What the parent gave, for example `Mother` or `Guardian` |
| `method` | enum: `code`, `details`, `name_number` | The way the parent chose. `name_number` is no longer used (T-JM-169) |
| `typed_student_number` | string(30), null | What the parent typed with `details`, shown to them until the student agrees (T-JM-169) |
| `status` | enum: `waiting_for_student`, `pending`, `approved`, `rejected` | A link code makes it `approved` at once. The other two start `waiting_for_student`; allowing makes it `approved`, declining `rejected`. Only `approved` links show anything (`spec/roles/parent.md` §2). `pending` is no longer used (T-JM-117) |
| `note` | string(200), null | On requests rejected by an administrator, or by T-JM-117's migration; the parent and the student see it. New rejections have none |
| `decided_by` | foreign key to `users`, null, set null on delete | The student who agreed or declined |
| `decided_at` | timestamp, null | |
| `weekly_email_agreed_at` | timestamp, null | When the student agreed; null is off. It is also the record of consent |
| timestamps | | |

Unique on (`parent_id`, `student_id`). A declined request's row stays, so the parent can't ask again.

**`student_guardians`** (the guardian details a student enters in Settings; the `details` way uses them)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `student_id` | foreign key to `users`, cascade on delete | |
| `name` | string(100) | |
| `relationship` | string(30) | |
| `email` | string | Stored in lowercase. A `details` request matches on the name (ignoring case) and the email |
| timestamps | | |

**`parent_link_codes`**

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `student_id` | foreign key to `users`, unique, cascade on delete | One code per student; a new one replaces it |
| `code_hash` | string(64), unique | The SHA-256 of the code. The code itself is shown once and never stored |
| `expires_at` | timestamp | 48 hours after it's made |
| `weekly_email` | boolean, default false | The student's choice, copied to the link when the code is used |
| timestamps | | |

**`parental_consents`** (T-JM-128; one per student under 18: a parent's or guardian's answer)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `user_id` | foreign key to `users`, unique, cascade on delete | The student |
| `parent_email` | string | Where the link was sent, in lowercase |
| `token_hash` | string(64), unique | The link's token, hashed |
| `expires_at` | timestamp | Until when the link can be used to agree |
| `name`, `relationship` | string(100) and string(50), null | Who agreed |
| `agreed_at`, `notice_version` | timestamp and string(20), null | When, and to which version |
| `refused_at` | timestamp, null | When they didn't agree, or took it back |
| `delete_after` | timestamp, null | When the clean-up deletes the account |
| timestamps | | |

**`audit_logs`** (the activity log: server commands, and administrators' actions until 2026-12-23)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `user_id` | foreign key to `users`, null, set null on delete | The administrator who acted, for old entries; null for a server command, and once that account was deleted |
| `source` | string(20), default `admin` | `command` for a server command, `app` for a professor's verification (`professor.verified`, `professor.unverified`, with the professor as `user_id`; T-JM-171), `admin` for the old entries |
| `action` | string(60) | `user.deactivated`, `user.reactivated`, `user.temporary_password` or `subject.updated`; old entries also have others, such as `professor.approved` |
| `subject_type` | string(60) | The kind of record, for example `user` or `subject` |
| `subject_id` | unsignedBigInteger | The record's id |
| `summary` | string(255) | A short summary of the change. Never a password |
| timestamps | | `created_at` is when it happened |

Rows are written in the same transaction as the change, and no screen shows, edits or deletes
them. Each row is kept for two
years from `created_at`, then deleted by a daily scheduled job (Laravel's `Prunable` models,
`php artisan model:prune`) (owner decision, 2026-11-29).

`sign-in.blocked` (source `app`, T-JM-176): the 20-try limit for an account's email was reached. The
summary has the IP address of the last try. Written once per block, deleted after 90 days.

**`qa_testers`** (test site only, `SPEC.md` §2; empty in production)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `lastname` | string(50), unique | Lowercase letters, digits and hyphens: the `<lastname>` in the tester's emails |
| `roles` | json | The roles the tester tests, for example `["student"]`: one account each |
| timestamps | | |

Made by `QaSeeder` from `QA_TESTERS` and `QA_ROLES` in `.env`. Deleting a tester keeps their
accounts and sets their `qa_tester_id` to null.

**`qa_tasks`** (test site only; the QA task list, F25)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `key` | string(10), unique | `QA-1`, `QA-2`, … |
| `position` | unsignedSmallInteger, unique | The order of a real term |
| `title` | string(100) | |
| `goal` | text | |
| `steps` | json | The steps for a stuck tester, in order |
| `parts` | json, null | A task that uses several of the tester's accounts: its parts in order, each `{role, text}`. Null for a task with one account |
| `roles` | json | The roles the task uses, for example `["student"]` |
| `checkpoint` | string(30) | The checkpoint it starts from, which `qa:reset` restores |
| `opens_next_day` | boolean, default false | The task waits until the day after the tester finished the one before it, in Manila time |
| `expected` | text | The expected result, for the reviewer only. Never sent to the browser |
| timestamps | | |

Loaded from `docs/qa/TASKS.md` by `php artisan qa:tasks-load`, which adds and updates tasks by
`key`. A task no longer in the file is removed, unless a tester has started it.

**`qa_assignments`** (test site only; a tester's progress, F25)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | id | |
| `qa_tester_id` | foreign key to `qa_testers`, cascade on delete | |
| `qa_task_id` | foreign key to `qa_tasks`, cascade on delete | |
| `status` | enum: `open`, `done`, `skipped` | A tester has at most one `open` task |
| `part` | unsignedTinyInteger, default 1 | The part of a task in parts the tester is on |
| `steps_shown_at` | timestamp, null | When the tester first asked for the steps |
| `feedback` | string(2000), null | What was hard, confusing or missing (Done), or why it was skipped (Skip) |
| `finished_at` | timestamp, null | |
| timestamps | | `created_at` is when the tester asked for the task |

Unique on (`qa_tester_id`, `qa_task_id`). `qa:reset <tester> --from=<QA-n>` deletes the tester's
assignments from that task on, so it is their next task again.

**Laravel's own tables**, kept as generated: `password_reset_tokens` (T-JM-125: one row per email,
with the link's token hashed; deleted once used, and by `auth:clear-resets` once older than 60
minutes), `sessions` (the signed-in sessions Settings lists), `cache`, `cache_locks`, `jobs`,
`job_batches`, `failed_jobs`, `migrations`, and Sanctum's `personal_access_tokens` (unused: the app
signs in with cookies, not tokens).

#### Relationships

- A user has one profile. A user's role decides which of the other relationships apply.
- A subject has many classes. A class has one subject, one rule, and at most one professor.
- A class has many enrolments, and an enrolment belongs to one student.
- A class has many tasks. A custom task also belongs to one enrolment.
- A score belongs to one task and one enrolment, and has many score changes.
- A class has many grade status changes. A score question belongs to one task and one enrolment, and has
  up to three files.
- An enrolment has up to three term plans, one per term.
- A rule belongs to one user, or to nobody (a template). Rules copied by Duplicate point to their
  source.
- A student-made class has at most one verification request (history only).
- A parent and a student are linked through `parent_links`, which shows anything only once
  `approved`. A student has at most one link code, and any number of guardian details.
- An audit log entry names one record, and the administrator who acted if it is an old one.
- `scores` and `tasks` use the leaf criterion ids of the class's rule (`criterion_key`), as
  `grades[term][leafId]` does today.

#### From today's data to the tables

| Today (`compugrade_db`, `compugrade-account`) | Becomes |
| --- | --- |
| `users[]` | `users` (hashed `password`, `role`, `status`), and `profiles.program_section` |
| `computationRules[]` | `computation_rules`; `isCopy` and `copiedFromRuleId` become `copied_from_rule_id`; legacy `hierarchy` is dropped |
| `subjects[]` | `subjects`, without `defaultComputationRuleId` (no default rule: see `subjects` above) |
| `classes[]` | `school_classes` |
| `studentRecords[]` | `enrolments` and `term_plans` |
| Task (in `grades[term][leafId]`) | `tasks` and `scores` |
| `verificationQueue[]` | `verification_requests` |
| `compugrade-account` (Settings) | `profiles`, `users.password`, and Laravel's `sessions`. The simulated two-factor settings aren't stored (`spec/api.md`) |
| `activeUserId` | The Sanctum session cookie |

#### Seed data

`php artisan migrate:fresh --seed` fills the database from the seeders in `backend/database/seeders/` (written from the old `db.json`), with
new numeric ids and hashed passwords:

- student `Ysa Ang` (`ysa@student.edu`) and professor `Prof. Maria Santos` (`maria@faculty.edu`),
  both `active`, with today's demo passwords
- the rule `Standard IT Rule (70/30)` as a template (no owner), and a copy owned by the professor
- the template rules for school levels (`spec/grading-rules.md` §4), from
  `backend/database/seeders/data/level-templates.json` (`LevelTemplateSeeder`, T-JM-64)
- the subject `IT101 Computer Systems Servicing`
- the class `C101` as the professor's class (section `BSIT-2A`, `verified`, with a join code),
  using the professor's copy of the rule, with Ysa enrolled and today's tasks and official scores
- a second, student-made subject of Ysa's, `GE101` (owner decision, CP3, 2026-11-29)
- both classes are in the semester of the day the seed runs (T-JM-233, owner decision, 2027-01-02):
  a professor's class in a past semester is closed to its students
- a parent account (`parent@compugrade.edu`, `password123`) with an `approved` link to Ysa, and
  Ysa's guardian details matching it, to try the portal

**The demo roster** (T-JM-89, owner decision, 2026-12-02): to try the class record with a full
class, `php artisan app:demo-roster` adds to Prof. Maria Santos's account:

- the class `CS301 Systems Analysis and Design`, section `BSCS-3A`, in the semester of the
  day it is made, 3 units, `verified`, with a join code, using `Prof. Santos's College CO Rule`,
  her copy of the template "College, outcomes-based (CO1–CO3)"; course outcomes CO1 to CO3 on its
  three outcome criteria (passing mark 75, target 70%); attendance on, with the default counts
- 40 made-up students from `backend/database/seeders/data/demo-roster.json` (some with two-word
  surnames, such as Dela Cruz, to try pasting by name), `student01@demo.test` to
  `student40@demo.test`, student numbers `DEMO-01` to `DEMO-40`, BS Computer Science, 3rd Year,
  `BSCS-3A`. Each has a random password that is never shown or kept anywhere, so nobody can sign
  in as them
- **Prelim**, laid out like the undergraduate sheet: TLA.1 to TLA.3 and AT.1 to AT.2 under CO1,
  TLA.4 to TLA.6 and AT.3 to AT.4 under CO2, TLA.7 to TLA.9 and AT.5 to AT.6 under CO3 (10 items
  each), and Prelim Exam (50 items), **with made-up official scores** for every student, the
  same on every run: about a quarter of the class below passing, and one or two students with
  no score on each task; and six sessions, on Tuesdays and Thursdays from the third week of the
  class's semester, with a few lates and absences, so both Active and Consult show
- **Midterm**: the same tasks (Midterm Exam for the exam) with no scores, to type into
- **Finals**: no tasks, to try adding them

It only adds what is missing: the class if Maria has none with that code and section, the
students not yet in it, and their Prelim scores and marks when it adds them. Students it added
before keep their scores, so what someone typed stays. It does nothing without Maria's account.
`docker/start.sh` runs it on every start, after the seed data, in production and on the test
site. `--fresh` deletes the demo class and the `@demo.test` accounts, then makes them again.
`DatabaseSeeder` never calls it, so `migrate:fresh --seed`, the tests and the end-to-end tests
keep today's data.

On the test site only, `php artisan db:seed --class=QaSeeder` adds the QA testers
(`qa_testers`); each tester registers their own accounts. It only adds what is
missing, so running it again changes nothing, and it refuses to run with `APP_ENV=production`.
`DatabaseSeeder` never calls it.

On the test site only, `php artisan qa:roster <tester>` adds the same 40 made-up students to the
tester's first professor class, as `<lastname>.s01@qa.test` to `<lastname>.s40@qa.test`,
belonging to the tester and unable to sign in, and fills the class's Prelim tasks with made-up
official scores, as the demo roster does. They aren't part of any checkpoint: `qa:reset` deletes
them, and the command is run again when a task needs them. Without a professor class:
"&lt;tester&gt; has no professor class yet."

#### What stays in the browser

Only display choices for one browser, in `localStorage`:

- `compugrade-sidebar-minimized` (`"1"` or `"0"`)
- `compugrade_rule_thumbnail`
- `compugrade-display`: a copy of the signed-in account's `display_preferences`, so the first screen draws with them (F21). It's replaced when another account signs in and removed by Delete my account
- `compugrade-record-items-row` (`"above"` or `"below"`): where the class record's Number of items row is (`spec/roles/professor.md` §5, T-JM-86)
- `compugrade-record-collapsed`: the class record's collapsed column groups (`spec/roles/professor.md` §11, T-JM-88)
- `compugrade-record-full-screen` (`"on"` or `"off"`; on until the professor leaves full screen): whether the class record opens in full screen (`spec/roles/professor.md` §11, T-JM-96)

`compugrade_db`, `activeUserId`, `compugrade-account` and the legacy keys are no longer written,
and the app deletes them when it finds them (T-JM-6).

The tab's `sessionStorage` keeps the API's answers from the last 30 seconds
(`compugrade-api-cache`), for the signed-in account only, so a reload doesn't read them again
(`spec/api.md` §6). They go on sign-out, when another account signs in, after any write, and when
the tab closes.
