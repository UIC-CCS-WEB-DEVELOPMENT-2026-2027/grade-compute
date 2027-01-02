# CompUGrade — Accessibility Audit (WCAG 2.2 AA)

Task T-JM-238 (2027-01-02). A read-only review of every screen of each role, Simple view included,
against WCAG 2.2 level AA and the accessibility and responsive rules in `AGENTS.md` §7.
**Nothing here is fixed.** Each fix becomes a task of its own once the owner approves it (§7).

It replaces the audit of 2026-11-28 (T-JM-12), which covered the 14 screens of that time. What
fixed its findings, AX1 to AX15, is in §6. New findings start at AX16.

- **Code reviewed:** `main` at `850689d8` (2027-01-02).
- **Screens:** 95 screens and states: signed out (13), student (29), Simple view (18), professor
  (22), parent (12), and the screen of a student who waits for a parent's agreement (1). Also 37
  dialogs and menus.
- **Widths:** 375, 768, 1024 and 1440 pixels, plus 320 for reflow. 768 was checked as a touch
  screen.
- **How:** axe-core and temporary Playwright scripts (not committed) measured every screen at every
  width, a keyboard walk tried the controls, screenshots were looked at, and the code behind each
  finding was read (§9).
- **Severity:**
  - **High:** people can't do a screen's main work, or can't tell where they are on most screens.
  - **Medium:** a WCAG A or AA criterion fails on some screens, or a group of users meets a real
    obstacle.
  - **Low:** a near miss, a best practice, or a project rule (`AGENTS.md` §7).

## 1. Summary

Most of the app meets AA. Of the 15 findings of 2026-11-28, 14 are fixed and one is open. No screen
scrolls sideways at any width, every touch target is at least 44 pixels on phone and tablet, and
every dialog takes, keeps and returns focus (§8). What matters most now:

1. **The class record can't be used at 200% zoom (AX16).** Its frozen heading rows fill the whole
   sheet, so no student shows. The same happens on a phone out of full screen.
2. **Every page has the same title (AX4, still open).** This is the one Level A failure on every
   screen. Its task, T-JM-22, waits for the owner.
3. **Focus is lost after some actions (AX17),** for example after Duplicate, New code and opening
   the class record.
4. **In Windows high contrast, focus is hard to see, or doesn't show at all (AX18).**

| ID | Severity | Criterion | Finding |
| --- | --- | --- | --- |
| AX16 | High | 1.4.4, 2.4.11 | The class record shows no student at 200% zoom |
| AX4 | Medium | 2.4.2 (A) | Every page is titled "CompUGrade" |
| AX17 | Medium | 2.4.3 (A) | Focus is lost after six actions |
| AX18 | Medium | 2.4.7, in high contrast | Little or no sign of focus and of the current page in Windows high contrast |
| AX19 | Low | 1.4.3 | One label colour on the roster is 4.47:1 |
| AX20 | Low | 4.1.2 (A) | Three names sit on elements that can't carry one |
| AX21 | Low | Best practice | Missing level-one headings and landmarks, and empty table headings |
| AX22 | Low | 2.1.2 (passes) | The way out of the class record by keyboard is hard to find |
| AX23 | Low | 2.2.1 (A) | Two messages close by themselves |

## 2. Zoom and small screens

| ID | Where | What a user meets | Proposed fix |
| --- | --- | --- | --- |
| **AX16** High. 1.4.4 Resize Text; 2.4.11 Focus Not Obscured (Minimum) | Class record, in a class whose rule has three rows of groups (CS301). The whole table heading is frozen (`frontend/src/features/professor/components/RecordHeadings.jsx:307`) | On a 1366 by 650 laptop window the sheet shows 12 students at 100% zoom, 2 at 150%, and **none at 200% and 400%** **(measured, seen)**. The frozen rows are as tall as the sheet, so scrolling doesn't help, and the chosen cell is out of sight. On a phone (375 by 700) out of full screen the same rows cover the focused cell **(measured)** | When the sheet is short, freeze only the Task row, or give the sheet a minimum height and let the page scroll. Check at 200% on a laptop and at 375 out of full screen |

