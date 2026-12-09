# v2 pages: rules and progress

## Rules for every v2 page

- Make one new file in `src/v2/pages/`. Don't change any other file except this one.
- Start the file with `export const pageName = '<Page> – v2'`, and export the page as the default.
  It then shows in the preview's page picker by itself.
- Wrap the page in `<Shell role="..." active="...">` from `src/v2/Shell.tsx`. It already has the
  sidebar, top bar, footer and page width. Don't make these again.
- Import `Icon`, `openPage`, `useMode` and `subjects` (sample data) from `Shell` too.
- Keep the visual style of `src/App.tsx`. Reuse its classes: `page-heading`, `card`, `card__header`,
  `primary-button`, `qa-button` (plain button), `period-tabs`, `filters`, `search`, `form-grid`,
  `toggle`, `empty-state`, `modal`. Don't use the class `table`: Tailwind changes it.
- Colors, text sizes, spacing and radius come only from the variables in `src/theme.css`.
- Use the labels in the prompt word for word. Sample data only. No new packages; draw charts as SVG.
- It must fit 375, 768, 1024 and 1440 wide without sideways scrolling.

## Junior layout (only when the prompt asks for it)

When `useMode()` is `'junior'`, show the junior layout instead. One main task per screen. Every
button has an icon and a label. Short, kind sentences. Use these words:

| Standard | Junior |
| --- | --- |
| Official grade | Teacher's grade |
| Expected grade | Grade with my scores |
| Target grade | My goal |
| Passing | Doing well |
| Below passing | Needs help |
| No grades yet | No scores yet |

## Ready pages
