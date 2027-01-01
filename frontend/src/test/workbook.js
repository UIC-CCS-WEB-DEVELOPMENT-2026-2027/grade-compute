// Class record files for tests, written as rows of cells. A text that starts
// with "=" is a formula, { day: "2026-08-17" } a date, and null an empty cell.
// Every student is made up.
import { cellKey, parseRange } from "@/lib/spreadsheet/cells";
import { createCalculator } from "@/lib/spreadsheet/formulas";
import { CellError, UnknownFormula } from "@/lib/spreadsheet/formulaValues";

// A workbook as readWorkbook gives it, without a file. Its formulas' saved
// results are worked out here; one we can't work out has none. sheets: [{ name, rows, merges: ["B1:D1"], isHidden }].
// names: { NAME: "'Sheet'!$A$1:$B$2" }.
export function makeWorkbook(sheets, names = {}) {
    const workbook = {
        names: new Map(Object.entries(names)),
        savedAt: null,
        sheets: sheets.map(({ name, rows, merges = [], isHidden = false }) => {
            const cells = new Map();
            rows.forEach((row, rowIndex) =>
                row.forEach((given, columnIndex) => {
                    if (given === null || given === undefined || given === "") return;
                    const isFormula = typeof given === "string" && given.startsWith("=");
                    cells.set(cellKey(rowIndex + 1, columnIndex + 1), {
                        value: isFormula ? null : (given.day ?? given),
                        formula: isFormula ? given.slice(1) : null,
                        isDate: Boolean(given.day),
                        isError: false,
                    });
                }),
            );
            return {
                name,
                isHidden,
                cells,
                merges: merges.map(parseRange),
                lastRow: rows.length,
                lastColumn: Math.max(0, ...rows.map((row) => row.length)),
            };
        }),
    };
    for (const sheet of workbook.sheets) {
        const calculator = createCalculator(workbook, sheet, []);
        for (const [key, cell] of sheet.cells) {
            if (!cell.formula) continue;
            const [row, column] = key.split(":").map(Number);
            try {
                const value = calculator.calculate(row, column, new Map());
                cell.isError = value instanceof CellError;
                cell.value = cell.isError ? value.code : value;
            } catch (problem) {
                if (!(problem instanceof UnknownFormula)) throw problem;
            }
        }
    }
    return workbook;
}