Every other screen reflows at 320 pixels, which is what WCAG uses for a 1280-pixel screen at 400%.

## 3. Focus and keyboard

| ID | Where | What a user meets | Proposed fix |
| --- | --- | --- | --- |
| **AX17** Medium. 2.4.3 Focus Order | Duplicate on a rule card (`frontend/src/features/grade-rules/components/RuleCard.jsx:85`), for students and professors; New code (`frontend/src/features/professor/components/JoinCodeCard.jsx:77`); Create a link (`frontend/src/features/settings/components/ParentLinkCode.jsx:149`); Password and Login Activity in Settings (`frontend/src/features/settings/components/SecuritySection.jsx:112, 118`); the Class record tab, which opens in full screen (`frontend/src/pages/professor/ProfessorClassDetail.jsx:142`) | After the action, focus is on the page body, and still is after 7 seconds (3 for the class record) **(measured)**. A keyboard user loses their place, and a screen reader says nothing about what changed. New code and Create a link are `disabled` while they save, which drops focus. Password, Login Activity and the tab are removed or hidden. Duplicate opens the copy's page, which first says "This rule isn't available" (`frontend/src/pages/student/RuleDetailPage.jsx:103`): focus goes to that heading, which is then replaced | Keep the button focusable while it saves: Base UI's `focusableWhenDisabled`, which no button uses today. Where the view changes, move focus to the new view's heading, and in the class record to the sheet. On a copied rule's page, show the loading state until the list of rules has the copy |
| **AX18** Medium. 2.4.7 Focus Visible, in Windows high contrast. Not a strict AA failure, because the normal colours show focus | The focus ring is a shadow, which high contrast removes, and the outline is turned off: 39 uses of `outline-none` in `frontend/src/`, for example `frontend/src/components/ui/button.jsx:10` and `tabs.jsx:67` | These show **nothing** when focused **(measured)**: class cards, the chart's subject buttons, a new score's link, Back, All classes, Help & Resources, New rule, the tab panels of Settings, sign-in and a class, and the sign-in page's Student or Professor switch. Each main screen has 1 to 3 of them. Every other control shows only its thin border changing from one dark colour to another, which is hard to see **(seen)**. The sidebar's current page, the chosen Bar, Pie or Table, and a rule's bar colours don't show either **(seen)** | One rule in `frontend/src/index.css`: inside `@media (forced-colors: active)`, a 2-pixel `Highlight` outline on `:focus-visible`. Tried on six screens: every stop then shows focus **(measured)**. Swapping `outline-none` for `outline-hidden` isn't enough: that outline shows all the time. Add a border or an underline for "current" and "chosen", and keep a rule's bar colours with `forced-color-adjust` |
| **AX22** Low. 2.1.2 No Keyboard Trap, which passes | Class record (`frontend/src/features/professor/components/RecordGrid.jsx:471`) | Tab goes cell by cell and leaves only after the last one. F6 leaves at once, but only the list of keyboard shortcuts says so (`RecordShortcutsHelp.jsx:20`) | A short hint for screen readers on the sheet, with `aria-describedby`: "Press F6 to leave the sheet" |
| **AX23** Low. 2.2.1 Timing Adjustable | The celebration on Subject Detail closes after 6 seconds (`frontend/src/features/subjects/hooks/useSubjectDetail.js:97`). Settings' status messages go after 4 (`frontend/src/features/settings/hooks/useStatusWrites.js:13`) | A slow reader, or someone zoomed in, can miss them. What they say also shows on the page (the grade, the saved field), so nothing is lost | Leave them until the user closes them or does something else |

## 4. Names, headings and colour

