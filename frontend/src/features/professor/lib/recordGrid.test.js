// The class record's grid (spec/roles/professor.md §11, T-JM-96): what each
// cell is, where every key moves the chosen cell, and the selection, kept by
// student and column across a sort, a collapse and another sheet.
import { describe, expect, it } from "vitest";
import { EMPTY_EDITS, getRecordTasks, getSheetColumns } from "./record.js";
import {
    afterSort,
    allSelection,
    blockOf,
    boundsOf,
    cellId,
    cellKind,
    columnSelection,
    enterFrom,
    fillTargets,
    firstCell,
    getGridLayout,
    isEditable,
    keepSelection,
    moveFrom,
    parseCellId,
    rowSelection,
    selectionTargets,
} from "./recordGrid.js";

const RULE = {
    criteria: [
        { id: "labs", name: "Labs", weight: 0.6, children: [] },
        { id: "exam", name: "Exam", weight: 0.4, children: [] },
    ],
    effectiveMultipliers: { labs: 0.6, exam: 0.4 },
};
const task = (id, criterionKey, title) => ({
    id,
    term: "prelim",
    criterionKey,
    sequenceNumber: id,
    title,
    maxScore: 50,
    updatedAt: "t",
});
const TASKS = [task(1, "labs", "Lab 1"), task(2, "labs", "Lab 2"), task(3, "exam", "Exam")];
const SESSIONS = [
    { ref: 7, term: "prelim", heldOn: "2026-08-18", session: { id: 7 }, deleted: false },
    { placeholder: true },
];

function layoutOf({ collapsed = new Set(), itemsBelow = false, sessions = SESSIONS, edits } = {}) {
    const columns = getSheetColumns(
        RULE,
        getRecordTasks(TASKS, edits ?? EMPTY_EDITS),
        "prelim",
        collapsed,
    );
    return getGridLayout({
        columns,
        sessions,
        rowIds: [10, 11, 12],
        itemsBelow,
        withOutcomes: false,
    });
}

const LAYOUT = layoutOf();
const cell = (row, column) => ({ row, column });

describe("the grid's rows and columns", () => {
    it("lists the header rows, the students and the footer rows, Attainment only with outcomes", () => {
        expect(LAYOUT.rows).toEqual(["items", "title", 10, 11, 12, "passed", "failed", "rate"]);
        expect(layoutOf({ itemsBelow: true }).rows.slice(0, 2)).toEqual(["title", "items"]);
        const columns = getSheetColumns(RULE, getRecordTasks(TASKS, EMPTY_EDITS), "prelim");
        expect(
            getGridLayout({
                columns,
                sessions: null,
                rowIds: [10],
                itemsBelow: false,
                withOutcomes: true,
            }).rows,
        ).toContain("attained");
        expect(
            getGridLayout({
                columns,
                sessions: null,
                rowIds: [],
                itemsBelow: false,
                withOutcomes: true,
            }).rows,
        ).toEqual(["items", "title"]);
    });

    it("has the tasks, a + column after each criterion, the computed columns, then attendance", () => {
        expect(LAYOUT.columns.map((column) => column.kind)).toEqual([
            "name",
            "task",
            "task",
            "add",
            "task",
            "add",
            "computed",
            "computed",
            "computed",
            "computed",
            "computed",
            "computed",
            "session",
            "add",
            "absences",
            "status",
        ]);
    });

    it("says what each cell is, and which are typed into", () => {
        expect(cellKind(LAYOUT, cell("title", "task:1"))).toBe("title");
        expect(cellKind(LAYOUT, cell("items", "task:1"))).toBe("items");
        expect(cellKind(LAYOUT, cell(10, "task:1"))).toBe("score");
        expect(cellKind(LAYOUT, cell("title", "add:+prelim:labs"))).toBe("add");
        expect(cellKind(LAYOUT, cell(10, "add:+prelim:labs"))).toBeNull();
        expect(cellKind(LAYOUT, cell(10, "computed:0"))).toBe("computed");
        expect(cellKind(LAYOUT, cell("passed", "computed:5"))).toBe("computed");
        expect(cellKind(LAYOUT, cell("passed", "task:1"))).toBeNull();
        expect(cellKind(LAYOUT, cell("title", "session:7"))).toBe("computed-head");
        expect(cellKind(LAYOUT, cell(11, "session:7"))).toBe("mark");
        expect(cellKind(LAYOUT, cell(10, "name"))).toBe("name");
        expect(isEditable(LAYOUT, cell(10, "task:1"))).toBe(true);
        expect(isEditable(LAYOUT, cell(10, "computed:0"))).toBe(false);
    });

    it("types into nothing when read-only, with a + column only where a criterion has no tasks (T-JM-120)", () => {
        const columns = getSheetColumns(
            RULE,
            getRecordTasks(TASKS.slice(0, 2), EMPTY_EDITS),
            "prelim",
            new Set(["computed"]),
            { readOnly: true },
        );
        expect(columns.groupRows[0].map((group) => group.colSpan)).toEqual([2, 1]);
        const layout = getGridLayout({
            columns,
            sessions: null,
            rowIds: [10, 11],
            itemsBelow: false,
            withOutcomes: false,
            readOnly: true,
        });
        expect(layout.columns.map((column) => column.kind)).toEqual([
            "name",
            "task",
            "task",
            "add",
            "folded",
        ]);
        // The empty criterion's column holds its place and does nothing.
        expect(cellKind(layout, cell("title", "add:+prelim:exam"))).toBeNull();
        expect(isEditable(layout, cell(10, "task:1"))).toBe(false);
        // Tab leaves the sheet; the row and Ctrl+Home still find the scores.
        expect(moveFrom(layout, cell(10, "task:1"), "Tab")).toEqual({ out: true });
        expect(moveFrom(layout, cell(11, "task:2"), "Home", { ctrl: true })).toEqual(
            cell(10, "task:1"),
        );
        expect(rowSelection(layout, 10)).toEqual({
            anchor: cell(10, "task:2"),
            focus: cell(10, "task:1"),
        });
    });

    it("locks a deleted task's cells, and lets a new session's date be typed", () => {
        const deleted = layoutOf({ edits: { ...EMPTY_EDITS, deletedTasks: { 2: true } } });
        expect(cellKind(deleted, cell(10, "task:2"))).toBe("locked");
        expect(cellKind(deleted, cell("title", "task:2"))).toBe("title");
        const withNew = layoutOf({
            sessions: [{ ref: "session-1", term: "prelim", heldOn: "", session: null }],
        });
        expect(cellKind(withNew, cell("title", "session:session-1"))).toBe("date");
    });
});

