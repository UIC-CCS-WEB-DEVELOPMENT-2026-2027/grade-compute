# CompUGrade — Administrator role `[BUILT]`

Part of the spec; `SPEC.md` lists every spec file. Changes only through the protocol in
`AGENTS.md` §2, logged in `SPEC.md` §11. Built in the role workflow (T-JM-62, T-JM-71 to
T-JM-75).

The administrator keeps CompUGrade's accounts and subjects trustworthy: they approve professor
accounts, verify the subjects students add by linking them to their professor's class (F3, D11),
approve parent links, and manage accounts and classes for the whole college. They don't see
grades.

## 1. Account

- Administrator accounts can't be registered. Another administrator creates them (§4), or the
  seeder does (`spec/data-model.md` §5).
- Signing in opens the Overview, `/admin` (`SPEC.md` §6).
- **Settings** (`/settings`) works as for everyone else (F14).

## 2. Overview (`/admin`) — `[BUILT]` (T-JM-71)

Counts with links: professor accounts waiting for approval, verification requests waiting,
parent link requests waiting, and accounts by role.

- "Waiting for you": each count links to its page (`/admin/professors`, `/admin/requests`,
  `/admin/parent-links`). "Accounts by role": a count per role, each linking to
  `/admin/accounts?role=<role>`.
- The sidebar's Professors, Requests and Parent links entries show the same waiting counts while
  they are above zero (hidden while the sidebar is minimised).

## 3. Professor approvals (`/admin/professors`) — `[BUILT]` (T-JM-71)

- A list of professor accounts with status `pending`, newest first, 25 to a page (`?page=`): name,
  email and the date they registered (Manila's day). With none, "No professors waiting" ("New
  professor accounts wait here for your approval.").
- **Approve** makes the account `active` at once: "&lt;name&gt; can now use the professor
  workspace." **Reject** first asks "Reject &lt;name&gt;?" (**Keep waiting** or **Reject
  account**), then deactivates the account and signs out its sessions, so signing in shows the
  deactivated-account message: "This account is deactivated. Contact your school's administrator."
  (`spec/api.md` §5.1).
- An account another administrator already decided answers "This account is not a professor
  waiting for approval." Each decision is in the activity log (§9).

## 4. Accounts (`/admin/accounts`) — `[BUILT]` (T-JM-73)

