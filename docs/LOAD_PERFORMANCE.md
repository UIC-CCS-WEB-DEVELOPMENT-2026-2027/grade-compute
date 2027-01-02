# CompUGrade — Load performance

T-JM-25. How fast the React app's first visit is, measured with Lighthouse before and after the
two loading tasks: T-JM-18 (lazy-load the pages) and T-JM-19 (smaller fonts). It ends with the
budget proposed for T-JM-24 (a performance budget in CI). Read-only: nothing in the app changed
for this report.

**Status:** complete (2026-11-30). "Before" in §1, "after" in §4, the budget the owner
approved in §5.

## 1. Results before T-JM-18 and T-JM-19

`main` at `7478167` (after PR #166). Each number is the median of 3 runs. A first visit: the
browser's HTTP cache starts empty.

| Page | Width | Score | FCP | LCP | TBT | CLS | Downloaded |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Login (`/`) | 375 | 80 | 0.91 s | **5.11 s** | 95 ms | 0.000 | 757 KB |
| Login (`/`) | 1440 | 99 | 0.25 s | 0.94 s | 0 ms | 0.000 | 757 KB |
| Dashboard | 375 | 76 | 0.91 s | **5.30 s** | 243 ms | 0.000 | 778 KB |
| Dashboard | 1440 | 99 | 0.25 s | 1.00 s | 25 ms | 0.001 | 778 KB |
| Subject Detail (C101, Prelim) | 375 | 98 | 0.91 s | 0.91 s | 156 ms | 0.000 | 886 KB |
| Subject Detail (C101, Prelim) | 1440 | 98 | 0.25 s | 1.08 s | 22 ms | 0.000 | 886 KB |

Against the Core Web Vitals "good" thresholds (web.dev: LCP 2.5 s or less, INP 200 ms or less,
CLS 0.1 or less):

- **LCP fails on phones** for the login page and the Dashboard: about 5 s, twice the limit.
  Desktop passes everywhere.
- **CLS passes** everywhere. Nothing moves while the page loads.
- **TBT**, the lab stand-in for INP (see §3), is over 200 ms on the Dashboard on a phone.

**Correction, found while measuring §4:** at 375 the signed-in pages gave two kinds of result with
the same files. Subject Detail's three runs were 0.91 s, 0.91 s and **5.90 s**, and the Dashboard's
5.30 s, 0.91 s and 5.30 s. In the fast runs Lighthouse's simulation dated the largest text to the
first paint. So the 0.91 s median above for Subject Detail understates it: like the other two
pages, it was about 5–6 s on a phone. The "after" runs (§4) didn't split this way.

## 2. What makes it slow

The same files load on every page, because the app is one bundle:

| File | Downloaded | Note |
| --- | --- | --- |
| `Khand-SemiBold.ttf` | 339 KB | The heading font, as an uncompressed TTF. The largest file on every page |
| `index.js` | 322 KB (1.1 MB unpacked) | Every screen and Recharts. Lighthouse counts 226 KB of it unused on the login page |
| `GeneralSans-Regular.otf` | 45 KB | The body font, as OTF |
| `congrats-voice.mp3` | 107 KB | Subject Detail only (the celebration sound) |
| `index.css` | 25 KB | The only render-blocking file |

- **The phone LCP is the text, waiting for its font and the script.** The largest element is
  text: "CompUGrade." on the login page, the history card's description on the Dashboard, and the
  page title on Subject Detail. It can't show until the 322 KB script has run, and the heading
  font is a 339 KB download.
- **No `@font-face` sets `font-display`**, and Lighthouse flags the four font files on Subject
  Detail.
- T-JM-18 targets the script (the login page stops downloading Recharts and every screen).
  T-JM-19 targets the fonts (WOFF2 files and `font-display: swap`).

## 3. Method

- **Build:** `npm run build`, then `npx vite preview --port 4173`, in `frontend/`.
- **Lighthouse 13.6.0** from `npx`, on Playwright's Chromium (Chrome 158). Nothing was added to
  `frontend/package.json`. Performance category only.
- **375:** Lighthouse's mobile settings at 375 × 812 (device scale 2): simulated slow 4G (150 ms
  round trip, 1.6 Mbps) and a 4× slower CPU.
