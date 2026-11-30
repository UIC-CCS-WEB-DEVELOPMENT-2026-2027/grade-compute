// Takes a full-page screenshot of every screen at 375, 768, 1024 and 1440px.
//
// Run from frontend/. The folder is relative to the repository root:
//   npm run screenshots                  -> docs/screenshots/ (git-ignored)
//   npm run screenshots -- docs/my-shots -> docs/my-shots/
//
// It needs the Laravel API running with its seed data (in backend/:
// `php artisan migrate:fresh --seed`, then `php artisan serve`); the dev
// server forwards /api and /sanctum to it. Every shot runs on the same state,
// so "before" and "after" shots can be compared:
// - the browser clock is frozen at the date the tests use (src/test/fixedDate.js)
// - the seed student (ysa@student.edu) is signed in through the login page,
//   once per width; the subject and rule shown are the first ones listed
// - compugrade-sidebar-minimized is set explicitly to the state a new user
//   gets at that width: "1" (minimized) at 768 and 1024, "0" otherwise.
//   (useSidebarState starts minimized at 1100px or less; phones use the
//   slide-in menu instead.)
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";
import { FIXED_NOW } from "../src/test/fixedDate.js";

// root is the app (frontend/); repoRoot holds docs/.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = path.resolve(root, "..");
const outDir = path.resolve(repoRoot, process.argv[2] ?? "docs/screenshots");

const WIDTHS = [375, 768, 1024, 1440];
const HEIGHT = 900;
const SIDEBAR_MINIMIZED = { 375: "0", 768: "1", 1024: "0", 1440: "0" };

// name: file name prefix. signedIn: false for the login page.
// action: optional, run after the page loads (for example, open a section).
const SCREENS = [
    { name: "login", url: "/", signedIn: false },
    { name: "dashboard", url: "/student/dashboard" },
    { name: "subjects", url: "/student/subject" },
    { name: "subject-detail-prelim", url: "{subject}?term=prelim" },
    { name: "subject-detail-midterm", url: "{subject}?term=midterm" },
    { name: "sandbox-prelim", url: "{subject}/sandbox?term=prelim" },
    { name: "grade-rules", url: "/student/rules" },
    { name: "rule-detail", url: "{rule}" },
    { name: "rule-new", url: "/student/rules/new" },
    ...["Profile", "Account", "Security", "Notifications", "Account Actions"].map((section) => ({
        name: `settings-${section.toLowerCase().replace(/\s+/g, "-")}`,
        url: "/settings",
        action: (page) => page.getByRole("tab", { name: section, exact: true }).click(),
    })),
];

const server = await createServer({
    root,
    logLevel: "error",
    server: { port: 5199, strictPort: true },
});
await server.listen();
const baseUrl = "http://localhost:5199";

const browser = await chromium.launch();
await mkdir(outDir, { recursive: true });

// Signs in the seed student and finds the first subject and rule listed.
async function signIn(page) {
    await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    await page.getByLabel("Email", { exact: true }).fill("ysa@student.edu");
    await page.getByLabel("Password", { exact: true }).fill("password123");
    await page.getByRole("button", { name: "Log In" }).click();
    await page.waitForURL("**/student/dashboard");
    const subject = await page
        .getByRole("link", { name: /^Open / })
        .first()
        .getAttribute("href");
    await page.goto(`${baseUrl}/student/rules`, { waitUntil: "networkidle" });
    const rule = await page.locator('a[href^="/student/rules/"]').first().getAttribute("href");
    return { subject, rule };
}

try {
    for (const width of WIDTHS) {
        const context = await browser.newContext({
            viewport: { width, height: HEIGHT },
            locale: "en-US",
            timezoneId: "Asia/Manila",
            reducedMotion: "reduce",
        });
        await context.addInitScript((minimized) => {
            localStorage.setItem("compugrade-sidebar-minimized", minimized);
        }, SIDEBAR_MINIMIZED[width]);
        const page = await context.newPage();
        const links = await signIn(page);
        // Frozen after signing in: the sign-in needs real timers and cookies.
        await page.clock.setFixedTime(FIXED_NOW);

        for (const screen of SCREENS) {
            if (screen.signedIn === false) {
                // The login page, in a context of its own with no session.
                const guest = await browser.newPage({ viewport: { width, height: HEIGHT } });
                await guest.goto(baseUrl + screen.url, { waitUntil: "networkidle" });
                await guest.evaluate(() => document.fonts.ready);
                const file = path.join(outDir, `${screen.name}-${width}.png`);
                await guest.screenshot({ path: file, fullPage: true, animations: "disabled" });
                console.log(path.relative(repoRoot, file));
                await guest.close();
                continue;
            }
            const url = screen.url
                .replace("{subject}", links.subject)
                .replace("{rule}", links.rule);
            await page.goto(baseUrl + url, { waitUntil: "networkidle" });
            await page.evaluate(() => document.fonts.ready);
            if (screen.action) await screen.action(page);
            await page.waitForTimeout(300);

            const file = path.join(outDir, `${screen.name}-${width}.png`);
            await page.screenshot({ path: file, fullPage: true, animations: "disabled" });
            console.log(path.relative(repoRoot, file));
        }
        await context.close();
    }
} finally {
    await browser.close();
    await server.close();
}
