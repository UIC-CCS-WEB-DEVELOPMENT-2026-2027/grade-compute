// The questions of "Show where things are" (spec/roles/professor.md §12,
// T-JM-230): what each starts from, what choosing a cell answers, and what is
// marked.
import { describe, expect, it } from "vitest";
import { findClassRecords } from "@/lib/spreadsheet/findClassRecord";
import { collegeSheets, makeCodeRows } from "@/test/classRecordFiles";
import { makeWorkbook } from "@/test/workbook";
import {
    addAnswer,
    checkAnswer,
    chooseCell,
    describeAnswer,
    findSameLayouts,
    getCellText,
    getMarks,
    getQuestions,
    getSheetToAsk,
    getSheetsToShow,
    getStart,
    getTasksWithoutItems,
    readShown,
} from "./sheetQuestions";

// Nothing is found in this one.
const ODD_ROWS = makeCodeRows();
const ODD_ANSWERS = {
    nameColumns: [1],
    firstRow: 2,
    lastRow: 6,
    itemsRow: null,
    taskColumns: [2, 3, 4],
    gradeColumns: [5],
};
const openOdd = (given = {}, sheets = [{ name: "Una", rows: ODD_ROWS }]) => {
    const workbook = makeWorkbook(sheets);
    const [sheet] = workbook.sheets;
    return { workbook, sheet, shown: readShown(workbook, sheet, given) };
};

describe("what is known about a sheet", () => {
    it("starts from what the app found", () => {
        const workbook = makeWorkbook(collegeSheets());
        const shown = readShown(workbook, workbook.sheets[0], {});
        expect(shown).toMatchObject({ nameColumns: [1], firstRow: 4, itemsRow: 3 });
        expect(shown.taskColumns[0]).toBe(2);
        expect(shown.gradeColumns).toHaveLength(1);
        expect(getQuestions(shown)).toEqual([
            "nameColumns",
            "firstRow",
            "lastRow",
            "itemsRow",
            "taskColumns",
            "gradeColumns",
        ]);
    });

    it("is nothing in a sheet with nothing found", () => {
        const { shown, sheet } = openOdd();
        expect(shown).toMatchObject({ nameColumns: [], taskColumns: [], tasks: [] });
        expect(shown.firstRow).toBeUndefined();
        expect(shown.itemsRow).toBeUndefined();
        expect(shown.gradeColumns).toBeUndefined();
        expect(getStart("nameColumns", shown, sheet)).toEqual({ row: 1, column: 1 });
        expect(getMarks(shown).columns.size).toBe(0);
    });

    it("changes with each answer", () => {
        const { shown, sheet } = openOdd({ nameColumns: [1], firstRow: 2 });
        expect(shown.lastRow).toBe(6);
        expect(getStart("lastRow", shown, sheet)).toEqual({ row: 6, column: 1 });
        // Not found: above the first student, and after the last score.
        expect(getStart("itemsRow", shown, sheet)).toEqual({ row: 1, column: 2 });
        expect(getStart("taskColumns", shown, sheet)).toEqual({ row: 2, column: 2 });
        expect(getStart("gradeColumns", shown, sheet)).toEqual({ row: 2, column: 5 });
    });

    it("keeps what the professor showed over what the app found", () => {
        const workbook = makeWorkbook(collegeSheets());
        const [sheet] = workbook.sheets;
        const shown = readShown(workbook, sheet, { taskColumns: [2, 3], lastRow: 6 });
        expect(shown).toMatchObject({ taskColumns: [2, 3], lastRow: 6, firstRow: 4 });
    });

    it("asks for the highest scores the sheet doesn't have", () => {
        const { shown } = openOdd(ODD_ANSWERS);
        expect(getQuestions(shown)).toContain("items");
        expect(getTasksWithoutItems(shown).map(({ column }) => column)).toEqual([2, 3, 4]);
        // They are still asked for after they were answered, to change them.
        const { shown: answered } = openOdd({ ...ODD_ANSWERS, items: { 2: 10, 3: 20, 4: 50 } });
        expect(getTasksWithoutItems(answered)).toHaveLength(3);
        expect(answered.tasks.map(({ items }) => items)).toEqual([10, 20, 50]);
    });
});