describe("moving", () => {
    it("moves with the arrows through every cell, computed ones too, past the + columns' bodies", () => {
        expect(moveFrom(LAYOUT, cell(10, "task:2"), "ArrowRight")).toEqual(cell(10, "task:3"));
        expect(moveFrom(LAYOUT, cell(10, "task:3"), "ArrowRight")).toEqual(cell(10, "computed:0"));
        expect(moveFrom(LAYOUT, cell("title", "task:2"), "ArrowRight")).toEqual(
            cell("title", "add:+prelim:labs"),
        );
        expect(moveFrom(LAYOUT, cell(10, "task:1"), "ArrowUp")).toEqual(cell("title", "task:1"));
        expect(moveFrom(LAYOUT, cell(12, "task:1"), "ArrowDown")).toEqual(cell(12, "task:1"));
        expect(moveFrom(LAYOUT, cell(12, "computed:5"), "ArrowDown")).toEqual(
            cell("passed", "computed:5"),
        );
    });

    it("jumps to an edge with Ctrl, and along the row with Home and End", () => {
        expect(moveFrom(LAYOUT, cell(10, "task:1"), "ArrowRight", { ctrl: true })).toEqual(
            cell(10, "status"),
        );
        expect(moveFrom(LAYOUT, cell(10, "task:3"), "Home")).toEqual(cell(10, "name"));
        expect(moveFrom(LAYOUT, cell(10, "task:3"), "End")).toEqual(cell(10, "status"));
        expect(moveFrom(LAYOUT, cell(12, "status"), "Home", { ctrl: true })).toEqual(
            cell(10, "task:1"),
        );
        expect(moveFrom(LAYOUT, cell(10, "task:1"), "End", { ctrl: true })).toEqual(
            cell("rate", "computed:5"),
        );
    });

    it("moves a screen with Page Down and Page Up, to a row that has the column", () => {
        expect(moveFrom(LAYOUT, cell("items", "task:1"), "PageDown", { pageSize: 3 })).toEqual(
            cell(11, "task:1"),
        );
        expect(moveFrom(LAYOUT, cell(10, "task:1"), "PageDown", { pageSize: 20 })).toEqual(
            cell(12, "task:1"),
        );
        expect(moveFrom(LAYOUT, cell(12, "task:1"), "PageUp", { pageSize: 20 })).toEqual(
            cell("items", "task:1"),
        );
    });

    it("tabs to the next cell typed into, skipping computed columns, then the next row, then out", () => {
        expect(moveFrom(LAYOUT, cell(10, "task:3"), "Tab")).toEqual(cell(10, "session:7"));
        expect(moveFrom(LAYOUT, cell(10, "session:7"), "Tab")).toEqual(cell(11, "task:1"));
        expect(moveFrom(LAYOUT, cell(11, "task:1"), "Tab", { shift: true })).toEqual(
            cell(10, "session:7"),
        );
        expect(moveFrom(LAYOUT, cell(12, "session:7"), "Tab")).toEqual({ out: true });
        expect(moveFrom(LAYOUT, cell(10, "task:1"), "x")).toBeNull();
    });

    it("goes down after Enter, and from the Number of items row on to the first student", () => {
        expect(enterFrom(LAYOUT, cell(10, "task:1"))).toEqual(cell(11, "task:1"));
        expect(enterFrom(LAYOUT, cell(11, "task:1"), { shift: true })).toEqual(cell(10, "task:1"));
        expect(enterFrom(LAYOUT, cell("items", "task:1"))).toEqual(cell(10, "task:1"));
        expect(enterFrom(layoutOf({ itemsBelow: true }), cell("title", "task:1"))).toEqual(
            cell("items", "task:1"),
        );
    });
});

