// Working faster in the class record (spec/roles/professor.md §11, T-JM-88,
// T-JM-96). Pure functions: the name the + column gives a task, the date "+
// Next meeting" offers, matching pasted rows to students by name, where a
// pasted block goes, the selected block's cells, filling it down or right,
// copying it, its Count, Sum and Average, and sorting the rows once.

const DAY = 24 * 60 * 60 * 1000;
const toTime = (date) => Date.parse(`${date}T00:00:00Z`);
const toDate = (time) => new Date(time).toISOString().slice(0, 10);

// The next task's title in a group (titles: its tasks', in order): the number
// at the end of the last one continued (TLA.3 → TLA.4, Quiz 2 → Quiz 3), " 2"
// after a title with no number, and "<criterion> 1" for an empty group.
export function nextTaskTitle(titles, criterionName) {
    const last = [...titles].reverse().find((title) => String(title ?? "").trim());
    if (!last) return `${criterionName} 1`;
    const match = last.trim().match(/^(.*?)(\d+)$/);
    return match ? `${match[1]}${Number(match[2]) + 1}` : `${last.trim()} 2`;
}

// What "+ Today" or "+ Next meeting" adds (dates: the class's sessions,
// "YYYY-MM-DD"; today in Manila): today while the class has no session today;
// otherwise the first date after the latest session on a weekday the sessions
// used (from two sessions on), or a week after the latest. A date the class
// already has is skipped. Returns { kind: "today" | "next", date }.
export function nextMeeting(dates, today) {
    if (!dates.includes(today)) return { kind: "today", date: today };
    const latest = Math.max(...dates.map(toTime));
    const weekdays = new Set(dates.map((date) => new Date(toTime(date)).getUTCDay()));
    let time = latest;
    do {
        time +=
            dates.length >= 2
                ? DAY *
                  [1, 2, 3, 4, 5, 6, 7].find((step) =>
                      weekdays.has(new Date(time + DAY * step).getUTCDay()),
                  )
                : 7 * DAY;
    } while (dates.includes(toDate(time)));
    return { kind: "next", date: toDate(time) };
}

// A name as pasting by name compares it: capitals, extra spaces, commas and
// word order don't count ("Dela Cruz, Juan" is "Juan Dela Cruz").
export function normalizeName(name) {
    return String(name ?? "")
        .toLowerCase()
        .replace(/,/g, " ")
        .split(/\s+/)
        .filter(Boolean)
        .sort()
        .join(" ");
}

// Rows pasted by name (block: rows of cells, the first a name; roster: [{ id,
// name }]): { matched: [{ id, values }], unmatched: [names] }. A row whose
// name matches no student, or more than one, isn't pasted.
export function matchRowsByName(block, roster) {
    const byName = new Map();
    for (const entry of roster) {
        const key = normalizeName(entry.name);
        byName.set(key, [...(byName.get(key) ?? []), entry]);
    }
    const matched = [];
    const unmatched = [];
    for (const [name, ...values] of block) {
        const found = byName.get(normalizeName(name)) ?? [];
        if (found.length === 1) matched.push({ id: found[0].id, values });
        else unmatched.push(String(name ?? "").trim());
    }
    return { matched, unmatched };
}

// The cells of a selection ({ anchor, focus }, each { row, column }), row by
// row: [[[row, column], …], …].
export function blockCells({ anchor, focus }) {
    const rows = [Math.min(anchor.row, focus.row), Math.max(anchor.row, focus.row)];
    const columns = [Math.min(anchor.column, focus.column), Math.max(anchor.column, focus.column)];
    const cells = [];
    for (let row = rows[0]; row <= rows[1]; row += 1) {
        const line = [];
        for (let column = columns[0]; column <= columns[1]; column += 1) line.push([row, column]);
        cells.push(line);
    }
    return cells;
}

