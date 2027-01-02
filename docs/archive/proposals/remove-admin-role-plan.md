# Remove the Administrator Role Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the `admin` role, give each of its jobs a new home, and let a student's own subject merge into the professor's class when they join with its code.

**Architecture:** The API works out which tasks match and sends the whole link preview with the join preview; the browser sends back one outcome per task, so what is saved is exactly what the student saw. The administrator's account actions move into one support class that the server commands call. The role goes in two steps, screens first and then the API with the data, merged together.

**Tech Stack:** Laravel 12, Sanctum, Pest 3; React 19 + Vite, shadcn/ui on Base UI, Vitest, Playwright Test. No new dependency.

**Spec:** [`remove-admin-role.md`](remove-admin-role.md)

## Global Constraints

- One board task, one branch, one pull request. Each branch starts from the one before it; the owner merges in order.
- Spec text goes through `AGENTS.md` §2 before any code that depends on it (Task 1).
- Migrations: new files only, made with `php artisan make:migration`. Never narrow an enum column: TiDB doesn't document it.
- Every pull request passes, before each commit: in `frontend/` `npm run lint`, `npm run format:check`, `npm run build`, `npm test`; in `backend/` `vendor/bin/pint --test`, `vendor/bin/pest`. Before each push: `npx playwright test`.
- A record the caller may not see is 404; one they may see but not change is 403 (`ChecksAccess`).
- New screens: shadcn primitives, tokens only, 44px touch targets, checked at 375, 768, 1024 and 1440.
- The student's words: "your score", "your own scores", "Your own subject". Never "draft scores" for these.
- Nothing a student typed is deleted unless they chose **Remove**, or paired a score that is over the task's maximum after the preview said so.

## Review Focus

1. Two of the student's tasks have the same title: neither merges by itself; both go to the student (Task 2).
2. The professor changes the tasks between the preview and **Link**: nothing is saved, and the student is told to look again (Task 2).
3. Titles made only of punctuation or emoji compare as empty: they never match each other (Task 2).
4. An administrator is signed in when the deploy lands: their next request is a 401 and they reach the login page, not an error screen (Task 6).
5. A waiting parent link turned to rejected: the same parent can send a new request to the same student straight away (Task 6).

---

### Task 1: Spec text (T-JM-112)

**Branch:** `Manla_docs-spec-remove-admin`. Takes LOCK-spec.

**Files:**
- Create: `docs/proposals/remove-admin-role-spec.md` (the exact before and after of every change)
- Modify, after approval: `SPEC.md` §1, §2, §6, §10 D11, §11, "Where things are"; `spec/roles/{professor,parent}.md`; `spec/features.md` F1, F3, F4, F13, F14, F20, F23, F24, F25; `spec/api.md` §2, §3, §5.1, §5.3, §5.6, §5.7, §5.8; `spec/data-model.md` §5
- Delete, after approval: `spec/roles/admin.md`

- [ ] **Step 1:** Write `remove-admin-role-spec.md`: one numbered change per section touched, each with *Before*, *After* and *Why*, taken from the design doc §3 to §7 and the interfaces in Tasks 2 to 6.
- [ ] **Step 2:** `grep -rniE "admin|pending|verif|variant" SPEC.md spec/`: every line found is either in the draft or a dated §11 entry.
- [ ] **Step 3:** Show the owner the draft as one bundle and wait for the first approval. Then ask "Confirm writing this to `SPEC.md` and `spec/`?" and wait for the second.
- [ ] **Step 4:** Apply it with the file-edit tool only, with one dated `SPEC.md` §11 line per change. Commit `docs(spec): remove the administrator role`.

### Task 2: Linking merges tasks (T-JM-113)

**Branch:** `Manla_feat-link-merges-tasks`

**Files:**
- Create: `backend/app/Support/TaskMatcher.php`, `backend/tests/Unit/TaskMatcherTest.php`
- Modify: `backend/app/Support/ClassLinker.php`, `backend/app/Http/Controllers/{JoinController,VerificationRequestController}.php`, `backend/app/Http/Requests/Enrolment/JoinClassRequest.php`, `backend/tests/Feature/Api/JoinTest.php`
- Create: `frontend/src/features/subjects/lib/linkPreview.js` and its test, `frontend/src/features/subjects/components/LinkPreview.jsx`
- Modify: `frontend/src/features/subjects/components/JoinClassForm.jsx` and its test, `frontend/src/lib/subjects.js` (drop `getLinkChangeLines`), `frontend/src/services/enrolments.js`, `frontend/e2e/newScreens.spec.js`

