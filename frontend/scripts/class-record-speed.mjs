// Measures how fast the class record answers the keyboard in a large class
// (T-JM-200, docs/LOAD_PERFORMANCE.md section 7): 60 students, 60 tasks in one
// term, the processor slowed 4 times.
//
// Run from frontend/ (it takes about a minute, and needs no API: the answers
// are made up here, and nothing is saved):
//   node scripts/class-record-speed.mjs
//
// It builds the app into a temporary folder, opens the class in Chromium, and
// for each kind of key says how long the page took to show what the key did
// (the browser's Event Timing: from the press to the next paint, to the nearest
// 8 ms). A key too quick for the browser to report, under 16 ms, counts as 16.
// It fails when half of the keys take longer than the target.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
// The browser the end-to-end tests use, so there is no other to install.
import { chromium } from "@playwright/test";
import { build, preview } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SLOWDOWN = 4;
const STUDENTS = 60;
const TASKS = 60;
const REPORTED_FROM = 16;
// [what is pressed, half of the keys within this many ms]
const TARGETS = { "Arrow keys": 50, "Typing a digit": 50, Enter: 100 };

// The rule: three course outcomes, each with activities and a test, and an exam.
const leaf = (id, name, weight) => ({ id, name, weight, children: [] });
const outcomes = [1, 2, 3].map((number) => ({
    id: `co${number}`,
    name: `CO${number}`,
    weight: 0.2,
    children: [leaf(`co${number}-tla`, "TLA", 0.4), leaf(`co${number}-at`, "AT", 0.6)],
}));
const leaves = [...outcomes.flatMap((outcome) => outcome.children), leaf("exam", "Exam", 0.4)];
const rule = {
    id: 1,
    ruleName: "Speed check",
    tags: [],
    schools: [],
    criteria: [...outcomes, leaves.at(-1)],
    effectiveMultipliers: Object.fromEntries(
        leaves.map(({ id, weight }) => [id, id === "exam" ? weight : weight * 0.2]),
    ),
};
const tasks = Array.from({ length: TASKS }, (_, index) => {
    const { id, name } = leaves[Math.floor((index * leaves.length) / TASKS)];
    return {
        id: index + 1,
        term: "prelim",
        criterionKey: id,
        sequenceNumber: index + 1,
        title: `${name}.${index + 1}`,
        maxScore: 50,
        updatedAt: "2026-11-01T00:00:00Z",
    };
});
const students = Array.from({ length: STUDENTS }, (_, index) => {
    const prelim = {};
    for (const task of tasks) {
        (prelim[task.criterionKey] ??= []).push({
            id: task.id,
            maxScore: task.maxScore,
            // Every fifth is still to be entered.
            officialScore: (index + task.id) % 5 ? 20 + ((index * 7 + task.id) % 30) : null,
            scoreUpdatedAt: "2026-11-01T00:00:00Z",
        });
    }
    const name = `Student ${String(index + 1).padStart(2, "0")}`;
    return { id: 100 + index, name, grades: { prelim, midterm: {}, finals: {} } };
});
const schoolClass = {
    id: 4,
    subjectCode: "SPD101",
    subjectName: "Speed check",
    programSection: "BSIT-1A",
    semester: 1,
    academicYear: "2026-2027",
    units: 3,
    gradingPeriods: "prelim-midterm-finals",
    schoolLevel: "college",
    courseOutcomes: outcomes.map(({ id, name }) => ({
        criterionKey: id,
        label: name,
        passingMark: 75,
        target: 70,
    })),
    attendance: null,
    officialScoreCount: 0,
    scoredTasks: [],
    status: "verified",
    gradeStatus: "open",
    joinCode: null,
    studentCount: STUDENTS,
    rule,
    tasks,
    updatedAt: "2026-11-01T00:00:00Z",
};
const ANSWERS = {
    "/api/user": {
        id: 1,
        name: "Prof. Speed Check",
        email: "speed@faculty.edu",
        emailConfirmed: true,
        role: "professor",
        status: "active",
        mustChangePassword: false,
        hasPhoto: false,
        isVerified: true,
        canVerify: false,
    },
    "/api/classes": [schoolClass],
    "/api/classes/4": schoolClass,
    "/api/classes/4/students": students,
    "/api/classes/4/former-students": { students: [], deletedAccounts: [] },
    "/api/rules": [rule],
    "/api/semesters/current": { semester: 1, academicYear: "2026-2027" },
};

