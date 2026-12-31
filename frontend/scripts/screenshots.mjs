// Takes a full-page screenshot of every screen at 375, 768, 1024 and 1440px,
// for every role (T-JM-79).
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
// - each seed account signs in through the login page, once per width: the
//   student (ysa@student.edu), the professor (maria@faculty.edu) and
//   the parent (parent@compugrade.edu). The class, rule, student and subject shown are the first ones
//   listed. The script only reads: the seed data stays as it is. After
//   `php artisan app:demo-roster`, the first class listed is the demo
//   roster's CS301 BSCS-3A, so the class record shows its 40 students
// - compugrade-record-full-screen is set to "on" before every page, the state
//   a new professor gets, so the class record is shot in full screen;
//   professor-class-record-windowed presses Full screen to shoot it out of it
//   (T-JM-96)
// - the student's screens are shot again in Simple view (simple-…): the
//   profile's answer says so, and a goal chosen isn't sent, so the account
//   stays in Standard with the target it has
// - compugrade-sidebar-minimized is set explicitly to the state a new user
//   gets at that width: "1" (minimized) at 768 and 1024, "0" otherwise.
//   (useSidebarState starts minimized at 1100px or less; phones use the
//   slide-in menu instead.)
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
// The browser the end-to-end tests use, so there is no other to install.
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { FIXED_NOW } from "../src/test/fixedDate.js";

// root is the app (frontend/); repoRoot holds docs/.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = path.resolve(root, "..");
const outDir = path.resolve(repoRoot, process.argv[2] ?? "docs/screenshots");

const WIDTHS = [375, 768, 1024, 1440];
const HEIGHT = 900;
const SIDEBAR_MINIMIZED = { 375: "0", 768: "1", 1024: "0", 1440: "0" };

// The first link on the current page whose address starts with `prefix`.
function firstLink(page, prefix) {
    return page.locator(`main a[href^="${prefix}"]`).first().getAttribute("href");
}

// Answers as if the account had Simple view on, and keeps a chosen goal from
// being saved.
async function showSimpleView(context) {
    await context.route("**/api/profile", async (route) => {
        if (route.request().method() !== "GET") return route.continue();
        const response = await route.fetch();
        const body = await response.json();
        const profile = body.data ?? body;
        profile.displayPreferences = { ...profile.displayPreferences, view: "simple" };
        return route.fulfill({ response, json: body });
    });
    await context.route("**/api/enrolments/*/terms/*", (route) =>
        route.fulfill({ json: { data: {} } }),
    );
}

// Each seed account: where it lands after signing in, and the addresses its
// screens need ({name} in a screen's url), found once it has signed in.
const STUDENT = { email: "ysa@student.edu", landing: "/student/dashboard" };
const ACCOUNTS = {
    student: {
        ...STUDENT,
        async links(page, baseUrl) {
            const subject = await page
                .getByRole("link", { name: /^Open / })
                .first()
                .getAttribute("href");
            await page.goto(`${baseUrl}/student/rules`, { waitUntil: "networkidle" });
            return { subject, rule: await firstLink(page, "/student/rules/") };
        },
    },
    // The same student in Simple view (F29).
    simple: {
        ...STUDENT,
        prepare: showSimpleView,
        async links(page) {
            return { subject: await firstLink(page, "/student/subject/") };
        },
    },
    professor: {
        email: "maria@faculty.edu",
        landing: "/professor/classes",
        async links(page) {
            return { class: await firstLink(page, "/professor/classes/") };
        },
    },
    parent: {
        email: "parent@compugrade.edu",
        landing: "/parent",
        async links(page, baseUrl) {
            const student = await firstLink(page, "/parent/students/");
            await page.goto(baseUrl + student, { waitUntil: "networkidle" });
            const subject = await page
                .getByRole("link", { name: /^View grades for / })
                .first()
                .getAttribute("href");
            return { student, subject };
        },
    },
};