**Interfaces:**
- Produces, PHP:
  - `TaskMatcher::normalize(string $text): string`: lowercase, letters and digits only (`/[^\p{L}\p{N}]+/u` removed)
  - `TaskMatcher::match(Collection $own, Collection $class): array<int,int>`: own task id => class task id
  - `ClassLinker::suggestionFor(int $studentId, SchoolClass $class): ?array{enrolment: Enrolment, reason: 'code'|'title'}`
  - `ClassLinker::defaultOutcomes(Enrolment $own, SchoolClass $class): array`: matched tasks `pair`, the rest `keep`
  - `ClassLinker::link(Enrolment $own, SchoolClass $class, array $outcomes): Enrolment`, each outcome `['ownTaskId' => int, 'action' => 'pair'|'keep'|'remove', 'taskId' => ?int]`
- Produces, `GET /api/classes/join/{code}`: `linksEnrolmentId` and `linkChanges` are replaced by
  - `tasks: [{id, term, title, criterionName, maxScore}]`, the class's tasks
  - `ownSubjects: [{enrolmentId, subjectCode, subjectName, reason: "code"|"title"|null, ruleFrom, draftScoresDropped, tasks: [{id, term, title, score, maxScore, matchId, countsIfKept}]}]`, the student's own subjects in the class's semester
- Produces, `POST /api/enrolments/join`: `{joinCode, linkEnrolmentId?, outcomes?}`
- Produces, JS: `getStartingOutcomes(ownSubject)`, `getPairOptions(tasks, outcomes, ownTask)`, `getPairWarning(ownTask, task)`, `toOutcomePayload(outcomes)`

- [ ] **Step 1: Write the failing matcher tests**

```php
it('matches the same term, criterion, maximum and title, ignoring capitals, spaces and punctuation', function () {
    expect(TaskMatcher::match(tasks([1, 'prelim', 'quizzes', 'Quiz #1', 20]), tasks([9, 'prelim', 'quizzes', 'quiz 1', 20])))->toBe([1 => 9]);
});
it('does not match another term, criterion or maximum', function (array $other) {
    expect(TaskMatcher::match(tasks([1, 'prelim', 'quizzes', 'Quiz 1', 20]), tasks($other)))->toBe([]);
})->with([[[9, 'midterm', 'quizzes', 'Quiz 1', 20]], [[9, 'prelim', 'exam', 'Quiz 1', 20]], [[9, 'prelim', 'quizzes', 'Quiz 1', 25]], [[9, 'prelim', 'quizzes', 'Quiz 11', 20]]]);
it('leaves duplicates on either side to the student', function () {
    $quiz = fn (int $id) => [$id, 'prelim', 'quizzes', 'Quiz 1', 20];
    expect(TaskMatcher::match(tasks($quiz(1), $quiz(2)), tasks($quiz(9))))->toBe([])
        ->and(TaskMatcher::match(tasks($quiz(1)), tasks($quiz(8), $quiz(9))))->toBe([]);
});
it('never matches titles with no letters or digits', function () {
    expect(TaskMatcher::match(tasks([1, 'prelim', 'quizzes', '???', 20]), tasks([9, 'prelim', 'quizzes', '!!!', 20])))->toBe([]);
});
```

`tasks(...$rows)` is a helper in the test file that builds a collection of unsaved `Task` models from `[id, term, criterion_key, title, max_score]`.

