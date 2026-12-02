// Working faster in the class record (spec/roles/professor.md §11, T-JM-88):
// the next task's name, the next meeting's date, matching pasted names, the
// selected block, filling and copying it.
import { describe, expect, it } from "vitest";
import {
    blockCells,
    fillBlock,
    matchRowsByName,
    nextMeeting,
    nextTaskTitle,
    normalizeName,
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
