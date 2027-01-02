// @vitest-environment jsdom
// My Goal in Simple view (F29): which subject, what grade, and the answer.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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
import { SimpleGoal } from "./SimpleGoal";
import { SimpleGoalPick } from "./SimpleGoalPick";

setupBrowserTests();
beforeEach(() => setDisplayPreferences({ view: "simple" }));
afterEach(() => clearDisplayPreferences());

const [SEED] = makeApiEnrolments();
const task = (id, title, score, maxScore = 20) => ({
    id,
    title,
    description: null,
    maxScore,
    officialScore: score,
    studentReportedScore: null,
    isCustomTask: false,
});
const QUIZZES = [task(1, "Quiz 1", 16), task(2, "Quiz 2", null), task(3, "Quiz 3", null, 50)];

function makeSubject({
    id = 7,
    name = "Ethics",
    prelim = { Q: QUIZZES },
    midterm = {},
    plan = { prelim: { desiredFinalGrade: 85, sandboxDesiredFinalGrade: 95 } },
    gradingPeriods = "whole-course",
    exam = false,
    settings = null,
    ...classFields
} = {}) {
    return {
        ...SEED,
        id,
        class: {
            ...SEED.class,
            subjectName: name,
            isProfessorsClass: true,
            gradingPeriods,
            ...classFields,
        },
        rule: {
            id: 1,
            ruleName: "Simple rule",
            criteria: [
                { id: "Q", name: "Quiz", weight: exam ? 0.6 : 1, children: [] },
                ...(exam ? [{ id: "E", name: "Exam", weight: 0.4, children: [] }] : []),
            ],
            effectiveMultipliers: exam ? { Q: 0.6, E: 0.4 } : { Q: 1 },
            settings,
        },
        targetGradeSandbox: { terms: plan },
        grades: { prelim, midterm, finals: {} },
    };
}

async function renderAt(url, { enrolments = [makeSubject()], routes = {} } = {}) {
    const stored = structuredClone(enrolments);
    const server = fakeApi({
        ...studentRoutes({ enrolments: stored }),
        "GET /enrolments/:id": ({ params }) => {
            const found = stored.find((item) => item.id === Number(params.id));
            return found ? { data: found } : { status: 404, data: { message: "Not Found" } };
        },
        "PATCH /enrolments/:id/terms/:term": ({ params, body }) => {
            const found = stored.find((item) => item.id === Number(params.id));
            Object.assign((found.targetGradeSandbox.terms[params.term] ??= {}), body);
            return { data: body };
        },
        ...routes,
    });
    render(
        <MemoryRouter initialEntries={[url]}>
            <Routes>
                <Route
                    path="/student/goal"
                    element={
                        <RequireStudent>
                            <SimpleGoalPick />
                        </RequireStudent>
                    }
                />
                <Route
                    path="/student/subject/:subjectId/sandbox"
                    element={
                        <RequireStudent>
                            <SimpleGoal />
                        </RequireStudent>
                    }
                />
            </Routes>
        </MemoryRouter>,
    );
    await screen.findByRole("heading", { level: 1 });
    return server;
}

const GOAL = "/student/subject/7/sandbox?term=prelim";
const main = () => within(screen.getByRole("main"));
const title = () => screen.getByRole("heading", { level: 1 }).textContent;
const patches = (server) => server.calls.filter((call) => call.method === "PATCH");
const settle = () => act(async () => {});
async function choose(goal) {
    fireEvent.click(await screen.findByRole("button", { name: new RegExp(`^${goal}\\b`) }));
    await settle();
}
async function typeGoal(value) {
    fireEvent.change(screen.getByRole("textbox", { name: "Another number" }), {
        target: { value },
    });
    fireEvent.click(screen.getByRole("button", { name: "See my answer" }));
    await settle();
}

