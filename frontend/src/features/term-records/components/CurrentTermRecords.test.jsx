// @vitest-environment jsdom
// Current Term Records through the API: the three task states, score entry
// (whole numbers, as the API takes them), saving a score with PUT
// .../scores/{taskId}, custom tasks with POST .../tasks, and its empty states.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useEffect, useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import { makeApiEnrolments, makeTermsEnrolment, withGradeStatus } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { FIXED_NOW_ISO } from "@/test/fixedDate.js";
import { CurrentTermRecords } from "./CurrentTermRecords";

setupBrowserTests();

const TLA_1 = "Private score for TLA 1 - Lab Exercise 1";
const AT_2 = "Private score for AT 2 - Pop Quiz";

// The page's copy of the enrolment, as Subject Detail holds it. The tests
// read it through `page.enrolment`.
const page = {};
function Harness({ initial, term }) {
    const [enrolment, setEnrolment] = useState(initial);
    useEffect(() => {
        page.enrolment = enrolment;
    }, [enrolment]);
    return (
        <MemoryRouter>
            <CurrentTermRecords
                enrolment={enrolment}
                onEnrolmentChange={setEnrolment}
                termKey={term.toLowerCase()}
                term={term}
                termLabel={term}
            />
        </MemoryRouter>
    );
}

// The API answers a score with the task, as EnrolmentResource::task does.
function answerScore({ params, body }) {
    const task = Object.values(page.enrolment.grades.prelim)
        .flat()
        .find((item) => String(item.id) === params.taskId);
    const text = body.studentReportedScore;
    return {
        data: {
            ...task,
            studentReportedScore: text === "" ? null : Number(text),
            studentScoredAt: text === "" ? null : FIXED_NOW_ISO,
        },
    };
}

function renderRecords({ enrolment = makeApiEnrolments()[0], term = "Prelim", routes } = {}) {
    const server = fakeApi(routes ?? { "PUT /enrolments/:id/scores/:taskId": answerScore });
    render(<Harness initial={enrolment} term={term} />);
    return server;
}

function type(input, text) {
    fireEvent.change(input, { target: { value: text } });
}

async function commit(input, text) {
    type(input, text);
    await act(async () => {
        fireEvent.blur(input);
    });
}

function task(criterionId, taskId) {
    return page.enrolment.grades.prelim[criterionId].find((item) => item.id === taskId);
}

describe("the three task states on screen", () => {
    it("locks official scores and offers an input for everything else", () => {
        renderRecords();
        expect(screen.getByText("18 / 20")).toBeTruthy();
        expect(screen.queryByLabelText("Private score for AT 1 - Chapter 4 Quiz")).toBeNull();
        expect(screen.getByLabelText(AT_2).value).toBe("45");
        expect(screen.getByLabelText(TLA_1).value).toBe("");
        expect(screen.getByLabelText("Private score for Prelim Exam").value).toBe("");
    });

    it('treats an official score of "" as locked (docs/AUDIT.md B10)', () => {
        const [enrolment] = makeApiEnrolments();
        enrolment.grades.prelim.TLA[0].officialScore = "";
        renderRecords({ enrolment });
        expect(screen.queryByLabelText(TLA_1)).toBeNull();
        expect(screen.getAllByText("Locked · Official")).toHaveLength(2);
    });
});

