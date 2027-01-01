// A sheet as the finder looks at it: what each cell says, and which heading
// covers it when cells are merged.
import { cellKey } from "./cells.js";
import { cleanText } from "./labels.js";
import { getReferences, parseFormula } from "./parseFormula.js";

// "=8+7" is a score someone added up in the cell, so it counts as typed.
function isCalculated(cell) {
    if (!cell?.formula) return false;
    try {
        return getReferences(parseFormula(cell.formula)).length > 0;
    } catch {
        return true;
    }
}

export function viewSheet(sheet) {
    const mergeByKey = new Map();
    for (const merge of sheet.merges) {
        const bottom = Math.min(merge.bottom, sheet.lastRow);
        const right = Math.min(merge.right, sheet.lastColumn);
        for (let row = merge.top; row <= bottom; row += 1) {
            for (let column = merge.left; column <= right; column += 1) {
                mergeByKey.set(cellKey(row, column), merge);
            }
        }
    }

    const getCell = (row, column) => sheet.cells.get(cellKey(row, column));

    // The columns with a number or a formula in each row, so that a wide sheet
    // isn't walked from side to side for every row.
    const numbered = new Map();
    for (const [key, cell] of sheet.cells) {
        if (cell.value === null && !cell.formula) continue;
        const [row, column] = key.split(":").map(Number);
        if (!numbered.has(row)) numbered.set(row, []);
        numbered.get(row).push(column);
    }

    // A cell's words, or "". A formula that points at an empty cell gives 0,
    // which says nothing.
    function getText(row, column) {
        const cell = getCell(row, column);
        if (!cell || cell.isError || (cell.formula && cell.value === 0)) return "";
        return cleanText(cell.value);
    }

    return {
        sheet,
        getCell,
        getText,
        // The merged cells a cell is in ({ top, left, bottom, right }), or null.
        getMerge: (row, column) => mergeByKey.get(cellKey(row, column)) ?? null,
        isCalculated: (row, column) => isCalculated(getCell(row, column)),

        // A number typed in the cell, or null. A number kept as text is one too.
        getTypedNumber(row, column) {
            const cell = getCell(row, column);
            if (!cell || cell.isDate || cell.isError || isCalculated(cell)) return null;
            if (typeof cell.value === "number") return cell.value;
            if (typeof cell.value !== "string" || !/^\s*\d+(?:\.\d+)?\s*$/.test(cell.value)) {
                return null;
            }
            return Number(cell.value);
        },

        isTypedText(row, column) {
            const cell = getCell(row, column);
            return (
                typeof cell?.value === "string" &&
                !cell.isDate &&
                !isCalculated(cell) &&
                cell.value.trim() !== "" &&
                this.getTypedNumber(row, column) === null
            );
        },

        // Whether a row has a typed number or a formula from a column on.
        hasNumbers(row, fromColumn) {
            return (numbered.get(row) ?? []).some(
                (column) =>
                    column >= fromColumn &&
                    (this.getTypedNumber(row, column) !== null || this.isCalculated(row, column)),
            );
        },

        // The heading over a cell: { text, row, left, right, isMerged }, or null.
        // A merged heading covers all its cells.
        getHeading(row, column) {
            const merge = mergeByKey.get(cellKey(row, column));
            const top = merge?.top ?? row;
            const left = merge?.left ?? column;
            const text = getText(top, left);
            if (!text) return null;
            return {
                text,
                row: top,
                left,
                right: merge?.right ?? column,
                isMerged: Boolean(merge && merge.right > merge.left),
                isDate: Boolean(getCell(top, left).isDate),
            };
        },
    };
}
