// The rows that repeat the same formulas one after another: the students',
// also in an empty template.
import { tokenize } from "./formulaTokens.js";

// What a formula does, whichever row it is on: cells of its own row are marked
// as such, and the others keep their place. So =B7/B$3 and =B8/B$3 are the
// same, and =A6+1 and =A7+1 aren't.
function describeFormula(formula, ownRow) {
    const tokens = tokenize(formula);
    if (!tokens) return null;
    let isForItsRow = false;
    const parts = tokens.map(({ type, text }, index) => {
        if (type === "space") return "";
        if (type !== "cell") return text.toUpperCase();
        const [, column, fixed, row] = /([A-Z]+)(\$?)(\d+)/.exec(text);
        const isElsewhere =
            tokens[index - 1]?.type === "sheet" ||
            (tokens[index - 1]?.text === ":" && tokens[index - 3]?.type === "sheet");
        if (isElsewhere && !fixed) {
            isForItsRow = true;
            return `${column}[${Number(row) - ownRow}]`;
        }
        if (!isElsewhere && Number(row) === ownRow) {
            isForItsRow = true;
            return `${column}[0]`;
        }
        return `${column}${row}`;
    });
    return isForItsRow ? parts.join("") : null;
}

// { rows, sample }: the repeated rows from top to bottom, and the one that has
// the most of the formulas. Both are empty in a sheet without formulas.
export function getRepeatedRows(sheet) {
    const groups = new Map();
    for (const [key, cell] of sheet.cells) {
        if (!cell.formula) continue;
        const [row, column] = key.split(":").map(Number);
        const description = describeFormula(cell.formula, row);
        if (!description) continue;
        const id = `${column}|${description}`;
        if (!groups.has(id)) groups.set(id, []);
        groups.get(id).push(row);
    }

    const counts = new Map();
    for (const rows of groups.values()) {
        if (rows.length < 2) continue;
        for (const row of rows) counts.set(row, (counts.get(row) ?? 0) + 1);
    }
    if (!counts.size) return { rows: [], sample: null };
    const most = Math.max(...counts.values());
    const rows = [...counts]
        .filter(([, count]) => count >= most / 2)
        .map(([row]) => row)
        .sort((a, b) => a - b);
    return { rows, sample: rows.find((row) => counts.get(row) === most) };
}