describe("entering a self-reported score", () => {
    it("saves on blur through the API, as text", async () => {
        const server = renderRecords();
        const input = screen.getByLabelText(TLA_1);

        type(input, "55");
        expect(input.value).toBe("55");
        expect(server.callsTo("PUT", "/enrolments/101/scores/TLA-1")).toHaveLength(0);

        await commit(input, "55");
        await vi.waitFor(() =>
            expect(task("TLA", "TLA-1")).toMatchObject({
                studentReportedScore: 55,
                studentScoredAt: FIXED_NOW_ISO,
            }),
        );
        expect(server.callsTo("PUT", "/enrolments/101/scores/TLA-1")[0].body).toEqual({
            studentReportedScore: "55",
        });
        expect(input.value).toBe("55");
    });

    it("saves when Enter is pressed and throws the draft away on Escape", async () => {
        const server = renderRecords();
        const input = screen.getByLabelText(TLA_1);

        input.focus();
        type(input, "60");
        fireEvent.keyDown(input, { key: "Escape" });
        expect(input.value).toBe("");
        expect(server.callsTo("PUT", "/enrolments/101/scores/TLA-1")).toHaveLength(0);

        input.focus();
        type(input, "61");
        await act(async () => {
            fireEvent.keyDown(input, { key: "Enter" });
        });
        await vi.waitFor(() =>
            expect(server.callsTo("PUT", "/enrolments/101/scores/TLA-1")[0]?.body).toEqual({
                studentReportedScore: "61",
            }),
        );
    });

    it('clearing a score sends "" and clears it', async () => {
        const server = renderRecords();
        await commit(screen.getByLabelText(AT_2), "");
        await vi.waitFor(() =>
            expect(task("AT", "AT-2")).toMatchObject({
                studentReportedScore: null,
                studentScoredAt: null,
            }),
        );
        expect(server.callsTo("PUT", "/enrolments/101/scores/AT-2")[0].body).toEqual({
            studentReportedScore: "",
        });
    });

    it("accepts whole numbers from 0 to the max score", () => {
        renderRecords();
        const input = screen.getByLabelText(TLA_1);
        for (const text of ["0", "5", "99", "100", "007"]) {
            type(input, text);
            expect(input.value).toBe(text);
            expect(screen.queryByRole("alert")).toBeNull();
        }
    });

    it("keeps what was typed and explains why when the text is not a valid score", () => {
        renderRecords();
        const input = screen.getByLabelText(TLA_1);
        type(input, "50");

        for (const text of ["101", "50.5", "5.", "-1", "abc", "1e1", "5 ", "0100", "1,5"]) {
            type(input, text);
            expect(input.value).toBe(text);
            expect(input.getAttribute("aria-invalid")).toBe("true");
            expect(screen.getByRole("alert").textContent).toBe("Enter a score between 0 and 100.");
            // The box points to its message, so it's read out again on return (AX15).
            expect(input.getAttribute("aria-describedby")).toBe(screen.getByRole("alert").id);
        }

        // The next valid keystroke clears the message.
        type(input, "51");
        expect(screen.queryByRole("alert")).toBeNull();
        expect(input.getAttribute("aria-invalid")).toBe("false");
        expect(input.hasAttribute("aria-describedby")).toBe(false);
    });

    it("saves nothing when the last keystroke was refused, not even what was typed before it", async () => {
        const server = renderRecords();
        const input = screen.getByLabelText(AT_2);
        // 75 out of 50: the 7 is taken, the 75 refused.
        type(input, "7");
        type(input, "75");
        await act(async () => fireEvent.blur(input));

        expect(server.callsTo("PUT", "/enrolments/101/scores/AT-2")).toHaveLength(0);
        expect(input.value).toBe("45");
        expect(screen.getByRole("alert").textContent).toBe("Enter a score between 0 and 50.");

        // Corrected before leaving, it's saved.
        type(input, "7");
        type(input, "75");
        await commit(input, "35");
        await vi.waitFor(() =>
            expect(server.callsTo("PUT", "/enrolments/101/scores/AT-2")[0]?.body).toEqual({
                studentReportedScore: "35",
            }),
        );
    });

    it("uses the task’s own max score and digit count", () => {
        renderRecords();
        const input = screen.getByLabelText(AT_2);
        type(input, "51");
        expect(screen.getByRole("alert").textContent).toBe("Enter a score between 0 and 50.");
        type(input, "050");
        expect(screen.getByRole("alert").textContent).toBe("Enter a score between 0 and 50.");
        type(input, "50");
        expect(screen.queryByRole("alert")).toBeNull();
        expect(input.value).toBe("50");
    });

    it("keeps a score above a lowered maximum in its box and says so until it's changed (T-JM-165)", async () => {
        const [enrolment] = makeApiEnrolments();
        const at2 = enrolment.grades.prelim.AT.find(({ id }) => id === "AT-2");
        Object.assign(at2, { studentReportedScore: 45, maxScore: 40 });
        renderRecords({ enrolment });
        const note = "Your score is above the new maximum of 40. Check it.";
        const input = screen.getByLabelText(AT_2);
        expect(input.value).toBe("45");
        expect(input.getAttribute("aria-invalid")).toBe("true");
        expect(input.getAttribute("aria-describedby")).toBe(screen.getByText(note).id);

        await commit(input, "38");
        expect(screen.queryByText(note)).toBeNull();
        expect(input.getAttribute("aria-invalid")).toBe("false");
    });

    it("says such a score isn't counted once the subject can't be changed", () => {
        const [enrolment] = makeApiEnrolments();
        const at2 = enrolment.grades.prelim.AT.find(({ id }) => id === "AT-2");
        Object.assign(at2, { studentReportedScore: 45, maxScore: 40 });
        renderRecords({ enrolment: { ...enrolment, canEdit: false } });
        expect(screen.getByText("45 / 40").parentElement.textContent).toContain("Not counted");
    });

    it("goes back to the saved score with the API's reason when it says no", async () => {
        renderRecords({
            routes: {
                "PUT /enrolments/:id/scores/:taskId": () => ({
                    status: 422,
                    data: {
                        message: "This task has an official score.",
                        errors: { studentReportedScore: ["This task has an official score."] },
                    },
                }),
            },
        });
        const input = screen.getByLabelText(TLA_1);
        await commit(input, "70");

        expect(await screen.findByText("This task has an official score.")).toBeTruthy();
        expect(input.value).toBe("");
        expect(task("TLA", "TLA-1").studentReportedScore).toBeNull();
    });

    it("keeps what was typed and offers Try again when the API can't be reached", async () => {
        let reachable = false;
        const server = renderRecords({
            routes: {
                "PUT /enrolments/:id/scores/:taskId": (request) =>
                    reachable ? answerScore(request) : NETWORK_ERROR,
            },
        });
        const input = screen.getByLabelText(TLA_1);
        await commit(input, "70");

        expect(
            await screen.findByText(
                "CompUGrade can't be reached. Check your connection and try again.",
            ),
        ).toBeTruthy();
        expect(input.value).toBe("70");

        reachable = true;
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        });
        await vi.waitFor(() => expect(task("TLA", "TLA-1").studentReportedScore).toBe(70));
        expect(server.callsTo("PUT", "/enrolments/101/scores/TLA-1")).toHaveLength(2);
        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("keeps each score that wasn't saved, with its own Try again", async () => {
        let reachable = false;
        const server = renderRecords({
            routes: {
                "PUT /enrolments/:id/scores/:taskId": (request) =>
                    reachable ? answerScore(request) : NETWORK_ERROR,
            },
        });
        await commit(screen.getByLabelText(TLA_1), "70");
        await commit(screen.getByLabelText(AT_2), "44");

        const alerts = await screen.findAllByRole("alert");
        expect(alerts.map((alert) => alert.textContent)).toEqual([
            "AT 2 - Pop Quiz: CompUGrade can't be reached. Check your connection and try again.",
            "TLA 1 - Lab Exercise 1: CompUGrade can't be reached. Check your connection and try again.",
        ]);
        const describedBy = screen.getByLabelText(TLA_1).getAttribute("aria-describedby");
        expect(describedBy).toBe(alerts[1].id);

        reachable = true;
        await act(async () => {
            fireEvent.click(screen.getAllByRole("button", { name: "Try again" })[1]);
        });
        await vi.waitFor(() =>
            expect(server.callsTo("PUT", "/enrolments/101/scores/TLA-1")).toHaveLength(2),
        );
        expect(server.callsTo("PUT", "/enrolments/101/scores/AT-2")).toHaveLength(1);
        expect(screen.getByRole("alert").textContent).toBe(
            "CompUGrade can't be reached. Check your connection and try again.",
        );
    });
});

