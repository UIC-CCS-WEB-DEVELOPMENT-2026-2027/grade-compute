# Changelog

## The back end, deployment and new screens (2026-11-14 to 2026-12-01)

The app moved from a browser-only prototype to a Laravel API with a database, and went live.
Each item names its task on `docs/BOARD.md`; the spec changes are logged in `SPEC.md` §11.

### Added

- **The back end:** a Laravel 12 API with Sanctum's cookie sign-in and a MySQL database (TiDB
  Cloud when hosted): accounts with roles and statuses, every student endpoint, policies for who
  may see what, rate limits and one error format (T-JM-1, T-JM-3 to T-JM-5, T-JM-17).
- **Deployment:** the React app on Vercel and the API on Render in Docker, with the database on
  TiDB Cloud; a database backup plan (T-JM-8, T-JM-26).
- **Joining a professor's class with its code,** linking a subject you added yourself (T-JM-52).
- **Requests awaiting verification** on My Subjects, with Link it or Decline for a proposed link
  (T-JM-53).
- **Official score changes** on Subject Detail: what changed, who, when and why (T-JM-54).
- **Parents and guardians** in Settings: link codes, guardian details, and Allow, Decline or
  Remove for a parent's request (T-JM-55).
- **Easier reading** in Settings › Display, saved on the account (T-JM-13).
- **Empty states** on every screen, a "Not found" page and an app-wide error screen (T-JM-20,
  T-JM-21, T-25).
- **The QA test site:** testers' accounts, a task list through a real term, and an in-app QA task
  panel with feedback, on the test site only (T-JM-45, T-JM-46, T-JM-51).
- **Tests:** API tests (Pest), end-to-end tests (Playwright) and a performance budget in CI
  (T-JM-23, T-JM-24, T-JM-57).
- **Docs:** the back-end spec (`spec/api.md`, the data model, the three role specs), a data privacy
  review, an accessibility audit, a load-performance report and a Code Defense Guide (T-JM-1,
  T-JM-12, T-JM-15, T-JM-25, T-JM-27).

### Changed

- Every screen reads and writes through the API, with loading, "couldn't load" and "Starting the
  server…" states (T-JM-6).
- Sign-in is by email only, with one message for a wrong email or password (T-JM-4).
- Rules belong to the person who makes them; templates are duplicated, not edited (T-JM-5).
- A code you already have is refused only within the same semester, so a retake is allowed.
- Subject Detail shows the class's own semester (T-4).
- Settings is saved on the server: profile and photo, password, sessions, notifications, a data
  download and account deletion (T-JM-6, T-26, T-JM-28).
- Accessibility: a visible focus ring everywhere, focus and scroll after changing page, form
  purposes, reflow and touch-target fixes, headings and text sizes (T-JM-30 to T-JM-34).
- Faster first load: pages and the history chart load separately, and fonts are smaller
  (T-JM-18, T-JM-19, T-JM-50).
- The React app moved into `frontend/` (T-JM-14).

### Fixed

- Log Out in Settings signs out (AUDIT B1, T-8).
- A damaged record no longer crashes a screen (T-27); the rule pages save and show fresh data
  (T-23, T-32).
- An out-of-range target says why it wasn't saved (T-30).
- A class's other students no longer see one student's verification request (T-JM-56).
- Development tools updated for two npm security advisories (T-JM-59).

### Removed

- The browser database (`localStorage`), its seed file and its upgrade code: data lives on the
  server now.
- The made-up "Recent Updates" on the Dashboard (until T-1 builds a real feed).
- Settings' simulated two-factor sign-in and verification code.

## Clean-up — `refactor/cleanup` (2026-11-11 to 2026-11-13)

A codebase and UI clean-up. Grades, saved data and navigation behave as before. Details: `docs/archive/REFACTOR_REPORT.md`.

### Added

- Tailwind CSS v4 and shadcn/ui on Base UI.
- Design tokens and text roles in one stylesheet.
- Prettier formatting; lint now passes.
- 369 unit and characterization tests (Vitest).
- Screenshot script for four screen widths.
- Behaviour checklist covering every student flow.
- `SPEC.md`: what the app is and does.
- `@/` import alias for imports across folders.

### Changed

- Files grouped into app, pages, features, lib, services.
- Grade logic moved out of components into `lib/`.
- Every screen rebuilt on shadcn components.
- Sidebar rebuilt on shadcn Sidebar, same look.
- Phone menu up to 767px; tablets minimised to 1023px.
- Settings uses the shared page layout and tabs.
- Every screen fits 375, 768, 1024 and 1440 wide.
- 44px touch targets below 1024px or on touchscreens.
- Darker muted and error text for readable contrast.
- Rule delete confirmation uses an in-app dialog.
- Repeated markup merged into shared components.
- Named exports in every file.

### Fixed

- Sandbox draft scores no longer change real scores.
- Lint errors.

### Removed

- 19 per-screen stylesheets.
- Unused Settings prototype, files, assets and exports.
- Unreachable dark theme.
- "Workspace: Student" label in Settings.
- Unused `@types/react` packages.

### Kept as they were

- Grade maths, rounding and saved data.
- Logo, product name, favicon and page title.
- Known bugs, listed in the refactor report.

## Follow-ups — `refactor/follow-ups` (2026-11-13)

The open items from the clean-up's final check (`docs/archive/TASKS.md` §9). Behaviour unchanged.

### Changed

- Page logic moved into feature hooks.
- Remove-subject logic moved into `lib/`.
- Remaining grade maths moved into `lib/`, with tests.
- Shared chart kit moved to `src/components/history-chart/`.
- One card padding for Settings and Subject Detail.
- Login bars and confetti use classes, not inline styles.
- Control outlines darkened to 3:1 contrast.

### Removed

- Last one-off text sizes.
- `DraftInput`'s unused plain input.
