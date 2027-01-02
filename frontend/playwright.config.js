// End-to-end tests (T-JM-23): the built app in a real browser against the
// Laravel API. Run from frontend/ with `npx playwright test`.
//
// Each run has an API and a database of its own (T-JM-98, e2e/ownApi.js): a SQLite
// file made again with the seed data, and ports nothing else uses. Your own database
// is never read or written, and an API that is already running isn't used. The tests
// register their own students, make the records they start from with
// `php artisan tinker` (e2e/testData.js), drive each role's flows through the app,
// and only read the seed data.
import { defineConfig, devices } from "@playwright/test";
import { API_ENV, API_PORT, APP_PORT } from "./e2e/ownApi.js";

// For the artisan commands the tests run too, so they reach the same database.
Object.assign(process.env, API_ENV);

export default defineConfig({
    testDir: "e2e",
    // One worker: the API allows 60 requests a minute per user and 5 sign-ins a
    // minute per email, so the flows run one after another.
    workers: 1,
    fullyParallel: false,
    retries: process.env.CI ? 1 : 0,
    // Twice Playwright's own: the API that `artisan serve` runs is slow on a
    // developer's computer, where the longest flows come close to its 30 seconds.
    timeout: 60_000,
    expect: { timeout: 10_000 },
    reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
    use: {
        baseURL: `http://localhost:${APP_PORT}`,
        locale: "en-US",
        timezoneId: "Asia/Manila",
        trace: "retain-on-failure",
    },
    projects: [
        { name: "setup", testMatch: /setup\.js/ },
        {
            name: "chromium",
            use: { ...devices["Desktop Chrome"] },
            dependencies: ["setup"],
            testIgnore: /setup\.js/,
        },
    ],
    webServer: [
        {
            command: "node e2e/startApi.js",
            url: `http://127.0.0.1:${API_PORT}/up`,
            reuseExistingServer: false,
            timeout: 120_000,
        },
        {
            command: "npm run build && node e2e/startApp.js",
            url: `http://localhost:${APP_PORT}`,
            reuseExistingServer: false,
            timeout: 120_000,
        },
    ],
});
