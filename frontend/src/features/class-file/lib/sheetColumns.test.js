// How a file's sheet is drawn to point at things in (T-JM-230).
import { describe, expect, it } from "vitest";
import { viewSheet } from "@/lib/spreadsheet/viewSheet";
import { makeWorkbook } from "@/test/workbook";
import { getColumnWidths, getRowCells, moveInSheet } from "./sheetColumns";

const view = viewSheet(
    makeWorkbook([
        {
            name: "Una",
            merges: ["B1:D1", "A2:A3"],
            rows: [
                ["No.", "Written works of the whole term", null, null, "Exam"],
                ["Name", "Quiz 1", "Quiz 2", "A quiz with a longer name than most", "Score"],
                [null, 10, 20, 30, 50],
            ],
        },
    ]).sheets[0],
);
const all = [0, 1, 2, 3, 4, 5].map((index) => ({ index }));

describe("the columns of a file's sheet", () => {
    it("are as wide as what is in them, without headings over several", () => {
        expect(getColumnWidths(view)).toEqual(["w-16", "w-16", "w-16", "w-56", "w-16"]);
    });

    it("show a merged heading as one cell", () => {
        expect(getRowCells(view, 1, all)).toEqual([
            { column: 1, span: 1, text: "No." },
            { column: 2, span: 3, text: "Written works of the whole term" },
            { column: 5, span: 1, text: "Exam" },
        ]);
    });

    it("show the rest of a merged heading when its start is out of view", () => {
        const parts = [{ index: 0 }, { from: 1, to: 3 }, { index: 3 }, { index: 4 }];
        expect(getRowCells(view, 1, parts)).toEqual([
            { from: 1, to: 3 },
            { column: 3, span: 2, text: "Written works of the whole term" },
        ]);
    });

    it("say a cell merged down only once", () => {
        expect(getRowCells(view, 2, all)[0].text).toBe("Name");
        expect(getRowCells(view, 3, all)[0].text).toBe("");
    });
});

describe("moving in a file's sheet", () => {
    it.each([
        ["ArrowDown", { row: 1, column: 1 }, {}, { row: 2, column: 1 }],
        ["ArrowUp", { row: 1, column: 1 }, {}, { row: 1, column: 1 }],
        ["ArrowRight", { row: 2, column: 2 }, {}, { row: 2, column: 3 }],
        ["ArrowRight", { row: 1, column: 2 }, {}, { row: 1, column: 5 }],
        ["ArrowLeft", { row: 1, column: 4 }, {}, { row: 1, column: 1 }],
        ["Home", { row: 2, column: 4 }, {}, { row: 2, column: 1 }],
        ["End", { row: 2, column: 1 }, {}, { row: 2, column: 5 }],
        ["Home", { row: 3, column: 4 }, { ctrl: true }, { row: 1, column: 1 }],
        ["End", { row: 1, column: 1 }, { ctrl: true }, { row: 3, column: 5 }],
        ["ArrowDown", { row: 1, column: 2 }, { ctrl: true }, { row: 3, column: 2 }],
        ["PageDown", { row: 1, column: 1 }, { pageSize: 2 }, { row: 3, column: 1 }],
        ["PageUp", { row: 3, column: 1 }, { pageSize: 20 }, { row: 1, column: 1 }],
    ])("%s from %j", (key, from, options, to) => {
        expect(moveInSheet(view, from, key, options)).toEqual(to);
    });

    it("leaves other keys alone", () => {
        expect(moveInSheet(view, { row: 1, column: 1 }, "Tab")).toBeNull();
    });
});
