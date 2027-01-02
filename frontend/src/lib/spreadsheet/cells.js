// Places on a sheet. Rows and columns are numbers starting at 1, and a sheet's
// cells are in a Map by cellKey(row, column), "12:3".

// 1 -> "A", 27 -> "AA".
export function columnName(column) {
    let name = "";
    for (let left = column; left > 0; left = Math.floor((left - 1) / 26)) {
        name = String.fromCharCode(65 + ((left - 1) % 26)) + name;
    }
    return name;
}

export function columnNumber(name) {
    return [...name].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0);
}

export function cellKey(row, column) {
    return `${row}:${column}`;
}

// "C12", as a spreadsheet names it.
export function cellName(row, column) {
    return `${columnName(column)}${row}`;
}

// { row, column } of "C12", or null.
export function parseCellName(name) {
    const match = /^\$?([A-Z]{1,3})\$?(\d{1,7})$/.exec(name ?? "");
    return match ? { row: Number(match[2]), column: columnNumber(match[1]) } : null;
}

// { top, left, bottom, right } of "B2:D9" or "B2", or null.
export function parseRange(text) {
    const [from, to] = String(text ?? "").split(":");
    const start = parseCellName(from);
    const end = to === undefined ? start : parseCellName(to);
    if (!start || !end) return null;
    return {
        top: Math.min(start.row, end.row),
        left: Math.min(start.column, end.column),
        bottom: Math.max(start.row, end.row),
        right: Math.max(start.column, end.column),
    };
}

// The day a date cell holds, as "2026-08-17", or null. Excel counts days from
// 1900 and believes 1900 was a leap year; files from old Macs count from 1904.
export function serialToDate(serial, startsIn1904 = false) {
    const days = Math.floor(serial) + (startsIn1904 ? 1462 : 0);
    if (!Number.isFinite(days) || days < 61 || days > 2958465) return null;
    return new Date(Date.UTC(1899, 11, 30 + days)).toISOString().slice(0, 10);
}

// The number a date cell holds for "2026-08-17".
export function dateToSerial(date) {
    return (Date.parse(`${date}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000;
}
