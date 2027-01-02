# The database (tables and migrations)

- Last checked against: `d0605587`
- Covers: `backend/database/`, `backend/app/Models/`, `backend/config/database.php`
- Owner: see [README](README.md#who-owns-what)

**Role guide:** [1.3 Backend, prelim](role-guide.md#13-lead-backend-developer) ·
[2.3 Backend, midterm](role-guide.md#23-lead-backend-developer) ·
[3.3 Backend, final](role-guide.md#33-lead-backend-developer) ·
[1.5 Testing, prelim](role-guide.md#15-lead-test-developer)

What we store, how the tables hang together, and how a table comes to exist. [backend.md](backend.md) is
the way a request gets here; this chapter starts where it arrives.

**In this chapter:** [1 What it does](#1-what-it-does) · [2 Where the code is](#2-where-the-code-is) ·
[2.1 Accounts](#21-accounts) · [2.2 Rules and classes](#22-rules-and-classes) ·
[2.3 Tasks and scores](#23-tasks-and-scores) · [2.4 Around a score](#24-around-a-score) ·
[2.5 Parents](#25-parents) · [2.6 The rest](#26-the-rest) · [3 Trace](#3-trace-from-a-migration-to-a-row) ·
[3.1 Delete](#31-what-goes-when-you-delete-something) · [3.2 SQL](#32-reading-the-tables-with-sql) ·
[4 Decisions](#4-decisions-and-why) · [5 Questions](#5-likely-questions) · [8 Self-check](#8-self-check)

## 1. What it does

- **It keeps what must still be there tomorrow:** accounts, subjects, tasks, scores, rules, targets. The
  grade is not in it. It is worked out from the scores each time ([grade-maths.md](features/grade-maths.md)).
- **36 tables:** 27 are ours, each with its own model; 9 are Laravel's (sessions, cache, jobs, the list of
  migrations that ran).
- **Only the API reaches it.** The browser sends JSON, a controller checks it, and Eloquent writes the row.
- **One design, three places:** MySQL 8 on our computers, TiDB Cloud (speaks the same language as MySQL)
  online, and SQLite in memory for the tests. The migrations are the same for all three.

**The words you need**

| Word | In our database |
| --- | --- |
| Table, row, column | `scores` is a table. One student's score on one task is a row. `official_score` is a column |
| Primary key | `id`: a number the database gives each row |
| Foreign key | `scores.task_id` holds the `id` of a row in `tasks`. The database refuses a number that isn't there |
| Unique key | `(task_id, enrolment_id)`: no second score for the same student on the same task |
| Null | "Nothing here yet." A score of 0 and no score are different, so an empty score is null |
| One to many | One class has many tasks: each task holds its class's id |
| Many to many | A student has many classes, a class has many students. `enrolments` sits between them |

## 2. Where the code is

| Folder or file | What is in it |
| --- | --- |
| [migrations/](../../backend/database/migrations/) | 54 files that build the tables, in order of their dates |
| [Models/](../../backend/app/Models/) | One class per table: its relations, what may be filled in, and how columns become PHP values |
| [seeders/](../../backend/database/seeders/) | The demo data: three accounts, two subjects, the rules |
| [factories/](../../backend/database/factories/) | How a test makes a row in one line |
| [config/database.php](../../backend/config/database.php) | Which database to use; the values come from `.env` |
| [start.sh:31-32](../../backend/docker/start.sh#L31-L32) | Online: migrate on every start, seed only an empty database |

Tests: [Feature/Models/](../../backend/tests/Feature/Models/) (relations and defaults, one file per model), and every test in
[Feature/Api/](../../backend/tests/Feature/Api/), which checks the rows after each request.

The whole picture is in [architecture.md](architecture.md) §2. Below, each table: what one row is, the columns to
know, and the rules the database itself keeps. `id`, `created_at` and `updated_at` are in every table of ours.

```mermaid
erDiagram
    users ||--o{ enrolments : "student_id"
    subjects ||--o{ school_classes : "subject_id"
    computation_rules ||--o{ school_classes : "computation_rule_id"
    school_classes ||--o{ enrolments : "school_class_id"
    school_classes ||--o{ tasks : "school_class_id"
    enrolments ||--o{ tasks : "enrolment_id, custom tasks only"
    enrolments ||--o{ term_plans : "enrolment_id"
    tasks ||--o{ scores : "task_id"
    enrolments ||--o{ scores : "enrolment_id"
    scores ||--o{ score_changes : "score_id"
```

### 2.1 Accounts

| Table | One row is | Columns to know | Rules in the database |
| --- | --- | --- | --- |
| `users` ([made](../../backend/database/migrations/0001_01_01_000000_create_users_table.php#L14-L22), [then extended](../../backend/database/migrations/2026_11_29_170616_add_account_columns_to_users_table.php#L14-L22)) | An account, of any role | `email`, `password` (hashed), `role`, `status`, `privacy_accepted_at`, `email_verified_at`, `verified_at` (a professor who typed the school's code), `is_minor` (null: not asked yet) | `email` is unique |
| `profiles` ([made](../../backend/database/migrations/2026_11_29_170617_create_profiles_table.php#L14-L30)) | What Settings shows | `student_number`, `program`, `photo`, `display_preferences` (JSON), `updates_seen_at` | One per user (`user_id` is unique); goes with the user |
| `parental_consents` ([made](../../backend/database/migrations/2026_12_31_000001_create_parental_consents_table.php#L15-L28)) | A parent's answer for a student under 18 | `token_hash`, `agreed_at`, `refused_at`, `delete_after` | One per student; goes with the student |

### 2.2 Rules and classes

| Table | One row is | Columns to know | Rules in the database |
| --- | --- | --- | --- |
| `computation_rules` ([made](../../backend/database/migrations/2026_11_29_170618_create_computation_rules_table.php#L14-L27), [settings added](../../backend/database/migrations/2026_12_01_165815_add_settings_to_computation_rules_table.php#L18-L20)) | A grading rule | `user_id` (null: built in), `criteria` (the tree, as JSON), `effective_multipliers` (each criterion's share, as JSON), `settings` | Goes with its owner |
| `subjects` ([made](../../backend/database/migrations/2026_11_29_170619_create_subjects_table.php#L14-L22)) | A code and a name, shared by all | `subject_code`, `subject_name` | The pair is unique |
| `school_classes` ([made](../../backend/database/migrations/2026_11_29_170620_create_school_classes_table.php#L14-L28)) | One section of a subject in one semester | `professor_id` (null: a student added it), `semester`, `academic_year`, `computation_rule_id`, `join_code`, `grade_status` | The subject, the rule, the professor and the creator **can't be deleted** while the class exists; `join_code` is unique |
| `enrolments` ([made](../../backend/database/migrations/2026_11_29_170621_create_enrolments_table.php#L14-L22), [leaving added](../../backend/database/migrations/2026_12_25_090000_add_ended_to_enrolments_table.php#L15-L18)) | One student in one class | `desired_final_grade`, `course_goal`, `ended_at` and `ended_by` (left, or was removed) | One per student and class; goes with either |
| `class_invitations` ([made](../../backend/database/migrations/2026_12_25_090001_create_class_invitations_table.php#L14-L21)) | An email a professor invited | `email`, `declined_at` | One per class and email |
| `deleted_student_accounts` ([made](../../backend/database/migrations/2026_12_25_090002_create_deleted_student_accounts_table.php#L15-L19)) | "A student of this class deleted their account" | Only the class: no name | Goes with the class |

### 2.3 Tasks and scores

| Table | One row is | Columns to know | Rules in the database |
| --- | --- | --- | --- |
| `tasks` ([made](../../backend/database/migrations/2026_11_29_170623_create_tasks_table.php#L14-L26)) | A quiz, activity or exam | `enrolment_id` (**null: the whole class's; set: one student's own**), `term`, `criterion_key` (which criterion of the rule), `max_score` | Goes with its class, or its enrolment |
| `scores` ([made](../../backend/database/migrations/2026_11_29_170624_create_scores_table.php#L14-L26)) | One student's scores on one task | `official_score` (the professor's), `student_reported_score` (the student's), when, and by whom | **One per task and enrolment**; goes with either |
| `score_changes` ([made](../../backend/database/migrations/2026_11_29_170625_create_score_changes_table.php#L14-L22)) | One change to an official score | `old_score`, `new_score` (null: cleared), `reason`, `changed_by` | Goes with the score |
| `term_plans` ([made](../../backend/database/migrations/2026_11_29_170622_create_term_plans_table.php#L14-L25)) | A student's target and sandbox for one term | `desired_final_grade`, `criteria` and `draft_scores` (JSON), `follows_goal` | One per enrolment and term |

### 2.4 Around a score

| Table | One row is | Columns to know | Rules in the database |
| --- | --- | --- | --- |
| `class_term_grades` ([made](../../backend/database/migrations/2026_12_31_040540_create_class_term_grades_table.php#L15-L25)) | Where one term of a class is | `status` (entering, under review, finalized), `released_at`, `review_until` | One per class and term |
| `grade_status_changes` ([made](../../backend/database/migrations/2026_12_23_150642_create_grade_status_changes_table.php#L14-L22)) | One release, finalize or reopen | `from_status`, `to_status`, `reason`, `term` | Goes with the class |
| `score_questions` ([made](../../backend/database/migrations/2026_12_23_164339_create_score_questions_table.php#L14-L24)) | A student's question about a score | `details`, `included_score`, `acknowledged_at`, `reply` | Goes with the task or the enrolment |
| `score_question_files` ([made](../../backend/database/migrations/2026_12_23_164341_create_score_question_files_table.php#L15-L23)) | Evidence with a question | `name`, `type`, `size`, `content` | Goes with the question |
| `class_sessions` ([made](../../backend/database/migrations/2026_12_01_222859_create_class_sessions_table.php#L17-L24)) | A date the class met | `held_on`, `term` | One per class and date |
| `attendance_marks` ([made](../../backend/database/migrations/2026_12_01_222900_create_attendance_marks_table.php#L18-L26)) | One student on one date | `status` (present, late, absent). No row: not marked | One per session and enrolment |

### 2.5 Parents

| Table | One row is | Columns to know | Rules in the database |
| --- | --- | --- | --- |
| `parent_links` ([made](../../backend/database/migrations/2026_11_29_170627_create_parent_links_table.php#L14-L27)) | A parent and a student | `status` (only `approved` shows grades), `relationship`, `weekly_email_agreed_at` | One per parent and student |
| `parent_link_codes` ([made](../../backend/database/migrations/2026_11_29_170629_create_parent_link_codes_table.php#L14-L20)) | A student's code for a parent | `code_hash` (never the code), `expires_at` | One per student |
| `student_guardians` ([made](../../backend/database/migrations/2026_11_29_170628_create_student_guardians_table.php#L14-L21)) | A guardian the student listed | `name`, `relationship`, `email` | Goes with the student |

### 2.6 The rest

| Table | For |
| --- | --- |
| `audit_logs` ([made](../../backend/database/migrations/2026_11_29_170630_create_audit_logs_table.php#L14-L22)) | The activity log: who did what to which account. If the user is deleted, the line stays without a name |
| `verification_requests` ([made](../../backend/database/migrations/2026_11_29_170626_create_verification_requests_table.php)) | Old requests from before 2026-12-23. Nothing writes to it now |
| `qa_testers`, `qa_tasks`, `qa_assignments` | The test site only ([qa.md](features/qa.md)) |
| `sessions`, `password_reset_tokens` ([made](../../backend/database/migrations/0001_01_01_000000_create_users_table.php#L24-L37)) | Laravel's: who is signed in; links for a forgotten password |
| `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, `personal_access_tokens`, `migrations` | Laravel's: counted tries (`cache`), and the list of migrations that ran (`migrations`). We have no background jobs, and sign in with a cookie instead of tokens, so the others stay empty |

## 3. Trace: from a migration to a row

```mermaid
flowchart TD
    A["php artisan make:migration"] --> B["A file with a date in its name:<br/>up() builds, down() undoes"]
    B --> C["php artisan migrate"]
    C --> D{"Is its name in the<br/>migrations table?"}
    D -- yes --> E["Skipped: it ran before"]
    D -- no --> F["up() runs, and its name is added"]
    F --> G["The table exists: MySQL, TiDB and SQLite alike"]
    G --> H["A model names it:<br/>Score for scores"]
    H --> I["Seeder: demo rows"]
    H --> J["Controller: a user's rows"]
    H --> K["Factory: a test's rows"]
```

1. A migration is a class with `up()` and `down()`. The scores table is ten lines
   ([create_scores_table.php:14-26](../../backend/database/migrations/2026_11_29_170624_create_scores_table.php#L14-L26)), explained line by line in
   [1.3.4](role-guide.md#134-walkthrough-3-from-a-table-to-a-new-row).
2. `php artisan migrate` runs the files that haven't run yet, oldest first. So `tasks` and `enrolments` exist before
   `scores` points at them.
3. Online, [start.sh:31](../../backend/docker/start.sh#L31) runs it each time the API starts.
4. `Score` is the model. Laravel finds the table by the name, `scores`. `$fillable` names the columns
   that may be filled from a list ([Score.php:25-33](../../backend/app/Models/Score.php#L25-L33)), and `casts()` turns a
   column into a number or a date ([Score.php:40-49](../../backend/app/Models/Score.php#L40-L49)).
5. A student adds a subject: one row in `subjects` if the pair is new, one in `school_classes`, one in `enrolments`, all
   three or none ([StudentSubjects.php:65-91](../../backend/app/Support/StudentSubjects.php#L65-L91)).
6. They type a score: one row in `scores`, made the first time and changed after that.

### 3.1 What goes when you delete something

Each foreign key says what happens to the rows that point at a deleted one. We use three:

| In the migration | Meaning | Where |
| --- | --- | --- |
| `cascadeOnDelete()` | Delete them too | Tasks with their class, scores with their task |
| `restrictOnDelete()` | Refuse the delete | A class keeps its subject, rule, professor and creator |
| `nullOnDelete()` | Keep them, and empty the column | Who recorded a score, who made a change |

Tried on the seed data (2 enrolments, 4 tasks, 2 scores), on a database made only for this:

| Delete | Result |
| --- | --- |
| The task AT 1 | The task and its 1 score |
| Ysa's enrolment in IT101 | The enrolment, her own task AT 2, both scores. The class's tasks stay |
| The class IT101 | The class, its enrolment, its 4 tasks, its 2 scores |
| The rule or the subject IT101 uses | Refused |
| Maria, who has a class | Refused |
| Ysa, while her own subject GE101 exists | Refused. The app deletes her own classes first, then her account ([User.php:179-187](../../backend/app/Models/User.php#L179-L187)) |

### 3.2 Reading the tables with SQL

We never write SQL in the code. But you may be asked to show the data in MySQL Workbench. Every IT101 task Ysa
sees, with both scores:

```sql
SELECT tasks.title, tasks.max_score, scores.official_score, scores.student_reported_score
FROM enrolments
JOIN users ON users.id = enrolments.student_id
JOIN school_classes ON school_classes.id = enrolments.school_class_id
JOIN subjects ON subjects.id = school_classes.subject_id
JOIN tasks ON tasks.school_class_id = school_classes.id
LEFT JOIN scores ON scores.task_id = tasks.id AND scores.enrolment_id = enrolments.id
WHERE users.email = 'ysa@student.edu' AND subjects.subject_code = 'IT101'
  AND (tasks.enrolment_id IS NULL OR tasks.enrolment_id = enrolments.id)
ORDER BY tasks.id;
```

| title | max_score | official_score | student_reported_score |
| --- | --- | --- | --- |
| AT 1 | 20 | 18 | null |
| AT 2 | 50 | null | 45 |
| TLA 1 | 100 | null | null |
| Prelim Exam | 100 | null | null |

- `JOIN` follows a foreign key from one table to the next.
- `LEFT JOIN` keeps a task that has no score yet. With a plain `JOIN`, the last two rows would be gone.
- The line with `IS NULL OR` is "the class's tasks, and her own". Without it she would see other students' tasks.
- In Eloquent this is `Enrolment::withRecord()`, which loads the same rows in a fixed number of queries
  ([Enrolment.php:145-168](../../backend/app/Models/Enrolment.php#L145-L168)).

## 4. Decisions and why

- **Both scores in one row, in two columns.** The student's number never overwrites the professor's, and the grade
  can show both. The unique key keeps it at one row.
- **Custom tasks are in `tasks`, not in a table of their own.** They behave the same: a term, a criterion, a
  maximum, a score. Only `enrolment_id` differs.
- **The rule is stored as JSON.** A rule is a tree of any depth, always read and saved whole. Classes, tasks and scores are
  rows, because we look for them one by one.
- **`school_classes`, not `classes`:** the model would be `Class`, a reserved word in PHP.
- **`restrict` on a class's rule.** Without its rule a class has no grade, so a rule in use needs a replacement first
  ([DeleteRuleRequest.php](../../backend/app/Http/Requests/Rule/DeleteRuleRequest.php)).
- **A student who leaves keeps their row.** `ended_at` is filled in, so the professor's record of them stays, and
  joining again brings it back.
- **Codes are stored as hashes** (`code_hash`, `token_hash`). Whoever reads the table can't use them.
- **Times are in UTC**, and turned into Manila time when the semester is worked out.
- **A migration that ran is never edited.** Laravel skips it by its name, so an edit would change new databases
  and leave the old ones as they were. We add a new one. That is why `users` is made in one file and extended in others.
- **Values that are no longer used stay in the enum** (`admin`, `pending`). TiDB doesn't document removing one, so the
  code stopped using them instead.
- **Some migrations change data, not tables.** One copied each class's grade status to its terms, and ran a second time
  on purpose: the old version may still have been running during the first
  ([copy_grade_statuses_to_terms_again.php:6-9](../../backend/database/migrations/2026_12_31_051023_copy_grade_statuses_to_terms_again.php#L6-L9)). They use the query builder and their own
  lists, never our models, because the models will change and the migration must not.

## 5. Likely questions

<details>
<summary><b>"Why a table between students and classes?"</b></summary>

- A student has many classes and a class has many students. Neither table can hold a list
- `enrolments` holds one row for each pair, and what belongs to the pair: the target, when they left
- Scores point at the enrolment, so a retake in another class has its own scores
</details>

<details>
<summary><b>"What stops two scores for one task?"</b></summary>

- The unique key on `(task_id, enrolment_id)`
  ([create_scores_table.php:25](../../backend/database/migrations/2026_11_29_170624_create_scores_table.php#L25))
- The code also looks for the row first, but two requests at the same moment could both find nothing. The database can't be
  fooled
- It also makes the professor's save of a whole class possible: "add this row, or change it if it is there"
  ([OfficialScores.php:130](../../backend/app/Support/OfficialScores.php#L130))
</details>

<details>
<summary><b>"What is the difference between a migration, a seeder and a factory?"</b></summary>

- Migration: builds the table. Runs everywhere, once
- Seeder: puts the demo data in. Runs on an empty database
- Factory: makes one row for a test, with sensible values. Never runs online, because Faker is only installed for
  development ([DatabaseSeeder.php:9-14](../../backend/database/seeders/DatabaseSeeder.php#L9-L14))
</details>

<details>
<summary><b>"You need a new column tomorrow. What do you do?"</b></summary>

- `php artisan make:migration add_…_to_…_table`, then `up()` and `down()`
- Make it nullable or give it a default: the rows that are already there need a value
- Add it to `$fillable`, to the Resource if the browser needs it, to the seeders, and to `spec/data-model.md`
- Merge it. The API migrates when it starts
</details>

<details>
<summary><b>"Is the grade stored?"</b></summary>

- No. Only the scores and the rule are. The browser works out the grade each time
- A stored grade would be wrong as soon as one score changes
- What is stored is the status of a term: entering, under review or finalized
</details>

<details>
<summary><b>"Is this normalized?"</b></summary>

- Yes, for what we search: a subject's name is stored once, in `subjects`, and every class points at it
- Not for the JSON columns: a rule's tree and a sandbox's drafts are saved whole. Nothing looks inside them with a query
- `grade_status` is in the class and in its terms. The class's one is a summary, saved with each move
</details>

<details>
<summary><b>"What happens to a professor's record when a student deletes their account?"</b></summary>

- The enrolment and its scores go: it is the student's data
- The class keeps one row that says an account was deleted, without the name
  ([User.php:181-185](../../backend/app/Models/User.php#L181-L185))
</details>

<details>
<summary><b>"SQL injection?"</b></summary>

- We write no SQL. Eloquent sends the values apart from the query, so a value is never read as a command
- Search for `DB::raw` or `whereRaw` in `backend/app/`: there is none
</details>

<details>
<summary><b>"Your tests use SQLite, but you run on MySQL. Is that safe?"</b></summary>

- It is fast, needs no set-up, and can't touch real data. The same 54 migrations build it
- They aren't the same, and we know where: SQLite takes a text that is too long, MySQL refuses it. So the Form
  Requests check the lengths before the database has to
- We also use the app on MySQL every day, and TiDB online
</details>

## 6. Security and QA notes

- **Deleting is thought through:** see [3.1](#31-what-goes-when-you-delete-something). A student's account goes with everything it
  owns in one transaction ([User.php:164-170](../../backend/app/Models/User.php#L164-L170)).
- **Passwords are hashes**, and never leave the API ([auth.md](features/auth.md)).
- **Old data is cleaned up when the API starts** (`model:prune`): activity log lines after two
  years ([AuditLog.php:54-59](../../backend/app/Models/AuditLog.php#L54-L59)), and students' and parents' accounts two years after they
  were deactivated ([User.php:137-146](../../backend/app/Models/User.php#L137-L146)).
- **Production is never reset.** `migrate:fresh` empties the database, so it is for your own computer. Online, only
  `migrate --force` and `app:seed-if-empty` run.
- **Missing:** nobody has tried to restore a copy of the live database yet.
- **Tests:** [Feature/Models/](../../backend/tests/Feature/Models/) for each model, and the API tests read the rows
  back after each request.

## 7. AI provenance

| Path | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `backend/database/migrations/` | 24 | all | Jun Mari Manla, 2026-11-28 |
| `backend/database/seeders/` | 15 | all | Jun Mari Manla, 2026-11-28 |
| `backend/database/factories/` | 7 | all | Jun Mari Manla, 2026-11-28 |
| `backend/app/Models/` | 48 | all | Jun Mari Manla, 2026-11-28 |

The tables were written with Claude Code from the design the owner approved in `spec/data-model.md` §5. Method and
limits: [ai-log.md](ai-log.md).

## 8. Self-check

- [ ] Draw the seven tables from a user to a score, with their keys.
- [ ] Say what one row of `enrolments`, `tasks` and `scores` is.
- [ ] Explain each line of the scores migration.
- [ ] Say what goes when a class is deleted, and what refuses to go.
- [ ] Explain null and 0 in `official_score`.
- [ ] Add a column, out loud, from the migration to the screen.
- [ ] Say why a migration that ran is never edited.
- [ ] Explain the difference between `JOIN` and `LEFT JOIN` with our own tables.

[↑ Back to the top](#the-database-tables-and-migrations) · [Role guide: 1.3](role-guide.md#13-lead-backend-developer)
