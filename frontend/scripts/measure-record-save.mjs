// How long one save of a whole class record takes on a site (T-JM-223,
// docs/LOAD_PERFORMANCE.md §8). Signs in as a professor, adds 48 tasks with a score for
// each student, and with attendance on 28 dates with a mark for each, in one save, as an
// imported file does. Then deletes what it added. In PowerShell, in frontend/:
//
//   $env:SITE = "https://grade-compute-qa-site.vercel.app"
//   $env:EMAIL = "..."; $env:PASSWORD = "..."
//   node scripts/measure-record-save.mjs
//
// RUNS, TASKS and DATES change how often and how much it saves. CLASS_ID chooses the class; without it, the professor's class of this academic year with
// the most students.
// Only the QA site and a local copy: it never runs against production.

const ALLOWED_HOSTS = ["localhost", "127.0.0.1", "grade-compute-qa-site.vercel.app"];
const RUNS = Number(process.env.RUNS ?? 3);
const TASKS = Number(process.env.TASKS ?? 48);
const DATES = Number(process.env.DATES ?? 28);
const MAX_SCORE = 20;
// Titles and dates nobody would use, so what it added is easy to recognise.
const TITLE = "Speed test";
const FIRST_DATE = Date.UTC(1999, 0, 4);
const TERM = "prelim";

const site = new URL(process.env.SITE ?? "http://localhost:5173");
if (!ALLOWED_HOSTS.includes(site.hostname)) {
    throw new Error(`Nothing was run: ${site.hostname} isn't the QA site or a local copy.`);
}
const { EMAIL, PASSWORD, CLASS_ID } = process.env;
if (!EMAIL || !PASSWORD) throw new Error("Set EMAIL and PASSWORD.");

const cookies = new Map();

// One request, as the app sends it: with the session's cookies and its CSRF token.
async function request(method, path, body) {
    const token = cookies.get("XSRF-TOKEN");
    const response = await fetch(new URL(path, site), {
        method,
        headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            Origin: site.origin,
            Referer: `${site.origin}/`,
            Cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join("; "),
            ...(token && { "X-XSRF-TOKEN": decodeURIComponent(token) }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const cookie of response.headers.getSetCookie()) {
        const [pair] = cookie.split(";");
        cookies.set(pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1));
    }
    const text = await response.text();
    if (!response.ok) {
        throw new Error(`${method} ${path} answered ${response.status}: ${text.slice(0, 300)}`);
    }
    return text ? JSON.parse(text).data : null;
}

async function signIn() {
    await request("GET", "/sanctum/csrf-cookie");
    await request("POST", "/api/login", { email: EMAIL, password: PASSWORD });
}

async function findClass() {
    if (CLASS_ID) return request("GET", `/api/classes/${CLASS_ID}`);
    const { academicYear } = await request("GET", "/api/semesters/current");
    const semesters = await Promise.all(
        ["first", "second", "summer"].map((semester) =>
            request("GET", `/api/classes?semester=${semester}&academicYear=${academicYear}`),
        ),
    );
    const classes = semesters.flat();
    const counted = await Promise.all(
        classes.map(async (item) => ({
            ...item,
            students: (await request("GET", `/api/classes/${item.id}/students`)).length,
        })),
    );
    return counted.sort((a, b) => b.students - a.students)[0];
}

const firstLeaf = (criteria) =>
    criteria[0].children?.length ? firstLeaf(criteria[0].children) : criteria[0].id;

const EMPTY_SAVE = { tasks: [], scores: [], deletedTasks: [] };

function makeSave(students, criterionKey, withAttendance) {
    const numbers = (count) => Array.from({ length: count }, (_, index) => index);
    const tasks = numbers(TASKS).map((index) => ({
        id: null,
        key: `speed-task-${index}`,
        term: TERM,
        criterionKey,
        title: `${TITLE} ${index + 1}`,
        maxScore: MAX_SCORE,
        updatedAt: null,
    }));
    const save = {
        ...EMPTY_SAVE,
        tasks,
        scores: tasks.flatMap((task, index) =>
            students.map(({ id: enrolmentId }, row) => ({
                taskId: task.key,
                enrolmentId,
                officialScore: String((index * 7 + row * 3) % (MAX_SCORE + 1)),
                updatedAt: null,
            })),
        ),
    };
    if (!withAttendance) return save;
    const sessions = numbers(DATES).map((index) => ({
        key: `speed-date-${index}`,
        term: TERM,
        heldOn: new Date(FIRST_DATE + index * 86_400_000).toISOString().slice(0, 10),
    }));
    const statuses = ["present", "late", "absent"];
    return {
        ...save,
        sessions,
        marks: sessions.flatMap((session, index) =>
            students.map(({ id: enrolmentId }, row) => ({
                sessionId: session.key,
                enrolmentId,
                status: statuses[(index + row) % statuses.length],
                was: null,
            })),
        ),
    };
}

// Deletes what this script added, also what an earlier run that failed left behind. It
// knows them by their titles and dates, so nothing else is ever deleted.
async function removeAdded(path) {
    const { tasks, attendance } = await request("GET", path);
    const sessions = attendance ? await request("GET", `${path}/attendance`) : [];
    const lastDate = new Date(FIRST_DATE + DATES * 86_400_000).toISOString().slice(0, 10);
    const addedTasks = tasks.filter(({ title }) => /^Speed test \d+$/.test(title));
    const addedSessions = sessions.filter(({ heldOn }) => heldOn < lastDate);
    if (!addedTasks.length && !addedSessions.length) return;
    await request("PUT", `${path}/record`, {
        ...EMPTY_SAVE,
        deletedTasks: addedTasks.map(({ id, updatedAt }) => ({ id, updatedAt })),
        ...(addedSessions.length && { deletedSessions: addedSessions.map(({ id }) => ({ id })) }),
    });
}

await signIn();
const schoolClass = await findClass();
const path = `/api/classes/${schoolClass.id}`;
const students = await request("GET", `${path}/students`);
const { rule, attendance } = await request("GET", path);
const save = makeSave(students, firstLeaf(rule.criteria), Boolean(attendance));
console.log(
    `${site.hostname}, ${schoolClass.subjectCode}: ${students.length} students, ` +
        `${save.tasks.length} tasks, ${save.scores.length} scores, ` +
        `${save.sessions?.length ?? 0} dates, ${save.marks?.length ?? 0} marks`,
);

await removeAdded(path);
try {
    for (let run = 1; run <= RUNS; run += 1) {
        const start = performance.now();
        const seconds = () => ((performance.now() - start) / 1000).toFixed(1);
        try {
            await request("PUT", `${path}/record`, save);
        } catch (error) {
            throw new Error(`Run ${run} failed after ${seconds()} s. ${error.message}`, {
                cause: error,
            });
        }
        console.log(`Run ${run}: saved in ${seconds()} s`);
        await removeAdded(path);
    }
} finally {
    await removeAdded(path);
    await request("POST", "/api/logout");
}