// name: file name prefix. account: whose screen (default: the student's);
// false for the login page. action: optional, run after the page loads (for
// example, open a section).
const SCREENS = [
    { name: "login", url: "/", account: false },
    { name: "dashboard", url: "/student/dashboard" },
    { name: "subjects", url: "/student/subject" },
    { name: "subject-detail-prelim", url: "{subject}?term=prelim" },
    { name: "subject-detail-midterm", url: "{subject}?term=midterm" },
    { name: "sandbox-prelim", url: "{subject}/sandbox?term=prelim" },
    { name: "grade-rules", url: "/student/rules" },
    { name: "rule-detail", url: "{rule}" },
    { name: "rule-new", url: "/student/rules/new" },
    ...["Profile", "Account", "Security", "Notifications", "Display", "Account Actions"].map(
        (section) => ({
            name: `settings-${section.toLowerCase().replace(/\s+/g, "-")}`,
            url: "/settings",
            action: (page) => page.getByRole("tab", { name: section, exact: true }).click(),
        }),
    ),
    { name: "help", url: "/help" },
    ...[
        ["home", "/student/dashboard"],
        ["subjects", "/student/subject"],
        ["add-subject", "/student/subject?add=subject"],
        ["subject-detail", "{subject}?term=prelim"],
        ["goal-subject", "/student/goal"],
        ["goal", "{subject}/sandbox?term=prelim"],
        ["help", "/help"],
    ].map(([name, url]) => ({ name: `simple-${name}`, url, account: "simple" })),
    {
        name: "simple-goal-answer",
        url: "{subject}/sandbox?term=prelim",
        account: "simple",
        action: (page) => page.getByRole("button", { name: /^85/ }).click(),
    },
    { name: "professor-classes", url: "/professor/classes", account: "professor" },
    ...[
        ["students", "students"],
        ["record", "scores"],
        ["record-summary", "scores&term=summary"],
        ["settings", "settings"],
        ["final-grades", "grades"],
    ].map(([name, tab]) => ({
        name: `professor-class-${name}`,
        url: `{class}?tab=${tab}`,
        account: "professor",
    })),
    {
        name: "professor-class-record-windowed",
        url: "{class}?tab=scores",
        account: "professor",
        action: (page) => page.getByRole("button", { name: "Full screen" }).click(),
    },
    { name: "professor-rules", url: "/professor/rules", account: "professor" },
    { name: "parent-students", url: "/parent", account: "parent" },
    { name: "parent-student", url: "{student}", account: "parent" },
    { name: "parent-subject", url: "{subject}", account: "parent" },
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

// Signs in a seed account and finds the addresses its screens need.
async function signIn(page, account) {
    await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    await page.getByLabel("Email", { exact: true }).fill(account.email);
    await page.getByLabel("Password", { exact: true }).fill("password123");
    await page.getByRole("button", { name: "Log In" }).click();
    await page.waitForURL(`**${account.landing}`);
    await page.waitForLoadState("networkidle");
    return account.links(page, baseUrl);
}

async function shoot(page, screen, width) {
    await page.evaluate(() => document.fonts.ready);
    if (screen.action) await screen.action(page);
    await page.waitForTimeout(300);
    const file = path.join(outDir, `${screen.name}-${width}.png`);
    await page.screenshot({ path: file, fullPage: true, animations: "disabled" });
    console.log(path.relative(repoRoot, file));
}

try {
    for (const width of WIDTHS) {
        // The login page, in a context of its own with no session.
        for (const screen of SCREENS.filter((item) => item.account === false)) {
            const guest = await browser.newPage({ viewport: { width, height: HEIGHT } });
            await guest.goto(baseUrl + screen.url, { waitUntil: "networkidle" });
            await shoot(guest, screen, width);
            await guest.close();
        }

        for (const [role, account] of Object.entries(ACCOUNTS)) {
            const context = await browser.newContext({
                viewport: { width, height: HEIGHT },
                locale: "en-US",
                timezoneId: "Asia/Manila",
                reducedMotion: "reduce",
            });
            await context.addInitScript((minimized) => {
                localStorage.setItem("compugrade-sidebar-minimized", minimized);
                localStorage.setItem("compugrade-record-full-screen", "on");
            }, SIDEBAR_MINIMIZED[width]);
            await account.prepare?.(context);
            const page = await context.newPage();
            const links = await signIn(page, account);
            // Frozen after signing in: the sign-in needs real timers and cookies.
            await page.clock.setFixedTime(FIXED_NOW);

            for (const screen of SCREENS.filter((item) => (item.account ?? "student") === role)) {
                const url = screen.url.replace(/\{(\w+)\}/g, (_, name) => links[name]);
                await page.goto(baseUrl + url, { waitUntil: "networkidle" });
                await shoot(page, screen, width);
            }
            await context.close();
        }
    }
} finally {
    await browser.close();
    await server.close();
}