describe("choosing a cell", () => {
    it("answers with its row or its column", () => {
        expect(chooseCell("firstRow", undefined, { row: 4, column: 2 })).toBe(4);
        expect(chooseCell("nameColumns", [1], { row: 4, column: 2 })).toEqual([2]);
        expect(chooseCell("gradeColumns", [7], { row: 4, column: 9 })).toEqual([9]);
    });

    it("keeps two columns of names, the last two chosen", () => {
        const pair = { isPair: true };
        expect(chooseCell("nameColumns", [1], { column: 2 }, pair)).toEqual([1, 2]);
        expect(chooseCell("nameColumns", [1, 2], { column: 3 }, pair)).toEqual([2, 3]);
        expect(chooseCell("nameColumns", [1, 2], { column: 2 }, pair)).toEqual([1]);
    });

    it("adds and takes away columns of scores, one or several at a time", () => {
        expect(chooseCell("taskColumns", [4], { column: 2 })).toEqual([2, 4]);
        expect(chooseCell("taskColumns", [2, 4], { column: 4 })).toEqual([2]);
        expect(chooseCell("taskColumns", [2], { column: 5 }, { from: 2 })).toEqual([2, 3, 4, 5]);
        expect(chooseCell("taskColumns", [5], { column: 3 }, { from: 5 })).toEqual([3, 4, 5]);
    });

    it("takes a grade for each term when the sheet has several", () => {
        expect(chooseCell("gradeColumns", [7], { column: 14 }, { hasTerms: true })).toEqual([
            7, 14,
        ]);
    });
});

describe("checking an answer", () => {
    const shown = { nameColumns: [1], firstRow: 4, lastRow: 9, taskColumns: [3, 4], items: {} };

    it.each([
        ["nameColumns", [], "Choose the column with the names."],
        ["firstRow", undefined, "Choose the first student's row."],
        ["lastRow", undefined, "Choose the last student's row."],
        ["lastRow", 3, "The last student can't be above the first one."],
        ["itemsRow", undefined, "Choose the row, or There isn't one."],
        ["itemsRow", 5, "That row is one of the students. Choose another one, or There isn't one."],
        ["taskColumns", [], "Choose at least one column of scores."],
        ["taskColumns", [1, 3], "Column A has the names, so it can't be a score too."],
        ["gradeColumns", undefined, "Choose the column, or There isn't one."],
        ["gradeColumns", [4], "Column D is one of the scores. Choose another one."],
    ])("%s %j", (name, answer, message) => {
        expect(checkAnswer(name, answer, shown)).toBe(message);
    });

    it.each([
        ["nameColumns", [1]],
        ["firstRow", 4],
        ["lastRow", 4],
        ["itemsRow", null],
        ["itemsRow", 2],
        ["taskColumns", [3]],
        ["gradeColumns", []],
        ["gradeColumns", [8]],
    ])("%s %j is fine", (name, answer) => {
        expect(checkAnswer(name, answer, shown)).toBe("");
    });

    it("needs a number from 1 to 1000 for every task", () => {
        const { shown: odd } = openOdd(ODD_ANSWERS);
        const message = "Type a number from 1 to 1000 for every task.";
        for (const items of ["", "0", "1001", "ten"]) {
            expect(checkAnswer("items", { 2: "10", 3: "20", 4: items }, odd)).toBe(message);
        }
        expect(checkAnswer("items", { 2: "10", 3: "20", 4: "1000" }, odd)).toBe("");
    });
});

