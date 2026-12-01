// The official-scores grid (spec/roles/professor.md §5, §11, T-JM-67): one
// term and criterion, a row per student and a column per task; pasting a
// block; each cell's check; the cells to save; the pass summary.
import { describe, expect, it } from "vitest";
import {
    applyPaste,
    buildGrid,
    cellKey,
    getCellError,
    getChangedEntries,
    getPassSummary,
    parsePaste,
} from "./grid.js";

const TASKS = [
    {
        id: 2,
        term: "prelim",
        criterionKey: "labs",
        sequenceNumber: 2,
        title: "Lab 2",
        maxScore: 20,
    },
    {
        id: 1,
        term: "prelim",
        criterionKey: "labs",
        sequenceNumber: 1,
        title: "Lab 1",
        maxScore: 50,
    },
    {
        id: 3,
        term: "prelim",
        criterionKey: "exam",
        sequenceNumber: 1,
        title: "Exam",
        maxScore: 100,
    },
];

function entry(id, name, lab1, lab2, exam) {
    const cell = (taskId, officialScore) => ({
        id: taskId,
        maxScore: TASKS.find((task) => task.id === taskId).maxScore,
        officialScore,
        scoreUpdatedAt: officialScore === null ? null : `u${id}-${taskId}`,
    });
    return {
        id,
        name,
        grades: {
            prelim: { labs: [cell(1, lab1), cell(2, lab2)], exam: [cell(3, exam)] },
            midterm: {},
            finals: {},
        },
    };
}

const ROSTER = [entry(10, "Ana", 42, null, 81), entry(11, "Ben", 30, 12, 60)];

describe("buildGrid", () => {
    it("has the criterion's tasks in order and each student's saved scores", () => {
        const grid = buildGrid(ROSTER, TASKS, "prelim", "labs");
        expect(grid.tasks.map((task) => task.title)).toEqual(["Lab 1", "Lab 2"]);
        expect(grid.rows.map((row) => row.name)).toEqual(["Ana", "Ben"]);
        expect(grid.rows[0].cells[cellKey(10, 1)]).toEqual({ saved: 42, updatedAt: "u10-1" });
        expect(grid.rows[0].cells[cellKey(10, 2)]).toEqual({ saved: null, updatedAt: null });
    });
});

describe("parsePaste and applyPaste", () => {
    it("reads a block copied from a spreadsheet, rows by line and cells by tab", () => {
        expect(parsePaste("45\t18\r\n30\t\n")).toEqual([
            ["45", "18"],
            ["30", ""],
        ]);
        expect(parsePaste("7")).toEqual([["7"]]);
    });

    it("fills the cells from the chosen one, leaving out what falls outside the grid", () => {
        const grid = buildGrid(ROSTER, TASKS, "prelim", "labs");
        const edits = applyPaste({}, grid, 0, 1, [
            ["15", "99"],
            ["x", "1"],
            ["2", "2"],
        ]);
        expect(edits).toEqual({ [cellKey(10, 2)]: "15", [cellKey(11, 2)]: "x" });
    });
});

describe("getCellError", () => {
    it("checks a score as every score is checked", () => {
        expect(getCellError("", 20)).toBe("");
        expect(getCellError("20", 20)).toBe("");
        expect(getCellError("21", 20)).toBe("Enter a score between 0 and 20.");
        expect(getCellError("1.5", 20)).toBe("Enter a score between 0 and 20.");
        expect(getCellError(" 7 ", 20)).toBe("");
    });
});

describe("getChangedEntries", () => {
    it("sends only the cells that changed, with what was loaded and the reason", () => {
        const grid = buildGrid(ROSTER, TASKS, "prelim", "labs");
        const edits = {
            [cellKey(10, 1)]: "45",
            [cellKey(10, 2)]: "",
            [cellKey(11, 1)]: " 30 ",
            [cellKey(11, 2)]: "",
        };
        expect(getChangedEntries(grid, edits, " Rechecked ")).toEqual([
            {
                taskId: 1,
                enrolmentId: 10,
                officialScore: "45",
                updatedAt: "u10-1",
                reason: "Rechecked",
            },
            {
                taskId: 2,
                enrolmentId: 11,
                officialScore: null,
                updatedAt: "u11-2",
                reason: "Rechecked",
            },
        ]);
    });
});

describe("getPassSummary", () => {
    const rule = {
        criteria: [
            { id: "labs", name: "Labs", weight: 0.6, children: [] },
            { id: "exam", name: "Exam", weight: 0.4, children: [] },
        ],
        effectiveMultipliers: { labs: 0.6, exam: 0.4 },
    };

    it("counts who passed the term and the final grade at the rule's passing grade", () => {
        // Ana: labs 84, exam 81 → 82.8. Ben: labs (60 + 60) / 2 = 60, exam 60 → 60.
        expect(getPassSummary(ROSTER, rule, "prelim")).toEqual({ passed: 1, failed: 1, rate: 50 });
        expect(getPassSummary(ROSTER, rule, "final")).toEqual({ passed: 1, failed: 1, rate: 50 });
        expect(
            getPassSummary(ROSTER, { ...rule, settings: { passingGrade: 60 } }, "prelim"),
        ).toEqual({
            passed: 2,
            failed: 0,
            rate: 100,
        });
    });

    it("has no rate before anyone has a grade", () => {
        expect(getPassSummary(ROSTER, rule, "midterm")).toEqual({
            passed: 0,
            failed: 0,
            rate: null,
        });
    });
});
