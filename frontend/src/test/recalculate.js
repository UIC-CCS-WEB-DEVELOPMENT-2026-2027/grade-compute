// What a spreadsheet would show in each formula of a file, whatever was saved
// with it: for the tests of the class record files the app writes.
import { createCalculator } from "@/lib/spreadsheet/formulas";

// sheets: writeWorkbook.js' or readWorkbook.js'. Returns Map("Sheet!3:4" -> value),
// for the cells with a formula.
export function recalculate(sheets) {
    const workbook = {
        names: new Map(),
        sheets: sheets.map((sheet) => ({
            ...sheet,
            cells: new Map(
                [...sheet.cells]
                    // A cell with nothing in it is empty in the file, not a text.
                    .filter(([, { value, formula }]) => formula || (value ?? "") !== "")
                    .map(([key, { value, formula }]) => [
                        key,
                        { value: formula ? null : value, formula: formula ?? null, isError: false },
                    ]),
            ),
        })),
    };
    const results = new Map();
    for (const sheet of workbook.sheets) {
        const calculator = createCalculator(workbook, sheet, []);
        for (const [key, { formula }] of sheet.cells) {
            if (!formula) continue;
            const [row, column] = key.split(":").map(Number);
            results.set(`${sheet.name}!${key}`, calculator.calculate(row, column, new Map()));
        }
    }
    return results;
}
