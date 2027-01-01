import { describe, expect, it } from "vitest";
import { readTestFile } from "@/test/readTestFile";
import { makeWorkbook } from "@/test/workbook";
import { createCalculator } from "./formulas";
import { CellError, UnknownFormula } from "./formulaValues";
import { readWorkbook } from "./readWorkbook";

// What a formula gives in G1, beside these cells. A1 to A4 are made up; the
// rest is typed in the sheet.
const ROWS = [
    [8, 10, "ABSENT", 0, "Failed", "'text"],
    [null, 20, 7, 60, "Low", null],
    [15, 30, null, 75, "Passed", null],
    [9.5, 40, "12", 90, "High", null],
];

function work(formula, sheets = []) {
    const rows = ROWS.map((row, index) => [...row, index === 0 ? `=${formula}` : null]);
    const workbook = makeWorkbook([{ name: "Scores", rows }, ...sheets], {
        SCALE: "Scores!$D$1:$E$4",
    });
    const inputs = ["1:1", "2:1", "3:1", "4:1"];
    const calculator = createCalculator(workbook, workbook.sheets[0], inputs);
    const values = new Map(inputs.map((key, index) => [key, ROWS[index][0]]));
    const value = calculator.calculate(1, 7, values);
    return value instanceof CellError ? value.code : value;
}

describe("createCalculator", () => {
    it.each(["college.xlsx", "masters.xlsx", "google-sheets.xlsx"])(
        "works out every formula in %s as the program that saved it did",
        async (file) => {
            const workbook = await readWorkbook(readTestFile(file));
            let count = 0;
            for (const sheet of workbook.sheets) {
                // Every typed number is an input, so nothing keeps its saved result.
                const typed = [...sheet.cells].filter(([, cell]) => !cell.formula);
                const values = new Map(typed.map(([key, { value }]) => [key, value]));
                const calculator = createCalculator(workbook, sheet, values.keys());
                for (const [key, cell] of sheet.cells) {
                    if (!cell.formula || cell.isError) continue;
                    const [row, column] = key.split(":").map(Number);
                    const value = calculator.calculate(row, column, values);
                    if (typeof cell.value === "number") expect(value).toBeCloseTo(cell.value, 8);
                    else
                        expect({ key, value: value ?? "" }).toEqual({
                            key,
                            value: cell.value ?? "",
                        });
                    count += 1;
                }
            }
            expect(count).toBeGreaterThan(50);
        },
    );

    it.each([
        ["A1/B1*60+40", 88],
        ["-A1^2", 64],
        ["50%*A1", 4],
        ['A1&"/"&B1', "8/10"],
        ["SUM(A1:A4)", 32.5],
        ["AVERAGE(A1:A4)", 32.5 / 3],
        ["AVERAGE(C1:C4)", 7],
        ["COUNT(A1:C4)", 8],
        ["COUNTA(C1:C4)", 3],
        ["COUNTBLANK(A1:A4)", 1],
        ['COUNTIF(A1:A4,">=9")', 2],
        ['COUNTIF(A1:A4,">="&9.5)', 2],
        ['SUMIF(B1:B4,">15",A1:A4)', 24.5],
        ["SUMPRODUCT(A1:A4/B1:B4)", 0.8 + 0.5 + 9.5 / 40],
        ["SUMPRODUCT(ISNUMBER(A1:A4)*B1:B4)", 80],
        ["SUMPRODUCT(N(A1:A4)/B1:B4)", 0.8 + 0.5 + 9.5 / 40],
        ["N(A2)/B2", 0],
        ['IF(A2="","none",A2)', "none"],
        ['IF(A1>=75,"Passed","Failed")', "Failed"],
        ['IFS(A1>9,"high",A1>5,"middle",TRUE,"low")', "middle"],
        ['IFERROR(A1/0,"-")', "-"],
        ["A1/0", "#DIV/0!"],
        ["ROUND(82.345,2)", 82.35],
        ["ROUND(0.285*100,0)", 29],
        ["ROUNDUP(A4,0)+ROUNDDOWN(A4,0)", 19],
        ["VLOOKUP(80,D1:E4,2)", "Passed"],
        ["VLOOKUP(75,SCALE,2,FALSE)", "Passed"],
        ["LOOKUP(61,D1:D4,E1:E4)", "Low"],
        ["INDEX(E1:E4,MATCH(95,D1:D4,1))", "High"],
        ["MAX(A1:A4)-MIN(A1:A4)", 7],
        ["LARGE(A1:A4,2)", 9.5],
        ["(SUM(A1:A4)-MIN(A1:A4))/(COUNT(A1:A4)-1)", 12.25],
    ])("works out =%s", (formula, expected) => {
        const value = work(formula);
        if (typeof expected === "number") expect(value).toBeCloseTo(expected, 9);
        else expect(value).toBe(expected);
    });

    it("says which cell uses a function it doesn't know, but only when a score is in it", () => {
        const sheets = [{ name: "Other", rows: [['=WEBSERVICE("x")']] }];
        expect(() => work("A1+GETPIVOTDATA(A1)")).toThrow(UnknownFormula);
        try {
            work("A1+GETPIVOTDATA(A1)");
        } catch (problem) {
            expect(problem).toMatchObject({ functionName: "GETPIVOTDATA", cell: "G1" });
        }
        // Somewhere else in the file it does no harm.
        expect(work("A1+1", sheets)).toBe(9);
    });

    it("stops at a formula that leads back to itself", () => {
        const workbook = makeWorkbook([{ name: "S", rows: [[1, "=C1+A1", "=B1"]] }]);
        const calculator = createCalculator(workbook, workbook.sheets[0], ["1:1"]);
        expect(calculator.calculate(1, 2, new Map([["1:1", 1]]))).toBeInstanceOf(CellError);
    });

    it("gives up on formulas that would hold the browser up", () => {
        const filler = Array.from({ length: 1000 }, () => [null, null, ...Array(90).fill(1)]);
        const sum = "=A1+SUM(C1:CN1000)";
        const workbook = makeWorkbook([{ name: "Record", rows: [[5, sum], ...filler] }]);
        const calculator = createCalculator(workbook, workbook.sheets[0], ["1:1"]);
        const give = (score) => calculator.calculate(1, 2, new Map([["1:1", score]]));

        expect(give(7)).toBe(7 + 89_910);
        expect(() => {
            for (let score = 0; score < 500; score += 1) give(score);
        }).toThrow(UnknownFormula);
    });

    it("follows a formula to the cells it rests on, also on another sheet", () => {
        const workbook = makeWorkbook([
            { name: "Prelim", rows: [[80, "=A1"]] },
            { name: "Summary", rows: [["=(Prelim!B1+B1)/2", 90]] },
        ]);
        const inputs = ["Prelim!1:1", "1:2"];
        const calculator = createCalculator(workbook, workbook.sheets[1], inputs);
        expect([...calculator.restsOn(1, 1)].sort()).toEqual([...inputs].sort());
        const values = new Map([
            ["Prelim!1:1", 60],
            ["1:2", 100],
        ]);
        expect(calculator.calculate(1, 1, values)).toBe(80);
    });
});