describe("which subject", () => {
    it("lists the subjects that can still be planned, each opening its goal", async () => {
        await renderAt("/student/goal", {
            enrolments: [
                makeSubject(),
                makeSubject({ id: 8, name: "Science" }),
                withGradeStatus(makeSubject({ id: 9, name: "History" }), "under_review"),
                { ...makeSubject({ id: 10, name: "Music" }), canEdit: false },
            ],
        });
        expect(title()).toBe("Which subject?");
        const links = await main().findAllByRole("link", { name: /Ethics|Science|History|Music/ });
        expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
            ["Ethics", "/student/subject/7/sandbox"],
            ["Science", "/student/subject/8/sandbox"],
        ]);
    });

    it("says so when no subject can be planned", async () => {
        await renderAt("/student/goal", {
            enrolments: [withGradeStatus(makeSubject(), "finalized")],
        });
        expect(await screen.findByText("No subject to plan right now")).toBeTruthy();
    });

    it("asks for a first subject when there are none", async () => {
        await renderAt("/student/goal", { enrolments: [] });
        const add = await screen.findByRole("link", { name: "Add a subject" });
        expect(add.getAttribute("href")).toBe("/student/subject?add=subject");
    });

    it("says when the subjects can't be loaded", async () => {
        await renderAt("/student/goal", { routes: { "GET /enrolments": () => NETWORK_ERROR } });
        expect(await main().findByRole("button", { name: "Try again" })).toBeTruthy();
    });
});

describe("what grade", () => {
    it("offers the rule's passing grade, 80, 85 and 90, with my goal marked", async () => {
        await renderAt(GOAL, { enrolments: [makeSubject({ settings: { passingGrade: 60 } })] });
        expect(title()).toBe("What grade do you want?");
        const choices = within(screen.getByRole("group", { name: "What grade do you want?" }));
        expect(choices.getAllByRole("button").map((button) => button.textContent.trim())).toEqual([
            "60",
            "80",
            "85 My goal now",
            "90",
        ]);
        expect(choices.getByRole("button", { pressed: true }).textContent).toContain("85");
        expect(screen.getByRole("textbox", { name: "Another number" }).value).toBe("");
        const back = main().getByRole("link", { name: "Back" });
        expect(back.getAttribute("href")).toBe("/student/goal");
    });

    it("has a goal outside the choices in Another number", async () => {
        await renderAt(GOAL, {
            enrolments: [makeSubject({ plan: { prelim: { desiredFinalGrade: 88 } } })],
        });
        expect(screen.queryByRole("button", { pressed: true })).toBeNull();
        expect(screen.getByRole("textbox", { name: "Another number" }).value).toBe("88");
    });

    it("saves only my goal, and shows the answer at the heading", async () => {
        const server = await renderAt(GOAL);
        await choose(90);
        expect(patches(server).map(({ url, body }) => [url, body])).toEqual([
            ["/enrolments/7/terms/prelim", { desiredFinalGrade: 90 }],
        ]);
        expect(screen.getByText("Ethics · My goal 90%")).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));

        fireEvent.click(screen.getByRole("button", { name: "Try another goal" }));
        expect(title()).toBe("What grade do you want?");
        expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));
        expect(screen.getByRole("button", { pressed: true }).textContent).toContain("90");
    });

    it.each(["", " ", "101", "-1", "abc"])("refuses %j as a goal", async (value) => {
        const server = await renderAt(GOAL);
        await typeGoal(value);
        const box = screen.getByRole("textbox", { name: "Another number" });
        expect(screen.getByRole("alert").textContent).toBe("Enter a target grade from 0 to 100.");
        expect(box.getAttribute("aria-invalid")).toBe("true");
        expect(document.activeElement).toBe(box);
        expect(patches(server)).toHaveLength(0);
    });

    it("takes another number", async () => {
        const server = await renderAt(GOAL);
        await typeGoal("82.5");
        expect(patches(server)[0].body).toEqual({ desiredFinalGrade: 82.5 });
        expect(screen.getByText("Ethics · My goal 82.5%")).toBeTruthy();
    });

    it("has the class's terms, and names the term in the answer", async () => {
        const server = await renderAt("/student/subject/7/sandbox", {
            enrolments: [
                makeSubject({
                    gradingPeriods: null,
                    midterm: { Q: [task(9, "Quiz 9", 15), task(10, "Quiz 10", null)] },
                }),
            ],
        });
        // It opens on the last term with a score.
        expect(screen.getByRole("button", { name: "Midterm" }).getAttribute("aria-pressed")).toBe(
            "true",
        );
        fireEvent.click(screen.getByRole("button", { name: "Prelim" }));
        await choose(90);
        expect(patches(server)[0].url).toBe("/enrolments/7/terms/prelim");
        expect(screen.getByText("Ethics · Prelim · My goal 90%")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Midterm" })).toBeNull();
    });
});

