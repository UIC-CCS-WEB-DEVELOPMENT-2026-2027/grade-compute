// @vitest-environment jsdom
// A subject in Simple view (F29): the grade with my goal, the student's scores
// and saving them, asking the teacher, More, and the subject once its grades
// are released, final or its semester is over.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RequireStudent } from "@/app/RequireStudent";
import { clearDisplayPreferences, setDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import {
    makeApiEnrolments,
    studentRoutes,
    withGradeStatus,
    withTermGrades,
} from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { SubjectDetail } from "../SubjectDetail";
import { SimpleSubjectDetail } from "./SimpleSubjectDetail";

setupBrowserTests();
beforeEach(() => setDisplayPreferences({ view: "simple" }));
afterEach(() => clearDisplayPreferences());

const [SEED] = makeApiEnrolments();
const task = (id, title, officialScore, studentReportedScore = null, extra = {}) => ({
    id,
    title,
    description: null,
    maxScore: 20,
    officialScore,
    studentReportedScore,
    isCustomTask: false,
    ...extra,
});

// Two criteria: quizzes worth 60% and an exam worth 40%. The goal is 85, which
// 16 out of 20 stays under, so no congratulations cover the page.
function makeSubject({ prelim = {}, midterm = {}, gradingPeriods = null, ...extra } = {}) {
    return {
        ...SEED,
        id: 7,
        class: {
            ...SEED.class,
            subjectName: "Ethics",
            professorName: "Ana Lim",
            isProfessorsClass: true,
            gradingPeriods,
        },
        rule: {
            id: 1,
            ruleName: "Simple rule",
            criteria: [
                { id: "Q", name: "Quizzes", weight: 0.6, children: [] },
                { id: "E", name: "Exam", weight: 0.4, children: [] },
            ],
            effectiveMultipliers: { Q: 0.6, E: 0.4 },
            settings: null,
        },
        targetGradeSandbox: { terms: { prelim: { desiredFinalGrade: 85 } } },
        grades: { prelim, midterm, finals: {} },
        ...extra,
    };
}
const QUIZZES = { Q: [task(1, "Quiz 1", 16), task(2, "Quiz 2", null)] };
const RELEASED = {
    Q: [task(1, "Quiz 1", 15, 18), task(2, "Quiz 2", null, 18), task(3, "Quiz 3", 20)],
};

// Keeps the subject, so a read after a save has what was saved.
function serve(enrolment, routes = {}) {
    let stored = structuredClone(enrolment);
    return fakeApi({
        ...studentRoutes({ enrolments: [stored] }),
        "GET /enrolments/:id": ({ params }) =>
            Number(params.id) === stored.id
                ? { data: stored }
                : { status: 404, data: { message: "Not Found" } },
        "PUT /enrolments/:id/scores/:taskId": ({ params, body }) => {
            stored = structuredClone(stored);
            const saved = Object.values(stored.grades)
                .flatMap((term) => Object.values(term).flat())
                .find((item) => String(item.id) === params.taskId);
            saved.studentReportedScore = Number(body.studentReportedScore);
            return { data: saved };
        },
        "POST /enrolments/:id/tasks": ({ body }) => ({
            status: 201,
            data: { data: task(90, body.title, null, null, { isCustomTask: true }) },
        }),
        "GET /enrolments/:id/score-changes": () => ({ data: [] }),
        "GET /enrolments/:id/attendance": () => ({ data: { settings: null, sessions: [] } }),
        ...routes,
    });
}

async function renderPage(enrolment, { url = "", routes, page = <SimpleSubjectDetail /> } = {}) {
    const server = serve(enrolment, routes);
    const view = render(
        <MemoryRouter initialEntries={[`/student/subject/7${url}`]}>
            <Routes>
                <Route
                    path="/student/subject/:subjectId"
                    element={<RequireStudent>{page}</RequireStudent>}
                />
                <Route path="/elsewhere" element={<p>Elsewhere</p>} />
            </Routes>
            <Link to="/elsewhere">Leave</Link>
        </MemoryRouter>,
    );
    await screen.findByRole("heading", { level: 1 });
    return { server, ...view };
}

// The card's own tests are HiddenTasksCard.test.jsx.
describe("tasks in a term the class doesn't show (T-JM-147)", () => {
    it.each([
        ["Simple view", undefined],
        ["Standard", <SubjectDetail />],
    ])("asks where they go in %s, and counts them once they're moved", async (_, page) => {
        const essay = task(5, "Essay", null, 10, { isCustomTask: true });
        const subject = makeSubject({
            prelim: QUIZZES,
            midterm: { Q: [essay] },
            gradingPeriods: "whole-course",
        });
        const placed = { ...subject, grades: { ...subject.grades, midterm: {} } };
        placed.grades.prelim = { Q: [...QUIZZES.Q, essay] };
        const { server } = await renderPage(subject, {
            page,
            routes: { "POST /enrolments/:id/hidden-tasks": () => ({ data: placed }) },
        });

        fireEvent.click(await screen.findByRole("radio", { name: /^Move it to Whole course/ }));
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        expect(await screen.findByText("Saved.")).toBeTruthy();
        expect(server.callsTo("POST", "/enrolments/7/hidden-tasks")).toHaveLength(1);
        expect(screen.getAllByText(/Essay/).length).toBeGreaterThan(0);
    });
});

const puts = (server) => server.calls.filter((call) => call.method === "PUT");
const row = (name) => screen.getByRole("heading", { level: 4, name }).closest("li");
const box = (name) => within(row(name)).getByRole("textbox");
const saveButton = (name) => within(row(name)).getByRole("button", { name: /Save my score/ });
const openMore = () => fireEvent.click(screen.getByRole("button", { name: "More" }));
const settle = () => act(async () => {});
// A real press leaves the box first, as here.
async function press(button, input) {
    fireEvent.blur(input);
    fireEvent.click(button);
    await settle();
}

describe("the grade", () => {
    it("shows the teacher's grade with my goal, and mine as a small line", async () => {
        await renderPage(
            makeSubject({ prelim: { Q: [task(1, "Quiz 1", 14), task(2, "Quiz 2", null, 18)] } }),
        );
        expect(screen.getByRole("heading", { level: 1, name: "Ethics" })).toBeTruthy();
        expect(screen.getByRole("img", { name: "Teacher's grade: 70.0 percent" })).toBeTruthy();
        expect(screen.getByText("My goal: 85%")).toBeTruthy();
        expect(screen.getByText("Needs help")).toBeTruthy();
        expect(screen.getByText("Grade with my scores: 80%")).toBeTruthy();
        const goal = screen.getByRole("link", { name: "Plan my goal" });
        expect(goal.getAttribute("href")).toBe("/student/subject/7/sandbox?term=prelim");
    });

    it("gives the ring to my scores without a teacher's grade", async () => {
        await renderPage(makeSubject({ prelim: { Q: [task(2, "Quiz 2", null, 18)] } }));
        expect(
            screen.getByRole("img", { name: "Grade with my scores: 90.0 percent" }),
        ).toBeTruthy();
        expect(screen.getByText("Doing well")).toBeTruthy();
        expect(screen.queryByText(/^Teacher's grade/)).toBeNull();
    });

    it("leaves my line out when both are the same", async () => {
        await renderPage(makeSubject({ prelim: { Q: [task(1, "Quiz 1", 16)] } }));
        expect(screen.queryByText(/^Grade with my scores/)).toBeNull();
    });

    it("says the school's own word for it", async () => {
        const enrolment = makeSubject({ prelim: { Q: [task(1, "Quiz 1", 16)] } });
        enrolment.rule.settings = {
            descriptors: [
                { min: 0, label: "Emerging" },
                { min: 75, label: "Connecting" },
            ],
        };
        await renderPage(enrolment);
        expect(screen.getByText("Your school calls this Connecting.")).toBeTruthy();
    });

    it("has no weight, share, chart or draft", async () => {
        const { container } = await renderPage(makeSubject({ prelim: QUIZZES }));
        const page = container.querySelector("main") ?? container;
        expect(page.textContent).not.toMatch(/60%|40%|of term grade|draft|Grade History|official/i);
        expect(page.textContent).not.toMatch(/professor/i);
    });

    it.each([
        ["entering", {}],
        ["under_review", { releasedAt: "2026-11-01T00:00:00Z" }],
        ["finalized", { finalizedAt: "2026-11-05T00:00:00Z" }],
    ])("has the same teacher's grade as Standard, %s", async (status, dates) => {
        const enrolment = withGradeStatus(
            makeSubject({ prelim: RELEASED, gradingPeriods: "whole-course" }),
            status,
            dates,
        );
        const { unmount } = await renderPage(enrolment);
        expect(
            screen.getByRole("img", { name: /^(Teacher's|Final) grade: 87.5 percent/ }),
        ).toBeTruthy();
        unmount();
        clearDisplayPreferences();
        await renderPage(enrolment, { page: <SubjectDetail /> });
        expect(
            document.body.textContent +
                (screen.queryByLabelText(/^Official grade/)?.getAttribute("aria-label") ?? ""),
        ).toMatch(/87\.5/);
    });
});

describe("the term", () => {
    it("opens on the last one with a score, and stays there as scores change", async () => {
        await renderPage(
            makeSubject({ prelim: QUIZZES, midterm: { Q: [task(5, "Quiz 5", null, 12)] } }),
        );
        expect(screen.getByRole("heading", { level: 4, name: "Quiz 5" })).toBeTruthy();
        fireEvent.change(box("Quiz 5"), { target: { value: "" } });
        await press(saveButton("Quiz 5"), box("Quiz 5"));
        expect(screen.getByRole("heading", { level: 4, name: "Quiz 5" })).toBeTruthy();
    });

    it("follows the address, and changes with the term buttons", async () => {
        await renderPage(
            makeSubject({ prelim: QUIZZES, midterm: { Q: [task(5, "Quiz 5", 12)] } }),
            { url: "?term=prelim" },
        );
        expect(screen.getByRole("heading", { level: 4, name: "Quiz 1" })).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Midterm" }));
        expect(await screen.findByRole("heading", { level: 4, name: "Quiz 5" })).toBeTruthy();
    });

    it("shows a one-period class's only term, whatever the address says", async () => {
        await renderPage(makeSubject({ prelim: QUIZZES, gradingPeriods: "whole-course" }), {
            url: "?term=finals",
        });
        expect(screen.getByRole("heading", { level: 4, name: "Quiz 1" })).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Whole course" })).toBeNull();
    });
});

describe("a class with Term 1 to Term 3", () => {
    it("shows the goal of the term", async () => {
        await renderPage(
            makeSubject({
                gradingPeriods: "three-terms",
                prelim: { Q: [task(1, "Quiz 1", 14)] },
                targetGradeSandbox: { terms: { prelim: { desiredFinalGrade: 77 } } },
            }),
        );
        expect(screen.getByText("My goal: 77%")).toBeTruthy();
    });
});

describe("my scores", () => {
    it("locks a teacher's score and has no box for it", async () => {
        await renderPage(makeSubject({ prelim: QUIZZES }));
        expect(within(row("Quiz 1")).getByText("From your teacher")).toBeTruthy();
        expect(within(row("Quiz 1")).getByText("16 / 20")).toBeTruthy();
        expect(within(row("Quiz 1")).queryByRole("textbox")).toBeNull();
        expect(screen.getByRole("heading", { level: 3, name: "Quizzes" })).toBeTruthy();
        expect(screen.queryByRole("heading", { level: 3, name: "Exam" })).toBeNull();
    });

    it("saves once with the button, and says so", async () => {
        const { server } = await renderPage(makeSubject({ prelim: QUIZZES }));
        fireEvent.change(box("Quiz 2"), { target: { value: "16" } });
        await press(saveButton("Quiz 2"), box("Quiz 2"));
        expect(await screen.findByText("Score saved!")).toBeTruthy();
        expect(puts(server)).toHaveLength(1);
        expect(puts(server)[0].body).toEqual({ studentReportedScore: "16" });
    });

    it("saves once when the browser doesn't leave the box by itself", async () => {
        const { server } = await renderPage(makeSubject({ prelim: QUIZZES }));
        box("Quiz 2").focus();
        fireEvent.change(box("Quiz 2"), { target: { value: "16" } });
        fireEvent.click(saveButton("Quiz 2"));
        expect(await screen.findByText("Score saved!")).toBeTruthy();
        expect(puts(server)).toHaveLength(1);
    });

    it("saves once when the student opens a link instead", async () => {
        const { server } = await renderPage(makeSubject({ prelim: QUIZZES }));
        fireEvent.change(box("Quiz 2"), { target: { value: "16" } });
        await press(screen.getByRole("link", { name: "Leave" }), box("Quiz 2"));
        expect(await screen.findByText("Elsewhere")).toBeTruthy();
        expect(puts(server)).toHaveLength(1);
    });

    it("sends nothing when nothing was typed, and goes to the box", async () => {
        const { server } = await renderPage(makeSubject({ prelim: QUIZZES }));
        fireEvent.click(saveButton("Quiz 2"));
        await settle();
        expect(puts(server)).toHaveLength(0);
        expect(screen.queryByText("Score saved!")).toBeNull();
        expect(document.activeElement).toBe(box("Quiz 2"));
    });

    it("says so when the teacher lowered the maximum below my score (T-JM-165)", async () => {
        const subject = makeSubject({ prelim: { Q: [task(1, "Quiz 1", null, 25)] } });
        const { server } = await renderPage(subject);
        const note = "Your score is above the new maximum of 20. Check it.";
        expect(within(row("Quiz 1")).getByText(note)).toBeTruthy();
        const input = box("Quiz 1");
        expect(input.value).toBe("25");
        // The score as it is can't be saved, so the button leads to the box.
        await press(saveButton("Quiz 1"), input);
        expect(document.activeElement).toBe(input);
        expect(puts(server)).toHaveLength(0);

        fireEvent.change(input, { target: { value: "18" } });
        await press(saveButton("Quiz 1"), input);
        expect(screen.queryByText(note)).toBeNull();
        expect(puts(server)).toHaveLength(1);
    });

    it("refuses a score over the task's as it is typed", async () => {
        const { server } = await renderPage(makeSubject({ prelim: QUIZZES }));
        fireEvent.change(box("Quiz 2"), { target: { value: "25" } });
        const alert = within(row("Quiz 2")).getByRole("alert");
        expect(alert.textContent).toBe("Enter a score between 0 and 20.");
        expect(box("Quiz 2").value).toBe("25");
        expect(box("Quiz 2").getAttribute("aria-describedby")).toContain(alert.id);
        expect(puts(server)).toHaveLength(0);
    });

    it("doesn't save the 2 of a refused 25", async () => {
        const { server } = await renderPage(makeSubject({ prelim: QUIZZES }));
        fireEvent.change(box("Quiz 2"), { target: { value: "2" } });
        fireEvent.change(box("Quiz 2"), { target: { value: "25" } });
        await press(saveButton("Quiz 2"), box("Quiz 2"));

        expect(puts(server)).toHaveLength(0);
        expect(within(row("Quiz 2")).getByRole("alert").textContent).toBe(
            "Enter a score between 0 and 20.",
        );
        expect(screen.queryByText("Score saved!")).toBeNull();
    });

    it("goes back to the old score when the API refuses it", async () => {
        const enrolment = makeSubject({ prelim: { Q: [task(2, "Quiz 2", null, 10)] } });
        await renderPage(enrolment, {
            routes: {
                "PUT /enrolments/:id/scores/:taskId": () => ({
                    status: 422,
                    data: { message: "No", errors: { studentReportedScore: ["Not this one."] } },
                }),
            },
        });
        fireEvent.change(box("Quiz 2"), { target: { value: "16" } });
        await press(saveButton("Quiz 2"), box("Quiz 2"));
        expect(await within(row("Quiz 2")).findByText("Not this one.")).toBeTruthy();
        expect(box("Quiz 2").value).toBe("10");
        expect(screen.queryByText("Score saved!")).toBeNull();
    });

    it("keeps the typed score without a connection, and saves it on Try again", async () => {
        let online = false;
        const { server } = await renderPage(makeSubject({ prelim: QUIZZES }), {
            routes: {
                "PUT /enrolments/:id/scores/:taskId": () =>
                    online ? { data: task(2, "Quiz 2", null, 16) } : NETWORK_ERROR,
            },
        });
        fireEvent.change(box("Quiz 2"), { target: { value: "16" } });
        await press(saveButton("Quiz 2"), box("Quiz 2"));
        const again = () => within(row("Quiz 2")).findByRole("button", { name: "Try again" });
        await again();
        expect(box("Quiz 2").value).toBe("16");
        // Save my score doesn't pretend either: it tries again too.
        fireEvent.click(saveButton("Quiz 2"));
        await settle();
        expect(puts(server)).toHaveLength(2);
        expect(screen.queryByText("Score saved!")).toBeNull();
        online = true;
        fireEvent.click(await again());
        expect(await screen.findByText("Score saved!")).toBeTruthy();
        expect(within(row("Quiz 2")).queryByRole("alert")).toBeNull();
    });

    // Quiz 2's score can't reach the API; the others' can. The page reads the
    // subject again after each saved one.
    function serveQuiz2Offline(subject) {
        let online = false;
        const stored = structuredClone(subject);
        const tasks = Object.values(stored.grades).flatMap((term) => Object.values(term).flat());
        return {
            goOnline: () => (online = true),
            routes: {
                "GET /enrolments/:id": () => ({ data: structuredClone(stored) }),
                "PUT /enrolments/:id/scores/:taskId": ({ params, body }) => {
                    if (params.taskId === "2" && !online) return NETWORK_ERROR;
                    const saved = tasks.find((item) => String(item.id) === params.taskId);
                    saved.studentReportedScore = Number(body.studentReportedScore);
                    return { data: { ...saved } };
                },
            },
        };
    }
    const typeAndSave = async (name, value) => {
        fireEvent.change(box(name), { target: { value } });
        await press(saveButton(name), box(name));
    };

    it("keeps a score that wasn't saved while another is typed and saved", async () => {
        const subject = makeSubject({
            prelim: { Q: [task(2, "Quiz 2", null), task(3, "Quiz 3", null)] },
        });
        const { goOnline, routes } = serveQuiz2Offline(subject);
        const { server } = await renderPage(subject, { routes });
        await typeAndSave("Quiz 2", "16");
        await typeAndSave("Quiz 3", "14");
        expect(within(row("Quiz 3")).getByText("Score saved!")).toBeTruthy();
        await settle();

        expect(within(row("Quiz 2")).getByRole("alert")).toBeTruthy();
        expect(box("Quiz 2").value).toBe("16");
        // Its button sends it again, and doesn't say it's saved.
        await press(saveButton("Quiz 2"), box("Quiz 2"));
        expect(puts(server).map((call) => call.params.taskId)).toEqual(["2", "3", "2"]);
        expect(within(row("Quiz 2")).queryByText("Score saved!")).toBeNull();

        goOnline();
        fireEvent.click(within(row("Quiz 2")).getByRole("button", { name: "Try again" }));
        expect(await within(row("Quiz 2")).findByText("Score saved!")).toBeTruthy();
        expect(puts(server).at(-1).body).toEqual({ studentReportedScore: "16" });
        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("keeps a score that wasn't saved while another term is open", async () => {
        const subject = makeSubject({
            prelim: { Q: [task(2, "Quiz 2", null)] },
            midterm: { Q: [task(9, "Quiz 9", null)] },
        });
        const { goOnline, routes } = serveQuiz2Offline(subject);
        const { server } = await renderPage(subject, { url: "?term=prelim", routes });
        await typeAndSave("Quiz 2", "16");
        fireEvent.click(screen.getByRole("button", { name: "Midterm" }));
        expect(screen.queryByRole("alert")).toBeNull();
        await typeAndSave("Quiz 9", "12");
        await settle();

        fireEvent.click(screen.getByRole("button", { name: "Prelim" }));
        expect(box("Quiz 2").value).toBe("16");
        goOnline();
        fireEvent.click(within(row("Quiz 2")).getByRole("button", { name: "Try again" }));
        expect(await within(row("Quiz 2")).findByText("Score saved!")).toBeTruthy();
        expect(puts(server).at(-1).body).toEqual({ studentReportedScore: "16" });
    });

    it("says so after the student comes back when a save fails in another term", async () => {
        let fail;
        await renderPage(
            makeSubject({
                prelim: { Q: [task(2, "Quiz 2", null)] },
                midterm: { Q: [task(9, "Quiz 9", null)] },
            }),
            {
                url: "?term=prelim",
                routes: {
                    "PUT /enrolments/:id/scores/:taskId": () =>
                        new Promise((resolve) => (fail = () => resolve(NETWORK_ERROR))),
                },
            },
        );
        await typeAndSave("Quiz 2", "16");
        fireEvent.click(screen.getByRole("button", { name: "Midterm" }));
        await act(async () => fail());
        fireEvent.click(screen.getByRole("button", { name: "Prelim" }));
        expect(within(row("Quiz 2")).getByRole("button", { name: "Try again" })).toBeTruthy();
        expect(box("Quiz 2").value).toBe("16");
    });

    it("waits for a score still on its way when the student comes back", async () => {
        let finish;
        await renderPage(
            makeSubject({
                prelim: { Q: [task(2, "Quiz 2", null)] },
                midterm: { Q: [task(9, "Quiz 9", null)] },
            }),
            {
                url: "?term=prelim",
                routes: {
                    "PUT /enrolments/:id/scores/:taskId": () =>
                        new Promise((resolve) => (finish = resolve)),
                },
            },
        );
        await typeAndSave("Quiz 2", "16");
        fireEvent.click(screen.getByRole("button", { name: "Midterm" }));
        fireEvent.click(screen.getByRole("button", { name: "Prelim" }));
        await press(saveButton("Quiz 2"), box("Quiz 2"));
        expect(screen.queryByText("Score saved!")).toBeNull();
        await act(async () => finish({ data: task(2, "Quiz 2", null, 16) }));
        expect(await screen.findByText("Score saved!")).toBeTruthy();
    });

    it("goes back to the last saved score when a retried one is refused", async () => {
        const answers = [
            NETWORK_ERROR,
            { status: 422, data: { errors: { studentReportedScore: ["Not this one."] } } },
        ];
        await renderPage(makeSubject({ prelim: { Q: [task(2, "Quiz 2", null, 10)] } }), {
            routes: { "PUT /enrolments/:id/scores/:taskId": () => answers.shift() },
        });
        await typeAndSave("Quiz 2", "16");
        fireEvent.click(within(row("Quiz 2")).getByRole("button", { name: "Try again" }));
        expect(await within(row("Quiz 2")).findByText("Not this one.")).toBeTruthy();
        expect(box("Quiz 2").value).toBe("10");
        expect(within(row("Quiz 2")).queryByRole("button", { name: "Try again" })).toBeNull();
    });

    it("ignores an older save's answer once a newer score is on its way", async () => {
        const answers = [];
        let score = null;
        const subject = () => makeSubject({ prelim: { Q: [task(2, "Quiz 2", null, score)] } });
        await renderPage(subject(), {
            routes: {
                "GET /enrolments/:id": () => ({ data: subject() }),
                "PUT /enrolments/:id/scores/:taskId": () =>
                    new Promise((resolve) => answers.push(resolve)),
            },
        });
        await typeAndSave("Quiz 2", "16");
        await typeAndSave("Quiz 2", "15");
        await act(async () => answers[0](NETWORK_ERROR));
        expect(screen.queryByRole("alert")).toBeNull();
        expect(screen.queryByText("Score saved!")).toBeNull();
        expect(box("Quiz 2").value).toBe("15");
        score = 15;
        await act(async () => answers[1]({ data: task(2, "Quiz 2", null, 15) }));
        expect(screen.getByText("Score saved!")).toBeTruthy();
        expect(box("Quiz 2").value).toBe("15");
    });

    it("stays inside the request limit for ten scores in a row", async () => {
        const Q = Array.from({ length: 10 }, (_, index) =>
            task(index + 1, `Quiz ${index + 1}`, null),
        );
        const { server } = await renderPage(makeSubject({ prelim: { Q } }));
        for (const { title } of Q) {
            fireEvent.change(box(title), { target: { value: "16" } });
            await press(saveButton(title), box(title));
        }
        await waitFor(() => expect(puts(server)).toHaveLength(10));
        expect(server.calls.length).toBeLessThan(40);
        expect(screen.getAllByRole("textbox").every((input) => input.value === "16")).toBe(true);
    });
});

describe("asking the teacher", () => {
    const QUESTION = {
        id: 5,
        taskId: 1,
        enrolmentId: 7,
        details: "Item 4 is right.",
        includedScore: null,
        status: "seen",
        reply: null,
        repliedAt: null,
        createdAt: "2026-11-10T02:00:00.000000Z",
        files: [],
    };

    it("is on the teacher's tasks only", async () => {
        const own = task(3, "My quiz", null, 10, { isCustomTask: true });
        await renderPage(makeSubject({ prelim: { Q: [...QUIZZES.Q, own] } }));
        expect(within(row("Quiz 1")).getByRole("button", { name: /^Ask my teacher/ })).toBeTruthy();
        expect(within(row("Quiz 2")).getByRole("button", { name: /^Ask my teacher/ })).toBeTruthy();
        expect(within(row("My quiz")).queryByRole("button", { name: /^Ask/ })).toBeNull();
        expect(within(row("My quiz")).getByText("My own task")).toBeTruthy();

        fireEvent.click(within(row("Quiz 1")).getByRole("button", { name: /^Ask my teacher/ }));
        const dialog = await screen.findByRole("dialog", { name: "Ask about Quiz 1" });
        expect(dialog.textContent).toMatch(/Your teacher gets your question/);
        expect(dialog.textContent).not.toMatch(/professor/i);
    });

    it("isn't in a subject of the student's own", async () => {
        const enrolment = makeSubject({ prelim: QUIZZES });
        enrolment.class.isProfessorsClass = false;
        await renderPage(enrolment);
        expect(screen.queryByRole("button", { name: /^Ask/ })).toBeNull();
    });

    it("says where the question is", async () => {
        await renderPage(makeSubject({ prelim: QUIZZES }), {
            routes: { "GET /enrolments/:id/questions": () => ({ data: [QUESTION] }) },
        });
        expect(await within(row("Quiz 1")).findByText("Seen by your teacher")).toBeTruthy();
        expect(within(row("Quiz 1")).queryByRole("button", { name: /^Ask/ })).toBeNull();
        fireEvent.click(within(row("Quiz 1")).getByRole("button", { name: /^See my question/ }));
        const dialog = await screen.findByRole("dialog");
        expect(dialog.textContent).toMatch(/Only you and your teacher see this/);
    });
});

describe("once the grades are released", () => {
    // One grading period: the term is the course, so no term is named.
    const ONE = { gradingPeriods: "whole-course" };
    const review = (extra) =>
        withGradeStatus(makeSubject({ ...ONE, prelim: RELEASED }), "under_review", {
            releasedAt: "2026-11-01T00:00:00Z",
            ...extra,
        });

    it("asks the student to check, task by task", async () => {
        await renderPage(review({ reviewUntil: "2026-11-20" }));
        const check = screen.getByRole("region", { name: "Your final grade is ready to check" });
        expect(within(check).getByText("Check before Nov 20, 2026")).toBeTruthy();
        expect(within(check).getByText("Your teacher has 15. You wrote 18.")).toBeTruthy();
        expect(within(check).getByText("Your teacher has no score. You wrote 18.")).toBeTruthy();
        expect(within(check).queryByText(/Quiz 3/)).toBeNull();
        expect(screen.queryByRole("link", { name: "Plan my goal" })).toBeNull();
        expect(screen.queryByText(/^My goal/)).toBeNull();
        expect(screen.queryByText(/^Grade with my scores/)).toBeNull();
        expect(screen.queryByRole("region", { name: /so far/ })).toBeNull();
        expect(screen.queryByText(/Prelim/)).toBeNull();
    });

    it("says there is nothing to check", async () => {
        const same = withGradeStatus(
            makeSubject({ ...ONE, prelim: { Q: [task(1, "Quiz 1", 15, 15)] } }),
            "under_review",
            { releasedAt: "2026-11-01T00:00:00Z" },
        );
        await renderPage(same);
        expect(
            screen.getByText(
                "Nothing to check! None of your scores are different from your teacher's.",
            ),
        ).toBeTruthy();
    });

    it("says there is nothing to compare without a score of the student's own", async () => {
        const none = withGradeStatus(
            makeSubject({ ...ONE, prelim: { Q: [task(1, "Quiz 1", 15, null)] } }),
            "under_review",
            { releasedAt: "2026-11-01T00:00:00Z" },
        );
        await renderPage(none);
        expect(
            screen.getByText(
                "You didn't add any scores of your own, so there is nothing to compare.",
            ),
        ).toBeTruthy();
        expect(screen.queryByText(/Nothing to check/)).toBeNull();
    });

    it("says when and why the teacher reopened them", async () => {
        await renderPage(
            review({ reopened: { at: "2026-11-09T02:00:00Z", reason: "One quiz was missing." } }),
        );
        expect(
            screen.getByText(/^Your teacher opened these grades again on Nov 9, 2026/),
        ).toBeTruthy();
        expect(screen.getByText("One quiz was missing.")).toBeTruthy();
    });

    it("keeps where the points come from under More", async () => {
        await renderPage(review());
        expect(screen.queryByText("Where the points come from")).toBeNull();
        openMore();
        expect(await screen.findByText("Where the points come from")).toBeTruthy();
        expect(screen.getByText("Teacher's final grade")).toBeTruthy();
    });

    it("has nothing to type in once final", async () => {
        await renderPage(withGradeStatus(makeSubject({ ...ONE, prelim: RELEASED }), "finalized"));
        const final = screen.getByRole("region", { name: "Final grade" });
        expect(final.querySelector("h2 svg")).toBeTruthy();
        expect(screen.queryByRole("textbox")).toBeNull();
        expect(screen.queryByRole("link", { name: "Plan my goal" })).toBeNull();
        expect(screen.queryByRole("button", { name: /^Ask/ })).toBeNull();
        expect(screen.getByText(/The grades of this subject are finalized/)).toBeTruthy();
        openMore();
        expect(await screen.findByText("No score changes")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Add my own task" })).toBeNull();
    });

    it("says why a past semester is closed", async () => {
        await renderPage(makeSubject({ ...ONE, prelim: QUIZZES, canEdit: false }));
        expect(screen.getByText(/^This semester has ended/)).toBeTruthy();
        expect(screen.queryByRole("textbox")).toBeNull();
    });
});

// A class that releases one term at a time (F27): Prelim 87.5% (final), Midterm
// 70% (under review) and Finals still open.
describe("a class that releases term by term", () => {
    const MIDTERM = {
        Q: [task(4, "Quiz 4", 14, 18), task(5, "Practice", null, 12, { isCustomTask: true })],
    };
    const FINALS = { Q: [task(6, "Quiz 6", null, 16)] };
    function released(statuses = { prelim: "finalized", midterm: "under_review" }, term = {}) {
        const enrolment = withTermGrades(
            makeSubject({ prelim: RELEASED, midterm: MIDTERM, finals: FINALS }),
            statuses,
        );
        Object.assign(enrolment.class.termGrades.midterm, term);
        enrolment.grades.finals = FINALS;
        return enrolment;
    }
    const follows = (first, second) =>
        Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
    const tabs = () => screen.getByRole("group", { name: "Term" });
    const scores = () => screen.getByRole("region", { name: "My scores" });
    const course = (name = "Final grade so far") => screen.queryByRole("region", { name });

    it("says each term's status on its button", async () => {
        await renderPage(released(), { url: "?term=midterm" });
        expect(
            within(tabs())
                .getAllByRole("button")
                .map((tab) => tab.textContent),
        ).toEqual(["Prelim Finalized", "Midterm Under review", "Finals"]);
    });

    it("asks to check the term under review, under the term buttons", async () => {
        await renderPage(
            released(undefined, {
                reviewUntil: "2026-11-20",
                reopened: { at: "2026-11-09T02:00:00Z", reason: "One quiz was missing." },
            }),
            { url: "?term=midterm" },
        );
        const check = screen.getByRole("region", { name: "Your Midterm grade is ready to check" });
        expect(
            within(check).getByRole("img", { name: /^Midterm grade: 70.0 percent/ }),
        ).toBeTruthy();
        expect(within(check).getByText("Check before Nov 20, 2026")).toBeTruthy();
        expect(
            within(check).getByText(/^Your teacher opened these grades again on Nov 9, 2026/),
        ).toBeTruthy();
        expect(within(check).getByRole("heading", { level: 3, name: "Quiz 4" })).toBeTruthy();
        expect(screen.getByText("This doesn't change your Midterm grade.")).toBeTruthy();
        expect(follows(tabs(), check)).toBe(true);
        expect(follows(check, course())).toBe(true);
        expect(follows(course(), scores())).toBe(true);
        expect(screen.queryByRole("link", { name: "Plan my goal" })).toBeNull();
        openMore();
        expect(await screen.findByText("Teacher's Midterm grade")).toBeTruthy();
    });

    it("shows the course grade so far from the teacher's scores", async () => {
        await renderPage(released(), { url: "?term=midterm" });
        const card = course();
        expect(within(card).getByText("78.8%")).toBeTruthy();
        expect(within(card).getByText("Doing well")).toBeTruthy();
        expect(within(card).getByText("From your teacher's scores.")).toBeTruthy();
        expect(within(card).getByText("It's final once every term is.")).toBeTruthy();
        expect(within(card).queryByRole("listitem")).toBeNull();
        expect(within(card).queryByText(/count as 0/)).toBeNull();
    });

    it("says when a task with no score counts as 0 (T-JM-218)", async () => {
        const enrolment = released();
        enrolment.rule.settings = { ...enrolment.rule.settings, emptyTasks: "zero" };
        await renderPage(enrolment, { url: "?term=midterm" });
        expect(within(course()).getByText("Tasks with no score count as 0.")).toBeTruthy();
    });

    it("locks a finalized term, and only that term", async () => {
        await renderPage(released(), { url: "?term=prelim" });
        const final = screen.getByRole("region", { name: "Prelim grade" });
        expect(final.querySelector("h2 svg")).toBeTruthy();
        expect(
            within(final).getByRole("img", { name: /^Prelim grade: 87.5 percent/ }),
        ).toBeTruthy();
        expect(screen.getByText("Prelim is finalized, so it can't be changed.")).toBeTruthy();
        expect(screen.queryByRole("textbox")).toBeNull();
        expect(screen.queryByRole("button", { name: /^Ask/ })).toBeNull();
        openMore();
        expect(screen.queryByRole("button", { name: "Add my own task" })).toBeNull();
    });

    it("keeps an open term as before, with the course grade under it", async () => {
        await renderPage(released(), { url: "?term=finals" });
        const grade = screen.getByRole("region", { name: "My grade" });
        expect(screen.getByRole("link", { name: "Plan my goal" })).toBeTruthy();
        expect(box("Quiz 6")).toBeTruthy();
        expect(follows(grade, course())).toBe(true);
        expect(follows(course(), scores())).toBe(true);
    });

    it("says the final grade once every term is finalized", async () => {
        const all = { prelim: "finalized", midterm: "finalized", finals: "finalized" };
        await renderPage(released(all), { url: "?term=prelim" });
        const card = course("Final grade");
        expect(card.querySelector("h2 svg")).toBeTruthy();
        expect(within(card).getByText("From your teacher's scores.")).toBeTruthy();
        expect(screen.queryByText("It's final once every term is.")).toBeNull();
    });

    // As a browser may have kept it from before the terms had their own status.
    it("says Under review on every term of an answer without termGrades", async () => {
        const enrolment = withGradeStatus(makeSubject({ prelim: RELEASED }), "under_review");
        await renderPage(enrolment, { url: "?term=midterm" });
        expect(
            within(tabs())
                .getAllByRole("button")
                .map((tab) => tab.textContent),
        ).toEqual(["Prelim Under review", "Midterm Under review", "Finals Under review"]);
        expect(
            screen.getByRole("region", { name: "Your Midterm grade is ready to check" }),
        ).toBeTruthy();
    });

    it("has no course grade before a term is released", async () => {
        await renderPage(released({}), { url: "?term=midterm" });
        expect(course()).toBeNull();
        expect(course("Final grade")).toBeNull();
    });
});

describe("More", () => {
    it("reads attendance and changed scores only while it is open", async () => {
        const { server } = await renderPage(makeSubject({ prelim: QUIZZES }), {
            routes: {
                "GET /enrolments/:id/attendance": () => ({
                    data: {
                        settings: {
                            absentWeight: 1,
                            lateWeight: 0.5,
                            consultAfter: 3,
                            dropAfter: 5,
                        },
                        sessions: [],
                    },
                }),
            },
        });
        const reads = () => server.calls.filter(({ url }) => /attendance|score-changes/.test(url));
        fireEvent.change(box("Quiz 2"), { target: { value: "16" } });
        await press(saveButton("Quiz 2"), box("Quiz 2"));
        await screen.findByText("Score saved!");
        expect(reads()).toHaveLength(0);
        openMore();
        expect(await screen.findByRole("heading", { name: "Attendance" })).toBeTruthy();
        expect(screen.getByRole("heading", { name: "Changed scores" })).toBeTruthy();
        expect(reads()).toHaveLength(2);
        expect(document.body.textContent).not.toMatch(/professor/i);
    });

    it("has no attendance when the class doesn't take it", async () => {
        await renderPage(makeSubject({ prelim: QUIZZES }));
        openMore();
        expect(await screen.findByText("No score changes")).toBeTruthy();
        await waitFor(() =>
            expect(screen.queryByRole("heading", { name: "Attendance" })).toBeNull(),
        );
    });

    it("adds a task of the student's own", async () => {
        const { server } = await renderPage(makeSubject({ prelim: QUIZZES }));
        openMore();
        fireEvent.click(await screen.findByRole("button", { name: "Add my own task" }));
        fireEvent.change(screen.getByLabelText("What is it called?"), {
            target: { value: "Reading" },
        });
        fireEvent.change(screen.getByLabelText("What is the highest score?"), {
            target: { value: "20" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Save" }));
        expect(await screen.findByRole("heading", { level: 4, name: "Reading" })).toBeTruthy();
        expect(server.callsTo("POST", "/enrolments/7/tasks")[0].body).toEqual({
            term: "prelim",
            criterionKey: "Q",
            title: "Reading",
            maxScore: 20,
        });
    });

    it("adds it with its score, which stays to save again if only the score fails (F8)", async () => {
        let fail = true;
        const reading = (score) => task(90, "Reading", null, score, { isCustomTask: true });
        let stored = makeSubject({ prelim: QUIZZES });
        const keep = (added) => {
            stored = makeSubject({ prelim: { Q: [...QUIZZES.Q, added] } });
            return { data: added };
        };
        const { server } = await renderPage(stored, {
            routes: {
                "GET /enrolments/:id": () => ({ data: stored }),
                "POST /enrolments/:id/tasks": () => ({ status: 201, data: keep(reading(null)) }),
                "PUT /enrolments/:id/scores/:taskId": () =>
                    fail ? NETWORK_ERROR : keep(reading(15)),
            },
        });
        openMore();
        fireEvent.click(await screen.findByRole("button", { name: "Add my own task" }));
        const fill = (label, value) =>
            fireEvent.change(screen.getByLabelText(label), { target: { value } });
        fill("What is it called?", "Reading");
        fill("What is the highest score?", "20");
        fill("What is your score? (optional)", "15");
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        await screen.findByRole("heading", { level: 4, name: "Reading" });
        expect(await within(row("Reading")).findByText(/can't be reached/)).toBeTruthy();
        expect(box("Reading").value).toBe("15");

        fail = false;
        await press(
            within(row("Reading")).getByRole("button", { name: /Try again/ }),
            box("Reading"),
        );
        expect(puts(server).at(-1).body).toEqual({ studentReportedScore: "15" });
        expect(server.callsTo("POST", "/enrolments/7/tasks")).toHaveLength(1);
        expect(within(row("Reading")).queryByText(/can't be reached/)).toBeNull();
    });
});

describe("a subject with nothing in it", () => {
    it("doesn't wait for a teacher in a subject of the student's own", async () => {
        const enrolment = makeSubject();
        enrolment.class.isProfessorsClass = false;
        await renderPage(enrolment);
        expect(
            screen.getByRole("img", { name: "Grade with my scores: no grade yet" }),
        ).toBeTruthy();
    });

    it("offers the student's own task at once", async () => {
        await renderPage(makeSubject());
        expect(screen.getByText("No scores here yet")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Add my own task" }));
        await waitFor(() =>
            expect(document.activeElement).toBe(screen.getByLabelText("What is it called?")),
        );
    });

    it("leads to Grade Rules when its rule was deleted", async () => {
        await renderPage(makeSubject({ rule: null, prelim: QUIZZES }));
        expect(screen.getByRole("link", { name: "Choose a rule" }).getAttribute("href")).toBe(
            "/student/rules",
        );
    });

    it("says when it isn't there", async () => {
        await renderPage({ ...makeSubject(), id: 8 });
        expect(screen.getByRole("heading", { name: "This subject isn't available" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back to My Subjects" })).toBeTruthy();
    });
});

it("celebrates reaching my goal in Simple view's words", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    await renderPage(
        makeSubject({ prelim: { Q: [task(1, "Quiz 1", 16), task(2, "Quiz 2", null)] } }),
    );
    fireEvent.change(box("Quiz 2"), { target: { value: "20" } });
    await press(saveButton("Quiz 2"), box("Quiz 2"));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toMatch(/MY GOAL REACHED/);
    expect(dialog.textContent).toMatch(/Your grade with your scores reached your goal!/);
});
