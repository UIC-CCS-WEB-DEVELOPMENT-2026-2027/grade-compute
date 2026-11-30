// @vitest-environment jsdom
// Current Term Records through the API: the three task states, score entry
// (whole numbers, as the API takes them), saving a score with PUT
// .../scores/{taskId}, custom tasks with POST .../tasks, and its empty states.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useEffect, useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import { makeApiEnrolments } from "@/test/apiFixtures.js";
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
                term={term}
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

    it("rejects the keystroke and explains why when the text is not a valid score", () => {
        renderRecords();
        const input = screen.getByLabelText(TLA_1);
        type(input, "50");

        for (const text of ["101", "50.5", "5.", "-1", "abc", "1e1", "5 ", "0100", "1,5"]) {
            type(input, text);
            expect(input.value).toBe("50");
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

    it("uses the task’s own max score and digit count", () => {
        renderRecords();
        const input = screen.getByLabelText(AT_2);
        type(input, "51");
        expect(input.value).toBe("45");
        expect(screen.getByRole("alert").textContent).toBe("Enter a score between 0 and 50.");
        type(input, "050");
        expect(input.value).toBe("45");
        type(input, "50");
        expect(input.value).toBe("50");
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
        expect(screen.getByRole("button", { name: "Adding…" }).disabled).toBe(true);
        await act(async () => {
            fireEvent.submit(form);
        });
        await vi.waitFor(() =>
            expect(server.callsTo("POST", "/enrolments/101/tasks")).toHaveLength(1),
        );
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
