// @vitest-environment jsdom
// A class's Class record tab (spec/roles/professor.md §5, §9, §11, T-JM-86): the
// sheet's rows and computed columns, adding a task by typing, one save for the
// whole record, refused cells, a 409, discarding, the Summary sheet, a task's
// menu, and where the Number of items row goes.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ClassRecord } from "./ClassRecord";

setupBrowserTests();

const RULE = {
    criteria: [
        { id: "labs", name: "Labs", weight: 0.6, children: [] },
        { id: "exam", name: "Exam", weight: 0.4, children: [] },
    ],
    effectiveMultipliers: { labs: 0.6, exam: 0.4 },
};
const LAB = {
    id: 1,
    term: "prelim",
    criterionKey: "labs",
    sequenceNumber: 1,
    title: "Lab 1",
    maxScore: 50,
    updatedAt: "t1",
};
const CLASS = {
    id: 4,
    subjectCode: "QA203",
    programSection: "BSIT-2A",
    gradingPeriods: "prelim-midterm-finals",
    rule: RULE,
    tasks: [LAB],
    courseOutcomes: [{ criterionKey: "labs", label: "CO1", passingMark: 75, target: 70 }],
};
const student = (id, name, score) => ({
    id,
    name,
    grades: {
        prelim: {
            labs: [
                {
                    id: 1,
                    maxScore: 50,
                    officialScore: score,
                    scoreUpdatedAt: score === null ? null : `s${id}`,
                },
            ],
        },
        midterm: {},
        finals: {},
    },
});
const ROSTER = [student(10, "Ana Cruz", 45), student(11, "Ben Dela Cruz", null)];

function renderRecord({
    routes = {},
    roster = ROSTER,
    entry = "/professor/classes/4?tab=scores",
    schoolClass = CLASS,
} = {}) {
    const server = fakeApi({
        "GET /classes/:id/students": () => ({ data: roster }),
        "GET /classes/:id/score-changes": () => ({ data: [] }),
        ...routes,
    });
    const router = createMemoryRouter(
        [{ path: "*", element: <ClassRecord schoolClass={schoolClass} /> }],
        { initialEntries: [entry] },
    );
    render(<RouterProvider router={router} />);
    return server;
}

const type = (label, value) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
const saveButton = () => screen.getByRole("button", { name: /^Save \d+ changes?$/ });

