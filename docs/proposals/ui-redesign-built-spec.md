# The redesign is built: spec text to approve (T-JM-143)

**None of this is the spec yet.** It is written into `SPEC.md` and `spec/` only through the protocol
in `AGENTS.md` §2: the owner approves it, then confirms once more. It should go in before the
redesign branch is merged into `main`, so the spec and the live app say the same thing.

Nothing here changes what the app does. Part 1 turns `[PLANNED]` into `[BUILT]`, part 2 corrects
lines the redesign made untrue, and part 3 adds three details that were settled while building.

## 1. `[PLANNED]` becomes `[BUILT]`

| File and place | Before | After |
| --- | --- | --- |
| `SPEC.md` §1, Audience | `with Simple view (F29, [PLANNED])` | `with Simple view (F29, [BUILT])` |
| `SPEC.md` §2, Every school level | `Simple view (F29, [PLANNED]) is` | `Simple view (F29, [BUILT]) is` |
| `SPEC.md` §7, One thing at a time | `— [PLANNED] (F29).` | `— [BUILT] (F29).` |
| `spec/features.md`, start of §3 | `**Simple view** (F29, [PLANNED]) shows` | `**Simple view** (F29) shows` |
| `spec/features.md` F29, heading | `[PLANNED] (T-JM-139 to T-JM-142)` | `[BUILT] (T-JM-139 to T-JM-142)` |
| `spec/features.md` F30, heading | `[PLANNED] (T-JM-136)` | `[BUILT] (T-JM-136)` |
| `spec/api.md` §5.1, `POST /api/register` | `as in §5.2 [PLANNED] (T-JM-142)` | `as in §5.2 (T-JM-142)` |
| `spec/api.md` §5.2, `PATCH /api/profile` | `and view [PLANNED] (T-JM-139))` | `and view (T-JM-139))` |
| `spec/api.md` §6, A save reads again only what it changed | `[PLANNED] (T-JM-127)` | `(T-JM-127)` |
| `spec/api.md` §6, the screens' table, two rows | `(F29) [PLANNED]` | `(F29)` |
| `spec/data-model.md` §5, `display_preferences` | `(F29, [PLANNED])` | `(F29)` |
| `spec/roles/parent.md` §3 | `in Simple view ([PLANNED]) it uses` | `in Simple view it uses` |

## 2. Lines the redesign made untrue

**`SPEC.md` §2, "Features the UI already points to".** Before:

> - **Features the UI already points to:** the CSV export promised in the sidebar Help, a real
>   "Recent Updates" feed, and the header bell and profile menu (AUDIT B13). Not built yet (T-1 to
>   T-3).

After:

> - **Features the UI already points to:** a real "Recent Updates" feed, and the header bell and
>   profile menu (AUDIT B13). Not built yet (T-1, T-2). The CSV export (T-3) isn't built either; Help
>   no longer mentions it (F30).

**`SPEC.md` §6, Each role's own addresses.** `Each role opens only its own addresses and /settings;`
becomes `Each role opens only its own addresses, /settings and /help;`

**`spec/features.md` F1, Register.** Add at the end of the bullet:

> A student also answers "How should your screens look?" (F29).

**`spec/features.md` F1, Route guards.** `and /settings any of them.` becomes
`and /settings and /help any of them.`

**`spec/features.md` F13, Contents.** Before:

> - **Contents:** for a student, enrolled subjects by semester, the sandbox button, and a Help
>   popup. Each other role has its own menu (T-JM-62, `frontend/src/components/layout/RoleMenu.jsx`):
>   a professor Classes and Grade Rules ("YOUR TEACHING"); a parent Students ("YOUR STUDENTS").
>   Settings and Logout are everyone's; Help is the student's.

After:

> - **Contents:** for a student, enrolled subjects by semester and the sandbox button
>   (`frontend/src/components/layout/StudentMenu.jsx`), or Simple view's menu (F29). Each other role
>   has its own menu (T-JM-62, `frontend/src/components/layout/RoleMenu.jsx`): a professor Classes and
>   Grade Rules ("YOUR TEACHING"); a parent Students ("YOUR STUDENTS"). Settings, Help (F30) and
>   Logout are everyone's.

**`spec/features.md` F13, Known issues.** Before:

> - **Known issues (AUDIT B13):** the Help text promises a CSV export that doesn't exist. The header's bell and profile-chevron buttons do nothing. The features behind them are planned for a follow-up branch (§2).

After:

> - **Known issues (AUDIT B13):** the header's bell and profile-chevron buttons do nothing. The features behind them are planned for a follow-up branch (§2).

**`spec/features.md` F14.** Three changes:

- `with the sections as tabs and Settings' own "Help & Resources" button beside them` becomes
  `with the sections as tabs and a "Help & Resources" link to the Help page (F30) on every one`
- `Display: the reading preferences (F21), saved at once` becomes
  `Display: the reading preferences (F21) and, for a student, Simple view (F29), saved at once`
- **Missing or not working**, with its one item, "Help opens only from Security (B2)", is removed

F14 keeps `[PARTIAL]`: two-factor sign-in is still planned.

**`spec/features.md` F21, Files.** `frontend/src/features/settings/hooks/useDisplayPreferences.js`
becomes `frontend/src/hooks/useDisplayPreferences.js`. The file moved.

**`spec/roles/professor.md` §13 and `spec/roles/parent.md` §6.** One row more in each table of
addresses, after `/settings`:

> | `/help` | Help (F30) |

`The professor's sidebar has Classes, Grade Rules and Settings, and lists` becomes
`The professor's sidebar has Classes, Grade Rules, Settings and Help, and lists`. The parent's
`(with the linked students listed under it, T-JM-77) and Settings.` becomes
`(with the linked students listed under it, T-JM-77), Settings and Help.`

## 3. Details settled while building F29

**Home and My Subjects, the grade shown.** Add to "The grade shown and its status":

> While scores are entered, the teacher's grade shows only once the teacher has given a score, so a
> rule that counts empty tasks as zero doesn't show a grade before there is one.

**My Goal, a criterion with no task yet.** Add at the end of that bullet:

> In a subject the student added, it says "you haven't added yet".

**My Goal, step 3.** Add after the table:

> The answer says "Saving your goal…", then "Your goal is saved."

**Files,** as the other features have. Add at the end of F29 and F30:

> - **Files:** `frontend/src/app/StudentView.jsx`, `frontend/src/hooks/useSimpleView.js`,
>   `frontend/src/lib/simpleView.js`, `frontend/src/features/simple-view/`,
>   `frontend/src/pages/student/simple/`

> - **Files:** `frontend/src/pages/{Help,SimpleHelp}.jsx`, `frontend/src/features/help/`

## 4. The changelog line, `SPEC.md` §11

> - **&lt;date&gt;:** §1, §2, §6, §7, F1, F13, F14, F21, F29 and F30 (`spec/features.md`), `spec/api.md` §5.1, §5.2 and §6, §5 (`spec/data-model.md`), `spec/roles/professor.md` §13 and `spec/roles/parent.md` §3 and §6: the redesign, Simple view, the Help page, and reading again only what a save changed are built (T-JM-143, owner approved).