// Filling a selection "down" from its top cell (each column) or "right" from
// its left cell (each row): the cells to change, [{ row, column, value }].
// read(row, column): a cell's text.
export function fillBlock(selection, direction, read) {
    const cells = blockCells(selection);
    if (direction === "down") {
        return cells[0].flatMap(([top, column]) =>
            cells.slice(1).map((line) => ({ row: line[0][0], column, value: read(top, column) })),
        );
    }
    return cells.flatMap((line) =>
        line.slice(1).map(([row, column]) => ({ row, column, value: read(row, line[0][1]) })),
    );
}

// A selection as rows and tabs, as Excel and Google Sheets paste it.
export function toTsv(selection, read) {
    return blockCells(selection)
        .map((line) => line.map(([row, column]) => read(row, column)).join("\t"))
        .join("\n");
}

// Where a pasted block goes (spec §11, T-JM-96). block: rows of values;
// rowIds: the rows from the chosen one down, in the order shown; columns: the
// data columns (getDataColumns, or the sessions) from the chosen one on.
// Returns { cells: [{ rowId, ref, value }], hiddenGroup, leftOver }: a block
// that would reach a hidden column isn't pasted at all (hiddenGroup names its
// group), and leftOver counts the values past the last row or column.
export function placeBlock(block, rowIds, columns) {
    const cells = [];
    let leftOver = 0;
    for (const [down, values] of block.entries()) {
        for (const [across, value] of values.entries()) {
            const column = columns[across];
            if (down >= rowIds.length || !column) {
                leftOver += 1;
                continue;
            }
            if (column.hidden) return { cells: [], hiddenGroup: column.group, leftOver: 0 };
            cells.push({ rowId: rowIds[down], ref: column.ref, value });
        }
    }
    return { cells, hiddenGroup: null, leftOver };
}

// The message for a paste that went in only partly, or not at all: why, and
// what to do (owner's answer to Q1, docs/proposals/class-record-redesign.md
// §2.9).
export function pasteMessage({ hiddenGroup, leftOver }) {
    if (hiddenGroup) {
        return `This block reaches the hidden ${hiddenGroup} columns. Show them first, then paste again, so each value lands on its own task.`;
    }
    if (leftOver) {
        return `${leftOver} ${leftOver === 1 ? "value wasn't" : "values weren't"} pasted: the block runs past the last task or the last student.`;
    }
    return "";
}

// Count, Sum and Average (1 decimal) of the scores in a selection (texts: the
// cells' text), counting only the scores entered, as Google Sheets counts only
// numbers; null with none.
export function selectionStats(texts) {
    const numbers = texts
        .map((text) => String(text ?? "").trim())
        .filter((text) => /^\d+(\.\d+)?$/.test(text))
        .map(Number);
    if (!numbers.length) return null;
    const sum = numbers.reduce((total, value) => total + value, 0);
    return {
        count: numbers.length,
        sum: Number(sum.toFixed(1)),
        average: Number((sum / numbers.length).toFixed(1)),
    };
}

// Sorting once (T-JM-96): the rows' ids in the order a sort gives now. Kept
// as the sheet's order, so scores changing later don't move rows.
export function sortOrder(rows, sort) {
    return sortRows(rows, sort).map((row) => row.id);
}

// Rows in a kept order (order: ids); rows the order doesn't have (a student
// who joined since) go last, in the order given.
export function applyOrder(rows, order) {
    if (!order) return rows;
    const at = new Map(order.map((id, index) => [id, index]));
    const known = rows.filter((row) => at.has(row.id)).sort((a, b) => at.get(a.id) - at.get(b.id));
    return [...known, ...rows.filter((row) => !at.has(row.id))];
}

// Rows in the order shown (rows: [{ name, grade, absences }]; sort: { by:
// "name" | "grade" | "absences", descending }). No grade or absences sorts
// last either way.
export function sortRows(rows, { by, descending }) {
    const sign = descending ? -1 : 1;
    return [...rows].sort((a, b) => {
        if (by === "name")
            return sign * a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
        const left = a[by];
        const right = b[by];
        if (left === null || left === undefined)
            return right === null || right === undefined ? 0 : 1;
        if (right === null || right === undefined) return -1;
        return sign * (left - right);
    });
}
