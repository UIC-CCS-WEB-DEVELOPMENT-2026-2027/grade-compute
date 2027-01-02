// @vitest-environment jsdom
// A class's Class record tab (spec/roles/professor.md §5, §9, §10, §11,
// T-JM-86 to T-JM-88, T-JM-96): the sheet as a grid where a cell is chosen
// first and typed into second, its rows and computed columns, adding a task
// with its + column, one save for the whole record, refused cells with their
// message outside the cell, a 409, discarding, the Summary sheet, the menus,
// the bar and hiding it, the status bar, where the Number of items row goes, and
// what an import from a file does in the record (§12).
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getFittingWidth } from "@/features/professor/lib/fittingWidth";
import { downloadFile } from "@/lib/dom/downloadFile";
import { readWorkbook } from "@/lib/spreadsheet/readWorkbook";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { addAttendance, makeTermSheet } from "@/test/importFiles";
import { makeSpreadsheetFile } from "@/test/spreadsheetFile";
import { ClassRecord } from "./ClassRecord";

// jsdom can't measure text.
vi.mock("@/features/professor/lib/fittingWidth", () => ({ getFittingWidth: vi.fn(() => 100) }));
vi.mock("@/lib/dom/downloadFile", () => ({ downloadFile: vi.fn() }));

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
    Record = ClassRecord,
    ...props
} = {}) {
    const server = fakeApi({
        "GET /classes/:id/students": () => ({ data: roster }),
        "GET /classes/:id/score-changes": () => ({ data: [] }),
        ...routes,
    });
    const router = createMemoryRouter(
        [
            {
                path: "*",
                element: <Record schoolClass={schoolClass} questions={[]} {...props} />,
            },
        ],
        { initialEntries: ["/professor/classes", entry], initialIndex: 1 },
    );
    render(<RouterProvider router={router} />);
    return { ...server, router };
}

const saveButton = () => screen.getByRole("button", { name: /^Save \d+ changes?$/ });
// hidden: an open dialog hides the page from screen readers, not from these checks.
const grid = (term = "Prelim") => screen.getByRole("grid", { name: `${term} sheet`, hidden: true });
const findGrid = (term = "Prelim") => screen.findByRole("grid", { name: `${term} sheet` });
const press = (target, key, extra = {}) => fireEvent.keyDown(target, { key, ...extra });

// The cell under a column heading (a task's title, a date, "Prelim grade"),
// in a student's row or the "title" or "items" row.
function cellOf(row, heading, term = "Prelim") {
    const sheet = grid(term);
    const head = [...sheet.querySelectorAll('[data-cell^="title|"]')].find(
        (cell) => cell.querySelector("[title]")?.title === heading,
    );
    if (!head) throw new Error(`No column "${heading}"`);
    const column = head.dataset.cell.split("|")[1];
    const rowId =
        row === "title" || row === "items"
            ? row
            : within(sheet)
                  .getByRole("rowheader", { name: row, hidden: true })
                  .dataset.cell.split("|")[0];
    return sheet.querySelector(`[data-cell="${rowId}|${column}"]`);
}

// What a cell shows, without the words only screen readers hear.
function textOf(row, heading, term) {
    const copy = cellOf(row, heading, term).cloneNode(true);
    copy.querySelectorAll(".sr-only").forEach((item) => item.remove());
    return copy.textContent;
}

// Chooses a cell, as a click does.
function choose(cell) {
    fireEvent.pointerDown(cell, { button: 0, pointerType: "mouse" });
    fireEvent.pointerUp(cell);
    return cell;
}

// Types a value into a cell: choose it, type (which replaces it), Enter.
function enter(row, heading, value, term) {
    const cell = choose(cellOf(row, heading, term));
    press(cell, value.slice(0, 1) || "x");
    const editor = cell.querySelector("input");
    fireEvent.change(editor, { target: { value } });
    press(editor, "Enter");
}

