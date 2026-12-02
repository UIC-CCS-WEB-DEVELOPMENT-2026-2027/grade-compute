# QA coverage (reviewer only)

Which tasks in [`TASKS.md`](TASKS.md) exercise each built feature (F1 to F25, `spec/features.md`),
workflow and control (T-JM-58). Testers never need this file. When a task is added or changed,
update its rows here; every feature, workflow and control has at least one task, or says why it
has none.

"Gated" marks a task that waits for a role's workspace (`TASKS.md`, Roles): until that role is in
`QA_ROLES`, no tester gets it.

## Features

| Feature | Tasks |
| --- | --- |
| F1 Sign-in and registration: register, sign in, a wrong password, the route guard's way back | QA-1, QA-26 (signed out elsewhere), QA-34, QA-35; professor and parent registration QA-16, QA-25 (gated) |
| F2 Student Hub: semester badge, all-subjects history (term switch, subject chips, a point opens its task), enrolled-subjects table | QA-5, QA-13, QA-31, QA-32 |
| F2a Recent Updates ("No updates yet") | QA-13 |
| F3 My Subjects: semester picker, requests awaiting verification ("Waiting") | QA-4, QA-13, QA-21; "Link proposed" needs the administrator (T-JM-72) |
| F4 Add subject: the form, a repeated code refused, joining with a class code | QA-4, QA-11; joining QA-16 (gated) |
| F5 Remove subject | QA-21 |
| F6 3-state engine: self-reported, official (locked), empty | QA-5 to QA-30; official QA-16, QA-19 (gated) |
| F7 Subject Detail: term tabs, target per term, gauges, history, the sandbox link, `?task=`, semester shown, official score changes | QA-5, QA-15, QA-17, QA-22, QA-23, QA-32; score changes QA-19 (gated) |
| F8 Current Term Records: add a custom task, enter and change a score, the score message | QA-5, QA-7, QA-12, QA-14, QA-15, QA-18, QA-22, QA-28, QA-30 |
| F9 Target Grade Sandbox: target, expected %, upcoming tasks, draft scores, the result (required, out of reach) | QA-17, QA-29 |
| F10 Rules: new rule, edit with the impact warning, duplicate a template, rename, split, change shares, delete with a replacement, a template only duplicated, a professor's rule only duplicated | QA-3, QA-8, QA-9, QA-10, QA-20; a professor's rule QA-16 (gated) |
| F11 Historical analytics: a subject's term history, the all-subjects chart, the plan line | QA-17, QA-29, QA-32 |
| F12 Target-reached celebration | QA-22 |
| F13 Navigation: sidebar (open, minimised, Ctrl/⌘+B), phone menu, subject list, Help, header | QA-23 (phone), every task (the sidebar's subject list) |
| F14 Settings: profile, account details, photo, parents and guardians, password, sessions, notifications, display, download, delete my account, log out | QA-2, QA-6, QA-24, QA-25 (gated), QA-26, QA-27, QA-23, QA-33, QA-35, QA-1 (log out) |
| F15 Stored-data upgrade | Removed (T-JM-6): nothing to test |
| F16 Subject emoji and accent colour | `[PLANNED]`: nothing to test |
| F17 Gauges | QA-22, QA-23 |
| F18 Sandbox copy | QA-17, QA-29 |
| F19 Mascot | `[PLANNED]`: nothing to test |
| F20 Professor, parent and administrator workspaces | QA-16, QA-19, QA-25 (gated); each role task adds its own |
| F21 Easier reading | QA-23 |
| F22 The error screen | None: a tester can't make a screen fail on purpose. Covered by `frontend/src/components/ErrorBoundary.test.jsx` |
| F23 Empty states: no subjects, no match, nothing needs attention, no updates, no tasks in a term, a subject not available | QA-4 (before the first subject), QA-13, QA-21, QA-17 (a Midterm with no tasks yet), QA-34 |
| F24 Not found page | QA-34 |
| F25 QA task panel: next task, steps, Done, Skip, parts, a task that opens the next day | Every task; parts QA-16, QA-19, QA-25 (gated); the next day QA-5 and every "Opens: the next day" |

## Workflows

| Workflow | Tasks |
| --- | --- |
| A new student's first day: account, details, rule, subjects | QA-1 to QA-4 |
| Recording a term day by day: a quiz, an activity, an exam | QA-5, QA-7, QA-12, QA-14, QA-18, QA-22, QA-28, QA-30 |
| Correcting a mistyped score | QA-15 |
| Changing a target, and planning for it | QA-17, QA-29 |
| Editing a rule a subject uses | QA-8 |
| A forgotten subject, then dropping it | QA-11, QA-21 |
| Checking what needs attention | QA-13, QA-21 |
| Moving a subject to another rule by deleting its rule | QA-20 |
| Closing the term and looking back | QA-31, QA-32 |
| Keeping the account safe: password and sessions | QA-26 |
| A parent's link, from the student's details to the approval | QA-24, QA-25 (gated) |
| Joining a professor's class and seeing official scores | QA-16 (gated) |
| A professor's correction, seen by the student | QA-19 (gated) |
| Links that go nowhere | QA-34 |
| Leaving CompUGrade | QA-35 |

## Controls

| Control | Tasks |
| --- | --- |
| Register and sign-in forms, Log Out | QA-1, QA-35 |
| Add subject form, its rule picker | QA-4, QA-11 |
| Subjects table: filter (Needs attention), search | QA-13, QA-21 |
| Semester picker | QA-13 |
| Term tabs and `?term=` | QA-5 onwards |
| Target grade box | QA-17 |
| Add custom task, score boxes | QA-5 onwards |
| Sandbox: target, expected %, upcoming tasks, draft scores | QA-17, QA-29 |
| History chart: term switch, subject chips, opening a point, the table view | QA-32 |
| Rules list: search, card thumbnails (bar, pie, table, remembered), duplicate, delete with a replacement | QA-9, QA-10, QA-20 |
| Rule editor: name, tags, schools, pill editor (type a %, drag, add, rename, split, delete), formula, pie and table views, save, the impact warning | QA-3, QA-8, QA-9, QA-10 |
| Remove subject (sidebar), with its confirmation | QA-21 |
| Sidebar: minimise, Ctrl/⌘+B, phone menu, Help | QA-23 |
| Settings: Account edit and photo, Parents and guardians (guardian details, link code, Allow, Decline, Remove), Security (password, sessions), Notifications, Display, Download, Delete my account | QA-2, QA-6, QA-24, QA-25 (gated), QA-26, QA-27, QA-23, QA-33, QA-35 |
| QA panel: Next task, Show steps, Done, Skip, Next part | Every task; Next part in QA-16, QA-19, QA-25 (gated) |