- [ ] **Step 2:** Run `vendor/bin/pest tests/Unit/TaskMatcherTest.php`. Expected: FAIL, class not found. Implement `TaskMatcher`. Run again. Expected: PASS.
- [ ] **Step 3: Write the failing join tests** in `JoinTest.php`:
  - `it('suggests an own subject by code, then by title')`: "cs 301" is found for CS301 with reason `code`; another code with the same title has reason `title`; with both, `suggestionFor` returns the `code` one
  - `it('requires the link for a same-code subject only')`: 422 `Confirm the link to join this class.` without `linkEnrolmentId` for a same code; 201 for a same title
  - `it('puts a paired score on the class task and removes the own task')`: the class task's score has `student_reported_score` 18 and the same `student_scored_at`, `official_score` null, and the student has no custom task with that title
  - `it('keeps, removes and pairs as the student chose')`
  - `it('drops a paired score over the new maximum')`: own 22/25 paired to a task out of 20 leaves no score
  - `it('saves nothing when the outcomes do not fit the class any more')`: 422 on `outcomes` with `ClassLinker::CHANGED`, "The tasks changed since you opened this. Look at the link again.", for a deleted class task, one own task left out, one listed twice, two own tasks on one class task, and a task of another term; the own subject and its scores are untouched each time
  - `it('refuses another student\'s subject, and one from another semester')`: 422, not linked
  - `it('never shows the professor the student\'s scores')`: the roster after a link has no 18 in it
- [ ] **Step 4:** Run them. Expected: FAIL. Implement: `JoinClassRequest` checks shapes (`outcomes` required with `linkEnrolmentId`, at most 500); `ClassLinker::link` checks the outcomes against both classes' tasks, locked, inside its transaction, and throws the 422. `ownSubjectFor` stays, code only, for `RosterController`, and now compares with `TaskMatcher::normalize`. `acceptLink` passes `defaultOutcomes`. Run again. Expected: PASS.
- [ ] **Step 5: Write the failing browser tests.** `linkPreview.test.js`: starting outcomes are `pair` for a `matchId` and `keep` otherwise; pair options are the same term's tasks nobody else took, plus this task's own choice; the warning is `Your score (22) is more than this task's 20, so it won't carry over.` and null otherwise; the payload has every own task once. `JoinClassForm.test.jsx`: a same-code subject shows the preview with no way to skip it; a same-title one is preselected and "No, just join" sends no `linkEnrolmentId`; the merged list, each unmatched task's select and **Link and join** send the chosen outcomes; a 422 on `outcomes` shows its message and reads the preview again.
- [ ] **Step 6:** Run `npm test -- linkPreview JoinClassForm`. Expected: FAIL. Build `LinkPreview.jsx` (props `found`, `ownSubject`, `outcomes`, `onChange`), with the design doc §4's wording. Run again. Expected: PASS.
- [ ] **Step 7:** Change the "joining links a subject" end-to-end test: one task merges, one is paired by hand, one is removed; Subject Detail then shows the merged task once. Run every check, look at the form at the four widths, commit `feat(subjects): merge a student's tasks into the class they join`.

### Task 3: Server commands (T-JM-114)

**Branch:** `Manla_feat-account-commands`. Takes LOCK-data.

**Files:**
- Create: `backend/app/Support/AccountActions.php`, `backend/database/migrations/*_add_source_to_audit_logs_table.php`, `backend/tests/Feature/AccountCommandsTest.php`
- Modify: `backend/routes/console.php`, `backend/app/Support/AuditTrail.php`, `backend/app/Models/AuditLog.php`, `backend/app/Http/Controllers/Admin/UserController.php` (calls `AccountActions`), `docs/DEVELOPER_GUIDE.md`

**Interfaces:**
- Produces: `AccountActions::deactivate(User $user): void`, `::reactivate(User $user): void`, `::setTemporaryPassword(User $user, string $password): void`. Each only changes the account and signs out its sessions; the caller writes the log in the same transaction
- Produces: `AuditTrail::command(string $action, Model $subject, string $summary): AuditLog` (`user_id` null, `source` `command`). `audit_logs.source` is a string(20), default `admin`
- Produces: `account:deactivate {email} {--force}`, `account:reactivate {email} {--force}`, `account:temporary-password {email}`, `subject:rename {code} {name} {--new-code=} {--new-name=} {--force}`. The rename takes the present code **and** name, because one code can have several names

- [ ] **Step 1: Write the failing tests**
  - deactivating sets the status and `deactivated_at`, deletes the account's `sessions` rows and writes one `user.deactivated` entry with `source` `command` and no user
  - reactivating clears `deactivated_at`
  - the temporary password is asked for twice with `secret()`, checked with F1's rules, sets `must_change_password`, signs the account out, and no `audit_logs` column contains it
  - two passwords that differ change nothing and exit 1
  - an unknown email prints `No account uses this email.` and exits 1; an email with capitals still finds the account
  - an account already in that state prints so, exits 0 and writes no entry
  - answering no changes nothing
  - renaming saves the code in capitals, writes `subject.updated`, and refuses a code and name another subject has: `Another subject already has this code and name.`