describe("the selection", () => {
    it("starts Tab on the first student's first score, or the first cell there is (T-JM-200)", () => {
        expect(firstCell(LAYOUT)).toEqual(cell(10, "task:1"));
        const columns = getSheetColumns(RULE, getRecordTasks(TASKS, EMPTY_EDITS), "prelim");
        const empty = getGridLayout({
            columns,
            sessions: null,
            rowIds: [],
            itemsBelow: false,
            withOutcomes: false,
        });
        expect(firstCell(empty)).toEqual(cell("items", "name"));
    });

    it("knows where a block is, whichever way it was selected (T-JM-200)", () => {
        const bounds = { top: 2, bottom: 4, left: 1, right: 2 };
        const [a, b] = [cell(10, "task:2"), cell(12, "task:1")];
        expect(boundsOf(LAYOUT, { anchor: a, focus: b })).toEqual(bounds);
        expect(boundsOf(LAYOUT, { anchor: b, focus: a })).toEqual(bounds);
    });

    it("reads a cell back from its name in the page (T-JM-200)", () => {
        for (const item of [
            cell(10, "task:2"),
            cell("title", "add:+prelim:labs"),
            cell("items", "task:new|1"),
        ]) {
            expect(parseCellId(cellId(item))).toEqual(item);
        }
    });

    const block = { anchor: cell(10, "task:1"), focus: cell(11, "task:3") };

    it("is the block between its ends, by where they are now", () => {
        expect(blockOf(LAYOUT, block).map((line) => line.map((item) => item.column))).toEqual([
            ["task:1", "task:2", "add:+prelim:labs", "task:3"],
            ["task:1", "task:2", "add:+prelim:labs", "task:3"],
        ]);
        expect(selectionTargets(LAYOUT, block).cells).toHaveLength(6);
    });

    it("keeps a block that still shows, and shrinks one that doesn't to its chosen cell", () => {
        expect(keepSelection(LAYOUT, block)).toBe(block);
        const folded = layoutOf({ collapsed: new Set(["labs"]) });
        expect(keepSelection(folded, block)).toEqual({ anchor: block.focus, focus: block.focus });
        const lost = { anchor: cell(10, "task:3"), focus: cell(10, "task:1") };
        expect(keepSelection(folded, lost)).toEqual({
            anchor: cell(10, "task:3"),
            focus: cell(10, "task:3"),
        });
        expect(
            keepSelection(LAYOUT, { anchor: cell(99, "task:1"), focus: cell(99, "task:1") }),
        ).toBeNull();
        expect(afterSort(block)).toEqual({ anchor: block.focus, focus: block.focus });
    });

    it("selects a student's row, a task's column, or every score and mark", () => {
        expect(rowSelection(LAYOUT, 11)).toEqual({
            anchor: cell(11, "session:7"),
            focus: cell(11, "task:1"),
        });
        expect(columnSelection(LAYOUT, "task:2")).toEqual({
            anchor: cell(12, "task:2"),
            focus: cell(10, "task:2"),
        });
        expect(allSelection(LAYOUT)).toEqual({
            anchor: cell(12, "session:7"),
            focus: cell(10, "task:1"),
        });
    });

    it("names a collapsed group the block crosses, so filling can refuse", () => {
        const folded = layoutOf({ collapsed: new Set(["labs"]) });
        const across = { anchor: cell(10, "name"), focus: cell(11, "task:3") };
        expect(selectionTargets(folded, across).folded).toBe("Labs");
        expect(selectionTargets(LAYOUT, block).folded).toBeNull();
    });

    it("fills down and right from the block's first score, only into cells of its kind", () => {
        const read = ({ row, column }) => `${row}/${column}`;
        expect(
            fillTargets(
                LAYOUT,
                { anchor: cell(10, "task:1"), focus: cell(12, "task:1") },
                "down",
                read,
            ),
        ).toEqual([
            { cell: cell(11, "task:1"), value: "10/task:1" },
            { cell: cell(12, "task:1"), value: "10/task:1" },
        ]);
        const right = fillTargets(
            LAYOUT,
            { anchor: cell(10, "task:1"), focus: cell(10, "session:7") },
            "right",
            read,
        );
        expect(right.map((change) => change.cell.column)).toEqual(["task:2", "task:3"]);
    });
});
