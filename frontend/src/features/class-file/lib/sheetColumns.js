// How a sheet of a file is laid out on screen (SheetGrid): how wide each column
// is, which cells of a row are drawn, and where the arrow keys go. Pure
// functions.
import { getCellText } from "./sheetQuestions";

// By the longest text in a column, in letters.
const WIDTHS = [
    [6, "w-16"],
    [12, "w-24"],
    [20, "w-40"],
    [Infinity, "w-56"],
];
const MEASURED_ROWS = 80;

// The width of each column, from the first: Tailwind classes.
export function getColumnWidths(view) {
    const { lastColumn, lastRow } = view.sheet;
    return Array.from({ length: lastColumn }, (_, index) => {
        const column = index + 1;
        let longest = 0;
        for (let row = 1; row <= Math.min(lastRow, MEASURED_ROWS); row += 1) {
            const merge = view.getMerge(row, column);
            if (merge && merge.right > merge.left) continue;
            longest = Math.max(longest, getCellText(view.getCell(row, column)).length);
        }
        return WIDTHS.find(([most]) => longest <= most)[1];
    });
}

// A row's cells in the parts that are drawn (getColumnSegments): each gap as it
// is, and { column, span, text } for each cell, with merged cells as one.
export function getRowCells(view, row, parts) {
    const cells = [];
    for (let at = 0; at < parts.length; at += 1) {
        const part = parts[at];
        if (!("index" in part)) {
            cells.push(part);
            continue;
        }
        const column = part.index;
        if (column === 0) continue;
        const merge = view.getMerge(row, column);
        let span = 1;
        if (merge && merge.right > merge.left) {
            while ("index" in (parts[at + 1] ?? {}) && parts[at + 1].index <= merge.right) {
                at += 1;
                span += 1;
            }
        }
        const isShown = !merge || merge.top === row;
        cells.push({
            column,
            span,
            text: isShown ? getCellText(view.getCell(row, merge?.left ?? column)) : "",
        });
    }
    return cells;
}

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

// Where a key moves from a cell, or null for a key that doesn't move.
export function moveInSheet(view, { row, column }, key, { ctrl = false, pageSize = 10 } = {}) {
    const { lastRow, lastColumn } = view.sheet;
    const merge = view.getMerge(row, column);
    const to = {
        ArrowUp: [ctrl ? 1 : row - 1, column],
        ArrowDown: [ctrl ? lastRow : row + 1, column],
        ArrowLeft: [row, ctrl ? 1 : (merge?.left ?? column) - 1],
        ArrowRight: [row, ctrl ? lastColumn : (merge?.right ?? column) + 1],
        PageUp: [row - pageSize, column],
        PageDown: [row + pageSize, column],
        Home: [ctrl ? 1 : row, 1],
        End: [ctrl ? lastRow : row, lastColumn],
    }[key];
    if (!to) return null;
    return { row: clamp(to[0], 1, lastRow), column: clamp(to[1], 1, lastColumn) };
}
