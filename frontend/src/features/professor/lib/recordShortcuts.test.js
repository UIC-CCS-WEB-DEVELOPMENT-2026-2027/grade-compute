// Working faster in the class record (spec/roles/professor.md §11, T-JM-88):
// the next task's name, the next meeting's date, matching pasted names, the
// selected block, filling and copying it.
import { describe, expect, it } from "vitest";
import {
    applyOrder,
    blockCells,
    fillBlock,
    matchRowsByName,
    nextMeeting,
    nextTaskTitle,
    normalizeName,
    pasteMessage,
    placeBlock,
    selectionStats,
    sortOrder,
    sortRows,
    toTsv,
} from "./recordShortcuts.js";

describe("nextTaskTitle", () => {
    it("continues the number at the end of the group's last task", () => {
        expect(nextTaskTitle(["TLA.1", "TLA.2", "TLA.3"], "TLA")).toBe("TLA.4");
        expect(nextTaskTitle(["Quiz 2"], "Quizzes")).toBe("Quiz 3");
        expect(nextTaskTitle(["Lab 9"], "Labs")).toBe("Lab 10");
    });

    it("gives a title with no number a 2, and an empty group its criterion's name and 1", () => {
        expect(nextTaskTitle(["Prelim Exam"], "Exam")).toBe("Prelim Exam 2");
        expect(nextTaskTitle([], "AT")).toBe("AT 1");
        expect(nextTaskTitle(["", "  "], "AT")).toBe("AT 1");
    });
});

describe("nextMeeting", () => {
    it("offers today while the class has no session today", () => {
        expect(nextMeeting(["2026-11-30"], "2026-12-02")).toEqual({
            kind: "today",
            date: "2026-12-02",
        });
        expect(nextMeeting([], "2026-12-02")).toEqual({ kind: "today", date: "2026-12-02" });
    });

    it("then the first day after the latest session on a weekday the past sessions used", () => {
        // Tue 2026-12-01 and Wed 2026-12-02: next is Tue 2026-12-08.
        expect(nextMeeting(["2026-12-01", "2026-12-02"], "2026-12-02")).toEqual({
            kind: "next",
            date: "2026-12-08",
        });
        // Mon, Wed and Thu, latest Thu 2026-12-03 (after today): next Mon 2026-12-07.
        expect(nextMeeting(["2026-11-30", "2026-12-02", "2026-12-03"], "2026-12-02").date).toBe(
            "2026-12-07",
        );
    });

    it("with fewer than two sessions, a week after the latest", () => {
        expect(nextMeeting(["2026-12-02"], "2026-12-02")).toEqual({
            kind: "next",
            date: "2026-12-09",
        });
    });

    it("never gives a date the class already has", () => {
        expect(nextMeeting(["2026-12-02", "2026-12-09"], "2026-12-02").date).toBe("2026-12-16");
    });
});

describe("pasting by name", () => {
    const roster = [
        { id: 1, name: "Juan Dela Cruz" },
        { id: 2, name: "Ana Reyes" },
        { id: 3, name: "Ana  Reyes" },
        { id: 4, name: "Bea Torres" },
    ];

    it("ignores capitals, extra spaces, commas and word order", () => {
        expect(normalizeName("  Dela Cruz,  JUAN ")).toBe(normalizeName("Juan Dela Cruz"));
    });

    it("sends each row to the one student its name matches, and lists the rest", () => {
        const result = matchRowsByName(
            [
                ["Dela Cruz, Juan", "9", "8"],
                ["Ana Reyes", "7"],
                ["Nobody Here", "5"],
                ["torres bea", "10"],
            ],
            roster,
        );
        expect(result.matched).toEqual([
            { id: 1, values: ["9", "8"] },
            { id: 4, values: ["10"] },
        ]);
        expect(result.unmatched).toEqual(["Ana Reyes", "Nobody Here"]);
    });
});