| ID | Where | What a user meets | Proposed fix |
| --- | --- | --- | --- |
| **AX4** Medium. 2.4.2 Page Titled. Open since 2026-11-28 | `frontend/index.html:6`. No page sets its own title | Every screen's title is "CompUGrade" **(measured)**, so tabs, history and screen readers can't tell the pages apart | A title for each page. This is T-JM-22, which is `proposed` |
| **AX19** Low. 1.4.3 Contrast (Minimum) | The "Final" label of a failing grade on the class's Students tab (`frontend/src/features/professor/components/OfficialGrades.jsx:16, 19`) | **4.47:1** where 4.5:1 is needed **(measured)**, on up to 40 cards in CS301. It is the pair of colours AX13 had: `--muted-foreground` on `--warning-soft` | `text-foreground`, or the class record's `--record-muted-foreground`, which is 5.34:1 on that colour |
| **AX20** Low. 4.1.2 Name, Role, Value | `aria-label` on a plain `div`: the logo and the sidebar (`frontend/src/components/layout/Sidebar.jsx:78, 73`), and Subject Detail's grades (`frontend/src/pages/student/SubjectDetail.jsx:226`) | Screen readers may ignore the name. With the sidebar minimised, at 768, the logo then has no name at all **(measured)** | `role="img"` for the logo and `role="group"` for the grades. The sidebar takes the fix in AX21 |
| **AX21** Low. Best practice | The sidebar; the sign-in, register and reset screens under 768 pixels (`frontend/src/pages/auth/LoginRegister.jsx:131, 135`); the class record in full screen; `frontend/src/features/subjects/components/EnrolledSubjectsTable.jsx:293` and the class record's "+" and computed headings | The logo, Settings, Help and Logout are outside every landmark. The sign-in screens on a phone and the class record in full screen have no level-one heading, because it is hidden there. Some table headings are empty **(measured)** | Make the sidebar an `aside` with its name. Hide those headings with `sr-only`, not `hidden`. Put hidden text in the empty table headings |

## 5. Touch targets

No target is under 44 pixels at 320, 375 and 768 on any screen, with a control's label counted as
part of it **(measured)**. That includes the two places T-JM-82 names: Settings' tabs and the tag
checkboxes in the rule editor. **T-JM-82 can be closed.**

## 6. The findings of 2026-11-28

Each was checked again in the app.