describe("adding a custom task", () => {
    // POST .../tasks answers 201 with the task, as CustomTaskController does.
    const created = (body) => ({
        status: 201,
        data: {
            data: {
                id: 900,
                type: body.criterionKey,
                sequenceNumber: null,
                title: body.title,
                description: null,
                maxScore: body.maxScore,
                isCustomTask: true,
                officialScore: null,
                officialScoredAt: null,
                studentReportedScore: null,
                studentScoredAt: null,
                createdAt: FIXED_NOW_ISO,
            },
        },
    });

    function openForm(routes = { "POST /enrolments/:id/tasks": ({ body }) => created(body) }) {
        const server = renderRecords({ routes });
        fireEvent.click(screen.getByRole("button", { name: "+ Add Custom Task" }));
        return { server, form: screen.getByLabelText("Sandbox task name").closest("form") };
    }

    it("needs a name", () => {
        const { server, form } = openForm();
        fireEvent.submit(form);
        expect(screen.getByRole("alert").textContent).toBe("Please enter a task name.");
        expect(server.callsTo("POST", "/enrolments/101/tasks")).toHaveLength(0);
    });

    it("needs a whole-number max score above zero, and only lets digits be typed", () => {
        const { server, form } = openForm();
        const maxScore = screen.getByLabelText("Maximum score");
        type(screen.getByLabelText("Sandbox task name"), "Recitation");

        fireEvent.submit(form);
        expect(screen.getByRole("alert").textContent).toBe(
            "Please enter a whole-number maximum score greater than zero.",
        );

        type(maxScore, "2.5");
        expect(maxScore.value).toBe("");
        type(maxScore, "0");
        expect(maxScore.value).toBe("0");
        fireEvent.submit(form);
        expect(screen.getByRole("alert").textContent).toBe(
            "Please enter a whole-number maximum score greater than zero.",
        );
        expect(server.callsTo("POST", "/enrolments/101/tasks")).toHaveLength(0);
    });

    it("adds the task to the first criterion by default and closes the form", async () => {
        const { server, form } = openForm();
        type(screen.getByLabelText("Sandbox task name"), "  Recitation  ");
        type(screen.getByLabelText("Maximum score"), "25");
        await act(async () => {
            fireEvent.submit(form);
        });

        expect(await screen.findByLabelText("Private score for AT - Recitation")).toBeTruthy();
        expect(server.callsTo("POST", "/enrolments/101/tasks")[0].body).toEqual({
            term: "prelim",
            criterionKey: "AT",
            title: "Recitation",
            maxScore: 25,
        });
        expect(page.enrolment.grades.prelim.AT[2]).toMatchObject({ id: 900, title: "Recitation" });
        expect(screen.queryByLabelText("Sandbox task name")).toBeNull();
    });

    it("adds the task to the chosen criterion", async () => {
        const { form } = openForm();
        fireEvent.change(screen.getByLabelText("Sandbox task category"), {
            target: { value: "Exam" },
        });
        type(screen.getByLabelText("Sandbox task name"), "Exam bonus");
        type(screen.getByLabelText("Maximum score"), "10");
        await act(async () => {
            fireEvent.submit(form);
        });

        expect(await screen.findByLabelText("Private score for Exam bonus")).toBeTruthy();
        expect(page.enrolment.grades.prelim.Exam[1]).toMatchObject({
            type: "Exam",
            title: "Exam bonus",
            maxScore: 10,
        });
    });

    it("keeps the form and its text when the API can't be reached", async () => {
        const { form } = openForm({ "POST /enrolments/:id/tasks": () => NETWORK_ERROR });
        type(screen.getByLabelText("Sandbox task name"), "Recitation");
        type(screen.getByLabelText("Maximum score"), "25");
        await act(async () => {
            fireEvent.submit(form);
        });

        expect(
            await screen.findByText(
                "CompUGrade can't be reached. Check your connection and try again.",
            ),
        ).toBeTruthy();
        expect(screen.getByLabelText("Sandbox task name").value).toBe("Recitation");
    });

    it("can't be sent twice while it's on its way", async () => {
        const { server, form } = openForm({
            "POST /enrolments/:id/tasks": () => new Promise(() => {}),
        });
        type(screen.getByLabelText("Sandbox task name"), "Recitation");
        type(screen.getByLabelText("Maximum score"), "25");
        await act(async () => {
            fireEvent.submit(form);
        });
        expect(screen.getByRole("button", { name: "Saving…" }).disabled).toBe(true);
        expect(screen.getByRole("button", { name: "Save and add another" }).disabled).toBe(true);
        await act(async () => {
            fireEvent.submit(form);
        });
        await vi.waitFor(() =>
            expect(server.callsTo("POST", "/enrolments/101/tasks")).toHaveLength(1),
        );
    });
});