- A list of every account, 25 to a page, with search (name or email) and filters (role, status).
- **The list:** "Accounts", newest first, with **Name or email** and **Search**, **Role** ("Every
  role", Student, Professor, Administrator, Parent) and **Status** ("Every status", Active,
  Waiting for approval, Deactivated), all in the address (`?search=`, `?role=`, `?status=`,
  `?page=`). Each account is a row opening its page: name, email, role, a student's section and
  the registration date, with a badge unless it is active. With none, "No accounts match" ("Try
  another name or email, or clear the filters.").
- **One account** (`/admin/accounts/:userId`): email, role, status, registration date and a
  student's section; "They must choose a new password when they next sign in." while that is so;
  **Deactivate** or **Reactivate** (not on your own account) and **Temporary password**; and for a
  student or a parent, **Parent links**: the person at the other end (opening their account), the
  relationship, the date and the status ("Waiting for the student", "Waiting for approval",
  "Approved", "Rejected"), or "No parent links." A professor waiting for approval has neither
  action, only a link to Professors. An account that doesn't exist: "This account isn't
  available".
- **Deactivate** asks "Deactivate &lt;name&gt;?" ("They are signed out everywhere, and signing in
  says the account is deactivated."); **Reactivate** asks "Reactivate &lt;name&gt;?" ("They can
  sign in again with their password.").
- **Temporary password** and **New administrator** show the password as typed, so the
  administrator can pass it on; it is checked by the API with F1's rules and messages.
- **Deactivate** and **Reactivate**, after a confirmation. An administrator can't deactivate their
  own account, and the last active administrator can't be deactivated.
- **Temporary password** (owner decision, CP3, 2026-11-29): the administrator types one that meets the password
  rules (F1). The person must choose a new password when they next sign in, and every other
  signed-in session of theirs is signed out.
- **New administrator:** name, email and a temporary password.
- The administrator sees each account's name, email, role, status and registration date, and for a
  student their program section. Nothing else of the account's data.

## 5. Verification requests (`/admin/requests`) — `[BUILT]` (T-JM-72)

A request is made each time a student adds a subject themselves (F4). The list shows the waiting
ones first, 25 to a page: the student, the subject code and name, the section, the professor name
the student typed, and the date.

- **The page:** "Requests", with **Show** ("All, waiting ones first", Waiting, Link proposed,
  Linked, Not verified; `?status=` and `?page=` in the address). Each request shows its status in
  the student's words. A waiting one has **Link to a class** and **Reject**; a decided one shows
  the proposed class or the note, and who decided it and when. With none, "No requests".
- **Link to a class** opens "Link to a professor's class": a search of the professors' classes
  (the subject code to start with; a code, section or professor), each result with its code,
  section, professor, name and student count, one to choose, then **Propose link** ("Choose a
  class." if none is chosen). With no match: "No professor's class matches "&lt;search&gt;". A
  request whose class isn't in CompUGrade yet stays waiting." A class the student is already in
  is refused: "This student is already in that class."
- **Reject** opens "Reject &lt;code&gt;?" with **Note for the student** (required, "Write a note
  for the student."; up to 200 characters, counted under it), then **Reject request**.
- A request another administrator already decided answers "This request is no longer waiting for
  a decision."

For each request, the administrator chooses (owner decision, CP3, 2026-11-29):

- **Link** to a professor's class: the administrator searches the professor classes (by subject
  code, section or professor) and picks one. The request becomes `link proposed`, and the student
  sees on My Subjects: "Your professor has this subject in CompUGrade. Link it to see official
  scores?" with the changes listed (`spec/roles/professor.md` §6). When the student confirms, the
  request becomes `linked`. If they decline, it goes back to the waiting list, with no class proposed and no note.
- **Reject**, with a note of up to 200 characters. The class stays usable, marked "Not verified",
  and the student sees the note on My Subjects.

Every decision records who made it and when. A student who removes the subject withdraws its
request.

A request whose professor's class isn't in CompUGrade yet stays waiting, and the subject stays
usable and marked "Not verified" (D11). There is no approval without a professor's class.

This makes F3's "Requests awaiting verification" list real: My Subjects shows the student's
waiting, `link proposed` and rejected requests.

## 6. Classes (`/admin/classes`) — `[BUILT]` (T-JM-74)

- Every class in CompUGrade, 25 to a page, with search (subject code, section or professor) and
  filters (semester, professor's or student-made).
- **The list:** "Classes", newest first, with **Code, section or professor** and **Search**,
  **Semester** ("Every semester" or one) and **Kind** ("Every class", Professors', Student-made),
  all in the address (`?search=`, `?semester=`, `?kind=`, `?page=`). Each class is a row opening
  its page: code, section and professor, the subject name, semester and student count, and
  "Student-made" for a student's own. With none, "No classes match".
- **A class** (`/admin/classes/:classId`) shows its subject, section, semester, professor and rule,
  and its roster: each enrolled student's name, email and program section. No scores or grades
  (owner decision, CP3, 2026-11-29). A student-made class's professor is marked "(typed by the
  student)"; each student opens their account (§4). The roster is "Students (&lt;n&gt;)", or "No
  students in this class."; a class that doesn't exist: "This class isn't available".

## 7. Subjects (`/admin/subjects`) — `[BUILT]` (T-JM-74)

- The catalogue of subject codes and names, with search.
- **Edit** fixes a code or a name (for example a typo). The change shows on every class of that
  subject. Two subjects can't end up with the same code and name.
- **The page:** "Subjects", by code then name, 25 to a page, with **Code or name** and **Search**
  (`?search=`, `?page=`). Each subject shows how many classes use it, and **Edit** opens "Edit
  &lt;code&gt;" ("The change shows on all &lt;n&gt; of its classes."): **Subject code** (saved in
  capitals) and **Subject name**, then **Save subject** ("Saved &lt;code&gt; &lt;name&gt;."). Names
  are compared ignoring case, as Add subject and New class match them. Each edit is in the
  activity log as `subject.updated` ("Changed the subject &lt;before&gt; to &lt;after&gt;.").

## 8. Parent links (`/admin/parent-links`) — `[BUILT]` (T-JM-75)

Every parent link waits for an administrator, once the student has agreed to it
(`spec/roles/parent.md` §2). The list never shows a request the student hasn't allowed yet.

- **The waiting list** shows, for each request: the parent's name, email and the relationship they
  gave, the student's name, number and program section, how the request was made (a link code, the
  guardian details, or the student's name and number), and the date.
- **Approve** after checking the request against the school's own guardian record (the
  enrolment form's guardian details, kept by the school outside CompUGrade). The link becomes
  active, and the student and the parent each see it.
- **Reject**, with a note of up to 200 characters that the parent sees.
- On a student's or parent's account (`/admin/accounts/:userId`), the administrator sees which
  parents and students are linked, and can **remove a link** after a confirmation, for example
  when it was approved by mistake. The student and the parent each see that it's gone.
- **The page:** "Parent links" ("Check each request against the school's guardian record before
  you approve it."), with **Show** ("All, waiting ones first", Waiting for approval, Approved,
  Rejected; `?status=` and `?page=`). Each request: "&lt;parent&gt;, &lt;relationship&gt;", the
  parent's email, "asked &lt;date&gt; with a link code / the guardian details / the student's name
  and number", and "For &lt;student&gt; · &lt;number&gt; · &lt;section&gt;" (the student opens their
  account). A waiting one has **Approve** ("&lt;parent&gt; can now follow &lt;student&gt;'s
  official grades.") and **Reject**, which opens "Reject &lt;parent&gt;'s request?" with **Note for
  the parent** (required, "Write a note for the parent."; up to 200 characters). A decided one
  shows the note and who decided it when. With none, "No parent link requests" ("A request shows
  here once the student has agreed to it."). A request already decided: "This request was already
  decided."
- **Remove** is on each link of an account's page (§4): "Remove the link with &lt;name&gt;?" ("The
  parent no longer sees the student's grades, and each of them sees that the link is gone."),
  **Keep it** or **Remove link**.

## 9. Activity log (`/admin/activity`) — `[BUILT]` (T-JM-75)

Every administrator action is recorded (owner decision, CP3, 2026-11-29): approving or rejecting a professor,
deciding a verification request, approving, rejecting or removing a parent link, deactivating or
reactivating an account, setting a temporary password, creating an administrator, and editing a
subject.

- A read-only list, newest first, 25 to a page: when, which administrator, the action, the record,
  and a short summary of the change. Filters: administrator, action, date.
- Nobody can change or delete an entry from the app. Entries are deleted automatically two years
  after they were made. A temporary password is never written to the log, only that one was set.
- The account actions' entries (T-JM-73): `user.deactivated`, `user.reactivated`,
  `user.temporary_password` ("Set a temporary password for &lt;name&gt; (&lt;email&gt;).") and
  `user.created` for a new administrator.
- The parent link entries: `parent_link.approved`, `parent_link.rejected` and
  `parent_link.removed` ("… &lt;parent&gt; (&lt;email&gt;) as &lt;relationship&gt; of &lt;student&gt;
  (&lt;email&gt;)"), and `subject.updated` for a subject edit (§7).
- **The page:** "Activity", each entry's summary over its action's name, the administrator ("A
  removed administrator" if the account is gone) and its Manila date and time. Filters:
  **Administrator**, **Action** (each action by name), **From** and **To** (Manila days, "The end
  date must be on or after the start date."), all in the address (`?userId=`, `?action=`,
  `?from=`, `?to=`, `?page=`). With none, "No activity".
- Each action writes its entry in the same transaction as the change, through one writer
  (`App\Support\AuditTrail`, T-JM-71): the administrator, the action (for example
  `professor.approved`, `professor.rejected`), the record (its kind in snake case, such as `user`,
  and its id) and a summary such as "Approved the professor account of &lt;name&gt;
  (&lt;email&gt;)." The list itself is T-JM-75.

## 10. What an administrator can't do

- See scores, grades, targets or sandbox plans (owner decision, CP3, 2026-11-29).
- Change a class's tasks or scores, or anyone's rules.
- Read a password: passwords are stored hashed. They can only set a temporary one (§4).
- Delete an account (owner decision, CP3, 2026-11-29).

## 11. Screens

| Route | Screen |
| --- | --- |
| `/admin` | Overview |
| `/admin/professors` | Professor approvals |
| `/admin/requests` | Verification requests |
| `/admin/classes`, `/admin/classes/:classId` | Classes, and one class with its roster |
| `/admin/parent-links` | Parent link requests |
| `/admin/accounts`, `/admin/accounts/:userId` | Accounts, and one account with its parent links |
| `/admin/subjects` | Subjects |
| `/admin/activity` | Activity log |
| `/settings` | Settings (F14) |

Every screen follows `AGENTS.md` §7. The lists are paginated by the API (`spec/api.md`).

After signing in, an administrator lands on `/admin`. The sidebar has Overview, Professors,
Requests, Classes, Parent links, Accounts, Subjects, Activity and Settings, each showing its
waiting count where it has one. Every list and screen follows F23's empty-state and "couldn't
load" pattern, with the wording in §2 to §9.

## 12. Not in this version

- seeing grades or finding at-risk students (owner decision, CP3, 2026-11-29)
- several schools, or administrators for one college or department only (`SPEC.md` §2; the
  deployment and onboarding research)
- bulk account import
- password reset by email (owner decision, CP3, 2026-11-29)