describe("the answer", () => {
    it("says what is needed, on each task too", async () => {
        await renderAt(GOAL);
        // (80 + 2R) / 3 = 85 needs 87.5.
        await choose(85);
        expect(title()).toBe("You need 88 or more out of 100 on your next 2 tasks.");
        expect(screen.getByText("You can do this!")).toBeTruthy();
        expect(screen.getByText("Quiz 2: 18 out of 20.")).toBeTruthy();
        expect(screen.getByText("Quiz 3: 44 out of 50.")).toBeTruthy();
    });

    it("says when a goal is big", async () => {
        await renderAt(GOAL);
        await choose(90);
        expect(title()).toBe("You need 95 or more out of 100 on your next 2 tasks.");
        expect(screen.getByText("That's a big goal. You can try a smaller one too.")).toBeTruthy();
    });

    it("speaks of one task, and of a perfect score", async () => {
        await renderAt(GOAL, {
            enrolments: [
                makeSubject({ prelim: { Q: [task(1, "Quiz 1", 16), task(2, "Quiz 2")] } }),
            ],
        });
        await choose(90);
        expect(title()).toBe("You need 100 out of 100 on your next task.");
    });

    it("counts a task the teacher hasn't added yet, and says so", async () => {
        await renderAt(GOAL, {
            enrolments: [makeSubject({ exam: true, prelim: { Q: [task(2, "Quiz 2", null)] } })],
        });
        await choose(85);
        expect(title()).toBe("You need 85 or more out of 100 on your next 2 tasks.");
        expect(screen.getByText("This counts 1 Exam your teacher hasn't added yet.")).toBeTruthy();
    });

    it("says it's the student's to add in their own subject", async () => {
        await renderAt(GOAL, {
            enrolments: [makeSubject({ exam: true, isProfessorsClass: false })],
        });
        await choose(85);
        expect(screen.getByText("This counts 1 Exam you haven't added yet.")).toBeTruthy();
    });

    it("says a goal is reached", async () => {
        await renderAt(GOAL);
        await typeGoal("20");
        expect(title()).toBe("You already reached your goal!");
    });

    it("says a goal is too far, with the most the term can get", async () => {
        await renderAt(GOAL, {
            enrolments: [
                makeSubject({ prelim: { Q: [task(1, "Quiz 1", 13), task(2, "Quiz 2")] } }),
            ],
        });
        await choose(90);
        expect(title()).toBe("This goal is too far for this term.");
        expect(screen.getByText("The highest you can get is 82.")).toBeTruthy();
    });

    it("says when no tasks are left", async () => {
        await renderAt(GOAL, {
            enrolments: [makeSubject({ prelim: { Q: [task(1, "Quiz 1", 84, 100)] } })],
        });
        await choose(90);
        expect(title()).toBe("All your tasks have scores.");
        expect(screen.getByText("Your grade is 84.")).toBeTruthy();
    });
});