describe("ClassRecord", () => {
    it("tells the page how many changes each term hasn't saved, only when the counts change", async () => {
        const onUnsavedChange = vi.fn();
        renderRecord({ onUnsavedChange });
        await findGrid();
        enter("Ben Dela Cruz", "Lab 1", "20");
        await waitFor(() => expect(onUnsavedChange).toHaveBeenLastCalledWith({ prelim: 1 }));
        const told = onUnsavedChange.mock.calls.length;

        // Another value in the same cell is still one change.
        enter("Ben Dela Cruz", "Lab 1", "25");
        await act(async () => {});
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("25");
        expect(onUnsavedChange).toHaveBeenCalledTimes(told);

        // Typed back to the saved score, nothing is left to save.
        enter("Ana Cruz", "Lab 1", "40");
        await waitFor(() => expect(onUnsavedChange).toHaveBeenLastCalledWith({ prelim: 2 }));
        enter("Ana Cruz", "Lab 1", "45");
        await waitFor(() => expect(onUnsavedChange).toHaveBeenLastCalledWith({ prelim: 1 }));
        choose(cellOf("Ben Dela Cruz", "Lab 1"));
        press(document.activeElement, "Delete");
        await waitFor(() => expect(onUnsavedChange).toHaveBeenLastCalledWith({}));
    });

    it("lays out a term's sheet: the groups, the items and task rows, the scores, the computed columns and the footer", async () => {
        renderRecord();
        const sheet = await findGrid();

        // The group row and the computed column both name the criterion.
        expect(within(sheet).getAllByRole("columnheader", { name: /^Labs/ })).toHaveLength(2);
        expect(textOf("title", "Lab 1")).toBe("Lab 1");
        expect(textOf("items", "Lab 1")).toBe("50");
        expect(textOf("Ana Cruz", "Lab 1")).toBe("45");
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("");
        // Ana: 45/50 = 90 on Labs, the only criterion with a score, so 90.
        expect(textOf("Ana Cruz", "Prelim grade")).toBe("90");
        expect(textOf("Ben Dela Cruz", "Prelim grade")).toBe("—");
        expect(within(sheet).getByText("Official grades only.")).toBeTruthy();
        expect(within(sheet).getByText("1 at or above")).toBeTruthy();
        expect(within(sheet).getByText("CO1: Attained")).toBeTruthy();
        expect(within(sheet).getByRole("rowheader", { name: "Attainment" })).toBeTruthy();
        expect(saveButton().disabled).toBe(true);
        // Only the cell being edited is a text box.
        expect(sheet.querySelectorAll("input")).toHaveLength(0);
    });

    it("chooses a cell first: typing replaces it, F2 edits it, Esc keeps it as it was, Enter keeps the typing", async () => {
        renderRecord();
        await findGrid();
        const ana = choose(cellOf("Ana Cruz", "Lab 1"));
        expect(ana.getAttribute("tabindex")).toBe("0");
        expect(screen.getByLabelText("Ana Cruz · Lab 1 · out of 50")).toBeTruthy();

        press(ana, "4");
        const editor = ana.querySelector("input");
        expect(editor.value).toBe("4");
        expect(editor.getAttribute("aria-label")).toBe("Lab 1 for Ana Cruz");
        press(editor, "Escape");
        expect(ana.querySelector("input")).toBeNull();
        expect(textOf("Ana Cruz", "Lab 1")).toBe("45");

        press(ana, "F2");
        expect(ana.querySelector("input").value).toBe("45");
        fireEvent.change(ana.querySelector("input"), { target: { value: "46" } });
        press(ana.querySelector("input"), "Enter");
        expect(textOf("Ana Cruz", "Lab 1")).toBe("46");
        expect(document.activeElement).toBe(cellOf("Ben Dela Cruz", "Lab 1"));
        expect(saveButton().getAttribute("aria-label")).toBe("Save 1 change");
    });

    it("moves with the arrows, onto the computed columns too, and down with Enter from the task rows", async () => {
        renderRecord();
        await findGrid();
        const title = choose(cellOf("title", "Lab 1"));
        press(title, "Enter");
        press(title.querySelector("input"), "Enter");
        expect(document.activeElement).toBe(cellOf("Ana Cruz", "Lab 1"));
        press(document.activeElement, "ArrowUp");
        press(document.activeElement, "ArrowUp");
        expect(document.activeElement).toBe(cellOf("items", "Lab 1"));
        press(document.activeElement, "Enter");
        press(cellOf("items", "Lab 1").querySelector("input"), "Enter");
        expect(document.activeElement).toBe(cellOf("Ana Cruz", "Lab 1"));
        // The + columns' cells under the task rows are skipped.
        press(document.activeElement, "ArrowRight");
        expect(document.activeElement).toBe(cellOf("Ana Cruz", "Lab 1 %"));
        press(document.activeElement, "End");
        expect(document.activeElement).toBe(cellOf("Ana Cruz", "Prelim grade"));
        press(document.activeElement, "7");
        expect(screen.getByText("This column is worked out from the scores.")).toBeTruthy();
    });

    it("adds a criterion's next task with its + column, and saves it with its scores in one save", async () => {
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
        await findGrid();

        choose(screen.getByRole("columnheader", { name: "Add Exam 1" }));
        // The new task's Number of items is chosen.
        expect(document.activeElement).toBe(cellOf("items", "Exam 1"));
        enter("items", "Exam 1", "100");
        enter("title", "Exam 1", "Prelim Exam");
        enter("Ana Cruz", "Prelim Exam", "88");
        // Typed cells count at once: Ana's Prelim grade is 90 × 0.6 + 88 × 0.4.
        expect(textOf("Ana Cruz", "Prelim grade")).toBe("89.2");
        expect(saveButton().getAttribute("aria-label")).toBe("Save 2 changes");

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
        expect(textOf("Ana Cruz", "Prelim Exam")).toBe("88");
        expect(saveButton().getAttribute("aria-label")).toBe("Save 0 changes");
    });

    it("refuses a score above the maximum before saving: marked, its message outside the cell, counted on its sheet's tab", async () => {
        const server = renderRecord();
        await findGrid();

        enter("Ben Dela Cruz", "Lab 1", "51");
        const ben = cellOf("Ben Dela Cruz", "Lab 1");
        expect(ben.getAttribute("aria-invalid")).toBe("true");
        expect(ben.textContent).not.toContain("Enter a score");
        choose(ben);
        expect(screen.getByRole("status", { name: "Sheet message" }).textContent).toContain(
            "Enter a score between 0 and 50.",
        );
        expect(screen.getByRole("tab", { name: /Prelim/ }).textContent).toContain("1 cells to fix");
        await act(async () => fireEvent.click(saveButton()));

        choose(cellOf("Ana Cruz", "Lab 1"));
        expect(
            screen.getByText("Fix the marked cells, then save again. Nothing was saved."),
        ).toBeTruthy();
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(0);
    });

    it("asks for a new task's name and number of items when it's saved without them", async () => {
        renderRecord({ roster: [student(10, "Ana Cruz", 45)] });
        await findGrid();
        choose(screen.getByRole("columnheader", { name: "Add Exam 1" }));
        enter("Ana Cruz", "Exam 1", "40");
        enter("title", "Exam 1", " ");
        await act(async () => fireEvent.click(saveButton()));

        choose(grid().querySelector('[data-cell="title|task:new-1"]'));
        expect(screen.getByRole("status", { name: "Sheet message" }).textContent).toContain(
            "Please enter a task name.",
        );
        choose(grid().querySelector('[data-cell="items|task:new-1"]'));
        expect(screen.getByRole("status", { name: "Sheet message" }).textContent).toContain(
            "Please enter a whole-number maximum score greater than zero.",
        );
    });

    it("shows the API's message on the cell it refused, with the reason sent along", async () => {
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
        await findGrid();

        enter("items", "Lab 1", "46");
        enter("Ana Cruz", "Lab 1", "44");
        fireEvent.change(screen.getByLabelText("Reason for changing saved scores (optional)"), {
            target: { value: "Rubric fixed" },
        });
        await act(async () => fireEvent.click(saveButton()));

        expect(server.callsTo("PUT", "/classes/4/record")[0].body.reason).toBe("Rubric fixed");
        expect(
            screen.getByText("Fix the marked cells, then save again. Nothing was saved."),
        ).toBeTruthy();
        choose(cellOf("items", "Lab 1"));
        expect(screen.getByRole("status", { name: "Sheet message" }).textContent).toContain(
            "Some scores are higher than this maximum.",
        );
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
        await findGrid();

        enter("Ana Cruz", "Lab 1", "44");
        enter("Ben Dela Cruz", "Lab 1", "30");
        await act(async () => fireEvent.click(saveButton()));

        expect(textOf("Ana Cruz", "Lab 1")).toBe("47");
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("30");
        expect(
            screen.getByText(
                "Some scores were changed elsewhere. Nothing was saved; check them and save again.",
            ),
        ).toBeTruthy();
        choose(cellOf("Ana Cruz", "Lab 1"));
        expect(screen.getByRole("status", { name: "Sheet message" }).textContent).toContain(
            "This was changed since you opened it",
        );
    });

    it("keeps unsaved cells and each sheet's chosen cell across sheets, and discards them all after asking", async () => {
        renderRecord();
        await findGrid();
        enter("Ben Dela Cruz", "Lab 1", "30");
        choose(cellOf("Ana Cruz", "Lab 1"));

        fireEvent.click(screen.getByRole("tab", { name: "Midterm" }));
        expect(await findGrid("Midterm")).toBeTruthy();
        fireEvent.click(screen.getByRole("tab", { name: "Prelim" }));
        await findGrid();
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("30");
        expect(cellOf("Ana Cruz", "Lab 1").getAttribute("tabindex")).toBe("0");

        fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
        const dialog = await screen.findByRole("alertdialog");
        expect(within(dialog).getByText("Discard 1 unsaved change?")).toBeTruthy();
        fireEvent.click(within(dialog).getByRole("button", { name: "Discard changes" }));
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("");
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

    it("counts only the class's own terms on the Summary sheet (T-JM-164)", async () => {
        // Prelim, the only term now, and a lower score kept from when there was a Midterm.
        const ana = student(10, "Ana Cruz", 45);
        ana.grades.midterm = {
            labs: [{ id: 2, maxScore: 50, officialScore: 10, scoreUpdatedAt: "m10" }],
        };
        renderRecord({
            entry: "/professor/classes/4?tab=scores&term=summary",
            roster: [ana],
            schoolClass: {
                ...CLASS,
                gradingPeriods: "whole-course",
                tasks: [LAB, { ...LAB, id: 2, term: "midterm", title: "Lab 2" }],
            },
        });
        const summary = await screen.findByRole("region", { name: "Summary sheet" });

        const cellsOf = (name) =>
            within(within(summary).getByRole("rowheader", { name }).closest("tr"))
                .getAllByRole("cell")
                .map((cell) => cell.textContent);
        expect(cellsOf("Ana Cruz")).toEqual(["90", "90", "90"]);
        expect(cellsOf("Pass rate").slice(0, 2)).toEqual(["100%", "100%"]);
    });

    it("sorts the Summary sheet once and highlights a grade below passing in words (T-JM-96)", async () => {
        renderRecord({
            entry: "/professor/classes/4?tab=scores&term=summary",
            roster: [...ROSTER, student(12, "Cara Lim", 10)],
        });
        const summary = await screen.findByRole("region", { name: "Summary sheet" });
        const names = () =>
            within(summary)
                .getAllByRole("rowheader")
                .map((cell) => cell.textContent)
                .filter((name) => ["Ana Cruz", "Ben Dela Cruz", "Cara Lim"].includes(name));
        expect(names()).toEqual(["Ana Cruz", "Ben Dela Cruz", "Cara Lim"]);

        fireEvent.click(within(summary).getByRole("button", { name: "Menu for Final grade" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "Sort highest first" }));
        // Ana 90, Cara 20; Ben has no grade, so last either way.
        expect(names()).toEqual(["Ana Cruz", "Cara Lim", "Ben Dela Cruz"]);
        const cara = within(summary).getByRole("rowheader", { name: "Cara Lim" }).closest("tr");
        expect(within(cara).getAllByText("Below passing")).toHaveLength(2);
        expect(
            within(summary)
                .getByRole("columnheader", { name: /^Final grade/ })
                .getAttribute("aria-sort"),
        ).toBe("descending");
    });

    it("edits a task's details from its menu, as one unsaved change undo takes back (T-JM-96)", async () => {
        const server = renderRecord({
            routes: { "PUT /classes/:id/record": () => ({ data: { tasks: [], scores: [] } }) },
        });
        await findGrid();
        fireEvent.click(screen.getByRole("button", { name: "Menu for Lab 1" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "Edit details…" }));
        const dialog = await screen.findByRole("dialog");
        fireEvent.change(within(dialog).getByLabelText("Task name"), {
            target: { value: "Lab 1 · Forms" },
        });
        fireEvent.change(within(dialog).getByLabelText("Description (optional)"), {
            target: { value: "Pairs" },
        });
        fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));

        expect(textOf("title", "Lab 1 · Forms")).toBe("Lab 1 · Forms");
        expect(saveButton().getAttribute("aria-label")).toBe("Save 1 change");
        fireEvent.click(screen.getByRole("button", { name: "Undo" }));
        expect(textOf("title", "Lab 1")).toBe("Lab 1");
        fireEvent.click(screen.getByRole("button", { name: "Redo" }));
        await act(async () => fireEvent.click(saveButton()));
        expect(server.callsTo("PUT", "/classes/4/record")[0].body.tasks[0]).toMatchObject({
            id: 1,
            title: "Lab 1 · Forms",
            description: "Pairs",
        });
        expect(server.callsTo("PATCH", "/tasks/1")).toHaveLength(0);
    });

    it("deletes a task when the record is saved, after asking; until then it can be restored or undone (T-JM-96)", async () => {
        const server = renderRecord({
            routes: {
                "PUT /classes/:id/record": () => ({
                    data: { tasks: [], scores: [], deletedTasks: [1], deletedSessions: [] },
                }),
            },
        });
        await findGrid();
        const deleteLab = async () => {
            fireEvent.click(screen.getByRole("button", { name: "Menu for Lab 1" }));
            fireEvent.click(await screen.findByRole("menuitem", { name: "Delete task…" }));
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
        expect(cellOf("title", "Lab 1").textContent).toContain("(deleted when you save)");
        const ana = choose(cellOf("Ana Cruz", "Lab 1"));
        expect(ana.getAttribute("aria-readonly")).toBe("true");
        press(ana, "9");
        expect(ana.querySelector("input")).toBeNull();
        // Left out of the grades: Ana has no Prelim grade without Lab 1.
        expect(textOf("Ana Cruz", "Prelim grade")).toBe("—");
        expect(saveButton().getAttribute("aria-label")).toBe("Save 1 change");

        fireEvent.click(screen.getByRole("button", { name: "Menu for Lab 1" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "Restore task" }));
        expect(saveButton().getAttribute("aria-label")).toBe("Save 0 changes");

        await deleteLab();
        press(cellOf("Ana Cruz", "Lab 1"), "z", { ctrlKey: true });
        expect(saveButton().getAttribute("aria-label")).toBe("Save 0 changes");
        press(cellOf("Ana Cruz", "Lab 1"), "y", { ctrlKey: true });
        await act(async () => fireEvent.click(saveButton()));

        expect(server.callsTo("PUT", "/classes/4/record")[0].body.deletedTasks).toEqual([
            { id: 1, updatedAt: "t1" },
        ]);
        expect(screen.getByText("Saved.")).toBeTruthy();
        expect(grid().querySelector('[data-cell="title|task:1"]')).toBeNull();
    });

    describe("once a right-clicked column is gone (T-JM-207)", () => {
        async function openMenu(heading) {
            await findGrid();
            fireEvent.contextMenu(cellOf("title", heading));
            return screen.findByRole("menu");
        }

        it("keeps working after its task is deleted and saved", async () => {
            renderRecord({
                routes: {
                    "PUT /classes/:id/record": () => ({
                        data: { tasks: [], scores: [], deletedTasks: [1], deletedSessions: [] },
                    }),
                },
            });
            const menu = await openMenu("Lab 1");
            fireEvent.click(within(menu).getByRole("menuitem", { name: "Delete task…" }));
            const dialog = await screen.findByRole("alertdialog");
            fireEvent.click(within(dialog).getByRole("button", { name: "Delete task" }));
            await act(async () => fireEvent.click(saveButton()));

            expect(screen.getByText("Saved.")).toBeTruthy();
            expect(grid().querySelector('[data-cell="title|task:1"]')).toBeNull();
            expect(cellOf("Ana Cruz", "Prelim grade")).toBeTruthy();
        });

        it("keeps working after its criterion's columns are hidden", async () => {
            renderRecord();
            const menu = await openMenu("Lab 1");
            fireEvent.click(within(menu).getByRole("menuitem", { name: "Hide the Labs columns" }));

            expect(grid().querySelector('[data-cell="title|task:1"]')).toBeNull();
            expect(cellOf("Ana Cruz", "Prelim grade")).toBeTruthy();
        });

        it("keeps working on another term's sheet", async () => {
            renderRecord();
            const menu = await openMenu("Lab 1");
            fireEvent.keyDown(menu, { key: "Escape" });
            fireEvent.click(screen.getByRole("tab", { name: "Midterm", hidden: true }));

            expect(await findGrid("Midterm")).toBeTruthy();
        });
    });

    it("puts the Number of items row below the task names from the ⋯ menu, and remembers it in this browser", async () => {
        renderRecord();
        const sheet = await findGrid();
        const order = () =>
            [...sheet.querySelectorAll('[data-cell$="|name"]')]
                .slice(0, 2)
                .map((cell) => cell.textContent.trim());
        expect(order()).toEqual(["Number of items", "Task"]);

        fireEvent.click(screen.getByRole("button", { name: "More" }));
        fireEvent.click(await screen.findByRole("menuitemradio", { name: "Below the task names" }));

        expect(order()).toEqual(["Task", "Number of items"]);
        expect(localStorage.getItem("compugrade-record-items-row")).toBe("below");
    });

    it("says students show once they join, and still takes tasks", async () => {
        renderRecord({ roster: [] });
        const sheet = await findGrid();

        expect(
            within(sheet).getByText("Students show here once they join the class."),
        ).toBeTruthy();
        expect(within(sheet).getByRole("columnheader", { name: "Add Lab 2" })).toBeTruthy();
    });

    it("says there are no course outcomes in the footer, without an empty Attainment row", async () => {
        renderRecord({ schoolClass: { ...CLASS, courseOutcomes: [] } });
        const sheet = await findGrid();
        expect(within(sheet).queryByRole("rowheader", { name: "Attainment" })).toBeNull();
        expect(
            within(sheet).getByText(
                "No course outcomes yet. Mark criteria as course outcomes in Class settings.",
            ),
        ).toBeTruthy();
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

        it("shows the term's sessions, each mark as its count, and the term's absences and status", async () => {
            withSessions();
            const sheet = await findGrid();

            expect(within(sheet).getByRole("columnheader", { name: /Aug 18/ })).toBeTruthy();
            expect(within(sheet).queryByRole("columnheader", { name: /Oct 6/ })).toBeNull();
            expect(textOf("Ana Cruz", "Aug 18")).toBe("1");
            expect(textOf("Ben Dela Cruz", "Aug 18")).toBe("0");
            expect(cellOf("Ben Dela Cruz", "Aug 18").className).toContain(
                "text-record-muted-foreground",
            );
            // Ana: 1 absence on the Prelim; the Midterm's late isn't counted here.
            expect(textOf("Ana Cruz", "Absences")).toBe("1");
            expect(textOf("Ana Cruz", "Status")).toBe("Active");
        });

        it("adds today's session with its + column, everyone present, and saves it with its marks in the one save", async () => {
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
                                heldOn: "2026-11-11",
                                marks: {},
                            },
                        ],
                        marks: [{ sessionId: 9, enrolmentId: 10, status: "late" }],
                    },
                }),
            });
            await findGrid();

            choose(screen.getByRole("columnheader", { name: "Add today, Nov 11" }));
            const date = grid().querySelector('[data-cell="title|session:session-1"]');
            expect(document.activeElement).toBe(date);
            expect(date.textContent).toContain("2026-11-11");
            // A new date starts with every student present (T-JM-88). The next
            // meeting after it falls on a weekday the sessions used (Tuesday).
            const ana = grid().querySelector('[data-cell="10|session:session-1"]');
            const ben = grid().querySelector('[data-cell="11|session:session-1"]');
            expect(ben.textContent.replace(" Unsaved", "")).toBe("0");
            choose(ana);
            press(ana, "l");
            press(ana.querySelector("input"), "Enter");
            expect(ana.textContent).toContain("0.5");
            expect(textOf("Ana Cruz", "Absences")).toBe("1.5");
            expect(saveButton().getAttribute("aria-label")).toBe("Save 3 changes");
            expect(
                screen.getByRole("columnheader", { name: "Add the next meeting, Nov 17" }),
            ).toBeTruthy();

            await act(async () => fireEvent.click(saveButton()));

            expect(server.callsTo("PUT", "/classes/4/record")[0].body).toMatchObject({
                sessions: [{ key: "session-1", term: "prelim", heldOn: "2026-11-11" }],
                marks: [
                    { sessionId: "session-1", enrolmentId: 10, status: "late" },
                    { sessionId: "session-1", enrolmentId: 11, status: "present" },
                ],
            });
            expect(screen.getByText("Saved.")).toBeTruthy();
        });

        it("shows the newer mark when it was changed elsewhere, keeps the other cells, and saves them next", async () => {
            let saves = 0;
            const server = withSessions({
                "PUT /classes/:id/record": ({ body }) => {
                    saves += 1;
                    if (saves > 1) {
                        return { data: { tasks: [], scores: [], sessions: [], marks: body.marks } };
                    }
                    return {
                        status: 409,
                        data: {
                            message: "This was changed since you opened it.",
                            current: {
                                tasks: [],
                                scores: [],
                                marks: [{ sessionId: 7, enrolmentId: 10, status: "late" }],
                            },
                        },
                    };
                },
            });
            await findGrid();

            enter("Ana Cruz", "Aug 18", "P");
            enter("Ben Dela Cruz", "Aug 18", "A");
            await act(async () => fireEvent.click(saveButton()));

            expect(server.callsTo("PUT", "/classes/4/record")[0].body.marks).toEqual([
                { sessionId: 7, enrolmentId: 10, status: "present", was: "absent" },
                { sessionId: 7, enrolmentId: 11, status: "absent", was: "present" },
            ]);
            expect(textOf("Ana Cruz", "Aug 18")).toBe("0.5");
            expect(textOf("Ben Dela Cruz", "Aug 18")).toBe("1");
            expect(
                screen.getByText(
                    "Some scores or attendance were changed elsewhere. Nothing was saved; check them and save again.",
                ),
            ).toBeTruthy();
            choose(cellOf("Ana Cruz", "Aug 18"));
            expect(screen.getByRole("status", { name: "Sheet message" }).textContent).toContain(
                "This was changed since you opened it",
            );

            // Typed again, it is compared with the newer mark.
            enter("Ana Cruz", "Aug 18", "P");
            await act(async () => fireEvent.click(saveButton()));
            expect(server.callsTo("PUT", "/classes/4/record")[1].body.marks).toEqual([
                { sessionId: 7, enrolmentId: 11, status: "absent", was: "present" },
                { sessionId: 7, enrolmentId: 10, status: "present", was: "late" },
            ]);
            expect(screen.getByText("Saved.")).toBeTruthy();
        });

        it("refuses a mark that isn't one, and a date the class already has", async () => {
            const server = withSessions();
            await findGrid();

            enter("Ana Cruz", "Aug 18", "x");
            choose(cellOf("Ana Cruz", "Aug 18"));
            expect(screen.getByRole("status", { name: "Sheet message" }).textContent).toContain(
                "Type P, L or A (or 0, 0.5 or 1).",
            );
            choose(screen.getByRole("columnheader", { name: "Add today, Nov 11" }));
            const date = grid().querySelector('[data-cell="title|session:session-1"]');
            press(date, "F2");
            fireEvent.change(date.querySelector("input"), { target: { value: "2026-08-18" } });
            press(date.querySelector("input"), "Enter");
            await act(async () => fireEvent.click(saveButton()));

            choose(grid().querySelector('[data-cell="title|session:session-1"]'));
            expect(screen.getByRole("status", { name: "Sheet message" }).textContent).toContain(
                "This class already has a session on that date.",
            );
            expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(0);
        });

        it("edits in the bar on a touch screen: a second tap, Done, and P, L or A for a mark (T-JM-96)", async () => {
            withSessions();
            await findGrid();
            const tap = (cell) => fireEvent.pointerDown(cell, { button: 0, pointerType: "touch" });

            const ben = cellOf("Ben Dela Cruz", "Lab 1");
            tap(ben);
            expect(ben.querySelector("input")).toBeNull();
            tap(ben);
            const bar = screen.getByLabelText("Ben Dela Cruz · Lab 1 · out of 50");
            expect(document.activeElement).toBe(bar);
            // Two quick taps are a double-click too, which only a mouse edits with.
            fireEvent.doubleClick(ben);
            expect(ben.querySelector("input")).toBeNull();
            expect(document.activeElement).toBe(bar);
            fireEvent.change(bar, { target: { value: "33" } });
            fireEvent.click(screen.getByRole("button", { name: "Done" }));
            expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("33");

            tap(cellOf("Ana Cruz", "Aug 18"));
            fireEvent.click(screen.getByRole("button", { name: "Late" }));
            expect(textOf("Ana Cruz", "Aug 18")).toBe("0.5");
            // On to the next student, ready for the next mark.
            expect(screen.getByLabelText("Ben Dela Cruz · Aug 18 · P, L or A")).toBeTruthy();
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
            await findGrid();
            const deleteIt = async () => {
                fireEvent.click(screen.getByRole("button", { name: "Menu for Aug 18" }));
                fireEvent.click(await screen.findByRole("menuitem", { name: "Delete session…" }));
                const dialog = await screen.findByRole("alertdialog");
                expect(within(dialog).getByText("Delete the session on Aug 18?")).toBeTruthy();
                expect(
                    within(dialog).getByText("Its marks are deleted too when you save."),
                ).toBeTruthy();
                fireEvent.click(within(dialog).getByRole("button", { name: "Delete session" }));
            };

            await deleteIt();
            expect(server.callsTo("DELETE", "/class-sessions/7")).toHaveLength(0);
            // Ana's absence was on it: her Prelim absences drop to 0 before saving.
            expect(textOf("Ana Cruz", "Absences")).toBe("0");
            fireEvent.click(screen.getByRole("button", { name: "Menu for Aug 18" }));
            fireEvent.click(await screen.findByRole("menuitem", { name: "Restore session" }));
            expect(textOf("Ana Cruz", "Absences")).toBe("1");

            await deleteIt();
            await act(async () => fireEvent.click(saveButton()));
            expect(server.callsTo("PUT", "/classes/4/record")[0].body.deletedSessions).toEqual([
                { id: 7 },
            ]);
        });
    });
});

