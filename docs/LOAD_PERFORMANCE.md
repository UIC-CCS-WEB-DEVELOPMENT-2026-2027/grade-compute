# CompUGrade — Load performance

T-JM-25. How fast the React app's first visit is, measured with Lighthouse before and after the
two loading tasks: T-JM-18 (lazy-load the pages) and T-JM-19 (smaller fonts). It ends with the
budget proposed for T-JM-24 (a performance budget in CI). Read-only: nothing in the app changed
for this report.

**Status:** the "before" numbers are in (2026-11-30). The "after" numbers come once T-JM-18 and
T-JM-19 are merged; until then T-JM-25 stays claimed.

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

To be measured the same way once both are merged.

## 5. Budget proposed for T-JM-24

Provisional, from the numbers above; the owner sets the budget once the "after" numbers are in
(`docs/ROADMAP.md`).

- On every page measured, at 375 with the mobile settings in §3: **LCP 2.5 s or less, TBT 200 ms
  or less, CLS 0.1 or less** (the Core Web Vitals "good" thresholds, with TBT standing in for
  INP).
- **No JavaScript file over 500 kB** unpacked (T-JM-18's own limit).
- A cap on what the login page downloads, set from the "after" numbers: today it is 757 KB, most
  of it the heading font and the one script.
