// Splits a formula into its parts, for the reader (which moves a shared
// formula to each of its cells) and for the calculator (formulas.js).
import { columnName, columnNumber } from "./cells.js";

// In this order: a text, a sheet's name, an error, a whole-column and a
// whole-row range, a cell, a function, another name, a number, a sign, a space.
const TOKEN =
    /("(?:[^"]|"")*")|((?:'(?:[^']|'')+'|[\p{L}_\\][\p{L}\p{N}_.\\]*|\[\d+\][\p{L}\p{N}_. ]*)!)|(#(?:N\/A|[A-Z0-9/]+[!?]?))|(\$?[A-Z]{1,3}:\$?[A-Z]{1,3}(?![\p{L}\p{N}_(]))|(\$?\d{1,7}:\$?\d{1,7}(?![\p{L}\p{N}_.]))|(\$?[A-Z]{1,3}\$?\d{1,7}(?![\p{L}\p{N}_.(]))|([\p{L}_][\p{L}\p{N}_.]*(?=\())|([\p{L}_\\][\p{L}\p{N}_.\\]*)|(\d+(?:\.\d*)?(?:E[+-]?\d+)?|\.\d+(?:E[+-]?\d+)?)|(<>|<=|>=|[-+*/^&=<>(),:;%{}])|(\s+)/uy;
const TYPES = [
    "text",
    "sheet",
    "error",
    "columns",
    "rows",
    "cell",
    "function",
    "name",
    "number",
    "sign",
    "space",
];

// [{ type, text }], or null when a part isn't one a formula can have.
export function tokenize(formula) {
    const tokens = [];
    TOKEN.lastIndex = 0;
    while (TOKEN.lastIndex < formula.length) {
        const match = TOKEN.exec(formula);
        if (!match) return null;
        const index = match.slice(1).findIndex((part) => part !== undefined);
        tokens.push({ type: TYPES[index], text: match[0] });
    }
    return tokens;
}

// A formula as it reads `rows` further down and `columns` further right: only
// the parts without a $ move.
export function moveFormula(formula, rows, columns) {
    const tokens = tokenize(formula);
    if (!tokens) return formula;
    return tokens
        .map(({ type, text }) => {
            if (type !== "cell") return text;
            const [, fixedColumn, column, fixedRow, row] = /(\$?)([A-Z]+)(\$?)(\d+)/.exec(text);
            const nextColumn = fixedColumn ? column : columnName(columnNumber(column) + columns);
            const nextRow = fixedRow ? row : Number(row) + rows;
            return `${fixedColumn}${nextColumn}${fixedRow}${nextRow}`;
        })
        .join("");
}
