// @vitest-environment jsdom
// Each student's row of a term's sheet is kept until something of theirs
// changes (T-JM-200), so typing one score works out one student's grades.
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    EMPTY_EDITS,
    editScore,
    getComputedValues,
    getRecordTasks,
    getSheetColumns,
} from "@/features/professor/lib/record";
import { getGridLayout } from "@/features/professor/lib/recordGrid";
import { useRecordRows } from "./useRecordRows";

vi.mock("@/features/professor/lib/record", async (load) => {
    const real = await load();
    return { ...real, getComputedValues: vi.fn(real.getComputedValues) };
});

const RULE = {
    criteria: [{ id: "labs", name: "Labs", weight: 1, children: [] }],
    effectiveMultipliers: { labs: 1 },
};
const TASKS = [
    {
        id: 1,
        term: "prelim",
        criterionKey: "labs",
        sequenceNumber: 1,
        title: "Lab 1",
        maxScore: 50,
    },
];
const ROSTER = [
    { id: 10, name: "Ana Cruz" },
    { id: 11, name: "Ben Lim" },
    { id: 12, name: "Cara Sy" },
];
const NO_ERRORS = { tasks: {}, cells: {}, sessions: {}, marks: {} };
const recordTasks = getRecordTasks(TASKS, EMPTY_EDITS);
const sheetColumns = getSheetColumns(RULE, recordTasks, "prelim");
const rowIds = [10, 11, 12];
const START = {
    roster: ROSTER,
    rowIds,
    layout: getGridLayout({ columns: sheetColumns, sessions: null, rowIds, itemsBelow: false }),
    sheetColumns,
    term: "prelim",
    rule: RULE,
    recordTasks,
    edits: EMPTY_EDITS,
    errors: NO_ERRORS,
    savedCells: { "10:1": { saved: 45 } },
    savedMarks: {},
    sessions: [],
    settings: null,
    changeCounts: new Map(),
    asked: new Set(),
};

describe("useRecordRows", () => {
    beforeEach(() => {
        getComputedValues.mockClear();
    });

    it("gives each student's cells and grades, in the order shown", () => {
        const { result } = renderHook((props) => useRecordRows(props), {
            initialProps: { ...START, rowIds: [12, 10, 11] },
        });
        const { rows, entries } = result.current;
        expect(rows.map((row) => row.name)).toEqual(["Cara Sy", "Ana Cruz", "Ben Lim"]);
        expect(rows[1].cells["task:1"].text).toBe("45");
        expect(rows[1]).toMatchObject({ grade: 90, absences: null });
        expect(entries.map((entry) => entry.id)).toEqual([10, 11, 12]);
    });

    it("works out only the student whose score is typed", () => {
        const { result, rerender } = renderHook((props) => useRecordRows(props), {
            initialProps: START,
        });
        const before = result.current.rows;
        expect(getComputedValues).toHaveBeenCalledTimes(3);

        rerender({ ...START, edits: editScore(EMPTY_EDITS, "11:1", "40") });
        expect(getComputedValues).toHaveBeenCalledTimes(4);
        const after = result.current.rows;
        expect(after[0]).toBe(before[0]);
        expect(after[2]).toBe(before[2]);
        expect(after[1].cells["task:1"]).toMatchObject({ text: "40", unsaved: true });
        expect(after[1].grade).toBe(80);
    });

    it("redraws only the student whose score is refused", () => {
        const { result, rerender } = renderHook((props) => useRecordRows(props), {
            initialProps: START,
        });
        const before = result.current.rows;
        rerender({ ...START, errors: { ...NO_ERRORS, cells: { "12:1": "Too high." } } });
        const after = result.current.rows;
        expect(after[0]).toBe(before[0]);
        expect(after[2].cells["task:1"].error).toBe("Too high.");
    });

    it("works out everyone again when a task's number of items changes", () => {
        const { result, rerender } = renderHook((props) => useRecordRows(props), {
            initialProps: START,
        });
        const edits = { ...EMPTY_EDITS, tasks: { 1: { maxScore: "90" } } };
        rerender({ ...START, edits, recordTasks: getRecordTasks(TASKS, edits) });
        expect(result.current.rows[0].grade).toBe(50);
        expect(getComputedValues).toHaveBeenCalledTimes(6);
    });

    it("has no rows without a term's sheet", () => {
        const { result } = renderHook(() =>
            useRecordRows({ ...START, layout: null, sheetColumns: null }),
        );
        expect(result.current.rows).toEqual([]);
        expect(result.current.entries).toHaveLength(3);
    });
});
