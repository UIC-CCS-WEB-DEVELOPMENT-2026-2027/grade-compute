// Working faster in the class record (spec/roles/professor.md §11, T-JM-88).
// Pure functions: the name "+ add next" gives a task, the date "+ Next
// meeting" offers, matching pasted rows to students by name, the selected
// block's cells, filling it down or right, copying it, and sorting the rows.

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
