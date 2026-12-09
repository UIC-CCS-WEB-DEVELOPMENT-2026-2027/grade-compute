# Paste the theme into Make

Four files, all pasted by hand, with no AI prompt. Do them in this order: the preview keeps working
after each step.

Use the **Files** tab (the code editor). To make a new file, use its **File actions** menu.

| Step | In Make | What to do |
| --- | --- | --- |
| 1 | `src/theme.css` | **New file.** Paste all of `theme.css` |
| 2 | `src/ModeToggle.tsx` | **New file.** Paste all of `ModeToggle.tsx` |
| 3 | `src/main.tsx` | **Replace everything** with `main.tsx` |
| 4 | `src/index.css` | **Replace everything** with `index.css` |

Leave `src/App.tsx` alone.

Step 3 adds these imports, plus `<ModeToggle />` under `<App />`. `theme.css` must stay above
`index.css`:

```tsx
import ModeToggle from './ModeToggle'
import './theme.css'
import './index.css'
```

## Check it worked

1. A **Standard / Junior** switch shows at the bottom right.
2. On Standard, every page looks the same as before.
3. On Junior, text, buttons and spacing get bigger. Colors and fonts stay the same.

If the preview breaks, use Make's version history to go back.

## Saving credits later

To change a size or color, edit `src/theme.css` by hand. Don't use Make's properties panel or
annotations for it: Figma says those edits use AI credits.