// Working faster (spec/roles/professor.md §11, T-JM-88, T-JM-96).
describe("ClassRecord shortcuts", () => {
    const ROSTER3 = [
        student(10, "Ana Cruz", 45),
        student(11, "Ben Dela Cruz", null),
        student(12, "Cara Lim", 10),
    ];
    const lab = (name) => cellOf(name, "Lab 1");

    it("selects a block with Shift and an arrow, fills it down, and undoes and redoes", async () => {
        renderRecord({ roster: ROSTER3 });
        await findGrid();
        choose(lab("Ana Cruz"));
        press(lab("Ana Cruz"), "ArrowDown", { shiftKey: true });
        press(lab("Ben Dela Cruz"), "ArrowDown", { shiftKey: true });
        expect(screen.getByText("Cara Lim · Lab 1 · out of 50 · 3 cells selected")).toBeTruthy();
        expect(lab("Ben Dela Cruz").getAttribute("aria-selected")).toBe("true");

        press(lab("Cara Lim"), "d", { ctrlKey: true });
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("45");
        expect(textOf("Cara Lim", "Lab 1")).toBe("45");
        expect(saveButton().getAttribute("aria-label")).toBe("Save 2 changes");

        press(lab("Cara Lim"), "z", { ctrlKey: true });
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("");
        expect(textOf("Cara Lim", "Lab 1")).toBe("10");
        fireEvent.click(screen.getByRole("button", { name: "Redo" }));
        expect(textOf("Cara Lim", "Lab 1")).toBe("45");
        fireEvent.click(screen.getByRole("button", { name: "Undo" }));
        expect(textOf("Cara Lim", "Lab 1")).toBe("10");
    });

    it("takes one undo step per entered cell, not per key", async () => {
        renderRecord({ roster: ROSTER3 });
        await findGrid();
        const ben = choose(lab("Ben Dela Cruz"));
        press(ben, "1");
        fireEvent.change(ben.querySelector("input"), { target: { value: "12" } });
        fireEvent.change(ben.querySelector("input"), { target: { value: "123" } });
        press(ben.querySelector("input"), "Enter");
        press(document.activeElement, "z", { ctrlKey: true });
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("");
    });

    describe("a value typed but not entered yet (T-JM-208)", () => {
        const BEN_LAB = "Ben Dela Cruz · Lab 1 · out of 50";

        // Types into the field above the sheet, without Enter or Done.
        function typeInBar(value) {
            choose(cellOf("Ben Dela Cruz", "Lab 1"));
            const bar = screen.getByLabelText(BEN_LAB);
            act(() => bar.focus());
            fireEvent.change(bar, { target: { value } });
            return bar;
        }

        it("is kept from the field above the sheet when another cell is pressed, and typing there leaves it", async () => {
            renderRecord();
            await findGrid();
            typeInBar("33");
            // A tap that scrolls the sheet moves the choice, not the focus.
            fireEvent.pointerDown(cellOf("Ana Cruz", "Lab 1"), {
                button: 0,
                pointerType: "touch",
            });
            expect(saveButton().textContent).toContain("1");
            fireEvent.change(screen.getByLabelText("Ana Cruz · Lab 1 · out of 50"), {
                target: { value: "46" },
            });
            choose(cellOf("Ben Dela Cruz", "Lab 1"));

            expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("33");
            expect(textOf("Ana Cruz", "Lab 1")).toBe("46");
            expect(saveButton().textContent).toContain("2");
        });

        it("is kept when the field is left, as one undo step", async () => {
            renderRecord();
            await findGrid();
            const bar = typeInBar("33");
            act(() => bar.blur());
            expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("33");
            expect(saveButton().disabled).toBe(false);

            fireEvent.click(screen.getByRole("button", { name: "Undo" }));
            expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("");
            expect(screen.getByRole("button", { name: "Undo" }).disabled).toBe(true);
        });

        it("is dropped with Esc, also once the field is left", async () => {
            renderRecord();
            await findGrid();
            const bar = typeInBar("33");
            press(bar, "Escape");
            act(() => bar.blur());
            expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("");
            expect(saveButton().disabled).toBe(true);
        });

        it("leaves a cell open for typing when the focus comes from the field", async () => {
            renderRecord();
            await findGrid();
            const cell = choose(cellOf("Ben Dela Cruz", "Lab 1"));
            act(() => screen.getByLabelText(BEN_LAB).focus());
            fireEvent.doubleClick(cell);
            expect(document.activeElement).toBe(cell.querySelector("input"));
        });

        it.each([
            ["the field above the sheet", () => typeInBar("33")],
            [
                "its cell",
                () => {
                    const cell = choose(cellOf("Ben Dela Cruz", "Lab 1"));
                    press(cell, "3");
                    fireEvent.change(cell.querySelector("input"), { target: { value: "33" } });
                },
            ],
        ])(
            "is kept from %s when a + column adds a task, each its own undo step",
            async (_, type) => {
                renderRecord();
                await findGrid();
                type();
                choose(screen.getByRole("columnheader", { name: "Add Lab 2" }));
                expect(textOf("title", "Lab 2")).toBe("Lab 2");
                expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("33");

                const undo = screen.getByRole("button", { name: "Undo" });
                fireEvent.click(undo);
                expect(screen.queryByRole("columnheader", { name: "Add Lab 2" })).toBeTruthy();
                expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("33");
                fireEvent.click(undo);
                expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("");
                expect(undo.disabled).toBe(true);
            },
        );

        it("keeps a tap on the cell it began on, when the bars above grow and move the sheet under it", async () => {
            renderRecord();
            await findGrid();
            typeInBar("33");
            const ana = cellOf("Ana Cruz", "Lab 1");
            const menu = screen.getByRole("button", { name: "Menu for Lab 1" });
            fireEvent.pointerDown(ana, { button: 0, pointerType: "touch" });
            // The browser ends the tap on what is under the finger by then.
            fireEvent.mouseDown(menu, { detail: 1 });
            fireEvent.click(menu, { detail: 1 });
            expect(screen.queryByRole("menu")).toBeNull();
            expect(document.activeElement).toBe(ana);

            // The menu's own tap still opens it.
            fireEvent.pointerDown(menu, { button: 0, pointerType: "touch" });
            fireEvent.mouseDown(menu, { detail: 1 });
            fireEvent.click(menu, { detail: 1 });
            expect(await screen.findByRole("menuitem", { name: "Edit details…" })).toBeTruthy();
        });

        it("counts for the task a + column adds: a typed name isn't used twice, and its number of items goes along", async () => {
            renderRecord();
            await findGrid();
            const type = (cell, value) => {
                press(choose(cell), "x");
                fireEvent.change(cell.querySelector("input"), { target: { value } });
            };
            type(cellOf("items", "Lab 1"), "40");
            choose(screen.getByRole("columnheader", { name: "Add Lab 2" }));
            expect(textOf("items", "Lab 2")).toBe("40");

            type(cellOf("title", "Lab 2"), "Lab 3");
            choose(screen.getByRole("columnheader", { name: "Add Lab 3" }));
            expect(textOf("title", "Lab 3")).toBe("Lab 3");
            expect(textOf("title", "Lab 4")).toBe("Lab 4");
        });
    });

    it("copies the block as rows and tabs, clears it with Delete, and counts, sums and averages it", async () => {
        renderRecord({ roster: ROSTER3 });
        await findGrid();
        choose(lab("Ana Cruz"));
        press(lab("Ana Cruz"), "ArrowDown", { shiftKey: true });
        press(lab("Ben Dela Cruz"), "ArrowDown", { shiftKey: true });
        expect(screen.getByText("Count 2 · Sum 55 · Average 27.5")).toBeTruthy();
        let copied = "";
        fireEvent.copy(lab("Cara Lim"), {
            clipboardData: { setData: (type, text) => (copied = text) },
        });
        expect(copied).toBe("45\n\n10");
        press(lab("Cara Lim"), "Delete");
        expect(textOf("Ana Cruz", "Lab 1")).toBe("");
        expect(textOf("Cara Lim", "Lab 1")).toBe("");
        press(lab("Cara Lim"), "Escape");
        expect(lab("Ana Cruz").getAttribute("aria-selected")).toBeNull();
    });

    it("pastes a block one value per task, past the + columns, and refuses one that reaches hidden columns", async () => {
        const twoTasks = {
            ...CLASS,
            tasks: [
                LAB,
                {
                    ...LAB,
                    id: 2,
                    criterionKey: "exam",
                    title: "Exam",
                    maxScore: 100,
                    sequenceNumber: 1,
                },
            ],
        };
        renderRecord({ roster: ROSTER3, schoolClass: twoTasks });
        await findGrid();
        const paste = (cell, text) =>
            fireEvent.paste(cell, { clipboardData: { getData: () => text } });

        // From Excel, which has no + columns: Lab 1 then Exam, then one too many.
        choose(lab("Ana Cruz"));
        paste(lab("Ana Cruz"), "40\t80\t9\n41\t81\t9\n");
        expect(textOf("Ana Cruz", "Exam")).toBe("80");
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("41");
        expect(textOf("Ben Dela Cruz", "Exam")).toBe("81");
        expect(
            screen.getByText(
                "2 values weren't pasted: the block runs past the last task or the last student.",
            ),
        ).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Menu for the Exam columns" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "Hide the Exam columns" }));
        choose(lab("Cara Lim"));
        paste(lab("Cara Lim"), "1\t2\n");
        expect(textOf("Cara Lim", "Lab 1")).toBe("10");
        expect(
            screen.getByText(
                "This block reaches the hidden Exam columns. Show them first, then paste again, so each value lands on its own task.",
            ),
        ).toBeTruthy();
    });

    it("pastes rows by name, whatever their order, and lists the names it couldn't place", async () => {
        renderRecord({ roster: ROSTER3 });
        await findGrid();
        const cara = screen.getByRole("rowheader", { name: "Cara Lim" });
        choose(cara);
        fireEvent.paste(cara, {
            clipboardData: { getData: () => "lim, cara\t30\nDela Cruz Ben\t40\nNo One\t9\n" },
        });
        expect(textOf("Cara Lim", "Lab 1")).toBe("30");
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("40");
        expect(screen.getByText("Not pasted, no single student matches: No One.")).toBeTruthy();
    });

    it("fills a task's empty cells with 0 from its menu", async () => {
        renderRecord({ roster: ROSTER3 });
        await findGrid();
        fireEvent.click(screen.getByRole("button", { name: "Menu for Lab 1" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "Fill empty cells with 0" }));
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("0");
        expect(textOf("Ana Cruz", "Lab 1")).toBe("45");
    });

    it("adds the group's next task in one press, with its last number of items", async () => {
        renderRecord();
        await findGrid();
        choose(screen.getByRole("columnheader", { name: "Add Lab 2" }));
        expect(textOf("title", "Lab 2")).toBe("Lab 2");
        expect(textOf("items", "Lab 2")).toBe("50");
        expect(screen.getByRole("columnheader", { name: "Add Lab 3" })).toBeTruthy();
        expect(screen.getByRole("columnheader", { name: "Add Exam 1" })).toBeTruthy();
    });

    it("names a group's next task past every number the term uses, in every group (T-JM-199)", async () => {
        const tla = (id, criterionKey, title, term = "prelim") => ({
            ...LAB,
            id,
            criterionKey,
            title,
            term,
            sequenceNumber: id,
        });
        const schoolClass = {
            ...CLASS,
            rule: {
                criteria: [
                    { id: "co1", name: "TLA", weight: 0.4, children: [] },
                    { id: "co2", name: "TLA", weight: 0.4, children: [] },
                    { id: "co3", name: "TLA", weight: 0.2, children: [] },
                ],
                effectiveMultipliers: { co1: 0.4, co2: 0.4, co3: 0.2 },
            },
            courseOutcomes: [],
            tasks: [
                tla(1, "co1", "TLA.1"),
                tla(2, "co1", "TLA.4"),
                tla(3, "co2", "TLA.5"),
                tla(4, "co2", "TLA.8"),
                tla(5, "co1", "TLA.30", "midterm"),
            ],
        };
        renderRecord({
            schoolClass,
            roster: [],
            entry: "/professor/classes/4?tab=scores&term=prelim",
        });
        await findGrid();
        // Both groups, and the empty third one.
        expect(screen.getAllByRole("columnheader", { name: "Add TLA.9" })).toHaveLength(3);
        choose(screen.getAllByRole("columnheader", { name: "Add TLA.9" })[0]);
        expect(screen.getAllByRole("columnheader", { name: "Add TLA.10" })).toHaveLength(3);
    });

    it("marks a used task name as it's typed, and saves nothing until it's changed (T-JM-199)", async () => {
        const server = renderRecord();
        await findGrid();
        choose(screen.getByRole("columnheader", { name: "Add Exam 1" }));
        enter("items", "Exam 1", "100");
        enter("title", "Exam 1", "lab.1");
        const heading = cellOf("title", "lab.1");
        expect(heading.getAttribute("aria-invalid")).toBe("true");
        choose(heading);
        const message = screen.getByRole("status", { name: "Sheet message" });
        expect(message.textContent).toContain("Another task this term is already named Lab 1.");

        await act(async () => fireEvent.click(saveButton()));
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(0);

        enter("title", "lab.1", "Prelim Exam");
        expect(cellOf("title", "Prelim Exam").getAttribute("aria-invalid")).not.toBe("true");
    });

    it("collapses a group's columns and keeps the choice in this browser", async () => {
        renderRecord();
        await findGrid();
        fireEvent.click(screen.getByRole("button", { name: "Menu for the Labs columns" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "Hide the Labs columns" }));
        expect(grid().querySelector('[data-cell="10|task:1"]')).toBeNull();
        expect(screen.getByRole("columnheader", { name: "Show the Labs columns" })).toBeTruthy();
        expect(JSON.parse(localStorage.getItem("compugrade-record-collapsed"))).toEqual(["labs"]);
        choose(screen.getByRole("columnheader", { name: "Show the Labs columns" }));
        expect(grid().querySelector('[data-cell="10|task:1"]')).toBeTruthy();
    });

    it("sorts the rows once by the term grade, so typing doesn't move them, and marks a grade below passing in words", async () => {
        renderRecord({ roster: ROSTER3 });
        const sheet = await findGrid();
        const names = () =>
            within(sheet)
                .getAllByRole("rowheader")
                .map((cell) => cell.textContent)
                .filter((name) => ["Ana Cruz", "Ben Dela Cruz", "Cara Lim"].includes(name));

        fireEvent.click(screen.getByRole("button", { name: "Menu for Prelim grade" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "Sort lowest first" }));
        expect(names()).toEqual(["Cara Lim", "Ana Cruz", "Ben Dela Cruz"]);
        // Cara: 10/50 = 20, below 75.
        const cara = within(sheet).getByRole("rowheader", { name: "Cara Lim" }).closest("tr");
        expect(within(cara).getByText("Below passing")).toBeTruthy();

        enter("Cara Lim", "Lab 1", "50");
        expect(names()).toEqual(["Cara Lim", "Ana Cruz", "Ben Dela Cruz"]);
    });

    it("opens a heading's menu with Alt+Down, and moves down anywhere else (T-JM-212)", async () => {
        renderRecord();
        await findGrid();
        const heading = choose(cellOf("title", "Lab 1"));
        press(heading, "ArrowDown", { altKey: true });
        fireEvent.click(await screen.findByRole("menuitem", { name: "Edit details…" }));
        expect(await screen.findByRole("dialog", { name: /Lab 1/ })).toBeTruthy();
        press(document.activeElement, "Escape");
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

        // A score has no such menu.
        press(choose(cellOf("Ana Cruz", "Lab 1")), "ArrowDown", { altKey: true });
        expect(screen.queryByRole("menu")).toBeNull();
        expect(document.activeElement).toBe(cellOf("Ben Dela Cruz", "Lab 1"));
        // Down alone leaves the heading.
        press(choose(cellOf("title", "Lab 1")), "ArrowDown");
        expect(document.activeElement).toBe(cellOf("Ana Cruz", "Lab 1"));
    });

    it("goes on from the chosen cell with the arrow keys after a heading's menu closes (T-JM-212)", async () => {
        renderRecord();
        await findGrid();
        choose(cellOf("Ana Cruz", "Lab 1"));
        // The closed menu leaves the focus on its button.
        const button = screen.getByRole("button", { name: "Menu for Lab 1" });
        act(() => button.focus());
        press(button, "ArrowDown");
        expect(screen.queryByRole("menu")).toBeNull();
        expect(document.activeElement).toBe(cellOf("Ben Dela Cruz", "Lab 1"));
        act(() => button.focus());
        press(button, "ArrowUp");
        expect(screen.queryByRole("menu")).toBeNull();
        expect(document.activeElement).toBe(cellOf("Ana Cruz", "Lab 1"));
        // From the button too.
        choose(cellOf("title", "Lab 1"));
        act(() => button.focus());
        press(button, "ArrowDown", { altKey: true });
        expect(await screen.findByRole("menu")).toBeTruthy();
    });

    it("opens the keyboard shortcuts with Ctrl+/ and saves with Ctrl+S", async () => {
        const server = renderRecord({
            routes: { "PUT /classes/:id/record": () => ({ data: { tasks: [], scores: [] } }) },
        });
        await findGrid();
        const ben = choose(lab("Ben Dela Cruz"));
        press(ben, "/", { ctrlKey: true });
        expect(await screen.findByText("Copying and filling")).toBeTruthy();

        press(ben, "3");
        await act(async () => press(ben.querySelector("input"), "s", { ctrlKey: true }));
        await act(async () => new Promise((done) => requestAnimationFrame(done)));
        expect(server.callsTo("PUT", "/classes/4/record")[0].body.scores).toMatchObject([
            { taskId: 1, enrolmentId: 11, officialScore: "3" },
        ]);
    });

    it("asks before the tab closes with unsaved changes", async () => {
        renderRecord();
        await findGrid();
        const quiet = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(quiet);
        expect(quiet.defaultPrevented).toBe(false);

        enter("Ben Dela Cruz", "Lab 1", "30");
        const asked = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(asked);
        expect(asked.defaultPrevented).toBe(true);
    });

    it("leaves the record alone on Ctrl+Z and Ctrl+Y in the reason and the task form (T-JM-95)", async () => {
        renderRecord();
        await findGrid();
        enter("Ben Dela Cruz", "Lab 1", "30");
        enter("Ana Cruz", "Lab 1", "40");
        const reason = screen.getByLabelText("Reason for changing saved scores (optional)");
        const undo = new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true });
        fireEvent(reason, undo);
        expect(undo.defaultPrevented).toBe(false);
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("30");

        fireEvent.click(screen.getByRole("button", { name: "Menu for Lab 1" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "Edit details…" }));
        const dialog = await screen.findByRole("dialog");
        const name = within(dialog).getByLabelText("Task name");
        press(name, "z", { ctrlKey: true });
        press(name, "y", { ctrlKey: true });
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("30");
        fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
        await findGrid();

        // In the sheet itself the keys still undo.
        press(lab("Ben Dela Cruz"), "z", { ctrlKey: true });
        expect(textOf("Ana Cruz", "Lab 1")).toBe("45");
        press(lab("Ben Dela Cruz"), "z", { ctrlKey: true });
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("");
    });
});

