# Administrator workspace (`features/admin/`)

- Last checked against: `e4aa8de`
- Covers: `frontend/src/features/admin/`, `frontend/src/pages/admin/`, `frontend/src/services/admin.js`, `backend/app/Http/Controllers/Admin/`, `backend/app/Http/Requests/Admin/`, `backend/app/Http/Resources/AdminUserResource.php`, `backend/app/Support/AuditTrail.php`, `backend/app/Models/AuditLog.php`, `backend/app/Policies/AuditLogPolicy.php`
- Owner: see [README](../README.md#who-owns-what)

## 1. What it does

The administrator runs the school's side of CompUGrade, from `/admin`:

| Page | What the administrator does |
| --- | --- |
| Overview (`/admin`) | Sees what is waiting and the accounts by role |
| Professors (`/admin/professors`) | Approves or rejects professors waiting for approval |
| Requests (`/admin/requests`) | Links a student-made subject to a professor's class, or rejects it with a note |
| Accounts (`/admin/accounts`) | Searches every account; deactivates, reactivates, sets a temporary password, creates another administrator |
| Classes, Subjects (`/admin/classes`, `/admin/subjects`) | Browses classes and rosters (no scores); fixes a subject's code or name |
| Parent links (`/admin/parent-links`) | Approves or rejects parent link requests the student already allowed |
| Activity (`/admin/activity`) | Reads the activity log: every administrator action, read only |

Every list is 25 to a page, with its filters in the address (`?status=`, `?page=`).

## 2. Where the code is

| File | Role |
| --- | --- |
| [pages/admin/](../../../frontend/src/pages/admin/) | One page per row of the table above |
| [features/admin/](../../../frontend/src/features/admin/) | Dialogs (propose link, reject with note, temporary password, new administrator, edit subject), the pager, labels and dates |
| [admin.js](../../../frontend/src/services/admin.js) | Every administrator call |
| [Admin/](../../../backend/app/Http/Controllers/Admin/) | `SummaryController`, `UserController`, `VerificationRequestController`, `ClassController`, `SubjectController`, `ParentLinkController`, `AuditLogController` |
| [AuditTrail.php](../../../backend/app/Support/AuditTrail.php), [AuditLog.php](../../../backend/app/Models/AuditLog.php) | Writing and keeping the activity log |

Tests: [AdminProfessors.test.jsx](../../../frontend/src/pages/admin/AdminProfessors.test.jsx),
[AdminRequests.test.jsx](../../../frontend/src/pages/admin/AdminRequests.test.jsx),
[AdminAccounts.test.jsx](../../../frontend/src/pages/admin/AdminAccounts.test.jsx),
[admin.test.js](../../../frontend/src/services/admin.test.js),
[AdminApprovalsTest.php](../../../backend/tests/Feature/Api/AdminApprovalsTest.php),
[AdminAccountsTest.php](../../../backend/tests/Feature/Api/AdminAccountsTest.php),
[AdminVerificationRequestsTest.php](../../../backend/tests/Feature/Api/AdminVerificationRequestsTest.php),
[AdminParentLinksTest.php](../../../backend/tests/Feature/Api/AdminParentLinksTest.php).

## 3. Trace: approving a professor

```mermaid
sequenceDiagram
    autonumber
    actor A as Administrator
    participant P as AdminProfessors.jsx
    participant S as services/admin.js
    participant C as Admin/UserController
    participant DB as MySQL
    A->>P: Approve (after a confirmation)
    P->>S: approveProfessor(id)
    S->>C: POST /api/admin/users/{id}/approve (role:admin)
    C->>C: still a pending professor? (else 409)
    C->>DB: BEGIN, status = active, audit_logs row "professor.approved", COMMIT
    C-->>P: 200 the account
    Note over P: the professor's next request passes the account check
```

1. [AdminProfessors.jsx:36-46](../../../frontend/src/pages/admin/AdminProfessors.jsx#L36-L46):
   `useApiAction(approveProfessor)`, run with the account's id.
2. [admin.js:29-31](../../../frontend/src/services/admin.js#L29-L31) posts to
   [api.php:155](../../../backend/routes/api.php#L155), inside the `role:admin` group
   ([api.php:148](../../../backend/routes/api.php#L148)).
3. [UserController.php:143-170](../../../backend/app/Http/Controllers/Admin/UserController.php#L143-L170):
   refuse with 409 if the account isn't a pending professor any more (another administrator
   decided first); otherwise change the status and write the activity log **in one transaction**.
   A rejection also signs the account out everywhere.
4. [AuditTrail.php:21-30](../../../backend/app/Support/AuditTrail.php#L21-L30) writes who, what, on
   which record, and a summary.

**Linking a request**: the administrator proposes a professor's class
([VerificationRequestController.php:56](../../../backend/app/Http/Controllers/Admin/VerificationRequestController.php#L56));
the student accepts on My Subjects, and [ClassLinker](../../../backend/app/Support/ClassLinker.php)
moves their tasks and scores in one transaction ([subjects.md](subjects.md)).

## 4. Decisions and why

- **Every administrator action writes the activity log in the same transaction**
  ([AuditTrail.php:9-13](../../../backend/app/Support/AuditTrail.php#L9-L13)).
  - Why: an action and its log entry either both happen or neither does; nobody can act unseen.
- **A password is never logged, only that one was set** ([AuditTrail.php:12](../../../backend/app/Support/AuditTrail.php#L12)).
- **The log is kept for two years, then pruned** ([AuditLog.php:46-52](../../../backend/app/Models/AuditLog.php#L46-L52)).
- **A decision already made answers 409** ([UserController.php:157](../../../backend/app/Http/Controllers/Admin/UserController.php#L157)).
  - Why: two administrators may open the same list; the second click must not undo the first.
- **An administrator can't deactivate their own account** ([UserController.php:32](../../../backend/app/Http/Controllers/Admin/UserController.php#L32)).
- **A temporary password signs the account out everywhere and forces a new password**
  ([UserController.php:129-139](../../../backend/app/Http/Controllers/Admin/UserController.php#L129-L139)).
- **Administrators see classes and rosters, never scores or grades**
  ([AdminClass.jsx:1-4](../../../frontend/src/pages/admin/AdminClass.jsx#L1-L4), `spec/roles/admin.md` §6).
- **Administrators are made only by another administrator** ([UserController.php:68-80](../../../backend/app/Http/Controllers/Admin/UserController.php#L68-L80)).

## 5. Likely questions

<details>
<summary><b>"What is the activity log for, and can an administrator change it?"</b></summary>

- A record of every administrator action: who, what, on which record, when
- Read only: there is no route to change or delete an entry; only the two-year clean-up removes them
</details>

<details>
<summary><b>"What happens when two administrators approve the same professor?"</b></summary>

- The first one changes the status; the second gets 409 "not pending any more"
  ([UserController.php:157](../../../backend/app/Http/Controllers/Admin/UserController.php#L157))
</details>

<details>
<summary><b>"How does a student-made subject become a real class?"</b></summary>

- The administrator proposes a professor's class for the request
- The student accepts; `ClassLinker` moves their tasks and scores into that class as custom tasks
</details>

<details>
<summary><b>"How are long lists handled?"</b></summary>

- Laravel's `paginate(25)` ([UserController.php:53](../../../backend/app/Http/Controllers/Admin/UserController.php#L53));
  the page and filters are in the address, so Back and reload keep them
</details>

## 6. Security and QA notes

- **Only administrators**: every route is in `role:admin` ([api.php:148-171](../../../backend/routes/api.php#L148-L171)).
- **Deactivation ends the account's sessions** and the account check blocks it on its next request.
- **Notes are limited to 200 characters**, as the columns are.
- **Tests:** an API test file per page, and page tests for the lists and dialogs.

## 7. AI provenance

| File | Commits | With a Claude trailer | First commit |
| --- | --- | --- | --- |
| `pages/admin/AdminProfessors.jsx`, `AdminRequests.jsx`, `AdminAccount.jsx` | 1–2 each | all | Jun Mari Manla, 2026-12-02 |
| `services/admin.js` | 5 | 5 | Jun Mari Manla, 2026-12-02 |
| `backend/.../Admin/UserController.php`, `VerificationRequestController.php` | 2, 1 | all | Jun Mari Manla, 2026-12-02 |
| `backend/app/Support/AuditTrail.php` | 1 | 1 | Jun Mari Manla, 2026-12-02 |

Written with Claude Code in the role workflow (T-JM-71 to T-JM-75).

## 8. Self-check

- [ ] Give the approve-a-professor trace, including the activity log.
- [ ] Say why the action and its log entry are in one transaction.
- [ ] Explain the 409 when two administrators decide the same thing.
- [ ] Say what an administrator can and can't see.
- [ ] Explain what a temporary password does to the account.
