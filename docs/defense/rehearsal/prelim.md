# Rehearsal: prelim

- Last checked against: `e4aa8de`
- Covers: `frontend/src/`, `backend/app/`, `backend/routes/`, `backend/database/`
- Date of the defense: _(owner fills in)_

## 1. What the prelim asks

From the CC013.23 documents (not in the repository; check against the syllabus):

- A **local React + Laravel CRUD demo**: the React app on port 5173 talks to a Laravel API on
  port 8000, which stores data in MySQL (`webdev2`) through migrations and Eloquent.

## 2. Where we stand (2026-12-03)

| Needed | Today | Where |
| --- | --- | --- |
| React app runs locally | Yes: `npm run dev` in `frontend/`, port 5173 | [vite.config.js:13-16](../../../frontend/vite.config.js#L13-L16) forwards `/api` |
| Laravel project | Yes: Laravel 12 in `backend/`, `php artisan serve`, port 8000 | [backend.md](../backend.md) |
| MySQL tables through migrations | Yes: 32 migrations, database `webdev2` on Laragon | [migrations/](../../../backend/database/migrations/) |
| Seed data | Yes: `php artisan migrate:fresh --seed` | [DatabaseSeeder.php](../../../backend/database/seeders/DatabaseSeeder.php) |
| API endpoints | Yes: 93 routes | [api.php](../../../backend/routes/api.php) |
| React calls the API (Axios) | Yes: one Axios instance | [api.js](../../../frontend/src/services/api.js) |

```mermaid
flowchart LR
    B["Browser :5173 (npm run dev)"] -- "/api, /sanctum (Vite proxy)" --> A["php artisan serve :8000"]
    A -- "Eloquent" --> M[("MySQL webdev2 (Laragon)")]
```

### CRUD in the code

| | Action | Browser | API |
| --- | --- | --- | --- |
| **Create** | Add a subject | [AddSubjectForm.jsx:78-110](../../../frontend/src/features/subjects/components/AddSubjectForm.jsx#L78-L110) | [EnrolmentController.php:54-59](../../../backend/app/Http/Controllers/EnrolmentController.php#L54-L59) |
| | Add a custom task | [CurrentTermRecords.jsx:151-189](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L151-L189) | [CustomTaskController.php:16-31](../../../backend/app/Http/Controllers/CustomTaskController.php#L16-L31) |
| | Create a rule | [useRuleEditor.js:114-124](../../../frontend/src/features/grade-rules/hooks/useRuleEditor.js#L114-L124) | [RuleController.php:56-65](../../../backend/app/Http/Controllers/RuleController.php#L56-L65) |
| **Read** | The student's subjects | [enrolments.js:9-11](../../../frontend/src/services/enrolments.js#L9-L11) | [EnrolmentController.php:26-39](../../../backend/app/Http/Controllers/EnrolmentController.php#L26-L39) |
| **Update** | Enter a score | [CurrentTermRecords.jsx:126-149](../../../frontend/src/features/term-records/components/CurrentTermRecords.jsx#L126-L149) | [ScoreController.php:25-40](../../../backend/app/Http/Controllers/ScoreController.php#L25-L40) |
| | Edit a rule | [useRuleEditor.js:126-156](../../../frontend/src/features/grade-rules/hooks/useRuleEditor.js#L126-L156) | [RuleController.php:71-83](../../../backend/app/Http/Controllers/RuleController.php#L71-L83) |
| **Delete** | Remove a subject | [enrolments.js:63-64](../../../frontend/src/services/enrolments.js#L63-L64) | [EnrolmentController.php:75-88](../../../backend/app/Http/Controllers/EnrolmentController.php#L75-L88) |
| | Delete a rule | [rules.js:40-41](../../../frontend/src/services/rules.js#L40-L41) | [RuleController.php:112-124](../../../backend/app/Http/Controllers/RuleController.php#L112-L124) |

## 3. Demo script

Before you start, in `backend/`: `php artisan migrate:fresh --seed`, then `php artisan serve`; in
`frontend/`: `npm run dev`. The seed accounts are in
[UserSeeder.php:17-23](../../../backend/database/seeders/UserSeeder.php#L17-L23).

> **Check the date first.** The seed class IT101 is in the first semester of 2026-2027
> ([SchoolClassSeeder.php:34-35](../../../backend/database/seeders/SchoolClassSeeder.php#L34-L35)).
> The Dashboard and My Subjects show the current semester, worked out in Manila time
> ([Semesters.php](../../../backend/app/Support/Semesters.php)), and only the current one can be
> chosen. From January 2027 IT101 is in a past semester and won't show: add a fresh subject first.

1. Sign in as the seed student. Point out the route guard and the API's own checks
   ([auth.md](../features/auth.md) §3, [backend.md](../backend.md) §3).
2. Dashboard: official vs expected grade for IT101 (90% / 90%).
3. Open IT101. Prelim: AT 1 is locked (official 18/20).
4. Type 45 in TLA 1 and press Enter. The expected gauge drops to 76.5%; official stays 90%.
   Open the browser's Network tab: one `PUT /api/enrolments/…/scores/…`, answered 200.
5. Open the sandbox. Set the target to 80. It says 88.17% on the exam.
6. Grade Rules: duplicate the template rule, change a percentage in your copy, save. Point out that
   the template itself can't be changed ([grade-rules.md](../features/grade-rules.md) §4).
7. Add a subject (Create), then remove it (Delete). Show the rows in MySQL (Laragon's HeidiSQL or
   `php artisan tinker`) before and after.

## 4. Questions to drill

- "Walk me through what happens when you save a score." → [term-records.md](../features/term-records.md) §3
- "Show me the migration for this table." → [migrations/](../../../backend/database/migrations/), for example `create_scores_table`
- "Which route handles this request?" → [api.php](../../../backend/routes/api.php); `php artisan route:list`
- "What status code does a validation error return?" → 422 with `errors` ([backend.md](../backend.md) §3)
- "Show me Create, Read, Update and Delete in your code." → the table above
- "How is the grade computed?" → [grade-maths.md](../features/grade-maths.md) §3
- "What is Eloquent? Why no raw SQL?" → [backend.md](../backend.md) §5
- "How does React talk to Laravel?" → [architecture.md](../architecture.md) §3

## 5. Two weeks before

- [ ] Run `/defense-update defense prelim`.
- [ ] Each owner does their chapters' self-checks and self-quizzes out loud.
- [ ] Run the demo script on a fresh database (`migrate:fresh --seed`).
- [ ] Study the prelim deck and PDF study pack ([README](../README.md)).
