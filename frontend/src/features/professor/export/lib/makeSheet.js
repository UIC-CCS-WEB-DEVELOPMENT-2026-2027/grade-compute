// A sheet being laid out for writeWorkbook.js, a cell at a time.
import { cellKey } from "@/lib/spreadsheet/cells";

// Returns { sheet, put, putOver }.
export function makeSheet(name) {
    const sheet = {
        name,
        cells: new Map(),
        merges: [],
        frozen: null,
        widths: {},
        lastRow: 0,
        lastColumn: 0,
    };
    // cell: { value, style, formula }.
    function put(row, column, cell) {
        sheet.cells.set(cellKey(row, column), cell);
        sheet.lastRow = Math.max(sheet.lastRow, row);
        sheet.lastColumn = Math.max(sheet.lastColumn, column);
    }
    // A heading over one or more cells.
    function putOver({ top, left, bottom, right }, value) {
        put(top, left, { value, style: "heading" });
        if (top !== bottom || left !== right) sheet.merges.push({ top, left, bottom, right });
    }
    return { sheet, put, putOver };
}

// How wide the names' column is, for the longest of them.
export function getNamesWidth(people) {
    const longest = Math.max(0, ...people.map(({ student }) => student.name.length));
    return Math.min(40, Math.max(20, longest + 2));
}