| ID | Finding | Now |
| --- | --- | --- |
| AX1 | An almost invisible focus ring | Fixed by T-JM-30 (PRs #167, #168). The ring is opaque on every screen; on Windows high contrast see AX18 |
| AX2 | Tab panels with no focus ring | Fixed by T-JM-30 |
| AX3 | A silent tab stop on the history charts | Fixed by T-JM-30. The charts have no tab stop |
| AX4 | The same title on every page | **Open.** T-JM-22 |
| AX5 | Focus and scroll lost after changing page | Fixed by T-JM-31 (PR #174). Focus goes to the new page's heading, and the page opens at the top. Actions inside a page are AX17 |
| AX6 | Account fields that don't say their purpose | Fixed by T-JM-32 (PR #169) |
| AX7 | Subject Detail scrolls sideways at 320 | Fixed by T-JM-33 (PRs #170, #171) |
| AX8 | Two level-one headings on a page | Fixed by T-JM-34 (PR #172). No page has more than one |
| AX9 | "Back" scrolls under the header on a phone | Fixed by T-JM-33 |
| AX10 | Small touch targets | Fixed by T-JM-33 (§5) |
| AX11 | A silent tab stop on the rule pie chart | Fixed by T-JM-30 |
| AX12 | 12-pixel text outside charts, badges and eyebrows | Fixed by T-JM-34 |
| AX13 | 4.47:1 text in Account Actions | Fixed by T-JM-34. The same colours are back on the roster (AX19) |
| AX14 | Skipped heading levels in Settings | Fixed by T-JM-34. No page skips a level |
| AX15 | Score boxes that don't point to their error | Fixed by T-JM-32, in Current Term Records and in the sandbox |

## 7. Proposed tasks (for the owner to approve)

In the order to do them. None is on `docs/BOARD.md` yet, except T-JM-22.

| # | Task | Fixes | Areas |
| --- | --- | --- | --- |
| 1 | The class record at 200% zoom and on a phone, and its way out by keyboard | AX16, AX22 | professor |
| 2 | T-JM-22, a title for every page | AX4 | `frontend/src/pages/`, with T-16 |
| 3 | Focus stays after an action | AX17 | grade-rules, professor, settings |
| 4 | Focus and current items in Windows high contrast | AX18 | `frontend/src/index.css` (a rule file), layout, grade-rules |
| 5 | Names, headings, one colour and two messages | AX19, AX20, AX21, AX23 | layout, professor, subject-detail, subjects, auth, settings |

## 8. What already meets AA

- **Reflow and text spacing:** no sideways scroll at 320 to 1440, also with WCAG's text spacing, and
  no cut text **(measured, seen)** (1.4.10, 1.4.12). Easier reading doesn't change that, on the 16
  main screens tried.
- **Contrast:** all text on a solid background, apart from AX19 **(measured)** (1.4.3).
- **Focus ring:** every stop walked shows one in normal colours **(measured, seen)** (2.4.7).
- **Dialogs and menus:** all 37 have a name, take focus, keep it inside, close with Escape and return
  it. They fit at 320 pixels, and axe finds nothing inside them **(measured)**.
- **Target size:** axe's 24-pixel rule passes everywhere (2.5.8), and so does the project's 44 (§5).
- **Labels:** the visible label is part of the spoken name on the main screens of each role (2.5.3).
- **Forms:** an empty Add subject marks each field, links it to its message and moves focus to the
  first one (3.3.1). Email, name and password fields say their purpose (1.3.5).
- **Signing in:** nothing blocks pasting a password or a code, and a code field says it is one
  (3.3.8). Help is in the same place on every screen that has the sidebar (3.2.6).
- **Dragging:** a criterion's percentage can be typed. A column has Fit to name and Reset width. A
  fill has Fill down and Fill right (2.5.7).
- **Motion and turning the phone:** animations follow the device's reduced-motion setting, and no
  screen is locked to one orientation (1.3.4).

## 9. How this was checked, and what wasn't

- **The app:** `main` built and run with its own API and a new SQLite database, with the seed data
  of T-JM-233. Extra accounts put a class in every state: open, under review and finalized terms, a
  parent with and without students, a new student, and a student under 18.
- **On every screen at every width:** axe-core 4.14.1, sideways scroll with and without WCAG's text
  spacing, headings, landmarks, titles, text under 12 pixels, and field purposes. Target size at
  320, 375 and 768.
- **By keyboard, at 375 and 1440:** a walk with Tab on each screen, comparing each stop's styles with
  and without focus. Long screens have more stops than the walk took. On six main screens of a
  student and a professor, and on the sign-in page, pictures of each stop were compared as well, in
  normal and in high-contrast colours, at 1440.
- **Dialogs and menus:** at 320, 375 and 1440, except three that only one layout has.
- **Screenshots:** the 375, 768 and 1440 pictures were all looked at. The 1024 ones were only
  measured.
- **Flags that turned out to be false,** so they aren't listed: a clipped target card on Subject
  Detail (the extra text is for screen readers only), rule cards with no focus (the ring is around
  the card), and class record cells with no focus (the chosen cell has a border).
- **Not checked, and worth doing by hand:**
  - a real screen reader (NVDA on Windows, TalkBack on Android)
  - a real Windows high-contrast session; Chromium's imitation of it was used
  - browsers other than Chromium
  - zoom at 200% on every screen; it was tried on the class record, and the 320 and 375 widths
    stand in for it elsewhere
  - text on gradients, which the contrast check skips