- [ ] **Step 2:** Run `vendor/bin/pest tests/Feature/AccountCommandsTest.php`. Expected: FAIL. Implement. Run it and `AdminAccountsTest`. Expected: PASS, with the administrator's tests unchanged.
- [ ] **Step 3:** Add "Account commands" to `docs/DEVELOPER_GUIDE.md`: Render's free plan has no shell, so production's are run from the owner's computer with `php artisan account:… --env=production-db`, which reads `backend/.env.production-db` (the TiDB settings from Render's dashboard, `SESSION_DRIVER=database`). Check `git check-ignore backend/.env.production-db` prints the path, and add it to `backend/.gitignore` if not. Say to delete the file afterwards.
- [ ] **Step 4:** Run every check and commit `feat(accounts): add server commands for account recovery`.

### Task 4: Parent links need only the student (T-JM-115)

**Branch:** `Manla_feat-parent-links-student-only`

**Files:**
- Modify: `backend/app/Http/Controllers/ParentLinkController.php`, `backend/app/Http/Requests/ParentLink/StoreParentLinkRequest.php`, `backend/app/Http/Resources/UserResource.php`, `backend/app/Http/Controllers/Auth/AuthController.php`, `backend/app/Models/{User,Profile}.php`, `backend/tests/Feature/Api/{ParentLinkRequestTest,ParentLinksTest,ParentPortalTest,AuthTest}.php`
- Modify: `frontend/src/features/parent/lib/linkRequest.js` and its test, `frontend/src/features/parent/components/{LinkStudentForm,ParentRequests}.jsx`, `frontend/src/pages/parent/ParentStudents.jsx` and its test, `frontend/src/features/settings/components/{ParentLinks,ParentLinkCode,GuardiansSection.test}.jsx`, `frontend/e2e/{parent,newScreens}.spec.js`

**Interfaces:**
- Produces: `POST /api/parent-links` takes `method` (`code`, `details`, `name_number`) with that method's fields; another method's fields are ignored. `GET /api/user` no longer has `linkVariant`
- Produces: `LINK_METHODS` replaces `LINK_VARIANTS`, each with a `label`: "Link code", "Guardian details", "Name and student number"

- [ ] **Step 1: Write the failing tests**
  - every parent can use each method; no method is 422 `Choose how to link.`
  - a right code answers `approved` with `decided_by` the student, and the portal opens at once
  - **Allow** on `details` and `name_number` makes the link `approved` with `decided_by` and `decided_at`; before it, the portal is 404
  - `name_number` still answers 202 whether or not a student matches
  - a parent who registers gets no variant
- [ ] **Step 2:** Run the four back-end files. Expected: FAIL. Implement; remove `parentLinkVariant()` and `randomLinkVariant()` (the column goes in Task 6). Run again. Expected: PASS.
- [ ] **Step 3: Write the failing browser tests**, then implement. The form starts with **How do you want to link?**, a radio group of the three methods, "Link code" first; changing it keeps the relationship. The button is **Link student** for a code and **Send request** otherwise. "The school's note" becomes "Note" for the parent and the student. Exact copy:
  - sent, code: `Linked. You can now follow this student's official grades.`
  - sent, the other two: `Request sent. The student will check it.`
  - the student's Settings: `A parent sees your official grades only after you agree.`
  - under the link code: `Anyone you give this code to can follow your official grades. Give it only to your parent or guardian.`
  - `pending` in the parent's and the student's lists keeps its words until Task 6
