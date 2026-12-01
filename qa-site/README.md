# The QA test site's front end

The Vercel project for the QA test site (T-JM-45; `docs/qa/SETUP.md`) uses this folder as its
Root Directory. It builds the same React app as production (`frontend/`), with
`VITE_QA_PANEL=true` so the QA task panel is included (F25), and rewrites `/api/*` and
`/sanctum/*` to the test site's API (`compugrade-qa-api` on Render) instead of production's.
Everything else in `vercel.json` (security headers, only `main` deploys) copies
`frontend/vercel.json`. Production's project keeps using `frontend/` and never reads this folder.