describe("ClassRecord", () => {
    it("lays out a term's sheet: the groups, the items and task rows, the scores, the computed columns and the footer", async () => {
        renderRecord();
        const sheet = await screen.findByRole("region", { name: "Prelim sheet" });

        // The group row and the computed column both name the criterion.
        expect(within(sheet).getAllByRole("columnheader", { name: "Labs" })).toHaveLength(2);
        expect(within(sheet).getByLabelText("Task name of Lab 1").value).toBe("Lab 1");
        expect(within(sheet).getByLabelText("Number of items of Lab 1").value).toBe("50");
        expect(within(sheet).getByLabelText("Lab 1 for Ana Cruz").value).toBe("45");
        expect(within(sheet).getByLabelText("Lab 1 for Ben Dela Cruz").value).toBe("");
        // Ana: 45/50 = 90 on Labs, the only criterion with a score, so 90.
        const ana = within(sheet).getByRole("rowheader", { name: "Ana Cruz" }).closest("tr");
        expect(within(ana).getAllByRole("cell").at(-1).textContent).toBe("90");
        const ben = within(sheet).getByRole("rowheader", { name: "Ben Dela Cruz" }).closest("tr");
        expect(within(ben).getAllByRole("cell").at(-1).textContent).toBe("—");
        expect(within(sheet).getByText("Official grades only.")).toBeTruthy();
        expect(within(sheet).getByText("1 at or above")).toBeTruthy();
        expect(within(sheet).getByText("CO1: Attained")).toBeTruthy();
        expect(saveButton().disabled).toBe(true);
    });

    it("adds a task typed into a criterion's empty column, and saves it with its scores in one save", async () => {
        const server = renderRecord({
            routes: {
                "PUT /classes/:id/record": ({ body }) => ({
                    data: {
                        tasks: [{ ...body.tasks[0], id: 2, sequenceNumber: 1, updatedAt: "t2" }],
                        scores: [
                            { taskId: 2, enrolmentId: 10, officialScore: 88, updatedAt: "s9" },
                        ],
                    },
                }),
            },
        });
        await screen.findByRole("region", { name: "Prelim sheet" });

        type("Task name of a new Exam task", "Prelim Exam");
        type("Number of items of Prelim Exam", "100");
        type("Prelim Exam for Ana Cruz", "88");
        // Typed cells count at once: Ana's Prelim grade is 90 × 0.6 + 88 × 0.4.
        const ana = screen.getByRole("rowheader", { name: "Ana Cruz" }).closest("tr");
        expect(within(ana).getAllByRole("cell").at(-1).textContent).toBe("89.2");
        expect(saveButton().textContent).toBe("Save 2 changes");

        await act(async () => fireEvent.click(saveButton()));

        expect(server.callsTo("PUT", "/classes/4/record")[0].body).toEqual({
            tasks: [
                {
                    id: null,
                    key: "new-1",
                    term: "prelim",
                    criterionKey: "exam",
                    title: "Prelim Exam",
                    description: null,
                    maxScore: 100,
                    updatedAt: null,
                },
            ],
            deletedTasks: [],
            scores: [{ taskId: "new-1", enrolmentId: 10, officialScore: "88", updatedAt: null }],
        });
        expect(screen.getByText("Saved.")).toBeTruthy();
        expect(screen.getByLabelText("Prelim Exam for Ana Cruz").value).toBe("88");
        expect(saveButton().textContent).toBe("Save 0 changes");
    });

    it("refuses a score above the maximum before saving, and counts it on its sheet's tab", async () => {
        const server = renderRecord();
        await screen.findByRole("region", { name: "Prelim sheet" });

        type("Lab 1 for Ben Dela Cruz", "51");
        expect(screen.getByText("Enter a score between 0 and 50.")).toBeTruthy();
        expect(screen.getByRole("tab", { name: /Prelim/ }).textContent).toContain("1 cells to fix");
        await act(async () => fireEvent.click(saveButton()));

        expect(
            screen.getByText("Fix the marked cells, then save again. Nothing was saved."),
        ).toBeTruthy();
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(0);
    });

    it("asks for a new task's name and number of items when it's saved without them", async () => {
        renderRecord();
        await screen.findByRole("region", { name: "Prelim sheet" });

        type("New Exam task for Ana Cruz", "40");
        await act(async () => fireEvent.click(saveButton()));

        expect(screen.getByText("Please enter a task name.")).toBeTruthy();
        expect(
            screen.getByText("Please enter a whole-number maximum score greater than zero."),
        ).toBeTruthy();
    });

    it("shows the API's message under the cell it refused, with the reason sent along", async () => {
        const server = renderRecord({
            routes: {
                "PUT /classes/:id/record": () => ({
                    status: 422,
                    data: {
                        message: "The given data was invalid.",
                        errors: {
                            "tasks.0.maxScore": ["Some scores are higher than this maximum."],
                        },
                    },
                }),
            },
        });
        await screen.findByRole("region", { name: "Prelim sheet" });

        type("Number of items of Lab 1", "46");
        type("Reason for changing saved scores (optional)", "Rubric fixed");
        await act(async () => fireEvent.click(saveButton()));

        expect(server.callsTo("PUT", "/classes/4/record")[0].body.reason).toBe("Rubric fixed");
        expect(screen.getByText("Some scores are higher than this maximum.")).toBeTruthy();
        expect(
            screen.getByText("Fix the marked cells, then save again. Nothing was saved."),
        ).toBeTruthy();
    });

    it("shows the newer score when it was changed elsewhere, and keeps the other cells", async () => {
        renderRecord({
            routes: {
                "PUT /classes/:id/record": () => ({
                    status: 409,
                    data: {
                        message: "This was changed since you opened it.",
                        current: {
                            tasks: [],
                            scores: [
                                { taskId: 1, enrolmentId: 10, officialScore: 47, updatedAt: "s99" },
                            ],
                        },
                    },
                }),
            },
        });
        await screen.findByRole("region", { name: "Prelim sheet" });

        type("Lab 1 for Ana Cruz", "44");
        type("Lab 1 for Ben Dela Cruz", "30");
        await act(async () => fireEvent.click(saveButton()));

        expect(screen.getByLabelText("Lab 1 for Ana Cruz").value).toBe("47");
        expect(screen.getByText("This was changed since you opened it")).toBeTruthy();
        expect(screen.getByLabelText("Lab 1 for Ben Dela Cruz").value).toBe("30");
        expect(
            screen.getByText(
                "Some scores were changed elsewhere. Nothing was saved; check them and save again.",
            ),
        ).toBeTruthy();
    });

    it("keeps unsaved cells across sheets, and discards them all after asking", async () => {
        renderRecord();
        await screen.findByRole("region", { name: "Prelim sheet" });
        type("Lab 1 for Ben Dela Cruz", "30");

        fireEvent.click(screen.getByRole("tab", { name: "Midterm" }));
        expect(await screen.findByRole("region", { name: "Midterm sheet" })).toBeTruthy();
        fireEvent.click(screen.getByRole("tab", { name: "Prelim" }));
        expect((await screen.findByLabelText("Lab 1 for Ben Dela Cruz")).value).toBe("30");

        fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
        const dialog = await screen.findByRole("alertdialog");
        expect(within(dialog).getByText("Discard 1 unsaved change?")).toBeTruthy();
        fireEvent.click(within(dialog).getByRole("button", { name: "Discard changes" }));
        expect(screen.getByLabelText("Lab 1 for Ben Dela Cruz").value).toBe("");
    });

    it("sums up each student's term grades and final grade, and who passed", async () => {
        renderRecord({ entry: "/professor/classes/4?tab=scores&term=summary" });
        const summary = await screen.findByRole("region", { name: "Summary sheet" });

        const ana = within(summary).getByRole("rowheader", { name: "Ana Cruz" }).closest("tr");
        expect(
            within(ana)
                .getAllByRole("cell")
                .map((cell) => cell.textContent),
        ).toEqual(["90", "—", "—", "90", "90"]);
        expect(within(summary).getByRole("columnheader", { name: "Final grade" })).toBeTruthy();
        expect(within(summary).getAllByText("no grades yet").length).toBeGreaterThan(0);
        expect(within(summary).getByText("Attained")).toBeTruthy();
    });

    it("deletes a task when the record is saved, after asking; until then it can be restored or undone (T-JM-96)", async () => {
        const server = renderRecord({
            routes: {
                "PUT /classes/:id/record": () => ({
                    data: { tasks: [], scores: [], deletedTasks: [1], deletedSessions: [] },
                }),
            },
        });
        await screen.findByRole("region", { name: "Prelim sheet" });
        const deleteLab = async () => {
            fireEvent.click(screen.getByRole("button", { name: "Menu for Lab 1" }));
            fireEvent.click(await screen.findByRole("button", { name: "Delete task" }));
            const dialog = await screen.findByRole("alertdialog");
            expect(
                within(dialog).getByText(
                    "Its 1 official scores in QA203 BSIT-2A will be deleted too when you save.",
                ),
            ).toBeTruthy();
            fireEvent.click(within(dialog).getByRole("button", { name: "Delete task" }));
        };

        await deleteLab();
        expect(server.callsTo("DELETE", "/tasks/1")).toHaveLength(0);
        expect(screen.getByLabelText("Task name of Lab 1 (deleted when you save)").readOnly).toBe(
            true,
        );
        expect(screen.getByLabelText("Lab 1 for Ana Cruz").readOnly).toBe(true);
        expect(saveButton().textContent).toBe("Save 1 change");

        fireEvent.click(screen.getByRole("button", { name: "Menu for Lab 1" }));
        fireEvent.click(await screen.findByRole("button", { name: "Restore task" }));
        expect(saveButton().textContent).toBe("Save 0 changes");

        await deleteLab();
        fireEvent.keyDown(screen.getByLabelText("Lab 1 for Ana Cruz"), { key: "z", ctrlKey: true });
        expect(saveButton().textContent).toBe("Save 0 changes");
        fireEvent.keyDown(screen.getByLabelText("Lab 1 for Ana Cruz"), { key: "y", ctrlKey: true });
        await act(async () => fireEvent.click(saveButton()));

        expect(server.callsTo("PUT", "/classes/4/record")[0].body.deletedTasks).toEqual([
            { id: 1, updatedAt: "t1" },
        ]);
        expect(screen.getByText("Saved.")).toBeTruthy();
        expect(screen.queryByLabelText(/^Task name of Lab 1/)).toBeNull();
    });

    it("puts the Number of items row below the task names when chosen, and remembers it in this browser", async () => {
        renderRecord();
        const sheet = await screen.findByRole("region", { name: "Prelim sheet" });
        const order = () =>
            within(sheet)
                .getAllByRole("rowheader")
                .slice(0, 2)
                .map((cell) => cell.textContent);
        expect(order()).toEqual(["Number of items", "Task"]);

        fireEvent.change(screen.getByLabelText("Number of items"), { target: { value: "below" } });

        expect(order()).toEqual(["Task", "Number of items"]);
        expect(localStorage.getItem("compugrade-record-items-row")).toBe("below");
    });

    it("says students show once they join, and still takes tasks", async () => {
        renderRecord({ roster: [] });
        const sheet = await screen.findByRole("region", { name: "Prelim sheet" });

        expect(
            within(sheet).getByText("Students show here once they join the class."),
        ).toBeTruthy();
        expect(within(sheet).getByLabelText("Task name of a new Labs task")).toBeTruthy();
    });

    it("moves down a column with Enter, from the task rows to the students", async () => {
        renderRecord();
        await screen.findByRole("region", { name: "Prelim sheet" });
        const title = screen.getByLabelText("Task name of Lab 1");
        title.focus();

        fireEvent.keyDown(title, { key: "Enter" });
        expect(document.activeElement).toBe(screen.getByLabelText("Lab 1 for Ana Cruz"));
        fireEvent.keyDown(document.activeElement, { key: "Enter" });
        expect(document.activeElement).toBe(screen.getByLabelText("Lab 1 for Ben Dela Cruz"));
        fireEvent.keyDown(document.activeElement, { key: "Enter", shiftKey: true });
        expect(document.activeElement).toBe(screen.getByLabelText("Lab 1 for Ana Cruz"));
    });

    describe("attendance on the term sheets (T-JM-87)", () => {
        const WITH_ATTENDANCE = {
            ...CLASS,
            attendance: { absentWeight: 1, lateWeight: 0.5, consultAfter: 3, dropAfter: 6 },
        };
        const SESSIONS = [
            { id: 7, term: "prelim", heldOn: "2026-08-18", marks: { 10: "absent", 11: "present" } },
            { id: 8, term: "midterm", heldOn: "2026-10-06", marks: { 10: "late" } },
        ];
        const withSessions = (routes = {}, entry) =>
            renderRecord({
                schoolClass: WITH_ATTENDANCE,
                entry,
                routes: { "GET /classes/:id/attendance": () => ({ data: SESSIONS }), ...routes },
            });
        const rowOf = (name) => screen.getByRole("rowheader", { name }).closest("tr");

        it("shows the term's sessions, each mark as its count, and the term's absences and status", async () => {
            withSessions();
            const sheet = await screen.findByRole("region", { name: "Prelim sheet" });

            expect(within(sheet).getByRole("columnheader", { name: /Aug 18/ })).toBeTruthy();
            expect(within(sheet).queryByRole("columnheader", { name: /Oct 6/ })).toBeNull();
            expect(within(sheet).getByLabelText("Aug 18 for Ana Cruz").value).toBe("1");
            expect(within(sheet).getByLabelText("Aug 18 for Ben Dela Cruz").value).toBe("0");
            expect(within(sheet).getByLabelText("Aug 18 for Ben Dela Cruz").className).toContain(
                "text-muted-foreground",
            );
            // Ana: 1 absence on the Prelim; the Midterm's late isn't counted here.
            expect(
                within(rowOf("Ana Cruz"))
                    .getAllByRole("cell")
                    .slice(-2)
                    .map((c) => c.textContent),
            ).toEqual(["1", "Active"]);
        });

        it("adds a session typed into the empty date column, and saves it with its marks in the one save", async () => {
            const server = withSessions({
                "PUT /classes/:id/record": ({ body }) => ({
                    data: {
                        tasks: [],
                        scores: [],
                        sessions: [
                            {
                                id: 9,
                                key: body.sessions[0].key,
                                term: "prelim",
                                heldOn: "2026-08-20",
                                marks: {},
                            },
                        ],
                        marks: [{ sessionId: 9, enrolmentId: 10, status: "late" }],
                    },
                }),
            });
            await screen.findByRole("region", { name: "Prelim sheet" });

            type("Date of a new session", "2026-08-20");
            type("Date of the new session for Ana Cruz", "l");
            expect(screen.getByLabelText("Date of the new session for Ana Cruz").value).toBe("0.5");
            expect(
                within(rowOf("Ana Cruz"))
                    .getAllByRole("cell")
                    .slice(-2)
                    .map((c) => c.textContent),
            ).toEqual(["1.5", "Active"]);
            // A new date starts with every student present (T-JM-88): Ben is marked too.
            expect(screen.getByLabelText("Date of the new session for Ben Dela Cruz").value).toBe(
                "0",
            );
            expect(saveButton().textContent).toBe("Save 3 changes");
            await act(async () => fireEvent.click(saveButton()));

            expect(server.callsTo("PUT", "/classes/4/record")[0].body).toMatchObject({
                sessions: [{ key: "session-1", term: "prelim", heldOn: "2026-08-20" }],
                marks: [
                    { sessionId: "session-1", enrolmentId: 10, status: "late" },
                    { sessionId: "session-1", enrolmentId: 11, status: "present" },
                ],
            });
            expect(screen.getByText("Saved.")).toBeTruthy();
        });

        it("refuses a mark that isn't one, and a date the class already has", async () => {
            const server = withSessions();
            await screen.findByRole("region", { name: "Prelim sheet" });

            type("Aug 18 for Ana Cruz", "x");
            expect(screen.getByText("Type P, L or A (or 0, 0.5 or 1).")).toBeTruthy();
            type("Date of a new session", "2026-08-18");
            await act(async () => fireEvent.click(saveButton()));

            expect(screen.getByText("This class already has a session on that date.")).toBeTruthy();
            expect(
                screen.getByText("Fix the marked cells, then save again. Nothing was saved."),
            ).toBeTruthy();
            expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(0);
        });

        it("counts the whole course's absences on the Summary sheet", async () => {
            withSessions({}, "/professor/classes/4?tab=scores&term=summary");
            const summary = await screen.findByRole("region", { name: "Summary sheet" });

            const ana = within(summary).getByRole("rowheader", { name: "Ana Cruz" }).closest("tr");
            expect(
                within(ana)
                    .getAllByRole("cell")
                    .slice(-2)
                    .map((c) => c.textContent),
            ).toEqual(["1.5", "Active"]);
        });

        it("deletes a session when the record is saved, after asking, and restores it (T-JM-96)", async () => {
            const server = withSessions({
                "PUT /classes/:id/record": () => ({
                    data: { tasks: [], scores: [], deletedTasks: [], deletedSessions: [7] },
                }),
            });
            await screen.findByRole("region", { name: "Prelim sheet" });

            fireEvent.click(screen.getByRole("button", { name: "Menu for the session on Aug 18" }));
            fireEvent.click(await screen.findByRole("button", { name: "Delete session" }));
            const dialog = await screen.findByRole("alertdialog");
            expect(within(dialog).getByText("Delete the session on Aug 18?")).toBeTruthy();
            expect(
                within(dialog).getByText("Its marks are deleted too when you save."),
            ).toBeTruthy();
            fireEvent.click(within(dialog).getByRole("button", { name: "Delete session" }));

            expect(server.callsTo("DELETE", "/class-sessions/7")).toHaveLength(0);
            // Ana's absence was on it: her Prelim absences drop to 0 before saving.
            expect(within(rowOf("Ana Cruz")).getAllByRole("cell").at(-2).textContent).toBe("0");
            fireEvent.click(screen.getByRole("button", { name: "Menu for the session on Aug 18" }));
            fireEvent.click(await screen.findByRole("button", { name: "Restore session" }));
            expect(within(rowOf("Ana Cruz")).getAllByRole("cell").at(-2).textContent).toBe("1");

            fireEvent.click(screen.getByRole("button", { name: "Menu for the session on Aug 18" }));
            fireEvent.click(await screen.findByRole("button", { name: "Delete session" }));
            fireEvent.click(
                within(await screen.findByRole("alertdialog")).getByRole("button", {
                    name: "Delete session",
                }),
            );
            await act(async () => fireEvent.click(saveButton()));
            expect(server.callsTo("PUT", "/classes/4/record")[0].body.deletedSessions).toEqual([
                { id: 7 },
            ]);
        });
    });
});