describe("adding a custom task with its score (F8, T-JM-189)", () => {
    const RECITATION = "Private score for AT - Recitation";
    const newTask = (body) => ({
        id: 900,
        type: body.criterionKey,
        title: body.title,
        maxScore: body.maxScore,
        isCustomTask: true,
        officialScore: null,
        studentReportedScore: null,
    });

    // The API has the task as soon as it was added, before the page does.
    let added;
    const answerNewScore = ({ body }) => ({
        data: { ...added, studentReportedScore: Number(body.studentReportedScore) },
    });

    function fillForm({ score, maxScore = "25", routes } = {}) {
        const server = renderRecords({
            routes: {
                "POST /enrolments/:id/tasks": ({ body }) => {
                    added = newTask(body);
                    return { status: 201, data: { data: added } };
                },
                "PUT /enrolments/:id/scores/:taskId": answerNewScore,
                ...routes,
            },
        });
        fireEvent.click(screen.getByRole("button", { name: "+ Add Custom Task" }));
        type(screen.getByLabelText("Sandbox task name"), "Recitation");
        type(screen.getByLabelText("Maximum score"), maxScore);
        type(screen.getByLabelText("Your score (optional)"), score);
        return server;
    }
    const press = (name) =>
        act(async () => {
            fireEvent.click(screen.getByRole("button", { name }));
        });

    it("saves the task, then its score, and closes the form", async () => {
        const server = fillForm({ score: "20" });
        await press("Save");

        expect((await screen.findByLabelText(RECITATION)).value).toBe("20");
        const writes = server.calls.filter((call) => call.method !== "GET");
        expect(writes.map((call) => [call.method, call.url, call.body])).toEqual([
            [
                "POST",
                "/enrolments/101/tasks",
                { term: "prelim", criterionKey: "AT", title: "Recitation", maxScore: 25 },
            ],
            ["PUT", "/enrolments/101/scores/900", { studentReportedScore: "20" }],
        ]);
        await vi.waitFor(() => expect(task("AT", 900).studentReportedScore).toBe(20));
        expect(screen.queryByLabelText("Sandbox task name")).toBeNull();
    });

    it("saves only the task when the score is empty", async () => {
        const server = fillForm({ score: "" });
        await press("Save");
        expect((await screen.findByLabelText(RECITATION)).value).toBe("");
        expect(server.callsTo("PUT", "/enrolments/101/scores/900")).toHaveLength(0);
    });

    it.each(["26", "12.5", "-1", "abc"])(
        "refuses the score %s and saves nothing",
        async (score) => {
            const server = fillForm({ score });
            await press("Save");
            const box = screen.getByLabelText("Your score (optional)");
            expect(screen.getByRole("alert").textContent).toBe("Enter a score between 0 and 25.");
            expect(box.getAttribute("aria-invalid")).toBe("true");
            expect(box.value).toBe(score);
            expect(document.activeElement).toBe(box);
            expect(server.callsTo("POST", "/enrolments/101/tasks")).toHaveLength(0);
        },
    );

    it("stays open on the same criterion with Save and add another", async () => {
        const server = fillForm({ score: "20" });
        fireEvent.change(screen.getByLabelText("Sandbox task category"), {
            target: { value: "TLA" },
        });
        await press("Save and add another");

        expect(await screen.findByLabelText("Private score for TLA - Recitation")).toBeTruthy();
        expect(server.callsTo("PUT", "/enrolments/101/scores/900")).toHaveLength(1);
        const name = screen.getByLabelText("Sandbox task name");
        expect(name.value).toBe("");
        expect(document.activeElement).toBe(name);
        expect(screen.getByLabelText("Maximum score").value).toBe("");
        expect(screen.getByLabelText("Your score (optional)").value).toBe("");
        expect(screen.getByLabelText("Sandbox task category").value).toBe("TLA");
    });

    it("shows the task with its score still to save when only the score fails", async () => {
        let fail = true;
        const server = fillForm({
            score: "20",
            routes: {
                "PUT /enrolments/:id/scores/:taskId": (request) =>
                    fail ? NETWORK_ERROR : answerNewScore(request),
            },
        });
        await press("Save");

        expect(
            await screen.findByText(
                "CompUGrade can't be reached. Check your connection and try again.",
            ),
        ).toBeTruthy();
        expect(screen.getByLabelText(RECITATION).value).toBe("20");
        expect(screen.queryByLabelText("Sandbox task name")).toBeNull();

        fail = false;
        await press("Try again");
        expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
        expect(server.callsTo("POST", "/enrolments/101/tasks")).toHaveLength(1);
        expect(task("AT", 900).studentReportedScore).toBe(20);
    });
});