function median(values) {
    const sorted = values.toSorted((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
}

async function openClass(browser, address) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(10_000);
    page.on("pageerror", (error) => {
        throw error;
    });
    await page.addInitScript(() => {
        localStorage.setItem("compugrade-record-full-screen", "on");
        window.keyTimes = [];
        new PerformanceObserver((list) => {
            for (const { name, duration } of list.getEntries()) {
                if (name === "keydown") window.keyTimes.push(duration);
            }
        }).observe({ type: "event", durationThreshold: 16 });
    });
    await page.route(/\/(api|sanctum)\//, (route) => {
        const { pathname } = new URL(route.request().url());
        return route.fulfill({ json: { data: ANSWERS[pathname] ?? [] } });
    });
    await page.goto(`${address}professor/classes/4?tab=scores&term=prelim`);
    await page.locator('[data-cell="100|task:1"]').waitFor();
    const devTools = await page.context().newCDPSession(page);
    await devTools.send("Emulation.setCPUThrottlingRate", { rate: SLOWDOWN });
    return page;
}

// Presses the keys one by one, and returns how long each took.
async function timeKeys(page, keys) {
    const times = [];
    for (const key of keys) {
        await page.evaluate(() => {
            window.keyTimes = [];
        });
        await page.keyboard.press(key);
        // Until the page has shown it and has nothing left to do, so a slow key's
        // time never lands on the next one.
        const [time = REPORTED_FROM] = await page.evaluate(
            () =>
                new Promise((done) => {
                    requestAnimationFrame(() =>
                        requestAnimationFrame(() => setTimeout(() => done(window.keyTimes), 150)),
                    );
                }),
        );
        times.push(time);
    }
    return times;
}

const outDir = await mkdtemp(path.join(tmpdir(), "class-record-speed-"));
let server;
let browser;
try {
    await build({ root, logLevel: "warn", build: { outDir, emptyOutDir: true } });
    server = await preview({
        root,
        logLevel: "warn",
        build: { outDir },
        preview: { port: 5230 },
    });
    browser = await chromium.launch();
    const page = await openClass(browser, server.resolvedUrls.local[0]);

    const results = {};
    await page.locator('[data-cell="105|task:3"]').click();
    const path40 = Array.from({ length: 40 }, (_, index) =>
        index % 4 === 3 ? "ArrowRight" : "ArrowDown",
    );
    results["Arrow keys"] = await timeKeys(page, path40);

    // Two digits and Enter, down the first column.
    await page.keyboard.press("Control+Home");
    await page.locator('[data-cell="100|task:1"]:focus').waitFor();
    const scores = Array.from({ length: 20 }, () => ["3", "1", "Enter"]).flat();
    const typed = await timeKeys(page, scores);
    results["Typing a digit"] = typed.filter((_, index) => index % 3 !== 2);
    results.Enter = typed.filter((_, index) => index % 3 === 2);

    const cells = await page.locator("[data-cell]").count();
    const nodes = await page.evaluate(() => document.querySelectorAll("*").length);
    console.log(
        `${STUDENTS} students, ${TASKS} tasks, processor slowed ${SLOWDOWN} times: ` +
            `${cells} cells drawn, ${nodes} elements on the page`,
    );
    let isSlow = false;
    for (const [name, times] of Object.entries(results)) {
        const half = median(times);
        const target = TARGETS[name];
        if (half > target) isSlow = true;
        console.log(
            `${name}: half within ${half} ms (target ${target}), slowest ${Math.max(...times)} ms, ` +
                `${times.length} keys`,
        );
    }
    if (isSlow) {
        console.error("Slower than the target.");
        process.exitCode = 1;
    }
} finally {
    await browser?.close();
    await server?.close();
    await rm(outDir, { recursive: true, force: true });
}