// Working faster (spec/roles/professor.md §11, T-JM-88).
describe("ClassRecord shortcuts", () => {
    const ROSTER3 = [
        student(10, "Ana Cruz", 45),
        student(11, "Ben Dela Cruz", null),
        student(12, "Cara Lim", 10),
    ];
    const cell = (name) => screen.getByLabelText(`Lab 1 for ${name}`);
    const press = (target, key, extra = {}) => fireEvent.keyDown(target, { key, ...extra });

    it("selects a block with Shift and an arrow, fills it down, and undoes and redoes", async () => {
        renderRecord({ roster: ROSTER3 });
        await screen.findByRole("region", { name: "Prelim sheet" });

        cell("Ana Cruz").focus();
        fireEvent.focusIn(cell("Ana Cruz"));
        press(cell("Ana Cruz"), "ArrowDown", { shiftKey: true });
        press(cell("Ben Dela Cruz"), "ArrowDown", { shiftKey: true });
        expect(screen.getByText(/3 cells selected/)).toBeTruthy();
        press(cell("Cara Lim"), "d", { ctrlKey: true });

        expect(cell("Ben Dela Cruz").value).toBe("45");
        expect(cell("Cara Lim").value).toBe("45");
        expect(saveButton().textContent).toBe("Save 2 changes");

        press(cell("Cara Lim"), "z", { ctrlKey: true });
        expect(cell("Ben Dela Cruz").value).toBe("");
        expect(cell("Cara Lim").value).toBe("10");
        fireEvent.click(screen.getByRole("button", { name: "Redo" }));
        expect(cell("Cara Lim").value).toBe("45");
        fireEvent.click(screen.getByRole("button", { name: "Undo" }));
        expect(cell("Cara Lim").value).toBe("10");
    });

    it("copies the block as rows and tabs, and clears it with Delete", async () => {
        renderRecord({ roster: ROSTER3 });
        await screen.findByRole("region", { name: "Prelim sheet" });
        cell("Ana Cruz").focus();
        fireEvent.focusIn(cell("Ana Cruz"));
        press(cell("Ana Cruz"), "ArrowDown", { shiftKey: true });

        let copied = "";
        fireEvent.copy(cell("Ben Dela Cruz"), {
            clipboardData: { setData: (type, text) => (copied = text) },
        });
        expect(copied).toBe("45\n");

        press(cell("Ben Dela Cruz"), "Delete");
        expect(cell("Ana Cruz").value).toBe("");
    });

    it("pastes rows by name, whatever their order, and lists the names it couldn't place", async () => {
        renderRecord({ roster: ROSTER3 });
        await screen.findByRole("region", { name: "Prelim sheet" });

        fireEvent.paste(screen.getByRole("rowheader", { name: "Cara Lim" }), {
            clipboardData: { getData: () => "lim, cara\t30\nDela Cruz Ben\t40\nNo One\t9\n" },
        });

        expect(cell("Cara Lim").value).toBe("30");
        expect(cell("Ben Dela Cruz").value).toBe("40");
        expect(screen.getByText("Not pasted, no single student matches: No One.")).toBeTruthy();
    });

    it("fills a task's empty cells with 0 from its menu", async () => {
        renderRecord({ roster: ROSTER3 });
        await screen.findByRole("region", { name: "Prelim sheet" });

        fireEvent.click(screen.getByRole("button", { name: "Menu for Lab 1" }));
        fireEvent.click(await screen.findByRole("button", { name: "Fill empty cells with 0" }));

        expect(cell("Ben Dela Cruz").value).toBe("0");
        expect(cell("Ana Cruz").value).toBe("45");
    });

    it("adds the group's next task in one press, with its last number of items", async () => {
        renderRecord();
        await screen.findByRole("region", { name: "Prelim sheet" });

        fireEvent.click(screen.getByRole("button", { name: "+ Lab 2" }));

        expect(screen.getByLabelText("Task name of Lab 2").value).toBe("Lab 2");
        expect(screen.getByLabelText("Number of items of Lab 2").value).toBe("50");
        expect(screen.getByRole("button", { name: "+ Lab 3" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "+ Exam 1" })).toBeTruthy();
    });

    it("adds today's session with everyone present", async () => {
        renderRecord({
            schoolClass: {
                ...CLASS,
                attendance: { absentWeight: 1, lateWeight: 0.5, consultAfter: 3, dropAfter: 6 },
            },
            routes: { "GET /classes/:id/attendance": () => ({ data: [] }) },
        });
        await screen.findByRole("region", { name: "Prelim sheet" });

        fireEvent.click(screen.getByRole("button", { name: "+ Today (Nov 11)" }));

        expect(screen.getByLabelText("Date of the new session").value).toBe("2026-11-11");
        expect(screen.getByLabelText("Date of the new session for Ana Cruz").value).toBe("0");
        expect(screen.getByLabelText("Date of the new session for Ben Dela Cruz").value).toBe("0");
        expect(screen.getByRole("button", { name: "+ Next meeting (Nov 18)" })).toBeTruthy();
    });

    it("collapses a group's columns and keeps the choice in this browser", async () => {
        renderRecord();
        await screen.findByRole("region", { name: "Prelim sheet" });

        fireEvent.click(screen.getByRole("button", { name: "Hide the Labs columns" }));

        expect(screen.queryByLabelText("Lab 1 for Ana Cruz")).toBeNull();
        expect(screen.getByRole("button", { name: "Show the Labs columns" })).toBeTruthy();
        expect(JSON.parse(localStorage.getItem("compugrade-record-collapsed"))).toEqual(["labs"]);
    });

    it("sorts the rows by the term grade, and marks a grade below passing in words", async () => {
        renderRecord({ roster: ROSTER3 });
        const sheet = await screen.findByRole("region", { name: "Prelim sheet" });
        const names = () =>
            within(sheet)
                .getAllByRole("rowheader")
                .map((cell) => cell.textContent)
                .filter((name) => ["Ana Cruz", "Ben Dela Cruz", "Cara Lim"].includes(name));

        fireEvent.click(within(sheet).getByRole("button", { name: /^Prelim grade/ }));
        expect(names()).toEqual(["Cara Lim", "Ana Cruz", "Ben Dela Cruz"]);
        // Cara: 10/50 = 20, below 75.
        const cara = within(sheet).getByRole("rowheader", { name: "Cara Lim" }).closest("tr");
        expect(within(cara).getByText("Below passing")).toBeTruthy();
    });

    it("asks before the tab closes with unsaved changes", async () => {
        renderRecord();
        await screen.findByRole("region", { name: "Prelim sheet" });
        const quiet = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(quiet);
        expect(quiet.defaultPrevented).toBe(false);

        type("Lab 1 for Ben Dela Cruz", "30");
        const asked = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(asked);
        expect(asked.defaultPrevented).toBe(true);
    });

    it("leaves the record alone on Ctrl+Z and Ctrl+Y in the reason and the task form (T-JM-95)", async () => {
        renderRecord();
        await screen.findByRole("region", { name: "Prelim sheet" });
        type("Lab 1 for Ben Dela Cruz", "30");

        const reason = screen.getByLabelText("Reason for changing saved scores (optional)");
        const undo = new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true });
        fireEvent(reason, undo);
        expect(undo.defaultPrevented).toBe(false);
        expect(cell("Ben Dela Cruz").value).toBe("30");

        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Menu for Lab 1" }));
        });
        await act(async () => {
            fireEvent.click(await screen.findByRole("button", { name: "Edit details" }));
        });
        const dialog = await screen.findByRole("dialog");
        const name = within(dialog).getByLabelText("Task name");
        press(name, "z", { ctrlKey: true });
        press(name, "y", { ctrlKey: true });
        expect(cell("Ben Dela Cruz").value).toBe("30");

        // In the sheet itself the keys still undo.
        press(cell("Ben Dela Cruz"), "z", { ctrlKey: true });
        expect(cell("Ben Dela Cruz").value).toBe("");
    });
});