describe("a term with no tasks yet (F23)", () => {
    it("says so once, not once per criterion", () => {
        renderRecords({ term: "Midterm" });

        expect(screen.getByText("No Midterm tasks yet")).toBeTruthy();
        expect(screen.queryByText(/records for Midterm yet/)).toBeNull();
    });

    it("opens the custom task form with focus on the task name", () => {
        renderRecords({ term: "Midterm" });

        fireEvent.click(screen.getByRole("button", { name: "Add custom task" }));

        expect(document.activeElement).toBe(screen.getByLabelText("Sandbox task name"));
    });

    it("keeps a line per empty criterion when other criteria have tasks", () => {
        const [enrolment] = makeApiEnrolments();
        enrolment.grades.prelim.TLA = [];
        renderRecords({ enrolment });

        expect(screen.queryByText("No Prelim tasks yet")).toBeNull();
        expect(screen.getByText(/records for Prelim yet/)).toBeTruthy();
    });
});

describe("when the subject cannot be shown", () => {
    it("says the grading rule was deleted and links to Grade rules (F23)", () => {
        const [enrolment] = makeApiEnrolments();
        enrolment.rule = null;
        renderRecords({ enrolment });
        expect(screen.getByText("This subject's grading rule was deleted")).toBeTruthy();
        expect(
            screen.getByText("Choose another rule for it on the Grade rules page."),
        ).toBeTruthy();
        expect(screen.getByRole("link", { name: "Go to Grade rules" }).getAttribute("href")).toBe(
            "/student/rules",
        );
    });
});