describe("the answers so far", () => {
    it("ask again for what a changed answer makes wrong", () => {
        const given = { ...ODD_ANSWERS, items: { 2: 10 } };
        expect(addAnswer(given, "nameColumns", [1])).toEqual(given);
        expect(addAnswer(given, "nameColumns", [2])).toEqual({ nameColumns: [2] });
        expect(addAnswer(given, "firstRow", 3)).toEqual({ ...given, firstRow: 3 });
        expect(addAnswer(given, "firstRow", 7)).not.toHaveProperty("lastRow");
        expect(addAnswer(given, "taskColumns", [2])).not.toHaveProperty("items");
        expect(addAnswer(given, "itemsRow", 1)).not.toHaveProperty("items");
    });

    it("are said in words", () => {
        const { sheet, shown } = openOdd(ODD_ANSWERS);
        expect(describeAnswer("nameColumns", [1], sheet, shown)).toBe("Column A");
        expect(describeAnswer("taskColumns", [2, 3, 4], sheet, shown)).toBe("Columns B to D");
        expect(describeAnswer("taskColumns", [2, 4, 5, 7, 8, 9], sheet, shown)).toBe(
            "Columns B, D, E, and G to I",
        );
        expect(describeAnswer("firstRow", 2, sheet, shown)).toBe("Row 2: M1");
        expect(describeAnswer("firstRow", 20, sheet, shown)).toBe("Row 20");
        expect(describeAnswer("itemsRow", null, sheet, shown)).toBe("There isn't one");
        expect(describeAnswer("gradeColumns", [], sheet, shown)).toBe("There isn't one");
        expect(describeAnswer("gradeColumns", undefined, sheet, shown)).toBe("");
        expect(describeAnswer("taskColumns", [], sheet, shown)).toBe("");
    });

    it("are marked on the sheet", () => {
        const { columns, rows } = getMarks({ ...ODD_ANSWERS, itemsRow: 1 });
        expect([...columns].map(([column, { word }]) => [column, word])).toEqual([
            [2, "Score"],
            [3, "Score"],
            [4, "Score"],
            [5, "Grade"],
            [1, "Names"],
        ]);
        expect([...rows].map(([row, { word, more }]) => [row, word + more])).toEqual([
            [1, "Highest scores"],
            [6, "Last student"],
            [2, "First student"],
        ]);
    });
});

describe("the sheets of a file", () => {
    it("leave out hidden and empty ones", () => {
        const workbook = makeWorkbook([
            { name: "Una", rows: ODD_ROWS },
            { name: "Hidden", rows: ODD_ROWS, isHidden: true },
            { name: "Empty", rows: [] },
        ]);
        expect(getSheetsToShow(workbook).map(({ name }) => name)).toEqual(["Una"]);
    });

    it("start with the one that needs help", () => {
        const ask = (sheets) => {
            const workbook = makeWorkbook(sheets);
            return getSheetToAsk(getSheetsToShow(workbook), findClassRecords(workbook)).name;
        };
        const cover = { name: "Cover", rows: [["Class record"], ["Room", 12]] };
        expect(ask([cover, { name: "Una", rows: ODD_ROWS }])).toBe("Una");
        expect(ask([cover, ...collegeSheets()])).toBe(collegeSheets()[0].name);
        expect(ask([cover])).toBe("Cover");

        const [term] = collegeSheets();
        const workbook = makeWorkbook([term, { ...term, name: "Midterm" }]);
        const records = findClassRecords(workbook);
        records[1].parts[0].unsure.push("grade");
        expect(getSheetToAsk(workbook.sheets, records).name).toBe("Midterm");
    });

    it("with the same layout can be answered together", () => {
        const longer = [...ODD_ROWS, ["M6", 8, 15, 30, 86]];
        const other = [
            ["Name", "Room"],
            ["A", "B"],
        ];
        const { workbook, sheet } = openOdd({}, [
            { name: "Una", rows: ODD_ROWS },
            { name: "Ikalawa", rows: ODD_ROWS },
            { name: "Ikatlo", rows: longer },
            { name: "Rooms", rows: other },
            { name: "Hidden", rows: ODD_ROWS, isHidden: true },
        ]);
        const same = findSameLayouts(workbook, sheet, ODD_ANSWERS);
        expect(same.map((item) => item.sheet.name)).toEqual(["Ikalawa", "Ikatlo"]);
        expect(same[0].answers).toEqual(ODD_ANSWERS);
        // Its last student is somewhere else, so it's looked for there.
        expect(same[1].answers).not.toHaveProperty("lastRow");
        const [, , last] = workbook.sheets;
        expect(readShown(workbook, last, same[1].answers).lastRow).toBe(7);
    });
});

describe("a cell as text", () => {
    it.each([
        [undefined, ""],
        [{ value: null }, ""],
        [{ value: 88.5 }, "88.5"],
        [{ value: 88.123456 }, "88.12"],
        [{ value: "Abad" }, "Abad"],
        [{ value: "2026-08-17", isDate: true }, "Aug 17, 2026"],
    ])("%j", (cell, text) => {
        expect(getCellText(cell)).toBe(text);
    });
});