describe("the bar (T-JM-201)", () => {
    const BAR_KEY = "compugrade-record-bar";
    const REASON = "Reason for changing saved scores (optional)";
    const hideButton = () => screen.queryByRole("button", { name: "Hide the toolbar" });
    const showButton = () => screen.queryByRole("button", { name: "Show the toolbar" });
    const click = (button) => fireEvent.click(button, { detail: 1 });
    const byKey = (button) => fireEvent.click(button, { detail: 0 });
    const chosenCell = () => grid().querySelector('[tabindex="0"]');

    it("hides with ⌃ and shows with ⌄, and keeps the choice in this browser", async () => {
        renderRecord();
        await findGrid();
        expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
        expect(showButton()).toBeNull();

        click(hideButton());
        expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Full screen" })).toBeNull();
        expect(hideButton()).toBeNull();
        expect(localStorage.getItem(BAR_KEY)).toBe("hidden");

        cleanup();
        renderRecord();
        await findGrid();
        expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
        click(showButton());
        expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
        expect(localStorage.getItem(BAR_KEY)).toBe("shown");
    });

    it("goes on in the chosen cell after a click, and stays on the button after a key", async () => {
        renderRecord();
        await findGrid();
        choose(cellOf("Ben Dela Cruz", "Lab 1"));
        hideButton().focus();
        click(hideButton());
        expect(document.activeElement).toBe(cellOf("Ben Dela Cruz", "Lab 1"));

        showButton().focus();
        byKey(showButton());
        expect(document.activeElement).toBe(hideButton());
        byKey(hideButton());
        expect(document.activeElement).toBe(showButton());
    });

    it("hides and shows with Ctrl+Shift+F, keeping what's being typed", async () => {
        renderRecord();
        await findGrid();
        const ben = choose(cellOf("Ben Dela Cruz", "Lab 1"));
        press(ben, "3");
        press(ben.querySelector("input"), "F", { ctrlKey: true, shiftKey: true });
        expect(hideButton()).toBeNull();
        expect(ben.querySelector("input").value).toBe("3");
        expect(document.activeElement).toBe(ben.querySelector("input"));
        press(ben.querySelector("input"), "F", { ctrlKey: true, shiftKey: true });
        expect(hideButton()).toBeTruthy();

        // Typed in the bar's own field, it's kept as the field goes.
        press(ben.querySelector("input"), "Escape");
        const field = screen.getByLabelText("Ben Dela Cruz · Lab 1 · out of 50");
        field.focus();
        fireEvent.change(field, { target: { value: "31" } });
        press(field, "F", { ctrlKey: true, shiftKey: true });
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("31");
        expect(document.activeElement).toBe(ben);
        expect(saveButton().getAttribute("aria-label")).toBe("Save 1 change");
    });

    it("has Save beside ⌄ only while something is unsaved, and still saves with Ctrl+S", async () => {
        localStorage.setItem(BAR_KEY, "hidden");
        const server = renderRecord({
            routes: { "PUT /classes/:id/record": () => ({ data: { tasks: [], scores: [] } }) },
        });
        await findGrid();
        expect(screen.queryByRole("button", { name: /^Save/ })).toBeNull();

        enter("Ben Dela Cruz", "Lab 1", "30");
        saveButton().focus();
        await act(async () => fireEvent.click(saveButton()));
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(1);
        expect(screen.queryByRole("button", { name: /^Save/ })).toBeNull();
        // Save went away with the focus on it, which goes back to the sheet.
        expect(document.activeElement).toBe(chosenCell());

        const ben = choose(cellOf("Ben Dela Cruz", "Lab 1"));
        press(ben, "4");
        await act(async () => press(ben.querySelector("input"), "s", { ctrlKey: true }));
        await act(async () => new Promise((done) => requestAnimationFrame(done)));
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(2);
    });

    it("opens the keyboard shortcuts with Ctrl+/ while it's hidden", async () => {
        localStorage.setItem(BAR_KEY, "hidden");
        renderRecord();
        await findGrid();
        expect(screen.queryByRole("button", { name: "Keyboard shortcuts" })).toBeNull();
        press(choose(cellOf("Ben Dela Cruz", "Lab 1")), "/", { ctrlKey: true });
        const words = await screen.findByText("Hide or show the toolbar");
        // Closed, there's no button to go back to, so typing goes on in the cell.
        act(() => words.closest('[role="dialog"]').focus());
        press(document.activeElement, "Escape");
        await waitFor(() => expect(screen.queryByText("Hide or show the toolbar")).toBeNull());
        expect(document.activeElement).toBe(cellOf("Ben Dela Cruz", "Lab 1"));
    });

    it("goes round with F6: the buttons, the cell's field, the sheet, the status bar", async () => {
        renderRecord();
        await findGrid();
        const ben = choose(cellOf("Ben Dela Cruz", "Lab 1"));
        const f6 = (extra) => press(document.activeElement, "F6", extra);
        f6();
        expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Prelim" }));
        f6();
        expect(document.activeElement).toBe(hideButton());
        f6();
        expect(document.activeElement).toBe(
            screen.getByLabelText("Ben Dela Cruz · Lab 1 · out of 50"),
        );
        f6();
        expect(document.activeElement).toBe(ben);
        // From a button at the bar's other end, as from its first.
        screen.getByRole("button", { name: "Full screen" }).focus();
        f6({ shiftKey: true });
        expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Prelim" }));

        // Hidden, its place is the corner's.
        ben.focus();
        press(ben, "F", { ctrlKey: true, shiftKey: true });
        f6();
        f6();
        expect(document.activeElement).toBe(showButton());
    });

    it("asks for the reason only while a saved score is changed", async () => {
        renderRecord();
        await findGrid();
        expect(screen.queryByLabelText(REASON)).toBeNull();
        // Ben has no score yet, so his first one needs no reason.
        enter("Ben Dela Cruz", "Lab 1", "30");
        expect(screen.queryByLabelText(REASON)).toBeNull();
        enter("Ana Cruz", "Lab 1", "44");
        expect(screen.getByLabelText(REASON).maxLength).toBe(200);
        expect(screen.getByLabelText(REASON).getAttribute("aria-describedby")).toBeTruthy();
        enter("Ana Cruz", "Lab 1", "45");
        expect(screen.queryByLabelText(REASON)).toBeNull();
    });

    it("has the cell tools in ⋯", async () => {
        renderRecord();
        await findGrid();
        choose(cellOf("Ana Cruz", "Lab 1"));
        press(cellOf("Ana Cruz", "Lab 1"), "ArrowDown", { shiftKey: true });
        fireEvent.click(screen.getByRole("button", { name: "More" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "Fill down" }));
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("45");
    });
});