- [ ] **Step 4:** Rewrite the two parent end-to-end tests: a code links at once; a guardian-details request opens the portal after the student's **Allow**. Run every check, look at the form and Settings at the four widths, commit `feat(parent): link with the student's agreement alone`.

### Task 5: Screens without the administrator (T-JM-116)

**Branch:** `Manla_refactor-remove-admin-screens`. Merged together with Task 6.

**Files:**
- Delete: `frontend/src/pages/admin/`, `frontend/src/features/admin/`, `frontend/src/services/admin.js` and its test, `frontend/src/features/subjects/components/VerificationRequests.jsx` and its test, `frontend/e2e/admin.spec.js`
- Modify: `frontend/src/app/{App.jsx,roles.js}`, `frontend/src/components/layout/{Sidebar,RoleMenu}.jsx`, `frontend/src/pages/NotFound.jsx`, `frontend/src/features/auth/components/ChooseNewPassword.jsx`, `frontend/src/features/auth/lib/accounts.js`, `frontend/src/features/settings/components/{ProfileSection,AccountActionsSection}.jsx`, `frontend/src/features/subjects/components/EnrolledSubjectsTable.jsx`, `frontend/src/pages/student/{SubjectMenu,SubjectDetail}.jsx`, `frontend/src/lib/subjects.js`, `frontend/src/services/enrolments.js`, `frontend/scripts/screenshots.mjs`, `frontend/e2e/{newScreens.spec,testData}.js`, and the tests beside them
- Modify: `backend/app/Http/Controllers/Auth/AuthController.php`, `backend/app/Support/StudentSubjects.php`, their tests

**Interfaces:**
- Produces: `getEnrolledSubjects()` rows gain `isOwnSubject: boolean` (from `class.isProfessorsClass`)
- Consumes: nothing from `admin.js` may remain; `Pager` and `dates.js` go with the folder

- [ ] **Step 1: Write the failing tests**
  - registering as a professor answers `status: "active"` and `GET /api/classes` is 200
  - Add subject makes no `verification_requests` row
  - `homeFor({ role: "admin" })` is `/` and `canOpen("admin", "/admin")` is false
  - `/admin` shows "This page doesn't exist"
  - a student-made subject has the badge "Your own subject" in the table and on Subject Detail; a professor's class has none
  - the temporary password screen says `A temporary password was set for your account. Choose a new one to continue.`
  - the New class dialog says only `Students join it with its class code.`
- [ ] **Step 2:** Run them. Expected: FAIL. Implement, deleting the files above. Move anything a kept file still imports from `features/admin/` to the feature that uses it. `PendingApproval` stays until Task 6, for accounts still waiting.
- [ ] **Step 3:** `grep -rniE "admin|verificationRequest|the school" frontend/src frontend/e2e frontend/scripts` leaves only `PendingApproval`, `releases.js` (history), the QA panel's role name and words about the school's own grading sheets.
- [ ] **Step 4:** Run every check, look at My Subjects, Subject Detail, register and Settings at the four widths, commit `refactor(roles): remove the administrator workspace`.

### Task 6: API and data without the administrator (T-JM-117)

**Branch:** `Manla_refactor-remove-admin-api`. Takes LOCK-data. Merged right after Task 5.

**Files:**
- Create: `backend/database/migrations/*_retire_the_administrator_role.php`, `backend/tests/Feature/RetireAdministratorTest.php`
- Delete: `backend/app/Http/Controllers/Admin/`, `backend/app/Http/Requests/Admin/`, `backend/app/Http/Resources/{Admin*,AuditLogResource}.php`, `backend/app/Http/Controllers/VerificationRequestController.php`, `backend/app/Policies/{AuditLogPolicy,VerificationRequestPolicy}.php`, `backend/tests/Feature/Api/Admin*Test.php`, `backend/database/seeders/VerificationRequestSeeder.php`, `frontend/src/features/auth/components/PendingApproval.jsx`
- Modify: `backend/routes/api.php`, every policy that names `admin`, `backend/app/Http/Middleware/EnsureAccountIsUsable.php`, `backend/app/Http/Controllers/Auth/AuthController.php`, `backend/app/Http/Resources/EnrolmentResource.php`, `backend/app/Support/ClassLinker.php`, `backend/app/Models/{User,Profile,ParentLink,SchoolClass,VerificationRequest,QaTester}.php`, `backend/app/Support/Qa/{Checkpoints,TaskList}.php`, `backend/database/{seeders,factories}/`, `backend/config/qa.php`, `render.qa.yaml`, `docs/qa/{TASKS,README,SETUP,WRITING_TASKS}.md`, `frontend/src/features/qa/components/QaTaskPanel.jsx`, `frontend/src/features/parent/lib/linkRequest.js`, `frontend/src/features/settings/components/ParentLinks.jsx`

**Interfaces:**
- Produces: `User::ROLES = ['student', 'professor', 'parent']`, `User::STATUSES = ['active', 'deactivated']`, `ParentLink::STATUSES = ['waiting_for_student', 'approved', 'rejected']`
- The API's enrolment has no `verificationRequest`. A deactivated account is told `This account is deactivated. Contact your school.`

- [ ] **Step 1: Write the failing migration test.** It inserts rows with `DB::table()`, because the models no longer allow the old values, then runs the migration's `up()`:
  - a `pending` professor is `active`; a deactivated one stays deactivated
  - `pending` and `waiting_for_student` links are `rejected` with the note `The school approval step was removed. Ask the student for a new link.`; `approved` and `rejected` ones are unchanged
  - open requests have `closed_at`; a `rejected` student-made class is `pending`; `linked` requests are unchanged
  - administrators and their `sessions` rows are gone; their `audit_logs` rows stay, with `user_id` null
  - an administrator who created a class stops the migration before it changes anything, naming the account's id
  - `parent_link_variant` is gone, and running `up()` on a database with no administrators changes nothing
  - a parent whose link was turned to rejected can send a new request (201)
- [ ] **Step 2:** Run it. Expected: FAIL. Write the migration: the class check first, then the rows in one `DB::transaction`, then the column drop and `verification_requests.closed_at`. `down()` restores only the columns, and its comment says deleted accounts come back only from a backup. Run again. Expected: PASS.
- [ ] **Step 3:** Remove the API. In `PolicyMatrixTest` take out the administrator column and change nothing else in it. `AccessTest`: `/api/admin/summary` is 404 for every role. A request with a deleted administrator's session cookie is 401.
- [ ] **Step 4:** QA: `ROLE_STAGES` drops `admin`; `art-not-verified` and its two stage methods go; `parent-link` is approved by the student; `QaSeeder` makes only testers. In `docs/qa/TASKS.md`, rewrite the tasks that name the administrator as `docs/qa/WRITING_TASKS.md` describes: the ones only an administrator did are removed, the mixed ones lose that part. A key is never given to another task. Expected: `TaskListTest` and `tests/Feature/Qa` PASS.
- [ ] **Step 5:** `grep -rniE "admin" backend/app backend/routes backend/database backend/config` leaves only the old and the new migrations and `audit_logs.source`'s default.
- [ ] **Step 6:** Test it on MySQL: `php artisan migrate:fresh --seed` on `main`, switch to the branch, `php artisan migrate`, then sign in as each seed account. Run every check and commit `refactor(roles): remove the administrator from the API and the data`.
- [ ] **Step 7:** Remove the "Being built (T-JM-113 to T-JM-117)" paragraph from `SPEC.md` §2 with the file-edit tool, and log it in §11 (S10 of `remove-admin-role-spec.md`, approved with that bundle).
- [ ] **Step 8:** Tell the owner, before they merge: make the TiDB copy in `docs/BACKUP_PLAN.md` §3 first, because this deploy deletes accounts and `migrate` runs when the API starts.

### Task 7: Documents (T-JM-118)

**Branch:** `Manla_docs-after-admin-removal`

**Files:** `AGENTS.md` §3 to §5, `README.md`, `CHANGELOG.md`, `frontend/src/features/changelog/releases.js`, `docs/BEHAVIOUR_CHECKLIST.md`, `docs/DEVELOPER_GUIDE.md`, `docs/TEAM_WORKFLOW.md`, `docs/ai-context/CONTEXT_PACK.md`, `docs/proposals/{README,privacy-review}.md`, `docs/defense/` (through the `defense-update` skill)

- [ ] **Step 1:** Ask the owner about the TiDB copy and restore test before the defense guide changes, as they asked.
- [ ] **Step 2:** `grep -rlniE "administrator|/admin" --include=*.md . --exclude-dir=archive --exclude-dir=node_modules --exclude-dir=vendor`: each file is updated, or is a dated record that stays. The privacy review gets a dated note that PR5's school check was removed.
- [ ] **Step 3:** Take fresh screenshots, run the defense skill's Trigger A, add the changelog version, check the test counts in `AGENTS.md` §4 against a real run, commit `docs: describe the app without the administrator role`.
