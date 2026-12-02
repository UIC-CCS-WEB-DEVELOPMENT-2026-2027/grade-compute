// @vitest-environment jsdom
// The official-scores grid (spec/roles/professor.md §5, §11, T-JM-67): typing,
// keys, pasting a block, saving all or nothing with the reason, a refused
// cell, a cell changed elsewhere, the maximum row and the "Changed" mark.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { OfficialScoresGrid } from "./OfficialScoresGrid";

setupBrowserTests();

const TASKS = [
    {
        id: 1,
        term: "prelim",
        criterionKey: "labs",
        sequenceNumber: 1,
        title: "Lab 1",
        maxScore: 50,
        updatedAt: "t1",
    },
    {
        id: 2,
        term: "prelim",
        criterionKey: "labs",
        sequenceNumber: 2,
        title: "Lab 2",
        maxScore: 20,
        updatedAt: "t2",
    },
];
const CLASS = { id: 4, tasks: TASKS };

function entry(id, name, lab1, lab2) {
    const cell = (taskId, maxScore, officialScore) => ({
        id: taskId,
        maxScore,
        officialScore,
        scoreUpdatedAt: officialScore === null ? null : `s${id}${taskId}`,
    });
    return { id, name, grades: { prelim: { labs: [cell(1, 50, lab1), cell(2, 20, lab2)] } } };
}
const ROSTER = [entry(10, "Ana", 42, null), entry(11, "Ben", null, null)];

function renderGrid(routes = {}, changes = []) {
    const server = fakeApi(routes);
    render(
        <OfficialScoresGrid
            schoolClass={CLASS}
            term="prelim"
            criterion={{ id: "labs", name: "Labs" }}
            roster={ROSTER}
            changes={changes}
        />,
    );
    return server;
}

const cell = (task, name) => screen.getByLabelText(`${task} for ${name}`);

async function save() {
    await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Save Labs scores" }));
    });
}

describe("OfficialScoresGrid", () => {
    it("saves only the changed cells, with the reason, and says so", async () => {
        const server = renderGrid({
            "PUT /classes/:id/official-scores": ({ body }) => ({
                data: body.entries.map((item) => ({
                    ...item,
                    officialScore: Number(item.officialScore),
                    updatedAt: "new",
                })),
            }),
        });
        expect(cell("Lab 1", "Ana").value).toBe("42");

        fireEvent.change(cell("Lab 1", "Ana"), { target: { value: "45" } });
        fireEvent.change(cell("Lab 2", "Ben"), { target: { value: "18" } });
        fireEvent.change(screen.getByLabelText("Reason for changing saved scores (optional)"), {
            target: { value: "Rechecked against the rubric" },
        });
        await save();

        expect(await screen.findByText("Scores saved.")).toBeTruthy();
        expect(server.callsTo("PUT", "/classes/4/official-scores")[0].body.entries).toEqual([
            {
                taskId: 1,
                enrolmentId: 10,
                officialScore: "45",
                updatedAt: "s101",
                reason: "Rechecked against the rubric",
            },
            {
                taskId: 2,
                enrolmentId: 11,
                officialScore: "18",
                updatedAt: null,
                reason: "Rechecked against the rubric",
            },
        ]);
    });

    it("moves between cells with the arrow keys and Enter", () => {
        renderGrid();
        cell("Lab 1", "Ana").focus();
        fireEvent.keyDown(cell("Lab 1", "Ana"), { key: "ArrowDown" });
        expect(document.activeElement).toBe(cell("Lab 1", "Ben"));
        fireEvent.keyDown(cell("Lab 1", "Ben"), { key: "ArrowUp" });
        fireEvent.keyDown(cell("Lab 1", "Ana"), { key: "ArrowUp" });
        expect(document.activeElement).toBe(screen.getByLabelText("Maximum score of Lab 1"));
        fireEvent.keyDown(document.activeElement, { key: "Enter" });
        expect(document.activeElement).toBe(cell("Lab 1", "Ana"));
    });

    it("fills a pasted block from the chosen cell, marks what isn't a score and saves nothing", async () => {
        const server = renderGrid();
        fireEvent.paste(cell("Lab 1", "Ana"), {
            clipboardData: { getData: () => "45\t18\n30\t21\n" },
        });

        expect(cell("Lab 2", "Ana").value).toBe("18");
        expect(cell("Lab 1", "Ben").value).toBe("30");
        expect(cell("Lab 2", "Ben").getAttribute("aria-invalid")).toBe("true");
        expect(screen.getByText("Enter a score between 0 and 20.")).toBeTruthy();
        await save();

        expect(
            screen.getByText("Fix the marked cells, then save again. Nothing was saved."),
        ).toBeTruthy();
        expect(server.callsTo("PUT", "/classes/4/official-scores")).toHaveLength(0);
    });

    it("shows the API's message under a refused cell", async () => {
        renderGrid({
            "PUT /classes/:id/official-scores": () => ({
                status: 422,
                data: {
                    message: "Enter a score between 0 and 50.",
                    errors: { "entries.0.officialScore": ["Enter a score between 0 and 50."] },
                },
            }),
        });
        fireEvent.change(cell("Lab 1", "Ben"), { target: { value: "40" } });
        await save();

        expect(await screen.findByText("Enter a score between 0 and 50.")).toBeTruthy();
        expect(cell("Lab 1", "Ben").getAttribute("aria-invalid")).toBe("true");
    });

    it("shows the newer score of a cell changed elsewhere, and keeps the other edits", async () => {
        renderGrid({
            "PUT /classes/:id/official-scores": () => ({
                status: 409,
                data: {
                    message: "This was changed since you opened it.",
                    current: [
                        { taskId: 1, enrolmentId: 10, officialScore: 44, updatedAt: "s-new" },
                    ],
                },
            }),
        });
        fireEvent.change(cell("Lab 1", "Ana"), { target: { value: "45" } });
        fireEvent.change(cell("Lab 2", "Ben"), { target: { value: "18" } });
        await save();

        expect(await screen.findByText("This was changed since you opened it")).toBeTruthy();
        expect(cell("Lab 1", "Ana").value).toBe("44");
        expect(cell("Lab 2", "Ben").value).toBe("18");
    });

    it("saves a new maximum first, with the API's message when scores are higher", async () => {
        const server = renderGrid({
            "PATCH /tasks/:id": () => ({
                status: 422,
                data: {
                    message: "Some scores are higher than this maximum.",
                    errors: { maxScore: ["Some scores are higher than this maximum."] },
                },
            }),
        });
        fireEvent.change(screen.getByLabelText("Maximum score of Lab 1"), {
            target: { value: "45" },
        });
        await save();

        expect(await screen.findByText("Some scores are higher than this maximum.")).toBeTruthy();
        expect(server.callsTo("PATCH", "/tasks/1")[0].body).toEqual({
            maxScore: 45,
            updatedAt: "t1",
        });
        expect(server.callsTo("PUT", "/classes/4/official-scores")).toHaveLength(0);
    });

    it("marks a cell with changes, and lists them", async () => {
        renderGrid({}, [
            {
                id: 7,
                taskId: 1,
                enrolmentId: 10,
                oldScore: 40,
                newScore: 42,
                changedBy: "Prof. Lim",
                changedAt: "2026-11-11T02:00:00.000000Z",
                reason: "Late rubric",
            },
        ]);
        fireEvent.click(screen.getByRole("button", { name: "Changes to Lab 1 for Ana" }));

        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText(/40 → 42, by Prof. Lim on .*: Late rubric/)).toBeTruthy();
    });
});