describe("filling by dragging, cutting and finding (T-JM-202)", () => {
    const ROSTER4 = [
        student(10, "Cruz, Ana", 45),
        student(11, "Dela Cruz, Ben", null),
        student(12, "Dela Rosa, Cara", 10),
        student(13, "Niño, Dan", null),
    ];
    const lab = (name) => cellOf(name, "Lab 1");
    const square = () => grid().querySelector("[data-fill-corner]");
    const chosenCell = () => grid().querySelector('[tabindex="0"]');
    const mouse = (at) => ({ button: 0, pointerType: "mouse", clientX: at, clientY: at });
    const drag = (from, ...over) => {
        fireEvent.pointerDown(from, mouse(1));
        over.forEach((cell, index) => fireEvent.pointerMove(cell, mouse(index + 2)));
        fireEvent.pointerUp(over.at(-1), mouse(over.length + 1));
    };

    it("fills the scores its square is dragged over, as one undo step, and selects them", async () => {
        renderRecord({ roster: ROSTER4 });
        await findGrid();
        choose(lab("Cruz, Ana"));
        expect(lab("Cruz, Ana").contains(square())).toBe(true);
        drag(square(), lab("Dela Cruz, Ben"), lab("Dela Rosa, Cara"));

        expect(textOf("Dela Cruz, Ben", "Lab 1")).toBe("45");
        expect(textOf("Dela Rosa, Cara", "Lab 1")).toBe("45");
        expect(textOf("Niño, Dan", "Lab 1")).toBe("");
        expect(saveButton().getAttribute("aria-label")).toBe("Save 2 changes");
        expect(lab("Dela Cruz, Ben").getAttribute("aria-selected")).toBe("true");
        expect(lab("Dela Rosa, Cara").contains(square())).toBe(true);

        press(chosenCell(), "z", { ctrlKey: true });
        expect(textOf("Dela Cruz, Ben", "Lab 1")).toBe("");
        expect(textOf("Dela Rosa, Cara", "Lab 1")).toBe("10");
    });

    it("shows what it will fill while it's dragged, and changes nothing until it's let go", async () => {
        renderRecord({ roster: ROSTER4 });
        await findGrid();
        choose(lab("Cruz, Ana"));
        fireEvent.pointerDown(square(), mouse(1));
        fireEvent.pointerMove(lab("Dela Cruz, Ben"), mouse(2));
        expect(lab("Dela Cruz, Ben").getAttribute("aria-selected")).toBe("true");
        expect(textOf("Dela Cruz, Ben", "Lab 1")).toBe("");
        // Back onto the cell it started from: nothing to fill.
        fireEvent.pointerMove(lab("Cruz, Ana"), mouse(3));
        fireEvent.pointerUp(document.body, mouse(3));
        expect(textOf("Dela Cruz, Ben", "Lab 1")).toBe("");
        expect(saveButton().disabled).toBe(true);
        expect(document.activeElement).toBe(lab("Cruz, Ana"));
    });

    it("fills what's typed in the bar's field, and keeps it in its own cell too", async () => {
        renderRecord({ roster: ROSTER4 });
        await findGrid();
        choose(lab("Cruz, Ana"));
        fireEvent.change(screen.getByLabelText("Cruz, Ana · Lab 1 · out of 50"), {
            target: { value: "30" },
        });
        drag(square(), lab("Dela Cruz, Ben"));
        expect(textOf("Cruz, Ana", "Lab 1")).toBe("30");
        expect(textOf("Dela Cruz, Ben", "Lab 1")).toBe("30");
        expect(saveButton().getAttribute("aria-label")).toBe("Save 2 changes");
        press(chosenCell(), "z", { ctrlKey: true });
        expect(textOf("Cruz, Ana", "Lab 1")).toBe("45");
        expect(textOf("Dela Cruz, Ben", "Lab 1")).toBe("");
    });

    it("doesn't fill across a hidden group, and says what to do", async () => {
        renderRecord({
            roster: ROSTER4,
            schoolClass: {
                ...CLASS,
                rule: {
                    ...RULE,
                    criteria: [RULE.criteria[0], { ...RULE.criteria[1], name: "Finals" }],
                },
                tasks: [LAB, { ...LAB, id: 2, criterionKey: "exam", title: "Exam 1" }],
            },
        });
        await findGrid();
        fireEvent.click(screen.getByRole("button", { name: "Menu for Exam 1" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "Hide the Finals columns" }));
        choose(lab("Cruz, Ana"));
        drag(square(), cellOf("Cruz, Ana", "Prelim grade"));
        expect(screen.getByRole("status", { name: "Sheet message" }).textContent).toBe(
            "This block reaches the hidden Finals columns. Show them first, then fill again, so each value lands on its own task.",
        );
        expect(saveButton().disabled).toBe(true);
    });

    it("has the square only on what can be changed, and never on a touch screen", async () => {
        renderRecord({ roster: ROSTER4 });
        await findGrid();
        expect(square()).toBeNull();
        choose(lab("Cruz, Ana"));
        expect(square().className).toContain("pointer-coarse:hidden");
        expect(square().getAttribute("aria-hidden")).toBe("true");
        for (const cell of [cellOf("Cruz, Ana", "Prelim grade"), cellOf("items", "Lab 1")]) {
            choose(cell);
            expect(square()).toBeNull();
        }
        // A student's whole row, chosen by the name, can be filled down.
        choose(within(grid()).getByRole("rowheader", { name: "Cruz, Ana" }));
        expect(lab("Cruz, Ana").contains(square())).toBe(true);
        press(choose(lab("Cruz, Ana")), "F2");
        expect(square()).toBeNull();

        cleanup();
        renderRecord({ roster: ROSTER4, readOnly: true });
        await findGrid();
        choose(lab("Cruz, Ana"));
        expect(square()).toBeNull();
    });

    it("stops selecting when the mouse is let go outside the sheet", async () => {
        renderRecord({ roster: ROSTER4 });
        await findGrid();
        fireEvent.pointerDown(lab("Cruz, Ana"), mouse(1));
        fireEvent.pointerMove(lab("Dela Cruz, Ben"), mouse(2));
        fireEvent.pointerUp(document.body, mouse(3));
        fireEvent.pointerMove(lab("Dela Rosa, Cara"), mouse(4));
        expect(lab("Dela Cruz, Ben").getAttribute("aria-selected")).toBe("true");
        expect(lab("Dela Rosa, Cara").getAttribute("aria-selected")).toBeNull();
    });

    it("cuts with Ctrl+X: copies the block and clears it, as one undo step", async () => {
        renderRecord({ roster: ROSTER4 });
        await findGrid();
        choose(lab("Cruz, Ana"));
        press(lab("Cruz, Ana"), "ArrowDown", { shiftKey: true });
        press(lab("Dela Cruz, Ben"), "ArrowDown", { shiftKey: true });
        let copied = "";
        fireEvent.cut(chosenCell(), {
            clipboardData: { setData: (type, text) => (copied = text) },
        });
        expect(copied).toBe("45\n\n10");
        expect(textOf("Cruz, Ana", "Lab 1")).toBe("");
        expect(textOf("Dela Rosa, Cara", "Lab 1")).toBe("");
        press(chosenCell(), "z", { ctrlKey: true });
        expect(textOf("Cruz, Ana", "Lab 1")).toBe("45");
        expect(textOf("Dela Rosa, Cara", "Lab 1")).toBe("10");
    });

    it("cuts from the menus, and clears nothing when the browser doesn't let it copy", async () => {
        const writeText = vi.fn(() => Promise.reject(new Error("no")));
        Object.defineProperty(navigator, "clipboard", {
            value: { writeText },
            configurable: true,
        });
        renderRecord({ roster: ROSTER4 });
        await findGrid();
        const cutFrom = async (open) => {
            open();
            fireEvent.click(await screen.findByRole("menuitem", { name: "Cut" }));
            await waitFor(() => expect(screen.queryByRole("menuitem")).toBeNull());
        };
        choose(lab("Cruz, Ana"));
        const more = () => fireEvent.click(screen.getByRole("button", { name: "More" }));
        await cutFrom(more);
        expect(writeText).toHaveBeenCalledWith("45");
        expect(textOf("Cruz, Ana", "Lab 1")).toBe("45");
        expect(
            screen.getByText("This browser didn't let CompUGrade cut. Use Ctrl+X instead."),
        ).toBeTruthy();

        writeText.mockResolvedValue();
        await cutFrom(() => fireEvent.contextMenu(lab("Cruz, Ana")));
        await waitFor(() => expect(textOf("Cruz, Ana", "Lab 1")).toBe(""));
        delete navigator.clipboard;
    });

    it("doesn't cut from a finalized class", async () => {
        renderRecord({ roster: ROSTER4, readOnly: true });
        await findGrid();
        choose(lab("Cruz, Ana"));
        const setData = vi.fn();
        fireEvent.cut(chosenCell(), { clipboardData: { setData } });
        expect(setData).not.toHaveBeenCalled();
        expect(textOf("Cruz, Ana", "Lab 1")).toBe("45");
        fireEvent.contextMenu(lab("Cruz, Ana"));
        expect(await screen.findByRole("menuitem", { name: "Copy" })).toBeTruthy();
        expect(screen.queryByRole("menuitem", { name: "Cut" })).toBeNull();
    });

    describe("Find a student", () => {
        const field = () => screen.queryByRole("textbox", { name: "Find a student" });
        const type = (value) => fireEvent.change(field(), { target: { value } });
        const place = () => screen.getByRole("status", { name: "Students found" }).textContent;

        it("goes to the first match as it's typed, on with Enter, back with Shift+Enter, and leaves that student's cell chosen", async () => {
            renderRecord({ roster: ROSTER4 });
            await findGrid();
            press(choose(lab("Cruz, Ana")), "f", { ctrlKey: true });
            expect(document.activeElement).toBe(field());
            expect(place()).toBe("");

            type("dela");
            expect(place()).toBe("1 of 2: Dela Cruz, Ben");
            expect(chosenCell()).toBe(lab("Dela Cruz, Ben"));
            expect(document.activeElement).toBe(field());
            press(field(), "Enter");
            expect(place()).toBe("2 of 2: Dela Rosa, Cara");
            expect(chosenCell()).toBe(lab("Dela Rosa, Cara"));
            // Round to the first again, and back.
            press(field(), "Enter");
            expect(place()).toBe("1 of 2: Dela Cruz, Ben");
            press(field(), "Enter", { shiftKey: true });
            expect(place()).toBe("2 of 2: Dela Rosa, Cara");

            press(field(), "Escape");
            expect(field()).toBeNull();
            expect(document.activeElement).toBe(lab("Dela Rosa, Cara"));
        });

        it("ignores accents, says when no one matches, and Esc keeps the cell it was on", async () => {
            renderRecord({ roster: ROSTER4 });
            await findGrid();
            press(choose(lab("Cruz, Ana")), "f", { ctrlKey: true });
            type("nino");
            expect(place()).toBe("1 of 1: Niño, Dan");
            expect(chosenCell()).toBe(lab("Niño, Dan"));
            type("ninox");
            expect(place()).toBe("No student matches.");
            press(field(), "Enter");
            expect(chosenCell()).toBe(lab("Niño, Dan"));
            press(field(), "Escape");
            expect(document.activeElement).toBe(lab("Niño, Dan"));
        });

        it("chooses the student's first score when the cell before was in no student's column", async () => {
            renderRecord({ roster: ROSTER4 });
            await findGrid();
            press(grid(), "f", { ctrlKey: true });
            type("rosa");
            expect(chosenCell()).toBe(lab("Dela Rosa, Cara"));
        });

        it("keeps what was being typed in a cell, and Esc in the field doesn't leave full screen", async () => {
            const onFullScreenChange = vi.fn();
            renderRecord({ roster: ROSTER4, fullScreen: true, onFullScreenChange });
            await findGrid();
            const ben = choose(lab("Dela Cruz, Ben"));
            press(ben, "7");
            press(ben.querySelector("input"), "f", { ctrlKey: true });
            expect(textOf("Dela Cruz, Ben", "Lab 1")).toBe("7");
            press(field(), "Escape");
            expect(field()).toBeNull();
            expect(onFullScreenChange).not.toHaveBeenCalled();
        });

        it("closes with Esc from the sheet too, before full screen, and once a cell is typed into", async () => {
            const onFullScreenChange = vi.fn();
            renderRecord({ roster: ROSTER4, fullScreen: true, onFullScreenChange });
            await findGrid();
            press(choose(lab("Cruz, Ana")), "f", { ctrlKey: true });
            press(choose(lab("Niño, Dan")), "Escape");
            expect(field()).toBeNull();
            expect(onFullScreenChange).not.toHaveBeenCalled();
            expect(chosenCell()).toBe(lab("Niño, Dan"));

            press(chosenCell(), "f", { ctrlKey: true });
            press(choose(lab("Niño, Dan")), "8");
            expect(field()).toBeNull();
            expect(lab("Niño, Dan").querySelector("input").value).toBe("8");
            press(lab("Niño, Dan").querySelector("input"), "Escape");
            press(chosenCell(), "Escape");
            expect(onFullScreenChange).toHaveBeenCalledWith(false);
        });

        it("opens from ⋯ with the field ready, has buttons for a touch screen, and closes on another sheet", async () => {
            renderRecord({ roster: ROSTER4 });
            await findGrid();
            fireEvent.click(screen.getByRole("button", { name: "More" }));
            fireEvent.click(await screen.findByRole("menuitem", { name: "Find a student" }));
            await waitFor(() => expect(screen.queryByRole("menuitem")).toBeNull());
            await waitFor(() => expect(document.activeElement).toBe(field()));
            expect(screen.getByRole("button", { name: "Next match" }).disabled).toBe(true);

            type("cruz");
            fireEvent.click(screen.getByRole("button", { name: "Next match" }));
            expect(place()).toBe("2 of 2: Dela Cruz, Ben");
            fireEvent.click(screen.getByRole("button", { name: "Previous match" }));
            expect(place()).toBe("1 of 2: Cruz, Ana");
            fireEvent.click(screen.getByRole("button", { name: "Close Find a student" }));
            expect(field()).toBeNull();
            expect(document.activeElement).toBe(chosenCell());

            press(chosenCell(), "f", { ctrlKey: true });
            fireEvent.click(screen.getByRole("tab", { name: "Midterm" }));
            await findGrid("Midterm");
            expect(field()).toBeNull();
        });

        it("leaves Ctrl+F to the browser on the Summary sheet", async () => {
            renderRecord({ entry: "/professor/classes/4?tab=scores&term=summary" });
            const summary = await screen.findByRole("region", { name: "Summary sheet" });
            expect(press(summary, "f", { ctrlKey: true })).toBe(true);
            expect(field()).toBeNull();
        });

        it("leaves Ctrl+F to the browser in a class with no student", async () => {
            renderRecord({ roster: [] });
            expect(press(await findGrid(), "f", { ctrlKey: true })).toBe(true);
            expect(field()).toBeNull();
        });
    });
});

describe("column widths (T-JM-203)", () => {
    const KEY = "compugrade-record-widths-4";
    // The record's columns as the page's <col>s, whose width is a variable once changed.
    const widthOf = (heading) => {
        const at = Number(cellOf("title", heading).getAttribute("aria-colindex")) - 1;
        return grid().querySelectorAll("col")[at].style.getPropertyValue("--column-width");
    };
    const namesWidth = () =>
        grid().closest(".record-names").style.getPropertyValue("--record-names-chosen");
    const edgeOf = (cell) => cell.querySelector("[data-column-edge]");
    const taskHeading = () => cellOf("title", "Lab 1");
    const mouse = (at) => ({ button: 0, pointerType: "mouse", clientX: at });
    // jsdom lays nothing out: every heading is this wide.
    const lay = (px) => vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(px);
    const drag = (edge, by) => {
        fireEvent.pointerDown(edge, mouse(300));
        fireEvent.pointerMove(edge, mouse(300 + by / 2));
        fireEvent.pointerMove(edge, mouse(300 + by));
        fireEvent.pointerUp(edge, mouse(300 + by));
    };
    // Once the last menu has closed.
    const openMenu = async (name) => {
        await waitFor(() => expect(screen.queryByRole("menuitem")).toBeNull());
        fireEvent.click(screen.getByRole("button", { name }));
    };
    const item = (name) => screen.findByRole("menuitem", { name });

    it("changes a task's column as its heading's right edge is dragged, and keeps it here", async () => {
        lay(76);
        renderRecord();
        await findGrid();
        expect(widthOf("Lab 1")).toBe("");
        fireEvent.pointerDown(edgeOf(taskHeading()), mouse(300));
        fireEvent.pointerMove(edgeOf(taskHeading()), mouse(340));
        expect(widthOf("Lab 1")).toBe("116px");
        fireEvent.pointerMove(edgeOf(taskHeading()), mouse(280));
        expect(widthOf("Lab 1")).toBe("56px");
        fireEvent.pointerUp(edgeOf(taskHeading()), mouse(280));
        // Let go: the mouse moves on without it.
        fireEvent.pointerMove(edgeOf(taskHeading()), mouse(500));
        expect(widthOf("Lab 1")).toBe("56px");
        expect(JSON.parse(localStorage.getItem(KEY))).toEqual({ "task:1": 56 });

        // Nothing was chosen, and it isn't a change to save.
        expect(grid().querySelector('[aria-selected="true"]')).toBeNull();
        expect(saveButton().disabled).toBe(true);

        cleanup();
        renderRecord();
        await findGrid();
        expect(widthOf("Lab 1")).toBe("56px");
    });

    it("changes the names' width from either of their headings", async () => {
        lay(208);
        renderRecord();
        await findGrid();
        drag(edgeOf(within(grid()).getByRole("columnheader", { name: "Student" })), 60);
        expect(namesWidth()).toBe("268px");
        drag(edgeOf(within(grid()).getByRole("rowheader", { name: /^Task/ })), -300);
        expect(namesWidth()).toBe("144px");
        // The Summary sheet's names keep their own.
        fireEvent.click(screen.getByRole("tab", { name: "Summary" }));
        expect(document.querySelector(".record-names").getAttribute("style")).toBeFalsy();
    });

    it("leaves the corner to Save when the names are narrow and the bar is hidden", async () => {
        localStorage.setItem("compugrade-record-bar", "hidden");
        localStorage.setItem(KEY, '{"name":180}');
        renderRecord();
        await findGrid();
        const word = () => within(grid()).getByText("Student");
        expect(word().className).not.toContain("sr-only");
        enter("Ben Dela Cruz", "Lab 1", "40");
        // Still there for screen readers.
        expect(word().className.split(" ")).toContain("sr-only");

        cleanup();
        localStorage.setItem(KEY, '{"name":208}');
        renderRecord();
        await findGrid();
        enter("Ben Dela Cruz", "Lab 1", "40");
        expect(word().className.split(" ")).not.toContain("sr-only");
    });

    it("leaves a value being typed as it is", async () => {
        lay(76);
        renderRecord();
        await findGrid();
        const cell = choose(cellOf("Ben Dela Cruz", "Lab 1"));
        press(cell, "4");
        const edge = edgeOf(taskHeading());
        // The browser would move the focus with this.
        expect(fireEvent.mouseDown(edge)).toBe(false);
        drag(edge, 30);
        expect(cell.querySelector("input").value).toBe("4");
        expect(widthOf("Lab 1")).toBe("106px");
    });

    it("fits a column to its name or its widest score on a double-click", async () => {
        renderRecord();
        await findGrid();
        getFittingWidth.mockReturnValueOnce(133);
        fireEvent.doubleClick(edgeOf(taskHeading()));
        expect(getFittingWidth).toHaveBeenLastCalledWith(taskHeading(), ["Lab 1", "50", "45", ""]);
        expect(widthOf("Lab 1")).toBe("133px");
        // Not a double-click on the heading, which edits it.
        expect(taskHeading().querySelector("input")).toBeNull();

        getFittingWidth.mockReturnValueOnce(301);
        fireEvent.doubleClick(edgeOf(within(grid()).getByRole("rowheader", { name: /^Task/ })));
        expect(getFittingWidth.mock.lastCall[1]).toEqual(["", "", "Ana Cruz", "Ben Dela Cruz"]);
        expect(namesWidth()).toBe("301px");
    });

    it("does the same from a heading's menu, and resets it", async () => {
        renderRecord();
        await findGrid();
        await openMenu("Menu for Lab 1");
        // Nothing to reset yet.
        expect(await item("Fit to name")).toBeTruthy();
        expect(screen.queryByRole("menuitem", { name: "Reset width" })).toBeNull();
        getFittingWidth.mockReturnValueOnce(133);
        fireEvent.click(await item("Fit to name"));
        expect(widthOf("Lab 1")).toBe("133px");

        await openMenu("Menu for Lab 1");
        fireEvent.click(await item("Reset width"));
        expect(widthOf("Lab 1")).toBe("");
        expect(JSON.parse(localStorage.getItem(KEY))).toEqual({});

        await openMenu("Menu for the names");
        getFittingWidth.mockReturnValueOnce(250);
        fireEvent.click(await item("Fit to name"));
        expect(namesWidth()).toBe("250px");
        await openMenu("Menu for the names");
        fireEvent.click(await item("Reset width"));
        expect(namesWidth()).toBe("");
    });

    it("works in a finalized record too", async () => {
        renderRecord({ readOnly: true });
        await findGrid();
        getFittingWidth.mockReturnValueOnce(133);
        await openMenu("Menu for Lab 1");
        fireEvent.click(await item("Fit to name"));
        expect(widthOf("Lab 1")).toBe("133px");
    });

    it("ignores the width of a task that's gone, and another class's", async () => {
        localStorage.setItem(KEY, '{"task:99":300}');
        localStorage.setItem("compugrade-record-widths-5", '{"task:1":300,"name":300}');
        renderRecord();
        await findGrid();
        for (const column of grid().querySelectorAll("col")) {
            expect(column.getAttribute("style")).toBeNull();
        }
        expect(namesWidth()).toBe("");
    });

    it("has no edge to drag on a computed column or a task that isn't saved yet", async () => {
        renderRecord();
        await findGrid();
        choose(within(grid()).getByRole("columnheader", { name: "Add Lab 2" }));
        expect(edgeOf(cellOf("title", "Lab 2"))).toBeNull();
        expect(edgeOf(cellOf("title", "Prelim grade"))).toBeNull();
    });
});

