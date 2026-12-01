// End-to-end tests (T-JM-23): the built app in a real browser against the
// Laravel API. Run from frontend/ with `npx playwright test`.
//
// Locally it starts (or reuses) the API on port 8000 and serves the build on
// port 5199, which backend/.env's SANCTUM_STATEFUL_DOMAINS lists. The tests
// register their own students, and make the records the app can't make yet
// (a professor's class, a proposed link, score changes, a parent's request)
// with `php artisan tinker` (e2e/testData.js). Those are added to your local
// database; the seed data is only read, never changed. In CI the API runs on a fresh SQLite database with its seed data
// (.github/workflows/ci.yml).
import { defineConfig, devices } from "@playwright/test";

const PORT = 5199;

export default defineConfig({
    testDir: "e2e",
    // One worker: the API allows 60 requests a minute per user and 5 sign-ins a
    // minute per email, so the flows run one after another.
    workers: 1,
    fullyParallel: false,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
    use: {
        baseURL: `http://localhost:${PORT}`,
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
            command: "php artisan serve --port=8000",
            cwd: "../backend",
            url: "http://127.0.0.1:8000/up",
            reuseExistingServer: !process.env.CI,
            timeout: 60_000,
        },
        {
            command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
            url: `http://localhost:${PORT}`,
            reuseExistingServer: !process.env.CI,
            timeout: 120_000,
        },
    ],
});