describe("the selected block", () => {
    const sel = { anchor: { row: 2, column: 3 }, focus: { row: 0, column: 1 } };

    it("lists its cells row by row, whichever way it was dragged", () => {
        expect(blockCells(sel)).toEqual([
            [
                [0, 1],
                [0, 2],
                [0, 3],
            ],
            [
                [1, 1],
                [1, 2],
                [1, 3],
            ],
            [
                [2, 1],
                [2, 2],
                [2, 3],
            ],
        ]);
    });

    it("fills down from its top cell and right from its left cell", () => {
        const values = { "0,1": "9", "0,2": "8", "1,1": "", "2,1": "4", "1,2": "x" };
        const read = (row, column) => values[`${row},${column}`] ?? "";
        const small = { anchor: { row: 0, column: 1 }, focus: { row: 2, column: 2 } };
        expect(fillBlock(small, "down", read)).toEqual([
            { row: 1, column: 1, value: "9" },
            { row: 2, column: 1, value: "9" },
            { row: 1, column: 2, value: "8" },
            { row: 2, column: 2, value: "8" },
        ]);
        expect(fillBlock(small, "right", read)).toEqual([
            { row: 0, column: 2, value: "9" },
            { row: 1, column: 2, value: "" },
            { row: 2, column: 2, value: "4" },
        ]);
    });

    it("copies as rows and tabs for a spreadsheet", () => {
        const read = (row, column) => `${row}${column}`;
        expect(toTsv({ anchor: { row: 0, column: 0 }, focus: { row: 1, column: 1 } }, read)).toBe(
            "00\t01\n10\t11",
        );
    });
});

describe("sortRows", () => {
    const rows = [
        { name: "Bea", grade: 80, absences: 1 },
        { name: "ana", grade: null, absences: 3 },
        { name: "Carl", grade: 70, absences: 0 },
    ];

    it("sorts by name by default, or by a number with no grade last, either way", () => {
        expect(sortRows(rows, { by: "name", descending: false }).map((r) => r.name)).toEqual([
            "ana",
            "Bea",
            "Carl",
        ]);
        expect(sortRows(rows, { by: "grade", descending: false }).map((r) => r.name)).toEqual([
            "Carl",
            "Bea",
            "ana",
        ]);
        expect(sortRows(rows, { by: "grade", descending: true }).map((r) => r.name)).toEqual([
            "Bea",
            "Carl",
            "ana",
        ]);
        expect(sortRows(rows, { by: "absences", descending: true }).map((r) => r.name)).toEqual([
            "ana",
            "Bea",
            "Carl",
        ]);
    });
});

describe("where a pasted block goes (T-JM-96)", () => {
    const columns = [
        { ref: 1, hidden: false, group: null },
        { ref: 2, hidden: false, group: null },
        { ref: 3, hidden: true, group: "Quizzes" },
    ];

    it("fills from the chosen cell, and counts the values past the last row or column", () => {
        expect(
            placeBlock(
                [
                    ["1", "2"],
                    ["3", "4"],
                ],
                [10, 11],
                columns,
            ),
        ).toEqual({
            cells: [
                { rowId: 10, ref: 1, value: "1" },
                { rowId: 10, ref: 2, value: "2" },
                { rowId: 11, ref: 1, value: "3" },
                { rowId: 11, ref: 2, value: "4" },
            ],
            hiddenGroup: null,
            leftOver: 0,
        });
        const past = placeBlock([["1"], ["2"], ["3"]], [10, 11], columns.slice(0, 1));
        expect(past.leftOver).toBe(1);
        expect(pasteMessage(past)).toBe(
            "1 value wasn't pasted: the block runs past the last task or the last student.",
        );
    });

    it("pastes nothing when the block would reach a hidden column, and says why", () => {
        const refused = placeBlock([["1", "2", "3"]], [10], columns);
        expect(refused).toEqual({ cells: [], hiddenGroup: "Quizzes", leftOver: 0 });
        expect(pasteMessage(refused)).toBe(
            "This block reaches the hidden Quizzes columns. Show them first, then paste again, so each value lands on its own task.",
        );
        expect(pasteMessage({ hiddenGroup: null, leftOver: 0 })).toBe("");
    });
});

describe("the status bar's Count, Sum and Average (T-JM-96)", () => {
    it("counts only the scores entered, to 1 decimal", () => {
        expect(selectionStats(["18", "", "17", "x", "20"])).toEqual({
            count: 3,
            sum: 55,
            average: 18.3,
        });
        expect(selectionStats(["", "—"])).toBeNull();
    });
});

describe("sorting once (T-JM-96)", () => {
    const rows = [
        { id: 1, name: "Ana", grade: 80, absences: 0 },
        { id: 2, name: "Ben", grade: 70, absences: 1 },
        { id: 3, name: "Cara", grade: 90, absences: null },
    ];

    it("keeps the order a sort gave while grades change, new students last", () => {
        const order = sortOrder(rows, { by: "grade", descending: false });
        expect(order).toEqual([2, 1, 3]);
        const changed = rows.map((row) => (row.id === 2 ? { ...row, grade: 99 } : row));
        expect(applyOrder(changed, order).map((row) => row.id)).toEqual([2, 1, 3]);
        expect(applyOrder([...rows, { id: 4, name: "Dan" }], order).map((row) => row.id)).toEqual([
            2, 1, 3, 4,
        ]);
        expect(applyOrder(rows, null)).toBe(rows);
    });
});