describe("ClassRecord, finalized (T-JM-120)", () => {
    const CLOSED = "The grades of this class are finalized. Reopen them to make changes.";
    const TWO_DAYS = [
        { id: 3, term: "prelim", heldOn: "2026-11-02", marks: { 10: "present", 11: "absent" } },
    ];
    const ATTENDANCE = { absentWeight: 1, lateWeight: 0.5, consultAfter: 3, dropAfter: 6 };
    const paste = (text) =>
        fireEvent.paste(document.activeElement, { clipboardData: { getData: () => text } });
    const menuOf = async (name) => {
        fireEvent.click(screen.getByRole("button", { name }));
        const items = await screen.findAllByRole("menuitem");
        return items.map((item) => item.textContent);
    };

    it("takes no typing, clearing, filling or pasting, and says why", async () => {
        renderRecord({ readOnly: true });
        await findGrid();
        const ana = choose(cellOf("Ana Cruz", "Lab 1"));
        expect(ana.getAttribute("aria-readonly")).toBe("true");

        press(ana, "4");
        expect(ana.querySelector("input")).toBeNull();
        expect(screen.getByRole("status", { name: "Sheet message" }).textContent).toBe(CLOSED);
        press(ana, "Delete");
        fireEvent.doubleClick(ana);
        expect(ana.querySelector("input")).toBeNull();
        paste("12");
        press(ana, "ArrowDown", { shiftKey: true });
        press(document.activeElement, "d", { ctrlKey: true });
        expect(textOf("Ana Cruz", "Lab 1")).toBe("45");
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("");
        expect(screen.getByLabelText(/^Ben Dela Cruz · Lab 1/).readOnly).toBe(true);
    });

    it("has no Save, reason, undo, fill or + column, and its menus only look", async () => {
        renderRecord({
            readOnly: true,
            schoolClass: { ...CLASS, attendance: ATTENDANCE },
            routes: { "GET /classes/:id/attendance": () => ({ data: TWO_DAYS }) },
        });
        const sheet = await findGrid();
        expect(screen.getByText("Finalized")).toBeTruthy();
        [/^Save/, "Undo", "Redo", "Clear", "Fill down", "Fill right", "Discard changes"].forEach(
            (name) => expect(screen.queryByRole("button", { name })).toBeNull(),
        );
        expect(screen.queryByLabelText(/^Reason for changing/)).toBeNull();
        expect(within(sheet).queryByRole("columnheader", { name: /^Add / })).toBeNull();
        expect(screen.queryByRole("button", { name: /^Menu for Nov 2/ })).toBeNull();
        expect(await menuOf("Menu for Lab 1")).toEqual([
            "Select column",
            "Fit to name",
            "Hide the Labs columns",
        ]);
    });

    it("still moves, selects and copies", async () => {
        renderRecord({ readOnly: true });
        await findGrid();
        const ana = choose(cellOf("Ana Cruz", "Lab 1"));
        press(ana, "Enter");
        expect(document.activeElement).toBe(cellOf("Ben Dela Cruz", "Lab 1"));
        press(document.activeElement, "ArrowUp", { shiftKey: true });
        const copied = {};
        fireEvent.copy(document.activeElement, {
            clipboardData: { setData: (type, text) => (copied[type] = text) },
        });
        expect(copied["text/plain"]).toBe("45\n");
        press(document.activeElement, " ", { shiftKey: true });
        expect(cellOf("Ana Cruz", "Lab 1").getAttribute("aria-selected")).toBe("true");
    });

    it("keeps what was typed when the save is refused because the class was finalized", async () => {
        const refused = [];
        renderRecord({
            onRefused: () => refused.push(true),
            routes: {
                "PUT /classes/:id/record": () => ({ status: 403, data: { message: CLOSED } }),
            },
        });
        await findGrid();
        enter("Ana Cruz", "Lab 1", "40");
        await act(async () => {
            fireEvent.click(saveButton());
        });
        expect(screen.getByRole("status", { name: "Sheet message" }).textContent).toBe(CLOSED);
        expect(textOf("Ana Cruz", "Lab 1")).toBe("40");
        expect(refused).toEqual([true]);
    });
});

describe("the students' questions (§16, T-JM-123)", () => {
    const question = (id, enrolmentId, status) => ({ id, taskId: 1, enrolmentId, status });

    it("marks the score of one that isn't acknowledged, in words too", async () => {
        const opened = [];
        renderRecord({
            questions: [question(5, 11, "sent"), question(6, 10, "seen")],
            onOpenPart: (part) => opened.push(part),
        });
        await findGrid();
        const ben = cellOf("Ben Dela Cruz", "Lab 1");
        expect(ben.textContent).toContain("Has a question");
        expect(cellOf("Ana Cruz", "Lab 1").textContent).not.toContain("Has a question");
        choose(ben);
        expect(
            screen.getByLabelText("Ben Dela Cruz · Lab 1 · out of 50 · has a question"),
        ).toBeTruthy();

        fireEvent.contextMenu(ben);
        fireEvent.click(await screen.findByRole("menuitem", { name: "See the question" }));
        expect(opened).toEqual(["grades"]);
    });

    it.each([
        [[question(5, 11, "sent")], "So will 1 question from your students."],
        [
            [question(5, 11, "sent"), question(6, 10, "answered")],
            "So will 2 questions from your students.",
        ],
        [undefined, "So will any questions from your students."],
    ])("says a deleted task's questions go too (%#)", async (questions, text) => {
        renderRecord({ questions });
        await findGrid();
        fireEvent.click(screen.getByRole("button", { name: "Menu for Lab 1" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "Delete task…" }));
        const dialog = await screen.findByRole("alertdialog");
        expect(dialog.textContent).toContain(text);
    });
});