- **1440:** Lighthouse's desktop preset at 1440 × 900: 40 ms round trip, 10 Mbps, no CPU slowdown.
- **Signed in:** each run gets a new browser profile whose `localStorage` holds the seed database
  (`frontend/src/services/db.json`) and, except for the login page, `activeUserId` `U1`. The
  HTTP cache is then cleared, and Lighthouse runs with `--disable-storage-reset` so it keeps
  `localStorage`. Without that, the signed-in pages redirect to the login page.
  - **Since T-JM-6 (note, 2026-12-01):** the measurements above were taken while the app still
    kept its data in the browser. The browser database is gone, so a run today signs in through
    the API instead: start the API (`php artisan migrate:fresh --seed`, `php artisan serve` in
    `backend/`), serve the build on a port `SANCTUM_STATEFUL_DOMAINS` lists (for example
    `npx vite preview --port 5199`, as the end-to-end tests do), sign in once as
    `ysa@student.edu` in that browser profile, and keep `--disable-storage-reset` so Lighthouse
    keeps the session cookie. The first request after the API has been idle includes its wake-up,
    so run each page once before measuring it.
- **INP isn't measured.** A Lighthouse page load has no user interaction, so it reports Total
  Blocking Time (TBT) instead, which web.dev gives as the lab stand-in for INP. A real INP needs
  a Lighthouse "timespan" run with scripted clicks, or field data from the hosted app.
- **Why not DevTools by hand:** the board's task says Lighthouse in Chrome DevTools. The same
  Lighthouse, run from the command line, gives repeatable runs and the medians (owner decision,
  2026-11-30).

The script (run from `frontend/`, with the preview server up; it writes each run's JSON report and
a summary to `<out-dir>`):

```sh
node measure.mjs <out-dir> <path to lighthouse/cli/index.js> <label>
```

