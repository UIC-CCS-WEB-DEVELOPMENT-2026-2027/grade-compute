# Proposals: plans and drafts

**None of this is the spec.** A plan stays here while something in it is still open. Once everything in
it is built and written in the spec, it moves to `docs/archive/proposals/` and is kept as it was. This
page lists every draft and where it is now, and keeps the owner's decisions from CP3 (M1 to M19 and the
answers to the open questions).

## Still open

| Plan | What is open |
| --- | --- |
| [`role-guide.md`](role-guide.md) (2027-01-02) | The Code Defense Guide by role, and the documents to bring up to date: T-JM-231 to T-JM-238, then the course's tasks for each term |
| [`consent.md`](consent.md) (T-JM-128, 2026-12-30) | The notice and consent are built (PR #393). Its §8 is open: the school's agreement to be named, and the data protection officer's answers. Its plan is finished: [`consent-plan.md`](../archive/proposals/consent-plan.md) |
| [`privacy-review.md`](privacy-review.md) (T-JM-27, 2026-11-29) | What the Data Privacy Act asks of CompUGrade: the lawful basis, each role's access, parent links, how long data is kept, breaches. Open: §10, the meeting with the data protection officer, and the Terms and Conditions (T-JM-48) |
| [`meeting-week1.md`](meeting-week1.md) (2026-11-29) | The team's first ideas. Tasks that haven't started still point at it (chat, tickets, the school's setup) |

## Finished: the back-end drafts

Written for T-JM-16 (2026-11-28). At CP3 the owner answered their open questions; then T-JM-1 wrote the
approved drafts into `SPEC.md` and `spec/`, one change at a time, through the protocol in `AGENTS.md` §2,
in this order (`docs/archive/LARAVEL_PLAN.md` §3). The administrator role they mention was removed on
2026-12-23 ([`remove-admin-role.md`](../archive/proposals/remove-admin-role.md)).

| Draft | Becomes | What it covers |
| --- | --- | --- |
| [`scope.md`](../archive/proposals/scope.md) | `SPEC.md` §2 and §6 | The back end in scope; roles and access as the server enforces them |
| [`roles-professor.md`](../archive/proposals/roles-professor.md) | `spec/roles/professor.md` | Classes, roster, tasks, official scores, linking a student's own subject |
| [`roles-admin.md`](../archive/proposals/roles-admin.md) | `spec/roles/admin.md` | Professor approvals, verification requests, accounts, subjects |
| [`roles-parent.md`](../archive/proposals/roles-parent.md) | `spec/roles/parent.md` | Links an administrator approves (three A/B variants); official grades, read-only |
| [`data-model.md`](../archive/proposals/data-model.md) | `spec/data-model.md` §5 | Every table, in Laravel's naming; seed data |
| [`api.md`](../archive/proposals/api.md) | `spec/api.md` (new) | Every endpoint, who may call it, what it accepts, its errors; how the React app calls it; the Laravel practices |

## Finished: added later

Oldest first. "Each through the protocol" means the two approvals of `AGENTS.md` §2.

| Plan | Became | What it covers |
| --- | --- | --- |
| [`empty-states.md`](../archive/proposals/empty-states.md) (T-JM-20, 2026-11-30) | `SPEC.md` §7 and `spec/features.md` | What every list and screen says when it has no data, no results, or failed to load. Built in PRs #178, #179 and #181 to #189 |
| [`class-record-spec.md`](../archive/proposals/class-record-spec.md) (2026-12-02) | `spec/roles/professor.md` §5, §9–§11, §13, `spec/api.md` §5.6 and `spec/data-model.md` §5: applied on 2026-12-03 by T-JM-86 to T-JM-88, and archived | The class record laid out like the owner's grading sheets: a sheet per term, attendance on it, and the spreadsheet shortcuts; approved by the owner |
| [`demo-roster-spec.md`](../archive/proposals/demo-roster-spec.md) (2026-12-02) | `spec/data-model.md` §5 and `SPEC.md` §2: applied on 2026-12-03 by T-JM-89, and archived | 40 made-up students with Prelim scores in a demo class laid out like the college sheet, in production and on the test site, and `qa:roster`; approved by the owner |
| [`class-record-redesign.md`](../archive/proposals/class-record-redesign.md) (2026-12-03) | `spec/roles/professor.md` §5, §10, §11, `spec/api.md` §5.6, `spec/data-model.md` §5 and `SPEC.md` §2: applied on 2026-12-03 by T-JM-96 (its tokens by T-JM-97), and archived | The class record as a spreadsheet: full screen by default, choose a cell then type, a cell bar, a status bar with the sheet tabs at the bottom, header menus, colours with meaning, one-off sorting, paste that skips the + columns, and Edit details and the deletes waiting for Save; approved by the owner, its spec text confirmed as one bundle |
| [`remove-admin-role.md`](../archive/proposals/remove-admin-role.md) (2026-12-23), with its plan [`remove-admin-role-plan.md`](../archive/proposals/remove-admin-role-plan.md) | `SPEC.md` §1, §2, §6, `spec/roles/admin.md` (removed), `professor.md`, `parent.md`, `spec/features.md`, `spec/api.md`, `spec/data-model.md` §5, each through the protocol | Removing the administrator role (the instructor's suggestion): where each of its jobs goes, server commands, the data migration; and linking a student's own subject by merging its tasks into the professor's. Its spec text, [`remove-admin-role-spec.md`](../archive/proposals/remove-admin-role-spec.md), was applied on 2026-12-23 (T-JM-112), and it was built in T-JM-113 to T-JM-117 |
| [`semester-end-review.md`](../archive/proposals/semester-end-review.md) (2026-12-23), with its plan [`semester-end-review-plan.md`](../archive/proposals/semester-end-review-plan.md) | `SPEC.md` §6, `spec/features.md`, `spec/grading-rules.md`, `professor.md`, `parent.md`, `spec/api.md`, `spec/data-model.md` §5, each through the protocol | A professor's class goes from entering scores to under review to finalized; past semesters read-only for professors' classes; the review panel; questions about a score with evidence. After `remove-admin-role.md`. Approved by the owner; its spec text, [`semester-end-review-spec.md`](../archive/proposals/semester-end-review-spec.md), was applied on 2026-12-23 (T-JM-119), and it was built in T-JM-120 to T-JM-123 |
| [`ui-redesign.md`](../archive/proposals/ui-redesign.md) (2026-12-24), with its plan [`ui-redesign-plan.md`](../archive/proposals/ui-redesign-plan.md) | `SPEC.md` §2, §7, `spec/features.md`, `spec/roles/parent.md` §3, `spec/api.md` §5.1, §5.2, `spec/data-model.md` §5, each through the protocol | The new look on every screen with no feature lost, a Help page, and Simple view: simpler student screens the student turns on. Approved by the owner; its spec text, [`ui-redesign-spec.md`](../archive/proposals/ui-redesign-spec.md), was applied on 2026-12-24 (T-JM-129), and it was built in T-JM-130 to T-JM-143 and launched at once (PR #329). The spec text that marks it as built, [`ui-redesign-built-spec.md`](../archive/proposals/ui-redesign-built-spec.md), was applied on 2026-12-24 (T-JM-143, owner approved) |
| [`two-tab-fixes-spec.md`](../archive/proposals/two-tab-fixes-spec.md) (2026-12-24) | `spec/api.md` §5.6, §5.10, §6, `spec/features.md` F8 | What the two-tab and follow-up fixes changed. Applied on 2026-12-24 (T-JM-144, T-JM-145, owner approved) |
| [`student-workflow-spec.md`](../archive/proposals/student-workflow-spec.md) (2026-12-30) | `SPEC.md` §2, `spec/features.md`, `spec/grading-rules.md` §4, `spec/api.md` §5.3, §5.4, §6 and `spec/data-model.md` §5, each through the protocol | Seven changes to the student's workflow: choosing a rule, opening on the latest term, a task with its score, the next step, changing a subject's rule, updates with the bell and menu, and a whole-course goal (T-JM-187 to T-JM-193, T-1, T-2). Approved by the owner; applied with the task that built each part, from 2026-12-30 to 2027-01-01, the last in [`updates-and-goal-spec.md`](../archive/proposals/updates-and-goal-spec.md) |
| [`class-record-upgrade.md`](../archive/proposals/class-record-upgrade.md) (2026-12-30), with its plan [`class-record-upgrade-plan.md`](../archive/proposals/class-record-upgrade-plan.md) | `spec/roles/professor.md` §5, §11 and `spec/api.md` §5.6, each through the protocol | A faster class record with a plainer look: one bar that can be hidden, task names that don't repeat in a term, filling by dragging, Cut, Find a student and column widths. Approved by the owner; its spec text, [`class-record-upgrade-spec.md`](../archive/proposals/class-record-upgrade-spec.md), was applied in five parts on 2026-12-30 and 2026-12-31, each with the task that built it (T-JM-199 to T-JM-203) |
| [`forgot-password.md`](../archive/proposals/forgot-password.md) (T-JM-125, 2026-12-30) | F1, `SPEC.md` §6, `spec/api.md` and `spec/data-model.md` §5, each through the protocol | A new password through a link sent by email. Built in PR #370, and its timing fixed in PR #373 (T-JM-197) |
| [`parent-workflow.md`](../archive/proposals/parent-workflow.md) (2026-12-30), with a plan for each part: [`parent-workflow-plan.md`](../archive/proposals/parent-workflow-plan.md), [`parent-link-plan.md`](../archive/proposals/parent-link-plan.md) and [`weekly-email-plan.md`](../archive/proposals/weekly-email-plan.md) | `spec/roles/parent.md`, `spec/features.md`, `spec/roles/professor.md`, `spec/api.md` and `spec/data-model.md` §5, each through the protocol | Parents read a running grade correctly (T-JM-194, PR #374), link from one link or QR code (T-JM-195, PR #390), and get a weekly email about new scores if the student agrees (T-JM-196, PR #394) |
| [`term-finalizing.md`](../archive/proposals/term-finalizing.md) (2026-12-31), with its plan [`term-finalizing-plan.md`](../archive/proposals/term-finalizing-plan.md) | `spec/api.md`, `spec/data-model.md` §5, `spec/features.md`, `spec/grading-rules.md`, `spec/roles/parent.md` and `spec/roles/professor.md`, each through the protocol; the exact text is in [`term-finalizing-spec.md`](../archive/proposals/term-finalizing-spec.md) | A professor releases, finalizes and reopens each term on its own. Built in PRs #400 to #402 (T-JM-209 to T-JM-211) |
| [`class-record-import-export.md`](../archive/proposals/class-record-import-export.md) (2026-12-31, updated 2027-01-02), with its plan [`class-record-import-export-plan.md`](../archive/proposals/class-record-import-export-plan.md) | `SPEC.md` §2, `spec/roles/professor.md` §4, §10 to §12, `spec/features.md` F10, F14, F20, F30, `spec/grading-rules.md` §4 and `spec/api.md` §6, each through the protocol; the exact text is in [`class-record-import-export-spec.md`](../archive/proposals/class-record-import-export-spec.md) | Excel and Google Sheets files in and out of the class record, a grading rule made from a file, and a student's grades as a CSV (T-3). Approved by the owner on 2027-01-02; its spec text was applied the same day in eight parts, each with the task that built it (T-3, T-JM-222, T-JM-224 to T-JM-228, T-JM-230), and T-JM-223 makes a whole class's save faster. Finished with T-JM-229 |

## The back-end drafts' open questions

The owner answered these at CP3 (2026-11-29). "Recommended" means the owner chose the recommended
answer; anything else is written out. Where an answer differs, the draft is changed to match.

| # | Question | Recommended | Owner's answer |
| --- | --- | --- | --- |
| [S1](../archive/proposals/scope.md#open-questions) | (B5) Using CompUGrade without an account | No: everything but sign-in needs one, as today | Recommended |
| [S2](../archive/proposals/scope.md#open-questions) | Who can register themselves | Students, professors (pending until approved) and parents; administrators only by another administrator or the seeder | Recommended. Registrar and school (client) accounts come from the deployment and onboarding research (M3) |
| [S3](../archive/proposals/scope.md#open-questions) | One school or many | One per deployment for now | Recommended |
| [S4](../archive/proposals/scope.md#open-questions) | How the phases change | Phase 1 includes the back end; the three workspaces are specified now and built after the switch-over | Recommended. `SPEC.md` §8 gains "a full school system" (M4) |
| [S5](../archive/proposals/scope.md#open-questions) | Do other roles see self-reported scores, custom tasks, targets, the sandbox | No: official data only | Recommended (the meeting, and M1) |
| [P1](../archive/proposals/roles-professor.md#open-questions) | (`SPEC.md` §10 q.1) What linking a student-made subject overwrites | The rule and task list become the professor's; the student's tasks stay as custom tasks; targets carry over; the student confirms first | Recommended |
| [P2](../archive/proposals/roles-professor.md#open-questions) | How students join a professor's class | A join code, plus add by email | Recommended |
| [P3](../archive/proposals/roles-professor.md#open-questions) | Changing a rule that has scores | Allowed, with the existing impact warning | Recommended |
| [P4](../archive/proposals/roles-professor.md#open-questions) | Deleting a task that has official scores | Allowed, after a confirmation with the count | Recommended |
| [P5](../archive/proposals/roles-professor.md#open-questions) | A history of official score changes | Not in this version | **Changed:** keep a history of official score changes, in its own `score_changes` table: the old and new score, who changed it, when, and an optional reason. The class's professor sees it for their classes, and the student for their own scores; administrators and parents don't |
| [P6](../archive/proposals/roles-professor.md#open-questions) | What a professor sees about each student | Official scores and grades only | Recommended (M1) |
| [A1](../archive/proposals/roles-admin.md#open-questions) | What verifying a subject means | Approve, link (the student confirms) or reject with a note | **Changed:** link only. A student-made subject is verified only when an administrator links it to its professor's class and the student confirms. Until then it stays pending and usable (D11); "Reject" stays for a subject that doesn't exist. The administrator also sees which students are enrolled in each class (no grades), because they manage the whole college |
| [A2](../archive/proposals/roles-admin.md#open-questions) | Does the administrator see grades | No, not in this version | Recommended |
| [A3](../archive/proposals/roles-admin.md#open-questions) | A forgotten password | A temporary password from an administrator until email reset exists | Recommended |
| [A4](../archive/proposals/roles-admin.md#open-questions) | Can an administrator delete an account | No: deactivate | Recommended |
| [A5](../archive/proposals/roles-admin.md#open-questions) | Recording administrators' actions | In Laravel's log; no table yet | **Changed:** in an `audit_logs` table, read on a read-only administrator screen. A log file isn't enough: Render's disk is wiped on every redeploy. How long the records are kept: T-JM-27 |
| [R1](../archive/proposals/roles-parent.md#open-questions) | How a parent is linked | A one-time code the student makes, valid 48 hours | **Replaced by M2** |
| [R2](../archive/proposals/roles-parent.md#open-questions) | What a parent sees | Official data only | Recommended (the meeting). The class schedule and enrolment status come later (M4) |
| [R3](../archive/proposals/roles-parent.md#open-questions) | A student-made subject in the parent's view | Listed, with "No official scores yet" | **Changed:** not listed until it is official (a professor's class) or approved by an administrator |
| [R4](../archive/proposals/roles-parent.md#open-questions) | The parent's status | From the official final grade | Recommended (follows from R2) |
| [D1](../archive/proposals/data-model.md#open-questions) | What classes are called in the code | `SchoolClass`, table `school_classes` (`class` is reserved in PHP) | Recommended |
| [D2](../archive/proposals/data-model.md#open-questions) | Criteria tree: JSON column or table | JSON column | Recommended |
| [D3](../archive/proposals/data-model.md#open-questions) | Where profile photos are kept | In the database, resized to 256 px, at most 300 KB (also T-26's limit) | Recommended |
| [D4](../archive/proposals/data-model.md#open-questions) | Dates | Stored in UTC, sent as ISO 8601, shown in Manila time | Recommended |
| [D5](../archive/proposals/data-model.md#open-questions) | Today's ids (`U1`, `CR-1`, `CUSTOM-<ms>`) | Numeric ids; the app treats them as opaque | Recommended |
| [D6](../archive/proposals/data-model.md#open-questions) | Official and self-reported scores in one row | Yes, written by different endpoints | Recommended |
| [D7](../archive/proposals/data-model.md#open-questions) | A subject's default rule | Dropped; the rule belongs to the class | Recommended |
| [D8](../archive/proposals/data-model.md#open-questions) | The seed's `REQ-1`, which contradicts Add subject | Point it to a second, student-made seed subject | Recommended. The seed accounts may change with it |
| [API1](../archive/proposals/api.md#open-questions) | A sleeping host waking up | `GET /up` early, "Starting the server…" after 5 s, 90 s timeout, one automatic retry of reads | Recommended |
| [API2](../archive/proposals/api.md#open-questions) | JSON key case | camelCase | Recommended |
| [API3](../archive/proposals/api.md#open-questions) | The shape of an enrolment | The student-record shape `frontend/src/lib/` reads today | Recommended |
| [API4](../archive/proposals/api.md#open-questions) | The error format | Laravel's own (`message`, `errors`), plus `current` on a 409 | Recommended |
| [API5](../archive/proposals/api.md#open-questions) | Sign-in by user ID | Email only | Recommended. QA accounts use `<lastname>.<role>@qa.test`, one per role a tester tests (M18, changed 2026-11-30) |
| [API6](../archive/proposals/api.md#open-questions) | Saying whether an account exists | No: one message for an unknown email and a wrong password | Recommended |
| [API7](../archive/proposals/api.md#open-questions) | Settings' simulated two-factor and verification code | Not offered; two-factor marked `[PLANNED]` | Recommended |
| [API8](../archive/proposals/api.md#open-questions) | Settings' Download and Clear (T-10) | Download my data (JSON) and Delete my account | Recommended |
| [API9](../archive/proposals/api.md#open-questions) | Which saves check for a newer change (409) | Rules, class settings, class tasks and official scores | Recommended |

## The team meeting's items

From the team's Week 1 meeting on the roles and features ([`meeting-week1.md`](meeting-week1.md)). The owner decided these
at CP3 (2026-11-29).

| # | Item | Owner's answer |
| --- | --- | --- |
| M1 | Photo evidence for self-reported scores | Evidence is optional and private to the student. It is attached from the student's own device only when they raise a dispute about a score that differs from the official one; disputes are rare, so their photos can be kept in the database like the profile photo (D3). Official scores come only from the professor. Keeping a photo against each score on the device (IndexedDB) can come with the PWA task (M16) |
| M2 | Confirming that a parent is really the parent | An administrator approves every parent link against the school's own guardian record. How the parent starts the request is A/B tested: (A) a link code the student makes, (B) details that must match the guardian details in the student's Settings, (C) a request by the student's name and number only. **Owner decision, 2026-11-29:** the A/B test runs only during development; the deployed app keeps one variant for every parent ([`privacy-review.md`](privacy-review.md) §6) |
| M3 | Registrars, and the client school's first-time setup and support after deployment | One `proposed` research task (T-JM-35) |
| M4 | Class schedules, enrolment status and a full school system | A line in `SPEC.md` §8 now; tasks after M3's research |
| M5 | One chat for every role (with the professor's comments on grades), complaints and tickets, "Report a problem" | Three `todo` tasks, each specified through the protocol before it is built (T-JM-36 to T-JM-38) |
| M6 | Advice for parents on low grades | `proposed`, opt-in, after the parent portal (T-JM-39) |
| M7 | The professor's list of missing tasks | Into the professor spec now: for each student, the class's tasks with no official score |
| M8 | Sign-in page: role tabs or one page | One page; the role is chosen only when registering |
| M9 | A first-time tutorial and a Help button | One `proposed` task; anyone can skip the tutorial, and Help opens it again (T-JM-40) |
| M10 | Motivational quotes | Part of T-6 (conversational sandbox copy) |
| M11 | Dark mode | Part of T-JM-13 (reading preferences) |
| M12 | A different interface by school level | `proposed`, after M3's research (T-JM-41) |
| M13 | Which settings users can change, and which the school locks | Part of M3's research |
| M14 | Terms and Conditions | Added to T-JM-27's "Done when", with the privacy notice. Since 2026-11-29 both are T-JM-48, split from T-JM-27 (owner decision) |
| M15 | Exports for the registrar (Excel, print-ready) and for parents | Part of M3's research; T-3 (CSV export) stays |
| M16 | A PWA with offline use and syncing; research on related systems (Google Classroom, Blackboard, Google Chat, Microsoft Teams and others) for easy migration and integration | Two `proposed` tasks (T-JM-42, T-JM-43) |
| M17 | The meeting notes | Kept as [`meeting-week1.md`](meeting-week1.md), labelled Week 1 |
| M18 | A QA tester workflow: an account per tester, independent test tasks, bug reports, daily tasks through Google Chat | Three `proposed` tasks, after T-JM-4: accounts and seeded scenarios (a shared password only on a test deployment or locally, never in production); the task list and its daily delivery; bug reports (a GitHub issue form, then "Report a problem") (T-JM-45 to T-JM-47). **Changed (owner, 2026-11-30):** QA works the way real use will, on a test site set up like production; tasks build on each other through a real term instead of standing alone, and testers never wait on one another: each has an account for every role they test (`<lastname>.<role>@qa.test`) and works with other testers only if they choose to; progress is kept in the database, never on Render's disk, which a redeploy wipes; testers ask for their next task in the app instead of a daily Google Chat message, on a panel that gives the goal, steps only when they are stuck, and no help with the interface, and asks for typed feedback after each task (T-JM-45, T-JM-46, T-JM-51) |
| M19 | Every A/B variant of M2 ends with the administrator's approval | Yes |
| I1 | Students with irregular status or schedules (transferees, retakes, classes from other years and sections) | The duplicate-code check in Add subject applies within one semester and academic year only, so a retake in a later semester is allowed, each attempt with its own grades and history. A class keeps its own section, and the profile's `program_section` is the home section. A transferee's grades from another school come later, with M4. F4 changes through the protocol, as an extra spec change |
| — | File storage for later (the owner asked about Google Drive) | No file storage now: photos and the rare dispute photos fit in the database (D3, M1), and the activity log is a table (A5). Google Drive isn't used. When a feature needs files, they go to S3-compatible object storage through Laravel's `s3` disk (noted on T-JM-37) |
| — | A security audit with penetration testing, at big milestones and before deployment | A `proposed` task; never run automatically (T-JM-44) |
| — | The branch naming rule | Kept: `<Lastname>_<type>-<short-name>` (`docs/TEAM_WORKFLOW.md` §6) |

## CP3 decisions

The owner's other decisions at CP3 (2026-11-29).

| # | Decision | Owner's answer |
| --- | --- | --- |
| W1 | T-25's wording | **Something went wrong.** "This screen ran into a problem. Reload the page, or go back to the Dashboard." Buttons: "Reload" and "Go to the Dashboard" |
| W2 | T-28's wording | Not needed: T-28 is dropped, because the API's error messages (`spec/api.md`, T-JM-6) replace the save errors it fixes |
| W3 | T-30's wording | "Enter a target grade from 0 to 100.", the sandbox's existing message (corrected 2026-11-30: CP3 quoted it as "Enter a target from 0 to 100.") |
| W4 | T-26's photo size limit | Resize to 256 by 256 px (JPEG), then refuse anything over 300 KB (D3) |
| W5 | T-JM-30's focus-ring colour | `--primary` (`#406093`), opaque and at full strength: 6.34:1 on cards, 5.89:1 on the page background, 5.74:1 on the sidebar (WCAG 2.2 SC 1.4.11 asks for 3:1) |
| — | How the back end is written into the spec | Today's facts stay, and the back end is added beside them tagged `[PLANNED]` (a "with the back end" part in §2, §5 and §6; the new files `[PLANNED]` throughout), so the spec never says something the code doesn't do yet. T-JM-6's last area removes the old text at the switch-over |
| — | Spec changes outside T-JM-1's list | Approved for this PR, through the protocol: M4's line in `SPEC.md` §8, and I1's change to F4 in `spec/features.md` |
| — | The *(CP3)* tasks in `docs/archive/ROADMAP.md` ("The full order") | All approved, in their recommended places: T-JM-27, T-JM-20, T-JM-21, T-JM-25, T-JM-18, T-JM-19, T-JM-26 |

## Wording that changes

Some answers change what the app says, so they go through the protocol with their draft:

- F1: the sign-in error (API6), the register role message (Student, Professor or Parent), sign-in by
  email only (API5)
- F14: two-factor `[PLANNED]` (API7); Download my data and Delete my account (API8)
- F10: "At least one grade computation rule must exist" no longer applies (template rules)
- new messages in the role drafts and in `api.md` §4 and §5