describe("ClassRecord, a finalized term (T-JM-211)", () => {
    const CLOSED = "Prelim is finalized. Reopen it to make changes.";
    const REFUSED =
        "Prelim is finalized, so nothing was saved. Discard its changes or reopen it, then save again.";
    const QUIZ = { ...LAB, id: 2, term: "midterm", title: "Quiz 1", updatedAt: "t2" };
    const TERMS_CLASS = { ...CLASS, tasks: [LAB, QUIZ] };
    const ATTENDANCE = { absentWeight: 1, lateWeight: 0.5, consultAfter: 3, dropAfter: 6 };
    const SESSIONS = [
        { id: 3, term: "prelim", heldOn: "2026-11-02", marks: { 10: "present", 11: "absent" } },
    ];
    const paste = (text) =>
        fireEvent.paste(document.activeElement, { clipboardData: { getData: () => text } });
    const said = () => screen.getByRole("status", { name: "Sheet message" }).textContent;
    const tab = (name) => screen.getByRole("tab", { name });
    const openTab = (name) => fireEvent.click(tab(name));
    const discardButton = (term = "Prelim") =>
        screen.queryByRole("button", { name: `Discard ${term} changes` });
    const undoButton = () => screen.getByRole("button", { name: "Undo" });
    const redoButton = () => screen.getByRole("button", { name: "Redo" });
    const menuOf = async (name) => {
        fireEvent.click(screen.getByRole("button", { name }));
        const items = await screen.findAllByRole("menuitem");
        return items.map((item) => item.textContent);
    };
    const saved = () => ({ data: { tasks: [], scores: [] } });

    // The record, with the terms that are finalized changeable while it shows.
    function renderTerms({ closed = [], ...options } = {}) {
        let setClosed;
        function Harness(props) {
            const [state, set] = useState({ closedTerms: closed, readOnly: props.readOnly });
            setClosed = set;
            return <ClassRecord {...props} {...state} />;
        }
        const server = renderRecord({
            entry: "/professor/classes/4?tab=scores&term=prelim",
            schoolClass: TERMS_CLASS,
            ...options,
            Record: Harness,
        });
        // readOnly: the whole class is finalized.
        const close = (closedTerms, readOnly = false) =>
            act(async () => setClosed({ closedTerms, readOnly }));
        return { server, close };
    }

    async function discardPrelim() {
        fireEvent.click(discardButton());
        const dialog = await screen.findByRole("alertdialog");
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Discard Prelim changes" }));
        });
    }

    it("takes nothing on its sheet and says why; copying works, and Midterm takes a score and saves", async () => {
        const { server } = renderTerms({
            closed: ["prelim"],
            routes: { "PUT /classes/:id/record": saved },
        });
        await findGrid();
        expect(tab("Prelim, finalized")).toBeTruthy();
        expect(tab("Midterm")).toBeTruthy();
        const ana = choose(cellOf("Ana Cruz", "Lab 1"));
        expect(ana.getAttribute("aria-readonly")).toBe("true");
        press(ana, "4");
        expect(ana.querySelector("input")).toBeNull();
        expect(said()).toBe(CLOSED);
        press(ana, "F2");
        fireEvent.doubleClick(ana);
        expect(ana.querySelector("input")).toBeNull();
        press(ana, "Delete");
        paste("12");
        press(ana, "ArrowDown", { shiftKey: true });
        press(document.activeElement, "d", { ctrlKey: true });
        press(document.activeElement, "r", { ctrlKey: true });
        fireEvent.cut(document.activeElement, { clipboardData: { setData: () => {} } });
        expect(said()).toBe(CLOSED);
        expect(textOf("Ana Cruz", "Lab 1")).toBe("45");
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("");
        expect(grid().querySelector("[data-fill-corner]")).toBeNull();
        const copied = {};
        fireEvent.copy(document.activeElement, {
            clipboardData: { setData: (type, text) => (copied[type] = text) },
        });
        expect(copied["text/plain"]).toBe("45\n");
        expect(await menuOf("Menu for Lab 1")).toEqual([
            "Select column",
            "Fit to name",
            "Hide the Labs columns",
        ]);
        expect(screen.queryByRole("button", { name: /^Discard Prelim/ })).toBeNull();

        openTab("Midterm");
        await findGrid("Midterm");
        enter("Ben Dela Cruz", "Quiz 1", "30", "Midterm");
        expect(textOf("Ben Dela Cruz", "Quiz 1", "Midterm")).toBe("30");
        await act(async () => fireEvent.click(saveButton()));
        expect(server.callsTo("PUT", "/classes/4/record")[0].body.scores).toEqual([
            { taskId: 2, enrolmentId: 11, officialScore: "30", updatedAt: null },
        ]);
    });

    it("has no Cut, Clear or Fill in its menus", async () => {
        renderTerms({ closed: ["prelim"] });
        await findGrid();
        fireEvent.contextMenu(cellOf("Ana Cruz", "Lab 1"));
        const items = await screen.findAllByRole("menuitem");
        expect(items.map((item) => item.textContent)).toEqual(["Copy"]);
        fireEvent.keyDown(items[0], { key: "Escape" });
        // The last two are a phone's: jsdom applies no screen width.
        expect(await menuOf("More")).toEqual([
            "Find a student",
            "Copy",
            "Select to here",
            "Import from a file",
            "Download as Excel",
            "Discard changes",
            "Redo",
        ]);
    });

    it("keeps its + columns, which say why when pressed, and adds nothing", async () => {
        renderTerms({
            closed: ["prelim"],
            schoolClass: { ...TERMS_CLASS, attendance: ATTENDANCE },
            routes: { "GET /classes/:id/attendance": () => ({ data: SESSIONS }) },
        });
        await findGrid();
        choose(screen.getByRole("columnheader", { name: "Add Exam 1" }));
        expect(said()).toBe(CLOSED);
        const session = screen.getByRole("columnheader", { name: /^Add (today|the next meeting)/ });
        choose(session);
        press(session, "Enter");
        press(session, " ");
        expect(said()).toBe(CLOSED);
        expect(screen.getAllByRole("columnheader", { name: /^Add / })).toHaveLength(2 + 1);
        expect(screen.queryByRole("button", { name: /^Menu for Nov 2/ })).toBeNull();
        const mark = choose(cellOf("Ana Cruz", "Nov 2"));
        press(mark, "a");
        expect(mark.querySelector("input")).toBeNull();
        expect(textOf("Ana Cruz", "Nov 2")).toBe("0");
        expect(saveButton().disabled).toBe(true);
    });

    it("keeps a value still being typed when its term was finalized, and discards it with the term", async () => {
        const { close } = renderTerms();
        await findGrid();
        const ana = choose(cellOf("Ana Cruz", "Lab 1"));
        press(ana, "4");
        fireEvent.change(ana.querySelector("input"), { target: { value: "41" } });
        await close(["prelim"]);
        press(ana.querySelector("input"), "Enter");
        expect(textOf("Ana Cruz", "Lab 1")).toBe("41");
        expect(said()).toBe(CLOSED);
        expect(tab("Prelim, finalized, 1 change can't be saved")).toBeTruthy();

        fireEvent.click(discardButton());
        const dialog = await screen.findByRole("alertdialog");
        expect(within(dialog).getByText("Discard your Prelim changes?")).toBeTruthy();
        expect(dialog.textContent).toContain(
            "Your 1 unsaved change in Prelim is removed, and Undo can't bring it back. Your changes in other terms stay.",
        );
        fireEvent.click(within(dialog).getByRole("button", { name: "Keep them" }));
        expect(textOf("Ana Cruz", "Lab 1")).toBe("41");
        await discardPrelim();
        expect(textOf("Ana Cruz", "Lab 1")).toBe("45");
        expect(said()).toBe("Prelim changes discarded.");
        expect(tab("Prelim, finalized")).toBeTruthy();
        expect(discardButton()).toBeNull();
        // Enter had gone on to the next student.
        await waitFor(() => expect(document.activeElement).toBe(cellOf("Ben Dela Cruz", "Lab 1")));
        expect(saveButton().disabled).toBe(true);
    });

    it("keeps a value typed in the bar's field, when its term was finalized, once the field is left", async () => {
        const { close } = renderTerms();
        await findGrid();
        choose(cellOf("Ana Cruz", "Lab 1"));
        const field = screen.getByLabelText("Ana Cruz · Lab 1 · out of 50");
        fireEvent.change(field, { target: { value: "41" } });
        await close(["prelim"]);
        expect(field.readOnly).toBe(true);
        fireEvent.blur(field);
        expect(textOf("Ana Cruz", "Lab 1")).toBe("41");
        expect(discardButton()).toBeTruthy();
    });

    it("keeps what's in the box when a block is pasted over it", async () => {
        const { close } = renderTerms();
        await findGrid();
        const ana = choose(cellOf("Ana Cruz", "Lab 1"));
        press(ana, "4");
        await close(["prelim"]);
        fireEvent.paste(ana.querySelector("input"), {
            clipboardData: { getData: () => "1\n2" },
        });
        expect(textOf("Ana Cruz", "Lab 1")).toBe("4");
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("");
        expect(said()).toBe(CLOSED);
    });

    it("changes nothing when a dialog that was open is confirmed", async () => {
        const { close } = renderTerms();
        await findGrid();
        fireEvent.click(screen.getByRole("button", { name: "Menu for Lab 1" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "Delete task…" }));
        const dialog = await screen.findByRole("alertdialog");
        await close(["prelim"]);
        fireEvent.click(within(dialog).getByRole("button", { name: "Delete task" }));
        await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
        expect(said()).toBe(CLOSED);
        expect(cellOf("Ana Cruz", "Lab 1").textContent).toBe("45");
        expect(saveButton().disabled).toBe(true);
    });

    it("changes nothing when the task's details are confirmed too", async () => {
        const { close } = renderTerms();
        await findGrid();
        fireEvent.click(screen.getByRole("button", { name: "Menu for Lab 1" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "Edit details…" }));
        const dialog = await screen.findByRole("dialog");
        fireEvent.change(within(dialog).getByLabelText(/name/i), {
            target: { value: "Lab one" },
        });
        await close(["prelim"]);
        fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(said()).toBe(CLOSED);
        expect(textOf("title", "Lab 1")).toBe("Lab 1");
        expect(saveButton().disabled).toBe(true);
    });

    it("saves nothing while a finalized term has unsaved changes, without asking the API", async () => {
        const { server, close } = renderTerms({ routes: { "PUT /classes/:id/record": saved } });
        await findGrid();
        enter("Ana Cruz", "Lab 1", "40");
        enter("Ben Dela Cruz", "Lab 1", "20");
        await close(["prelim"]);
        expect(tab("Prelim, finalized, 2 changes can't be saved")).toBeTruthy();
        expect(discardButton()).toBeTruthy();
        await act(async () => fireEvent.click(saveButton()));
        expect(said()).toBe(REFUSED);
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(0);
        expect(textOf("Ana Cruz", "Lab 1")).toBe("40");
    });

    it("says both terms, and has a button for each", async () => {
        const { close } = renderTerms();
        await findGrid();
        enter("Ana Cruz", "Lab 1", "40");
        openTab("Midterm");
        await findGrid("Midterm");
        enter("Ben Dela Cruz", "Quiz 1", "30", "Midterm");
        await close(["prelim", "midterm"]);
        await act(async () => fireEvent.click(saveButton()));
        expect(said()).toBe(
            "Prelim and Midterm are finalized, so nothing was saved. Discard their changes or reopen them, then save again.",
        );
        expect(discardButton("Prelim")).toBeTruthy();
        expect(discardButton("Midterm")).toBeTruthy();
    });

    it("marks the term a save was refused for, keeps everything, and after Discard saves the rest", async () => {
        let refuse = true;
        const { server } = renderTerms({
            routes: {
                "PUT /classes/:id/record": () =>
                    refuse
                        ? {
                              status: 403,
                              data: { message: "Prelim is finalized.", terms: ["prelim"] },
                          }
                        : saved(),
            },
        });
        await findGrid();
        enter("Ana Cruz", "Lab 1", "99"); // too high: a cell to fix
        enter("Ana Cruz", "Lab 1", "40");
        openTab("Midterm");
        await findGrid("Midterm");
        enter("Ben Dela Cruz", "Quiz 1", "30", "Midterm");
        await act(async () => fireEvent.click(saveButton()));

        expect(said()).toBe(REFUSED);
        expect(tab("Prelim, finalized, 1 change can't be saved")).toBeTruthy();
        expect(textOf("Ben Dela Cruz", "Quiz 1", "Midterm")).toBe("30");
        // It stays while the term is blocked, also once the message is gone.
        enter("Ana Cruz", "Quiz 1", "10", "Midterm");
        expect(said()).toBe("");
        refuse = false;
        await discardPrelim();
        expect(said()).toBe("Prelim changes discarded.");
        expect(saveButton().getAttribute("aria-label")).toBe("Save 2 changes");
        await act(async () => fireEvent.click(saveButton()));
        const sent = server.callsTo("PUT", "/classes/4/record").at(-1).body.scores;
        expect(sent.map((score) => score.taskId)).toEqual([2, 2]);
        expect(said()).toBe("Saved.");
    });

    it("lets a later save ask again", async () => {
        const { server } = renderTerms({
            routes: {
                "PUT /classes/:id/record": () => ({
                    status: 403,
                    data: { message: "Prelim is finalized.", terms: ["prelim"] },
                }),
            },
        });
        await findGrid();
        enter("Ana Cruz", "Lab 1", "40");
        await act(async () => fireEvent.click(saveButton()));
        await act(async () => fireEvent.click(saveButton()));
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(2);
    });

    it("never brings a discarded change back with Undo or Redo, and each press changes something", async () => {
        const { close } = renderTerms();
        await findGrid();
        openTab("Midterm");
        await findGrid("Midterm");
        enter("Ben Dela Cruz", "Quiz 1", "30", "Midterm");
        openTab("Prelim");
        await findGrid();
        enter("Ana Cruz", "Lab 1", "40");
        openTab("Midterm");
        await findGrid("Midterm");
        enter("Ana Cruz", "Quiz 1", "10", "Midterm");
        openTab("Prelim");
        await findGrid();
        enter("Ben Dela Cruz", "Lab 1", "20");
        fireEvent.click(undoButton()); // Ben's Prelim score waits in Redo
        await close(["prelim"]);
        await discardPrelim();

        expect(redoButton().disabled).toBe(true);
        expect(textOf("Ana Cruz", "Lab 1")).toBe("45");
        openTab("Midterm");
        await findGrid("Midterm");
        const quizzes = () =>
            ["Ana Cruz", "Ben Dela Cruz"].map((name) => textOf(name, "Quiz 1", "Midterm"));
        expect(quizzes()).toEqual(["10", "30"]);
        fireEvent.click(undoButton());
        expect(quizzes()).toEqual(["", "30"]);
        fireEvent.click(undoButton());
        expect(quizzes()).toEqual(["", ""]);
        expect(undoButton().disabled).toBe(true);
        fireEvent.click(redoButton());
        fireEvent.click(redoButton());
        expect(quizzes()).toEqual(["10", "30"]);
        expect(redoButton().disabled).toBe(true);
        expect(tab("Prelim, finalized")).toBeTruthy();
        expect(discardButton()).toBeNull();
    });

    it("drops a new task and its scores from Redo too", async () => {
        const { close } = renderTerms();
        await findGrid();
        enter("Ana Cruz", "Lab 1", "40");
        choose(screen.getByRole("columnheader", { name: "Add Exam 1" }));
        enter("items", "Exam 1", "100");
        enter("Ana Cruz", "Exam 1", "88");
        for (let steps = 0; steps < 3; steps += 1) fireEvent.click(undoButton());
        expect(screen.queryByText("Exam 1")).toBeNull();
        expect(redoButton().disabled).toBe(false);
        await close(["prelim"]);
        await discardPrelim();
        expect(redoButton().disabled).toBe(true);
        expect(undoButton().disabled).toBe(true);
        expect(textOf("Ana Cruz", "Lab 1")).toBe("45");
    });

    it("leaves a class finalized as a whole as it was, with locks on its terms", async () => {
        renderTerms({ closed: ["prelim", "midterm", "finals"], readOnly: true });
        await findGrid();
        expect(tab("Prelim, finalized")).toBeTruthy();
        expect(discardButton()).toBeNull();
        press(choose(cellOf("Ana Cruz", "Lab 1")), "4");
        expect(said()).toBe("The grades of this class are finalized. Reopen them to make changes.");
    });

    // A record with attendance and one Prelim session.
    const withAttendance = (options = {}) =>
        renderTerms({
            schoolClass: { ...TERMS_CLASS, attendance: ATTENDANCE },
            ...options,
            routes: {
                "GET /classes/:id/attendance": () => ({ data: SESSIONS }),
                "PUT /classes/:id/record": saved,
                ...options.routes,
            },
        });
    const scoreInMidterm = async () => {
        openTab("Midterm");
        await findGrid("Midterm");
        enter("Ben Dela Cruz", "Quiz 1", "30", "Midterm");
    };
    // The blocked tab also says how many cells are to be fixed.
    const blockedTab = (count) =>
        screen.queryByRole("tab", {
            name: new RegExp(`^Prelim, finalized.*, ${count} changes? can't be saved$`),
        });

    it("counts a mark it can't read as a finalized term's change, so discarding it frees the save", async () => {
        const { server, close } = withAttendance();
        await findGrid();
        enter("Ana Cruz", "Nov 2", "x");
        await scoreInMidterm();
        await close(["prelim"]);

        expect(blockedTab(1)).toBeTruthy();
        await act(async () => fireEvent.click(saveButton()));
        expect(said()).toBe(REFUSED);
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(0);
        await discardPrelim();
        expect(tab("Prelim, finalized")).toBeTruthy();
        await act(async () => fireEvent.click(saveButton()));
        const { scores, marks } = server.callsTo("PUT", "/classes/4/record")[0].body;
        expect(scores.map((score) => score.taskId)).toEqual([2]);
        expect(marks).toEqual([]);
        expect(said()).toBe("Saved.");
    });

    it("counts a mark it can't read that was still being typed when the term closed", async () => {
        const { close } = withAttendance();
        await findGrid();
        const mark = choose(cellOf("Ana Cruz", "Nov 2"));
        press(mark, "x");
        await close(["prelim"]);
        press(mark.querySelector("input"), "Enter");
        expect(blockedTab(1)).toBeTruthy();
        expect(discardButton()).toBeTruthy();
    });

    it("counts a new session without a date with its marks", async () => {
        const { close } = withAttendance();
        await findGrid();
        choose(screen.getByRole("columnheader", { name: /^Add (today|the next meeting)/ }));
        const date = grid().querySelector('[data-cell^="title|session:session-"]');
        choose(date);
        press(date, "F2");
        fireEvent.change(date.querySelector("input"), { target: { value: "" } });
        press(date.querySelector("input"), "Enter");
        expect(date.textContent).not.toContain("2026");
        await close(["prelim"]);
        // The session and each student's mark, as with a date.
        expect(blockedTab(3)).toBeTruthy();
    });

    it("says why on F2, a double click, the bar's field and a second tap", async () => {
        renderTerms({ closed: ["prelim"] });
        await findGrid();
        const ana = choose(cellOf("Ana Cruz", "Lab 1"));
        // A change on the open sheet clears the message.
        let score = 0;
        const clearMessage = async () => {
            openTab("Midterm");
            await findGrid("Midterm");
            enter("Ana Cruz", "Quiz 1", String((score += 1)), "Midterm");
            expect(said()).toBe("");
            openTab("Prelim, finalized");
            await findGrid();
            return choose(cellOf("Ana Cruz", "Lab 1"));
        };
        expect(said()).toBe("");
        press(ana, "F2");
        expect(said()).toBe(CLOSED);
        fireEvent.doubleClick(await clearMessage());
        expect(said()).toBe(CLOSED);
        await clearMessage();
        fireEvent.focus(screen.getByLabelText("Ana Cruz · Lab 1 · out of 50"));
        expect(said()).toBe(CLOSED);
        const cell = await clearMessage();
        fireEvent.pointerDown(cell, { button: 0, pointerType: "touch" });
        expect(said()).toBe(CLOSED);
    });

    it("says nothing on those in a class finalized as a whole", async () => {
        renderTerms({ closed: ["prelim", "midterm", "finals"], readOnly: true });
        await findGrid();
        const ana = choose(cellOf("Ana Cruz", "Lab 1"));
        press(ana, "F2");
        fireEvent.doubleClick(ana);
        fireEvent.focus(screen.getByLabelText("Ana Cruz · Lab 1 · out of 50"));
        fireEvent.pointerDown(ana, { button: 0, pointerType: "touch" });
        expect(said()).toBe("");
    });

    it("keeps a one-period class's sheet tab as it was once it's finalized", async () => {
        renderTerms({
            schoolClass: { ...CLASS, gradingPeriods: "whole-course" },
            closed: ["prelim"],
            readOnly: true,
        });
        await screen.findByRole("grid");
        const [sheet] = screen.getAllByRole("tab");
        expect(sheet.querySelector("svg")).toBeNull();
        expect(screen.queryByRole("tab", { name: /finalized/ })).toBeNull();
    });

    it("tells the page about a refused save, and keeps the term blocked once it's known finalized", async () => {
        const refusals = [];
        const { server, close } = renderTerms({
            onRefused: () => refusals.push(true),
            routes: {
                "PUT /classes/:id/record": () => ({
                    status: 403,
                    data: { message: "Prelim is finalized.", terms: ["prelim"] },
                }),
            },
        });
        await findGrid();
        enter("Ana Cruz", "Lab 1", "40");
        await act(async () => fireEvent.click(saveButton()));
        expect(refusals).toEqual([true]);
        await close(["prelim"]);
        expect(blockedTab(1)).toBeTruthy();
        expect(discardButton()).toBeTruthy();
        await act(async () => fireEvent.click(saveButton()));
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(1);
    });

    it("keeps a value being typed when the whole class is finalized", async () => {
        const { close } = renderTerms();
        await findGrid();
        const ana = choose(cellOf("Ana Cruz", "Lab 1"));
        press(ana, "4");
        await close(["prelim", "midterm", "finals"], true);
        press(ana.querySelector("input"), "Enter");
        expect(textOf("Ana Cruz", "Lab 1")).toBe("4");
    });

    it("changes nothing when the fill square is let go after the term closed", async () => {
        const { close } = renderTerms();
        await findGrid();
        const mouse = (at) => ({ button: 0, pointerType: "mouse", clientX: at, clientY: at });
        choose(cellOf("Ana Cruz", "Lab 1"));
        fireEvent.pointerDown(grid().querySelector("[data-fill-corner]"), mouse(1));
        fireEvent.pointerMove(cellOf("Ben Dela Cruz", "Lab 1"), mouse(2));
        await close(["prelim"]);
        fireEvent.pointerUp(cellOf("Ben Dela Cruz", "Lab 1"), mouse(3));
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("");
        expect(said()).toBe(CLOSED);
        expect(saveButton().disabled).toBe(true);
    });
});