describe("saving", () => {
    it("keeps the answer when the goal wasn't saved, and tries again", async () => {
        let isDown = true;
        const server = await renderAt(GOAL, {
            routes: {
                "PATCH /enrolments/:id/terms/:term": ({ body }) =>
                    isDown ? NETWORK_ERROR : { data: body },
            },
        });
        await choose(85);
        expect(screen.getByRole("alert").textContent).toContain("Your goal wasn't saved.");
        expect(main().getByRole("status").textContent).toBe("");
        expect(title()).toBe("You need 88 or more out of 100 on your next 2 tasks.");

        isDown = false;
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        await settle();
        expect(patches(server)).toHaveLength(2);
        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("saves the last goal chosen while the one before is on its way", async () => {
        const answers = [];
        const server = await renderAt(GOAL, {
            routes: {
                "PATCH /enrolments/:id/terms/:term": ({ body }) =>
                    new Promise((resolve) => answers.push(() => resolve({ data: body }))),
            },
        });
        await choose(85);
        fireEvent.click(screen.getByRole("button", { name: "Try another goal" }));
        await choose(90);
        expect(patches(server)).toHaveLength(1);
        expect(main().getByRole("status").textContent).toBe("Saving your goal…");
        await act(async () => answers[0]());
        await waitFor(() => expect(patches(server)).toHaveLength(2));
        await act(async () => answers[1]());
        expect(patches(server)[1].body).toEqual({ desiredFinalGrade: 90 });
        expect(main().getByRole("status").textContent).toBe("Your goal is saved.");
        expect(screen.getByText("Ethics · My goal 90%")).toBeTruthy();
    });

    const twoTerms = () =>
        makeSubject({
            gradingPeriods: null,
            midterm: { Q: [task(9, "Quiz 9", 15), task(10, "Quiz 10", null)] },
        });
    // Prelim's goal is on its way when Midterm's is chosen. The two can be the
    // same number.
    async function chooseInBothTerms(goal) {
        const answers = [];
        const server = await renderAt(GOAL, {
            enrolments: [twoTerms()],
            routes: {
                "PATCH /enrolments/:id/terms/:term": ({ body }) =>
                    new Promise((resolve) =>
                        answers.push((answer = { data: body }) => resolve(answer)),
                    ),
            },
        });
        await choose(85);
        fireEvent.click(screen.getByRole("button", { name: "Try another goal" }));
        fireEvent.click(screen.getByRole("button", { name: "Midterm" }));
        await choose(goal);
        return { server, answers };
    }

    it.each([85, 90])("saves the goals of two terms, each in its own (%i)", async (goal) => {
        const { server, answers } = await chooseInBothTerms(goal);
        const status = () => main().getByRole("status").textContent;
        expect(status()).toBe("Saving your goal…");
        await act(async () => answers[0]());
        expect(status()).toBe("Saving your goal…");
        await waitFor(() => expect(patches(server)).toHaveLength(2));
        await act(async () => answers[1]());
        expect(status()).toBe("Your goal is saved.");
        expect(patches(server).map(({ url, body }) => [url, body.desiredFinalGrade])).toEqual([
            ["/enrolments/7/terms/prelim", 85],
            ["/enrolments/7/terms/midterm", goal],
        ]);
    });

    it("doesn't show another term's error, and still has it in that term", async () => {
        const { answers } = await chooseInBothTerms(90);
        await act(async () => answers[0](NETWORK_ERROR));
        await waitFor(() => expect(answers).toHaveLength(2));
        await act(async () => answers[1]());
        expect(screen.queryByRole("alert")).toBeNull();
        expect(main().getByRole("status").textContent).toBe("Your goal is saved.");

        fireEvent.click(screen.getByRole("button", { name: "Try another goal" }));
        expect(screen.getByRole("button", { pressed: true, name: /goal/ }).textContent).toContain(
            "90",
        );
        fireEvent.click(screen.getByRole("button", { name: "Prelim" }));
        expect(screen.getByRole("alert").textContent).toContain("Your goal wasn't saved.");
    });

    it("stays in its term when another one gets a score", async () => {
        let hasMidterm = false;
        await renderAt("/student/subject/7/sandbox", {
            enrolments: [{ ...twoTerms(), grades: { prelim: { Q: QUIZZES } } }],
            routes: {
                "GET /enrolments/:id": () => ({
                    data: hasMidterm
                        ? twoTerms()
                        : { ...twoTerms(), grades: { prelim: { Q: QUIZZES } } },
                }),
            },
        });
        expect(screen.getByRole("button", { name: "Prelim", pressed: true })).toBeTruthy();
        hasMidterm = true;
        await choose(90);
        await settle();
        expect(screen.getByText("Ethics · Prelim · My goal 90%")).toBeTruthy();
    });

    it("shows the subject closed when it closes meanwhile", async () => {
        let isClosed = false;
        await renderAt(GOAL, {
            routes: {
                "GET /enrolments/:id": () => ({
                    data: isClosed ? withGradeStatus(makeSubject(), "finalized") : makeSubject(),
                }),
                "PATCH /enrolments/:id/terms/:term": () => {
                    isClosed = true;
                    return { status: 403, data: { message: "Closed." } };
                },
            },
        });
        await choose(85);
        expect(await screen.findByText("You can't plan a goal here now")).toBeTruthy();
    });
});

describe("a subject that can't be planned", () => {
    it("says why, with a link back", async () => {
        await renderAt(GOAL, { enrolments: [withGradeStatus(makeSubject(), "under_review")] });
        expect(title()).toBe("You can't plan a goal here now");
        expect(screen.getByText("Your teacher has released its final grades.")).toBeTruthy();
        const back = main().getByRole("link", { name: "Back to Ethics" });
        expect(back.getAttribute("href")).toBe("/student/subject/7?term=prelim");
    });

    it("asks for a rule when it has none", async () => {
        await renderAt(GOAL, { enrolments: [{ ...makeSubject(), rule: null }] });
        expect(screen.getByText("This subject needs a grading rule")).toBeTruthy();
    });

    it("says when it isn't the student's, or can't be loaded", async () => {
        await renderAt("/student/subject/99/sandbox");
        expect(title()).toBe("This subject isn't available");
    });
});

// A class that releases one term at a time (F27): Prelim is final, at 80%.
describe("a goal with a term released", () => {
    const released = (statuses = { prelim: "finalized" }, extra = {}) =>
        withTermGrades(makeSubject({ gradingPeriods: null, ...extra }), statuses);
    const tabs = () =>
        within(screen.getByRole("group", { name: "Term" }))
            .getAllByRole("button")
            .map((tab) => tab.textContent);

    it("opens on the first open term", async () => {
        await renderAt("/student/subject/7/sandbox", { enrolments: [released()] });
        expect(title()).toBe("What grade do you want?");
        expect(tabs()).toEqual(["Prelim Finalized", "Midterm", "Finals"]);
        expect(screen.getByRole("button", { name: "Midterm" }).getAttribute("aria-pressed")).toBe(
            "true",
        );
    });

    it("says the released term can't be planned, with its grade and an open one", async () => {
        await renderAt(GOAL, { enrolments: [released()] });
        expect(title()).toBe("You can't plan a goal for Prelim now");
        expect(screen.getByText("Your teacher's Prelim grade is 80%.")).toBeTruthy();
        expect(tabs()).toEqual(["Prelim Finalized", "Midterm", "Finals"]);
        expect(screen.queryByRole("group", { name: "What grade do you want?" })).toBeNull();

        const plan = main().getByRole("link", { name: "Plan Midterm" });
        expect(plan.getAttribute("href")).toBe("/student/subject/7/sandbox?term=midterm");
        fireEvent.click(plan);
        expect(title()).toBe("What grade do you want?");
        expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));

        const tab = screen.getByRole("button", { name: /^Prelim/ });
        tab.focus();
        fireEvent.click(tab);
        expect(title()).toBe("You can't plan a goal for Prelim now");
        expect(document.activeElement).toBe(tab);
    });

    it("says a released term without a grade has none", async () => {
        await renderAt(GOAL, {
            enrolments: [released({ prelim: "under_review" }, { prelim: {} })],
        });
        expect(screen.getByText("Your teacher has no Prelim grade.")).toBeTruthy();
    });

    it("lists a subject while one of its terms is open", async () => {
        await renderAt("/student/goal", { enrolments: [released()] });
        expect(await main().findByRole("link", { name: "Ethics" })).toBeTruthy();
    });

    it("shows the term closed when it closes on the answer, and keeps the others open", async () => {
        let isClosed = false;
        const open = () => makeSubject({ gradingPeriods: null });
        await renderAt(GOAL, {
            routes: {
                "GET /enrolments/:id": () => ({ data: isClosed ? released() : open() }),
                "PATCH /enrolments/:id/terms/:term": () => {
                    isClosed = true;
                    return { status: 403, data: { message: "Closed." } };
                },
            },
        });
        await choose(85);
        expect(await screen.findByText("Your teacher's Prelim grade is 80%.")).toBeTruthy();
        expect(title()).toBe("You can't plan a goal for Prelim now");
        expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));

        fireEvent.click(screen.getByRole("button", { name: "Midterm" }));
        expect(title()).toBe("What grade do you want?");
    });

    it("still sends a goal waiting for another term", async () => {
        let isClosed = false;
        let refuse;
        const sent = new Promise((resolve) => (refuse = resolve));
        const server = await renderAt(GOAL, {
            routes: {
                "GET /enrolments/:id": () => ({
                    data: isClosed ? released() : makeSubject({ gradingPeriods: null }),
                }),
                "PATCH /enrolments/:id/terms/:term": async ({ params, body }) => {
                    if (params.term !== "prelim") return { data: body };
                    await sent;
                    isClosed = true;
                    return { status: 403, data: { message: "Closed." } };
                },
            },
        });
        await choose(85);
        fireEvent.click(screen.getByRole("button", { name: "Try another goal" }));
        fireEvent.click(screen.getByRole("button", { name: "Midterm" }));
        await choose(90);
        await act(async () => refuse());
        await waitFor(() =>
            expect(patches(server).map((call) => call.url)).toEqual([
                "/enrolments/7/terms/prelim",
                "/enrolments/7/terms/midterm",
            ]),
        );
        expect(screen.getByText("Ethics · Midterm · My goal 90%")).toBeTruthy();
    });
});