```js
// measure.mjs: Lighthouse 3 times per page and width on the preview build; prints the medians.
// Written for the app before T-JM-6: src/services/db.json is gone (the note in this section).
// It used the playwright package; today that import is @playwright/test.
import { spawn, spawnSync } from "node:child_process";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const [outDir, lighthouseCli, label] = process.argv.slice(-3);
const base = "http://localhost:4173";
const db = await readFile("src/services/db.json", "utf8");
await mkdir(outDir, { recursive: true });

// A Chromium with its own profile and a debugging port, seeded through Playwright, then left
// running for Lighthouse with an empty HTTP cache.
async function open(dir, signedIn, port) {
    const proc = spawn(chromium.executablePath(), [
        `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--headless=new",
        "--no-first-run", "--no-default-browser-check", "about:blank",
    ], { stdio: "ignore" });
    let browser;
    for (let i = 0; i < 50 && !browser; i++) {
        try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`); }
        catch { await new Promise((r) => setTimeout(r, 200)); }
    }
    const page = browser.contexts()[0].pages()[0] ?? (await browser.contexts()[0].newPage());
    await page.goto(base + "/");
    await page.evaluate(({ db, signedIn }) => {
        localStorage.clear();
        localStorage.setItem("compugrade_db", db);
        if (signedIn) localStorage.setItem("activeUserId", "U1");
    }, { db, signedIn });
    await page.goto("about:blank");
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.clearBrowserCache");
    await browser.close().catch(() => {}); // disconnects; the browser keeps running
    return { close: () => proc.kill() };
}

const PORT = 9301;
let runCount = 0;
const PAGES = [
    { name: "login", url: "/", signedIn: false },
    { name: "dashboard", url: "/student/dashboard", signedIn: true },
    { name: "subject-detail", url: "/student/subject/C101?term=prelim", signedIn: true },
];
const WIDTHS = {
    375: ["--form-factor=mobile", "--screenEmulation.mobile", "--screenEmulation.width=375",
          "--screenEmulation.height=812", "--screenEmulation.deviceScaleFactor=2"],
    1440: ["--preset=desktop", "--screenEmulation.width=1440", "--screenEmulation.height=900",
           "--screenEmulation.deviceScaleFactor=1"],
};
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const rows = [];
for (const p of PAGES) {
    for (const [width, flags] of Object.entries(WIDTHS)) {
        const runs = [];
        for (let i = 1; i <= 3; i++) {
            const browser = await open(path.join(outDir, `profile-${label}-${++runCount}`),
                p.signedIn, PORT);
            const file = path.join(outDir, `${label}-${p.name}-${width}-${i}.json`);
            const r = spawnSync(process.execPath, [lighthouseCli, base + p.url, ...flags,
                "--only-categories=performance", "--disable-storage-reset", "--output=json",
                `--output-path=${file}`, "--quiet", `--port=${PORT}`], { encoding: "utf8" });
            browser.close();
            await new Promise((done) => setTimeout(done, 500));
            if (r.status !== 0) throw new Error(r.stderr);
            const report = JSON.parse(await readFile(file, "utf8"));
            if (!report.finalDisplayedUrl.endsWith(p.url)) {
                throw new Error(`${p.url} redirected to ${report.finalDisplayedUrl}`);
            }
            const a = report.audits;
            runs.push({
                score: report.categories.performance.score * 100,
                fcp: a["first-contentful-paint"].numericValue,
                lcp: a["largest-contentful-paint"].numericValue,
                tbt: a["total-blocking-time"].numericValue,
                cls: a["cumulative-layout-shift"].numericValue,
                kb: a["total-byte-weight"].numericValue / 1024,
            });
        }
        const m = Object.fromEntries(Object.keys(runs[0]).map((k) => [k, median(runs.map((r) => r[k]))]));
        rows.push({ page: p.name, width, ...m });
        console.log(p.name, width, JSON.stringify(m));
    }
}
await writeFile(path.join(outDir, `${label}-summary.json`), JSON.stringify(rows, null, 2));
```

Lighthouse's own CLI is found in the npx cache after `npx --yes lighthouse --version`
(`<npm cache>/_npx/<hash>/node_modules/lighthouse/cli/index.js`). It is run with `node` rather
than through `npx`, because the Chromium path has a space in it.

## 4. Results after T-JM-18 and T-JM-19

`main` at `472449f` (after PRs #173 and #175, and the Dependabot updates merged with them).
Measured the same way as §1, on 2026-11-30.

| Page | Width | Score | FCP | LCP | TBT | CLS | Downloaded |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Login (`/`) | 375 | 95 | 0.91 s | **2.93 s** | 20 ms | 0.000 | 264 KB |
| Login (`/`) | 1440 | 100 | 0.37 s | 0.65 s | 0 ms | 0.000 | 264 KB |
| Dashboard | 375 | 83 | 0.91 s | **4.14 s** | 194 ms | 0.001 | 398 KB |
| Dashboard | 1440 | 99 | 0.38 s | 0.87 s | 0 ms | 0.003 | 398 KB |
| Subject Detail (C101, Prelim) | 375 | 82 | 0.91 s | **4.47 s** | 176 ms | 0.000 | 511 KB |
| Subject Detail (C101, Prelim) | 1440 | 99 | 0.37 s | 0.96 s | 5 ms | 0.004 | 511 KB |

A second full set of runs gave the same figures within 20 ms.

**What changed, at 375:**

| Page | LCP before → after | Downloaded before → after |
| --- | --- | --- |
| Login | 5.11 s → **2.93 s** (−43%) | 757 → **264 KB** (−65%) |
| Dashboard | 5.30 s → **4.14 s** (−22%) | 778 → **398 KB** (−49%) |
| Subject Detail | about 5.9 s (§1, correction) → **4.47 s** | 886 → **511 KB** (−42%) |

- **The fonts are no longer the problem.** The heading font went from a 339 KB TTF to a 15 KB
  WOFF2 (Latin only; the Devanagari subset, 90 KB, is never downloaded for English text), and the
  text shows in a fallback font while it loads.
- **The login page no longer downloads Recharts or the other screens.** Its LCP is 0.43 s over the
  2.5 s limit.
- **The signed-in pages still fail LCP on phones** (4.1–4.5 s). Their largest text (the history
  card's description on the Dashboard, the subject's title on Subject Detail) waits for the whole
  page's code, including the chart library, Recharts, in a 264 kB chunk (`cssColor-*.js`, 80 KB
  compressed). The page's text can't paint until the chart's code has arrived, even though the
  chart sits further down.
- **TBT** is under 200 ms everywhere now (the Dashboard was 243 ms).
- **Desktop and CLS** pass everywhere, as before.

**Next step (not in T-JM-25):** loading the history chart on its own, so the page's text paints
before Recharts arrives. Done in T-JM-50 (§6).

## 5. Budget for T-JM-24

**Approved by the owner as proposed (2026-11-30).** T-JM-24's CI check covers file sizes only, with a script
and no new dependency; the Lighthouse targets are goals checked by hand with §3's script, unless
the owner approves Lighthouse CI as a dependency.

**In CI (T-JM-24, T-JM-181), from `npm run build`.** Sizes on 2026-12-30, with Vite 8.4:

| What | Now | Budget |
| --- | --- | --- |
| Every JavaScript file `index.html` loads, unpacked (the first load) | 634 kB in 10 files (about 200 kB compressed) | **680 kB** (owner decision, 2026-12-30) |
| The entry script (`dist/assets/index-*.js`), unpacked | 31 kB | **350 kB** |
| Any one JavaScript file, unpacked | 373 kB (`libraries-*.js`) | **500 kB** (T-JM-18's own limit) |
| All font files together (`dist/assets/*.woff2`) | 183 kB (90 kB of it Devanagari, never downloaded) | **200 kB** |

The first load and the fonts have a margin of about 7–10%: room for normal growth, but a new library
on the first page or a font added in the wrong format fails the check.

**Why the first load is counted (T-JM-181).** The build decides how the first page's code is split
into files, so the entry script alone says little. With Vite 8.3 it was 238 kB, while the first page
loaded 639 kB in 9 files. Vite 8.4 packs those files into one of 632 kB, with nothing more to
download. `frontend/vite.config.js` keeps React, the router and Axios in `libraries-*.js`, so a
browser can keep that file when only the app's code changes.

**Goals, checked by hand at 375 with §3's script:**

- **LCP 2.5 s or less, TBT 200 ms or less, CLS 0.1 or less** on every page measured (the Core Web
  Vitals "good" thresholds, with TBT standing in for INP). Met today: CLS everywhere and TBT
  everywhere. Not met: LCP (login 2.93 s, Dashboard 4.14 s, Subject Detail 4.47 s).
- **The login page downloads 300 KB or less** on a first visit (264 KB today).

## 6. After loading the history chart on its own (T-JM-50)

The history plots (the Recharts part of each chart) now load with `lazy()`. Until a plot arrives,
its box shows a placeholder of the same height, so nothing moves (checked: the plot box and the
footer stay at the same position at 375, 768, 1024 and 1440). The legend, the table and the summary
line show straight away. Recharts (264 kB, 80 KB compressed) is no longer in the pages' first
download path; the Dashboard and Subject Detail download it after their text.

**With §3's simulated throttling** the change barely shows: Dashboard 4.14 → 3.98 s, Subject
Detail 4.47 → 4.77 s (3 runs each). Lighthouse's simulation counts every request that starts
before the largest text paints as something that text waited for. The plot's file starts in the
same render as the text, so the simulation still waits for it.

**With real throttling** (Lighthouse's `--throttling-method=devtools`, which slows the network and
CPU for real; Lighthouse's mobile settings otherwise, 5 runs each, `main` at `472449f` against this
branch, served side by side):

| Page, 375 | LCP before → after | CLS before → after |
| --- | --- | --- |
| Dashboard | 5.18 s → **4.28 s** (−0.9 s) | 0.001 → 0.001 |
| Subject Detail | 5.45 s → **4.45 s** (−1.0 s) | 0.005 → 0.005 |

Real throttling is slower overall than the simulation (its round trips are longer), so compare
the two columns, not these figures with §4's.

Both pages are still over 2.5 s on a phone. What's left is the page's own code arriving in a chain
(the entry script, then the page, then its shared chunks) before React can draw anything; the
API (T-JM-6) will change what the pages load, so it's worth measuring again then.

## 7. The class record in a large class (T-JM-200)

**What is measured.** How long the page takes to show what a key did, in the class record of a class with
60 students and 60 tasks in one term, with the processor slowed 4 times. `node
scripts/class-record-speed.mjs` in `frontend/` measures it in about a minute. It builds the app, makes up
the class itself (so it needs no API and saves nothing), and fails when half of the keys take longer than
the target.

**Results (2026-12-31, on a laptop with a 13th-generation Intel Core i5-1334U).** Half of the keys show
within:

| Key | Target | Before | After, over 5 runs |
| --- | --- | --- | --- |
| Arrow keys | 50 ms | 432 ms | 24 to 48 ms |
| A digit | 50 ms | 424 ms | 16 to 40 ms |
| Enter | 100 ms | not measured | 32 to 80 ms |

The same code varies up to two times between runs, because the laptop slows its processor down as it warms
up. Measure on a quiet computer that is plugged in, and twice before believing a slow result.

"Before" is `main` at `579f818`. It could only be measured once: in the next two runs the page crashed or
stopped answering while scores were typed. That hasn't happened with the new sheet, here or in the
end-to-end test that types 100 scores 20 ms apart.

**What made it slow, and what changed:**

- Every cell was on the page: 8,479 cells for this class. Now only the ones in view and a few beyond them
  are, about 490.
- Each key drew every row again. Now a student's row is drawn again only when something it shows changes.
- Each key also drew the toolbar and the dialogs again and worked out the Summary sheet, open or not. Now
  they wait until something of theirs changes.
- The footer counts every student, so it follows just after the typed score instead of holding it up.

## 8. Saving a whole class at once (T-JM-223)

**What is measured.** How long one save takes that fills a whole class: 48 tasks and 28 dates for every
student. `node scripts/measure-record-save.mjs` in `frontend/` measures it in about a minute. It signs in
as a professor of the seed data, adds its own tasks ("Speed test 1" and so on) and dates (in 1999), times
the save, and deletes only what it added. Set `SITE`, `EMAIL` and `PASSWORD` in the terminal first. It runs
only against this computer and the QA test site, never production. A 502 at the start means the site's API was
asleep: open the site, wait until it answers, then run it again.

**Results (2027-01-02, 40 students: 1,920 scores and 1,120 marks).**

| Where | Before | After |
| --- | --- | --- |
| The QA test site | failed with a 500 after 30.3 s | 7.0 to 7.8 s (three runs, after PR #421 went live) |
| This computer, with SQLite | 4.1 to 4.8 s | 1.0 s |

Smaller saves on the QA test site, before: 200 scores took 3.0 s, 400 scores and 200 marks 8.6 s, and 960
scores 9.8 s.

**What made it slow, and what changed:**

- Every score and every mark was its own query, or two: 1,841 for 640 scores and 560 marks. Each takes about 10 ms
  from the host to its database, and the host stops a request after 30 seconds. Now first scores and marks
  are written many rows at a time, in under 100 queries.
- A change to a score that is already saved, and a score that is emptied, are still written one at a time,
  because each also adds a line to the score's history.
- The app itself stops waiting after 20 seconds (`API_TIMEOUT_MS`), so a save has to finish before that.

## 9. Importing a class record file (T-JM-225)

**What is measured.** How long a professor waits after choosing a file until **Check what was found** shows,
in a class of 40, with a file of three terms and 1,434 scores. Target: 2 seconds with the processor slowed 4
times. It was measured by hand in the development app with SQLite, so there is no script for it.

**Results (2027-01-02, on the same laptop as §7).**

| Step | As it is | Slowed 4 times |
| --- | --- | --- |
| File chosen, until it can be checked | 0.11 s | 0.5 to 0.7 s |
| **Put in the class record**, until the scores show | not measured | 1.0 s |
| **Save** | 0.9 s | not measured |

**Why it stays quick:** the code that reads files is loaded only when a professor opens it, and an import is
put together in one pass and added to the record once, not one score at a time.