describe("Import from a file (§12, T-JM-225)", () => {
    const PUT_IN = "Put in the class record";
    const QUIZ = { ...LAB, id: 2, term: "midterm", title: "Quiz 1", updatedAt: "t2" };
    const TERMS_CLASS = { ...CLASS, tasks: [LAB, QUIZ] };
    const said = () => screen.getByRole("status", { name: "Sheet message" }).textContent;
    const saved = ({ body }) => ({
        data: {
            tasks: body.tasks.map((task, index) => ({ ...task, id: 50 + index, updatedAt: "t9" })),
            scores: [],
        },
    });
    const routes = {
        "GET /classes/:id/former-students": () => ({
            data: { students: [], deletedAccounts: [] },
        }),
        "PUT /classes/:id/record": saved,
    };
    // Lab 1, a new Lab 2 and an exam.
    const sheet = (name, ana = [45, 18, 80], ben = [30, 12, 60]) =>
        makeTermSheet(
            name,
            [
                [
                    "Labs",
                    [
                        ["Lab 1", 50],
                        ["Lab 2", 20],
                    ],
                ],
                ["Exam", [["Exam", 100]]],
            ],
            [
                ["Cruz, Ana", ana],
                ["Dela Cruz, Ben", ben],
            ],
        );
    const makeFile = (...sheets) => makeSpreadsheetFile("record.xlsx", sheets);

    // The record, with the terms that are finalized changeable while it shows.
    function renderImport({ closed = [], ...options } = {}) {
        let setClosed;
        function Harness(props) {
            const [closedTerms, set] = useState(closed);
            setClosed = set;
            return <ClassRecord {...props} closedTerms={closedTerms} />;
        }
        const server = renderRecord({
            entry: "/professor/classes/4?tab=scores&term=prelim",
            routes,
            ...options,
            Record: Harness,
        });
        return { server, close: (terms) => act(async () => setClosed(terms)) };
    }

    // A click moves the focus first, which ends what is typed in a cell.
    async function pressImport() {
        const more = screen.getByRole("button", { name: "More" });
        act(() => more.focus());
        fireEvent.click(more);
        fireEvent.click(await screen.findByRole("menuitem", { name: "Import from a file" }));
    }
    const findDialog = () => screen.findByRole("dialog", { name: /^Import from a file/ });

    async function importFile(file) {
        await pressImport();
        const dialog = await findDialog();
        await act(async () => {
            fireEvent.change(within(dialog).getByLabelText("Choose a file"), {
                target: { files: [file] },
            });
        });
        fireEvent.click(await within(dialog).findByRole("button", { name: PUT_IN }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    }

    it("puts everything in as unsaved changes, and one Undo takes them all back", async () => {
        const { server } = renderImport();
        await findGrid();
        await importFile(makeFile(sheet("Prelim"), sheet("Midterm")));
        expect(said()).toBe("Imported 11 scores and 5 new tasks. Check them, then save.");
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("30");
        expect(textOf("items", "Lab 2")).toBe("20");
        expect(textOf("Ana Cruz", "Exam")).toBe("80");
        expect(saveButton().getAttribute("aria-label")).toBe("Save 16 changes");

        fireEvent.click(screen.getByRole("button", { name: "Undo" }));
        expect(saveButton().getAttribute("aria-label")).toBe("Save 0 changes");
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("");
        fireEvent.click(screen.getByRole("button", { name: "Redo" }));
        expect(saveButton().getAttribute("aria-label")).toBe("Save 16 changes");

        await act(async () => fireEvent.click(saveButton()));
        const [{ body }] = server.callsTo("PUT", "/classes/4/record");
        expect(body.tasks.map(({ term, title }) => `${term} ${title}`)).toEqual([
            "prelim Lab 2",
            "prelim Exam",
            "midterm Lab 1",
            "midterm Lab 2",
            "midterm Exam",
        ]);
        expect(body.scores).toHaveLength(11);
    });

    it("is offered on a record with no tasks", async () => {
        renderImport({ schoolClass: { ...CLASS, tasks: [] }, roster: [] });
        fireEvent.click(await screen.findByRole("button", { name: "Import from a file" }));
        expect(await findDialog()).toBeTruthy();
        cleanup();
        renderImport();
        await findGrid();
        expect(screen.queryByRole("button", { name: "Import from a file" })).toBeNull();
    });

    it("isn't there when nothing can be changed", async () => {
        renderImport({ closed: ["prelim", "midterm", "finals"], schoolClass: TERMS_CLASS });
        await findGrid();
        fireEvent.click(screen.getByRole("button", { name: "More" }));
        const items = await screen.findAllByRole("menuitem");
        expect(items.map((item) => item.textContent)).not.toContain("Import from a file");
    });

    it("asks to save or discard what isn't saved, also in a cell still being typed in", async () => {
        const { server } = renderImport();
        await findGrid();
        const ben = choose(cellOf("Ben Dela Cruz", "Lab 1"));
        press(ben, "3");
        fireEvent.change(ben.querySelector("input"), { target: { value: "31" } });
        await pressImport();
        const ask = () =>
            screen.findByRole("alertdialog", { name: "Save or discard your changes first." });
        expect(
            within(await ask()).getByText("You have 1 unsaved change in this class record."),
        ).toBeTruthy();
        fireEvent.click(within(await ask()).getByRole("button", { name: "Cancel" }));
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("31");
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(0);
        await waitFor(() => expect(grid().contains(document.activeElement)).toBe(true));

        await pressImport();
        await act(async () =>
            fireEvent.click(within(await ask()).getByRole("button", { name: "Save" })),
        );
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(1);
        expect(await findDialog()).toBeTruthy();
    });

    it("gives the focus to the import, and back to the sheet when nothing comes of it", async () => {
        renderImport();
        await findGrid();
        const ana = choose(cellOf("Ana Cruz", "Lab 1"));
        await pressImport();
        const dialog = await findDialog();
        await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
        fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(document.activeElement).toBe(ana));

        enter("Ana Cruz", "Lab 1", "44");
        await pressImport();
        const question = await screen.findByRole("alertdialog");
        fireEvent.click(within(question).getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(grid().contains(document.activeElement)).toBe(true));
    });

    it("asks before the browser's Back button leaves the import", async () => {
        const { server } = renderImport();
        await findGrid();
        await pressImport();
        const dialog = await findDialog();
        const goBack = () => act(async () => server.router.navigate(-1));
        const path = () => server.router.state.location.pathname;
        await act(async () => {
            fireEvent.change(within(dialog).getByLabelText("Choose a file"), {
                target: { files: [makeFile(sheet("Prelim"))] },
            });
        });
        await within(dialog).findByRole("button", { name: PUT_IN });
        await act(async () => {}); // the record has heard of the file
        await goBack();
        const ask = () => screen.findByRole("alertdialog", { name: "Leave the import?" });
        expect(path()).toBe("/professor/classes/4");
        fireEvent.click(within(await ask()).getByRole("button", { name: "Stay" }));
        await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
        expect(screen.getByRole("dialog")).toBeTruthy();

        await goBack();
        const leave = within(await ask()).getByRole("button", { name: "Leave" });
        await act(async () => fireEvent.click(leave));
        expect(path()).toBe("/professor/classes");
    });

    it("lets the Back button go when nothing is read, or the import is closed", async () => {
        const { server } = renderImport();
        await findGrid();
        await importFile(makeFile(sheet("Prelim")));
        fireEvent.click(screen.getByRole("button", { name: "Undo" }));
        await act(async () => server.router.navigate(-1));
        expect(server.router.state.location.pathname).toBe("/professor/classes");
    });

    it("discards them for the import when that is chosen", async () => {
        const { server } = renderImport();
        await findGrid();
        enter("Ben Dela Cruz", "Lab 1", "31");
        await pressImport();
        fireEvent.click(
            within(await screen.findByRole("alertdialog")).getByRole("button", {
                name: "Discard changes",
            }),
        );
        expect(await findDialog()).toBeTruthy();
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("");
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(0);
    });

    it("stays in the record when the save is refused", async () => {
        renderImport();
        await findGrid();
        enter("Ben Dela Cruz", "Lab 1", "51");
        await pressImport();
        await act(async () =>
            fireEvent.click(
                within(await screen.findByRole("alertdialog")).getByRole("button", {
                    name: "Save",
                }),
            ),
        );
        expect(said()).toContain("Fix the marked cells");
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("goes into an open term from a finalized term's sheet, and shows it", async () => {
        const { server } = renderImport({ closed: ["prelim"], schoolClass: TERMS_CLASS });
        await findGrid();
        await importFile(makeFile(sheet("Prelim", [44, 18, 80]), sheet("Midterm")));
        expect(await findGrid("Midterm")).toBeTruthy();
        expect(said()).toBe("Imported 6 scores and 3 new tasks. Check them, then save.");
        await act(async () => fireEvent.click(saveButton()));
        const [{ body }] = server.callsTo("PUT", "/classes/4/record");
        expect(new Set(body.tasks.map(({ term }) => term))).toEqual(new Set(["midterm"]));
        expect(body.scores.some(({ taskId }) => taskId === 1)).toBe(false);
    });

    it("leaves the record's own message when a term is finalized before it is saved", async () => {
        const { server, close } = renderImport({ schoolClass: TERMS_CLASS });
        await findGrid();
        await importFile(makeFile(sheet("Prelim"), sheet("Midterm")));
        await close(["prelim"]);
        await act(async () => fireEvent.click(saveButton()));
        expect(said()).toBe(
            "Prelim is finalized, so nothing was saved. Discard its changes or reopen it, then save again.",
        );
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(0);
        expect(screen.getByRole("button", { name: "Discard Prelim changes" })).toBeTruthy();
    });

    it("says when a score was changed elsewhere since, as for one that was typed", async () => {
        renderImport({
            routes: {
                ...routes,
                "PUT /classes/:id/record": () => ({
                    status: 409,
                    data: {
                        message: "This was changed since you opened it.",
                        current: {
                            tasks: [],
                            scores: [
                                { taskId: 1, enrolmentId: 11, officialScore: 47, updatedAt: "s99" },
                            ],
                        },
                    },
                }),
            },
        });
        await findGrid();
        await importFile(makeFile(sheet("Prelim")));
        await act(async () => fireEvent.click(saveButton()));
        expect(said()).toContain("Some scores were changed elsewhere. Nothing was saved");
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("47");
        expect(textOf("Ben Dela Cruz", "Lab 2")).toBe("12");
    });

    it("puts the dates and marks in beside the saved ones, and saves each with what it was (T-JM-228)", async () => {
        const sessions = [{ id: 7, term: "prelim", heldOn: "2026-08-17", marks: { 10: "late" } }];
        const { server } = renderImport({
            schoolClass: {
                ...CLASS,
                attendance: { absentWeight: 1, lateWeight: 0.5, consultAfter: 3, dropAfter: 6 },
            },
            routes: {
                ...routes,
                "GET /classes/:id/attendance": () => ({ data: sessions }),
                "PUT /classes/:id/record": (request) => ({
                    data: { ...saved(request).data, sessions: [], marks: [] },
                }),
            },
        });
        await findGrid();
        await importFile(
            makeFile(
                addAttendance(
                    sheet("Prelim"),
                    ["2026-08-17", "2026-08-19"],
                    [
                        [0.5, 1],
                        [1, 0],
                    ],
                ),
            ),
        );
        expect(said()).toBe(
            "Imported 5 scores, 2 new tasks, 1 date, and 3 attendance marks. Check them, then save.",
        );
        expect(textOf("Ben Dela Cruz", "Aug 17")).toBe("1");
        const added = grid().querySelector('[data-cell="10|session:session-3"]');
        expect(added.textContent.replace(" Unsaved", "")).toBe("1");
        expect(textOf("Ana Cruz", "Absences")).toBe("1.5");

        await act(async () => fireEvent.click(saveButton()));
        const [{ body }] = server.callsTo("PUT", "/classes/4/record");
        expect(body.sessions).toEqual([{ key: "session-3", term: "prelim", heldOn: "2026-08-19" }]);
        expect(body.marks).toEqual([
            { sessionId: 7, enrolmentId: 11, status: "absent", was: null },
            { sessionId: "session-3", enrolmentId: 10, status: "absent", was: null },
            { sessionId: "session-3", enrolmentId: 11, status: "present", was: null },
        ]);
    });

    it("compares the dates with the class's school year (T-JM-228)", async () => {
        renderImport({
            schoolClass: {
                ...CLASS,
                academicYear: "2026-2027",
                attendance: { absentWeight: 1, lateWeight: 0.5, consultAfter: 3, dropAfter: 6 },
            },
            routes: { ...routes, "GET /classes/:id/attendance": () => ({ data: [] }) },
        });
        await findGrid();
        await pressImport();
        const dialog = await findDialog();
        await act(async () => {
            fireEvent.change(within(dialog).getByLabelText("Choose a file"), {
                target: {
                    files: [makeFile(addAttendance(sheet("Prelim"), ["2024-08-19"], [[1], [0]]))],
                },
            });
        });
        expect(
            await within(dialog).findByText(/^Aug 19, 2024 isn't in this class's school year/),
        ).toBeTruthy();
    });
});

describe("Download as Excel (§12, T-JM-227)", () => {
    const TITLE = /Download the class record/;
    const said = () => screen.getByRole("status", { name: "Sheet message" }).textContent;
    beforeEach(() => downloadFile.mockReset());

    async function openDownload() {
        const more = screen.getByRole("button", { name: "More" });
        act(() => more.focus());
        fireEvent.click(more);
        fireEvent.click(await screen.findByRole("menuitem", { name: "Download as Excel" }));
        return within(await screen.findByRole("dialog", { name: TITLE }));
    }
    // The file the browser was given: { name, sheets }.
    async function pressAndRead(dialog, name) {
        fireEvent.click(dialog.getByRole("button", { name }));
        await waitFor(() => expect(downloadFile).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        const [bytes, fileName] = downloadFile.mock.calls[0];
        return { name: fileName, sheets: (await readWorkbook(bytes)).sheets };
    }
    // A student's scores and grades in a sheet, without the name.
    function rowOf(sheet, name) {
        const cells = [...sheet.cells].map(([key, { value }]) => [...key.split(":"), value]);
        const row = cells.find(([, , value]) => value === name)[0];
        return cells
            .filter(([of, , value]) => of === row && value !== name)
            .map(([, , value]) => value);
    }

    it("gives the file, says its name, and the focus goes back to the sheet", async () => {
        const server = renderRecord();
        await findGrid();
        const ana = choose(cellOf("Ana Cruz", "Lab 1"));
        const dialog = await openDownload();
        expect(dialog.queryByText(/unsaved/)).toBeNull();
        await waitFor(() =>
            expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true),
        );
        const { name, sheets } = await pressAndRead(dialog, "Download");
        expect(name).toBe("QA203 BSIT-2A Class Record.xlsx");
        expect(sheets.map((sheet) => sheet.name)).toEqual([
            "Prelim",
            "Midterm",
            "Finals",
            "Summary",
        ]);
        expect(rowOf(sheets[0], "Ana Cruz")).toContain(45);
        expect(said()).toBe("Downloaded QA203 BSIT-2A Class Record.xlsx.");
        await waitFor(() => expect(document.activeElement).toBe(ana));
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(0);
    });

    it("gives only the sheet shown when asked, and asks nothing on the Summary", async () => {
        renderRecord();
        await findGrid();
        let dialog = await openDownload();
        fireEvent.click(dialog.getByRole("radio", { name: "Only Prelim" }));
        const { sheets } = await pressAndRead(dialog, "Download");
        expect(sheets.map((sheet) => sheet.name)).toEqual(["Prelim"]);

        fireEvent.click(screen.getByRole("tab", { name: "Summary" }));
        dialog = await openDownload();
        expect(dialog.queryByRole("radio")).toBeNull();
    });

    it("has the attendance, and the Number of items row where the record has it", async () => {
        renderRecord({
            schoolClass: {
                ...CLASS,
                gradingPeriods: "whole-course",
                attendance: { absentWeight: 1, lateWeight: 0.5, consultAfter: 3, dropAfter: 6 },
            },
            routes: {
                "GET /classes/:id/attendance": () => ({
                    data: [
                        { id: 7, term: "prelim", heldOn: "2026-08-18", marks: { 10: "absent" } },
                    ],
                }),
            },
        });
        await findGrid("Whole course");
        fireEvent.click(screen.getByRole("button", { name: "More" }));
        fireEvent.click(await screen.findByRole("menuitemradio", { name: "Below the task names" }));
        fireEvent.click(screen.getByRole("menuitem", { name: "Download as Excel" })); // it stays open
        const dialog = within(await screen.findByRole("dialog", { name: TITLE }));
        // With one period there is nothing to choose.
        expect(dialog.queryByRole("radio")).toBeNull();
        const { sheets } = await pressAndRead(dialog, "Download");
        expect(sheets.map((sheet) => sheet.name)).toEqual(["Whole course", "Summary"]);
        const texts = [...sheets[0].cells.values()].map(({ value }) => value);
        expect(texts).toContain("2026-08-18");
        expect(rowOf(sheets[0], "Ana Cruz").slice(-3)).toEqual([1, 1, "Active"]);
        expect(texts.indexOf("Lab 1")).toBeLessThan(texts.indexOf("Number of items"));
    });

    it("saves what was still being typed first, and the file has it", async () => {
        const server = renderRecord({
            routes: {
                "PUT /classes/:id/record": ({ body }) => ({
                    data: {
                        tasks: [],
                        scores: body.scores.map((score) => ({
                            ...score,
                            officialScore: Number(score.officialScore),
                            updatedAt: "s99",
                        })),
                    },
                }),
            },
        });
        await findGrid();
        const ben = choose(cellOf("Ben Dela Cruz", "Lab 1"));
        press(ben, "3");
        fireEvent.change(ben.querySelector("input"), { target: { value: "31" } });
        const dialog = await openDownload();
        expect(
            dialog.getByText("You have 1 unsaved change. The file has only what is saved."),
        ).toBeTruthy();
        const { sheets } = await pressAndRead(dialog, "Save and download");
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(1);
        expect(rowOf(sheets[0], "Ben Dela Cruz")).toContain(31);
        expect(saveButton().getAttribute("aria-label")).toBe("Save 0 changes");
    });

    it("leaves the unsaved changes out when asked, and keeps them in the record", async () => {
        const server = renderRecord();
        await findGrid();
        enter("Ben Dela Cruz", "Lab 1", "31");
        const { sheets } = await pressAndRead(await openDownload(), "Download without them");
        expect(rowOf(sheets[0], "Ben Dela Cruz")).not.toContain(31);
        expect(textOf("Ben Dela Cruz", "Lab 1")).toBe("31");
        expect(saveButton().getAttribute("aria-label")).toBe("Save 1 change");
        expect(server.callsTo("PUT", "/classes/4/record")).toHaveLength(0);
    });

    it("gives no file when the save is refused, and the record says why", async () => {
        renderRecord();
        await findGrid();
        enter("Ben Dela Cruz", "Lab 1", "99");
        const dialog = await openDownload();
        await act(async () =>
            fireEvent.click(dialog.getByRole("button", { name: "Save and download" })),
        );
        expect(said()).toContain("Fix the marked cells");
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(downloadFile).not.toHaveBeenCalled();
    });

    it("also works when every term is finalized, where nothing can be imported", async () => {
        renderRecord({ readOnly: true });
        await findGrid();
        const { sheets } = await pressAndRead(await openDownload(), "Download");
        expect(sheets).toHaveLength(4);
    });
});