describe("which tasks count (F27, T-JM-121)", () => {
    const row = (name) => screen.getByRole("heading", { name }).closest("[data-task-id]");
    const group = (name) => screen.getByRole("region", { name });
    const names = (region) =>
        within(region)
            .getAllByRole("heading", { level: 4 })
            .map((heading) => heading.textContent);

    // The seed's tasks with AT 2 as the professor's, a custom one, and the
    // student's own score beside AT 1's official one.
    function subject(status, extra) {
        const [enrolment] = makeApiEnrolments();
        const { AT } = enrolment.grades.prelim;
        AT[0].studentReportedScore = 19;
        AT[1].isCustomTask = false;
        AT.push({
            id: 900,
            title: "Practice set",
            maxScore: 10,
            officialScore: null,
            studentReportedScore: 9,
            isCustomTask: true,
        });
        return status ? withGradeStatus(enrolment, status, extra) : enrolment;
    }

    it("says on each row whose score it is while scores are being entered", () => {
        renderRecords({ enrolment: subject() });
        expect(within(row("AT 1 - Chapter 4 Quiz")).getByText("Official")).toBeTruthy();
        expect(within(row("AT 2 - Pop Quiz")).getByText("Your score")).toBeTruthy();
        expect(within(row("AT - Practice set")).getByText("Your own task")).toBeTruthy();
        expect(screen.queryByRole("region", { name: "Official grade" })).toBeNull();
    });

    it("splits the tasks in two groups once the grades are released", () => {
        renderRecords({ enrolment: subject("under_review") });

        const official = group("Official grade");
        expect(names(official)).toEqual([
            "AT 1 - Chapter 4 Quiz",
            "AT 2 - Pop Quiz",
            "TLA 1 - Lab Exercise 1",
            "Prelim Exam",
        ]);
        expect(within(official).getByText("18 / 20")).toBeTruthy();
        expect(within(official).getAllByText("No score")).toHaveLength(3);
        expect(within(official).getAllByText("Your professor's task")).toHaveLength(3);
        expect(within(official).getAllByText("Recorded by your professor")).toHaveLength(1);
        expect(within(official).queryAllByRole("textbox")).toHaveLength(0);

        const own = group("Not in the official grade");
        expect(names(own)).toEqual([
            "AT 1 - Chapter 4 Quiz",
            "AT 2 - Pop Quiz",
            "AT - Practice set",
            "TLA 1 - Lab Exercise 1",
            "Prelim Exam",
        ]);
        expect(within(own).getByText("19 / 20")).toBeTruthy();
        // Still the student's to change while under review.
        expect(within(own).getByLabelText(AT_2).value).toBe("45");
        expect(within(own).getByLabelText(TLA_1)).toBeTruthy();
        expect(screen.getByRole("button", { name: "+ Add Custom Task" })).toBeTruthy();
    });

    it("keeps the student's own scores to read once the grades are final", () => {
        renderRecords({ enrolment: subject("finalized") });

        const own = group("Not in the official grade");
        // A task with no score of the student's has nothing to show here.
        expect(names(own)).toEqual([
            "AT 1 - Chapter 4 Quiz",
            "AT 2 - Pop Quiz",
            "AT - Practice set",
        ]);
        expect(within(own).getByText("45 / 50")).toBeTruthy();
        expect(within(own).getByText("9 / 10")).toBeTruthy();
        expect(screen.queryAllByRole("textbox")).toHaveLength(0);
        expect(screen.queryByRole("button", { name: "+ Add Custom Task" })).toBeNull();
    });

    it("says what a missing official score does to the grade", () => {
        const skipped = subject("finalized");
        renderRecords({ enrolment: skipped });
        expect(within(group("Official grade")).getAllByText("Not counted")).toHaveLength(3);
    });

    it("says it counts as zero when the rule says so", () => {
        const enrolment = subject("finalized");
        enrolment.rule.settings = { emptyTasks: "zero" };
        renderRecords({ enrolment });
        expect(within(group("Official grade")).getAllByText("Counts as zero")).toHaveLength(3);
    });

    it("leaves the second group out when the student has nothing in it", () => {
        const [enrolment] = makeApiEnrolments();
        Object.assign(enrolment.grades.prelim.AT[1], {
            isCustomTask: false,
            studentReportedScore: null,
        });
        renderRecords({ enrolment: withGradeStatus(enrolment, "finalized") });
        expect(screen.queryByRole("region", { name: "Not in the official grade" })).toBeNull();
    });

    it("shows a past semester's scores as text", () => {
        renderRecords({ enrolment: subject("entering", { canEdit: false }) });
        expect(within(row("AT 2 - Pop Quiz")).getByText("45 / 50")).toBeTruthy();
        expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    });

    it("offers nothing to add in an empty term that is closed", () => {
        renderRecords({ enrolment: subject("finalized"), term: "Finals" });
        expect(screen.getByText("No Finals tasks")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Add custom task" })).toBeNull();
    });
});

describe("one term at a time (T-JM-210)", () => {
    const enrolment = () => makeTermsEnrolment();

    it("keeps a finalized term to read", () => {
        renderRecords({ enrolment: enrolment(), term: "Prelim" });

        expect(screen.queryAllByRole("textbox")).toHaveLength(0);
        expect(screen.queryByRole("button", { name: "+ Add Custom Task" })).toBeNull();
        expect(
            screen.getByText("Your professor's tasks. Only these make your Prelim grade."),
        ).toBeTruthy();
        expect(
            screen.getByText("Your own scores and tasks. They don't change your Prelim grade."),
        ).toBeTruthy();
    });

    it("leaves a term still being entered open", () => {
        renderRecords({ enrolment: enrolment(), term: "Finals" });

        expect(screen.getByRole("button", { name: "+ Add Custom Task" })).toBeTruthy();
        expect(screen.getAllByRole("textbox").length).toBeGreaterThan(0);
        expect(screen.queryByRole("region", { name: "Official grade" })).toBeNull();
    });
});
