// The class record's grid (spec/roles/professor.md §11, T-JM-96): a W3C ARIA
// grid where a cell is chosen first and edited second. Pure functions: the
// sheet's rows and columns, what each cell is, where every key moves, and the
// selection, kept by student and column (not by position) so a sort, a
// collapse or another sheet never moves it onto other cells.
//
// A cell is { row, column }: row is "items", "title", a student's enrolment id
// or a footer row ("passed", "failed", "rate", "attained"); column is a
// column's key ("name", "task:12", "add:+prelim:labs", "fold:co1",
// "computed:3", "session:5", "add-session", "absences", "status").

export const sameCell = (a, b) => Boolean(a && b) && a.row === b.row && a.column === b.column;
// A cell's name in the page: data-cell="12|task:3".
export const cellId = ({ row, column }) => `${row}|${column}`;
export function parseCellId(id) {
    const at = id.indexOf("|");
    const row = id.slice(0, at);
    return { row: /^\d+$/.test(row) ? Number(row) : row, column: id.slice(at + 1) };
}

// The kinds of cell that are typed into.
const EDITABLE = new Set(["title", "items", "score", "date", "mark"]);

// The footer rows, in order; "attained" only when the class has outcomes.
export const FOOTER_ROWS = ["passed", "failed", "rate", "attained"];

// A term's grid. columns: getSheetColumns; sessions: the term's session
// columns (getRecordSessions' items, then { placeholder: true }), or null
// while the class doesn't take attendance; rowIds: the students' enrolment
// ids in the order shown; itemsBelow: the Number of items row under the task
// row; withOutcomes: the class has course outcomes; readOnly: nothing can be
// typed or added (a finalized class or term, §15). showsAdd: its + columns can
// still be chosen, to say why they add nothing. Returns { rows, columns,
// readOnly, showsAdd, rowAt, columnAt }, the last two where each row and each
// column's key is.
export function getGridLayout({
    columns,
    sessions,
    rowIds,
    itemsBelow,
    withOutcomes,
    readOnly = false,
    showsAdd = !readOnly,
}) {
    const grid = [{ key: "name", kind: "name" }];
    for (const column of columns.raw) {
        if (column.placeholder)
            grid.push({ key: `add:${column.ref}`, kind: "add", source: column });
        else if (column.folded) {
            grid.push({ key: `fold:${column.foldedId}`, kind: "folded", source: column });
        } else {
            grid.push({
                key: `task:${column.ref}`,
                kind: "task",
                ref: column.ref,
                deleted: Boolean(column.recordTask?.deleted),
                source: column,
            });
        }
    }
    if (columns.computedCollapsed) {
        grid.push({ key: "fold:computed", kind: "folded", source: null });
    } else {
        columns.computed.forEach((column, index) =>
            grid.push({ key: `computed:${index}`, kind: "computed", index, source: column }),
        );
    }
    if (sessions) {
        for (const session of sessions) {
            if (session.placeholder)
                grid.push({ key: "add-session", kind: "add", source: session });
            else {
                grid.push({
                    key: `session:${session.ref}`,
                    kind: "session",
                    ref: session.ref,
                    deleted: Boolean(session.deleted),
                    isNew: !session.session,
                    source: session,
                });
            }
        }
        grid.push({ key: "absences", kind: "absences" }, { key: "status", kind: "status" });
    }
    const header = itemsBelow ? ["title", "items"] : ["items", "title"];
    const footers = rowIds.length
        ? FOOTER_ROWS.filter((row) => withOutcomes || row !== "attained")
        : [];
    const rows = [...header, ...rowIds, ...footers];
    return {
        rows,
        columns: grid,
        readOnly,
        showsAdd,
        rowAt: new Map(rows.map((row, index) => [row, index])),
        columnAt: new Map(grid.map((column, index) => [column.key, index])),
    };
}

const isStudent = (row) => typeof row === "number";
const isFooter = (row) => FOOTER_ROWS.includes(row);

// What a cell is: "label" (the name column's headings), "name", "title",
// "items", "score", "add", "folded", "computed-head", "computed", "date",
// "mark", "locked" (a deleted task's or session's), "footer", or null where
// the grid has no cell (the + columns' body, under the dates' Number of items).
export function cellKind(layout, { row, column }) {
    const col = layout.columns[layout.columnAt.get(column)];
    if (!col || !layout.rowAt.has(row)) return null;
    const student = isStudent(row);
    const footer = isFooter(row);
    switch (col.kind) {
        case "name":
            return student ? "name" : "label";
        case "task":
            if (footer) return null;
            if (row === "title") return "title";
            if (col.deleted) return "locked";
            return row === "items" ? "items" : "score";
        case "add":
            return row === "title" && layout.showsAdd ? "add" : null;
        case "folded":
            return row === "title" ? "folded" : null;
        case "computed":
            if (row === "title") return "computed-head";
            return footer || student || row === "items" ? "computed" : null;
        case "session":
            if (row === "title") return col.isNew && !col.deleted ? "date" : "computed-head";
            if (row === "items" || footer) return null;
            return col.deleted ? "locked" : "mark";
        case "absences":
        case "status":
            if (row === "title") return "computed-head";
            return student ? "computed" : null;
        default:
            return null;
    }
}

// A cell that holds what the professor entered, and one they can type into now.
export const isEntry = (layout, cell) => EDITABLE.has(cellKind(layout, cell));
export const isEditable = (layout, cell) => !layout.readOnly && isEntry(layout, cell);

const position = (layout, { row, column }) => ({
    r: layout.rowAt.get(row) ?? -1,
    c: layout.columnAt.get(column) ?? -1,
});

const cellAt = (layout, r, c) => ({ row: layout.rows[r], column: layout.columns[c].key });

// The first cell with a kind, stepping from (r, c) by (dr, dc), or null.
function step(layout, from, [dr, dc], test = (cell) => cellKind(layout, cell) !== null) {
    let { r, c } = position(layout, from);
    for (;;) {
        r += dr;
        c += dc;
        if (r < 0 || c < 0 || r >= layout.rows.length || c >= layout.columns.length) return null;
        const cell = cellAt(layout, r, c);
        if (test(cell)) return cell;
    }
}

// The first cell of row r that passes test, from the left (or the right).
function scanRow(layout, r, test, fromEnd = false) {
    const indexes = layout.columns.map((_, c) => c);
    if (fromEnd) indexes.reverse();
    for (const c of indexes) {
        const cell = cellAt(layout, r, c);
        if (test(cell)) return cell;
    }
    return null;
}

// The last cell with a kind, stepping from a cell by (dr, dc) to the edge.
function farthest(layout, from, direction) {
    let found = null;
    let at = from;
    for (;;) {
        const next = step(layout, at, direction);
        if (!next) return found;
        found = next;
        at = next;
    }
}

const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

// Where a key moves the chosen cell (the proposal's §2.3), or null for a key
// that doesn't move it. options: { ctrl, shift, pageSize (the rows a screen
// holds) }. Tab past the sheet's last editable cell gives { out: true }:
// focus leaves the sheet.
export function moveFrom(layout, at, key, { ctrl = false, shift = false, pageSize = 10 } = {}) {
    const hasKind = (cell) => cellKind(layout, cell) !== null;
    const editable = (cell) => isEditable(layout, cell);
    const { r } = position(layout, at);
    if (ARROWS[key]) {
        return (ctrl ? farthest(layout, at, ARROWS[key]) : step(layout, at, ARROWS[key])) ?? at;
    }
    if (key === "Home" && ctrl) {
        const first = layout.rows.findIndex(isStudent);
        return (first >= 0 && scanRow(layout, first, (cell) => isEntry(layout, cell))) || at;
    }
    if (key === "End" && ctrl) {
        for (let row = layout.rows.length - 1; row >= 0; row -= 1) {
            const cell = scanRow(layout, row, hasKind, true);
            if (cell) return cell;
        }
        return at;
    }
    if (key === "Home" || key === "End") return scanRow(layout, r, hasKind, key === "End") ?? at;
    if (key === "PageDown" || key === "PageUp") {
        const sign = key === "PageDown" ? 1 : -1;
        let target = Math.min(Math.max(r + sign * pageSize, 0), layout.rows.length - 1);
        while (target !== r) {
            const cell = { row: layout.rows[target], column: at.column };
            if (hasKind(cell)) return cell;
            target -= sign;
        }
        return at;
    }
    if (key === "Tab") {
        const direction = shift ? -1 : 1;
        const inRow = step(layout, at, [0, direction], editable);
        if (inRow) return inRow;
        for (let row = r + direction; row >= 0 && row < layout.rows.length; row += direction) {
            const cell = scanRow(layout, row, editable, shift);
            if (cell) return cell;
        }
        return { out: true };
    }
    return null;
}

// Where Enter (or Shift+Enter) goes after a value is entered: down (up) the
// column, and from the Number of items row above the task row on to the
// first student, as the record always has (spec §11).
export function enterFrom(layout, at, { shift = false } = {}) {
    if (!shift && at.row === "items" && layout.rows[0] === "items") {
        const first = layout.rows.find(isStudent);
        if (first !== undefined && cellKind(layout, { row: first, column: at.column })) {
            return { row: first, column: at.column };
        }
    }
    return step(layout, at, [shift ? -1 : 1, 0]) ?? at;
}

// ---------------------------------------------------------------------------
// The selection
// ---------------------------------------------------------------------------

// The first cell Tab reaches in a sheet with nothing chosen: the first
// student's first cell to type in, or the first cell there is.
export function firstCell(layout) {
    const first = layout.rows.findIndex(isStudent);
    const entry = first >= 0 && scanRow(layout, first, (cell) => isEntry(layout, cell));
    return entry || scanRow(layout, 0, (cell) => cellKind(layout, cell) !== null);
}

// Where a selection is, by index: { top, bottom, left, right }, both ends
// included.
export function boundsOf(layout, { anchor, focus }) {
    const a = position(layout, anchor);
    const f = position(layout, focus);
    return {
        top: Math.min(a.r, f.r),
        bottom: Math.max(a.r, f.r),
        left: Math.min(a.c, f.c),
        right: Math.max(a.c, f.c),
    };
}

// A selection is { anchor, focus }, both cells. Its block: every cell between
// them, row by row, by where they are now.
export function blockOf(layout, selection) {
    const { top, bottom, left, right } = boundsOf(layout, selection);
    const cells = [];
    for (let r = top; r <= bottom; r += 1) {
        const line = [];
        for (let c = left; c <= right; c += 1) line.push(cellAt(layout, r, c));
        cells.push(line);
    }
    return cells;
}

const exists = (layout, cell) => cell && cellKind(layout, cell) !== null;

// A selection as it can be now: kept when both ends still show; shrunk to the
// chosen cell (the focus) when only it does; otherwise the nearest cell that
// shows on its row, or null.
export function keepSelection(layout, selection) {
    if (!selection) return null;
    const { anchor, focus } = selection;
    if (exists(layout, anchor) && exists(layout, focus)) return selection;
    if (exists(layout, focus)) return { anchor: focus, focus };
    const r = layout.rowAt.get(focus.row);
    if (r === undefined) return null;
    const cell = scanRow(layout, r, (item) => item.column !== "name" && exists(layout, item)) ?? {
        row: focus.row,
        column: "name",
    };
    return { anchor: cell, focus: cell };
}

// A selection after the rows were sorted: only its chosen cell.
export const afterSort = (selection) =>
    selection ? { anchor: selection.focus, focus: selection.focus } : null;

// Selecting a whole row (a student's name) or column (a task's title): the
// block from its first to its last student cell, the clicked cell chosen.
export function rowSelection(layout, row) {
    const r = layout.rowAt.get(row);
    const entry = (cell) => isEntry(layout, cell);
    const first = r !== undefined && scanRow(layout, r, entry);
    const last = r !== undefined && scanRow(layout, r, entry, true);
    if (!first || !last) return null;
    return { anchor: last, focus: first };
}

export function columnSelection(layout, column) {
    const students = layout.rows.filter(isStudent);
    if (!students.length) return null;
    return {
        anchor: { row: students.at(-1), column },
        focus: { row: students[0], column },
    };
}

// Every score and mark of the sheet (Ctrl+A).
export function allSelection(layout) {
    const students = layout.rows.filter(isStudent);
    const editable = layout.columns.filter((col) =>
        students.some((row) =>
            ["score", "mark"].includes(cellKind(layout, { row, column: col.key })),
        ),
    );
    if (!editable.length) return null;
    return {
        anchor: { row: students.at(-1), column: editable.at(-1).key },
        focus: { row: students[0], column: editable[0].key },
    };
}

// The cells a selection's Clear and Fill may change: its students' scores
// and marks. folded: the name of a collapsed group the block crosses (Fill
// refuses then, as pasting does), or null.
export function selectionTargets(layout, selection) {
    const block = blockOf(layout, selection);
    const columns = block[0].map((cell) => layout.columns[layout.columnAt.get(cell.column)]);
    const fold = columns.find((col) => col.kind === "folded" && col.source);
    return {
        block,
        cells: block.flat().filter((cell) => ["score", "mark"].includes(cellKind(layout, cell))),
        folded: fold ? fold.source.leafName : null,
    };
}

// Filling a block "down" from its top cells or "right" from its left ones:
// [{ cell, value }] for the scores and marks below (right of) the source,
// each from a source of its own kind. read(cell): a cell's text.
export function fillTargets(layout, selection, direction, read) {
    const block = blockOf(layout, selection);
    const kind = (cell) => cellKind(layout, cell);
    const changes = [];
    if (direction === "down") {
        block[0].forEach((top, index) => {
            const source = block.find((line) => ["score", "mark"].includes(kind(line[index])))?.[
                index
            ];
            if (!source) return;
            block.forEach((line) => {
                const cell = line[index];
                const below = layout.rowAt.get(cell.row) > layout.rowAt.get(source.row);
                if (below && kind(cell) === kind(source)) {
                    changes.push({ cell, value: read(source) });
                }
            });
        });
        return changes;
    }
    block.forEach((line) => {
        const source = line.find((cell) => ["score", "mark"].includes(kind(cell)));
        if (!source) return;
        line.forEach((cell) => {
            if (
                cell !== source &&
                line.indexOf(cell) > line.indexOf(source) &&
                kind(cell) === kind(source)
            ) {
                changes.push({ cell, value: read(source) });
            }
        });
    });
    return changes;
}

const isFilled = (kind) => kind === "score" || kind === "mark";

// Whether the selection's square can be dragged to fill from it (T-JM-202):
// only students' rows, ending at a score or a mark that can be changed.
export function canFillFrom(layout, selection) {
    if (!selection || layout.readOnly) return false;
    const { top, bottom, right } = boundsOf(layout, selection);
    return (
        isStudent(layout.rows[top]) &&
        isStudent(layout.rows[bottom]) &&
        isFilled(cellKind(layout, cellAt(layout, bottom, right)))
    );
}

// Dragging the selection's square to a cell (T-JM-202): the selection's values
// repeated down or right, whichever way it was dragged further. As with
// pasting, the + columns aren't counted, and nothing is filled when a collapsed
// group is in the way (folded: its name). Returns { selection, changes, folded }:
// the block with what was filled, and [{ cell, value }].
export function fillTo(layout, selection, to, read) {
    const { top, bottom, left, right } = boundsOf(layout, selection);
    const target = position(layout, to);
    const down = target.r - bottom;
    const across = target.c - right;
    const nothing = { selection, changes: [], folded: null };
    if (down <= 0 && across <= 0) return nothing;

    const isDown = down >= across;
    const end = isDown ? right : target.c;
    const fold = layout.columns
        .slice(left, end + 1)
        .find((column) => column.kind === "folded" && column.source);
    if (fold) return { ...nothing, folded: fold.source.leafName };

    const changes = [];
    const repeat = (from, cell) => {
        const kind = cellKind(layout, cell);
        if (isFilled(kind) && kind === cellKind(layout, from)) {
            changes.push({ cell, value: read(from) });
        }
    };
    if (isDown) {
        const last = Math.min(target.r, layout.rows.findLastIndex(isStudent));
        const height = bottom - top + 1;
        for (let r = bottom + 1; r <= last; r += 1) {
            for (let c = left; c <= right; c += 1) {
                repeat(cellAt(layout, top + ((r - top) % height), c), cellAt(layout, r, c));
            }
        }
    } else {
        const holds = (c) => ["task", "session"].includes(layout.columns[c].kind);
        const places = layout.columns.map((_, c) => c).filter(holds);
        const sources = places.filter((c) => c >= left && c <= right);
        const targets = places.filter((c) => c > right && c <= target.c);
        for (let r = top; r <= bottom; r += 1) {
            targets.forEach((c, index) =>
                repeat(cellAt(layout, r, sources[index % sources.length]), cellAt(layout, r, c)),
            );
        }
    }
    if (!changes.length) return nothing;
    const reached = changes.map(({ cell }) => position(layout, cell));
    return {
        selection: {
            anchor: cellAt(layout, top, left),
            focus: cellAt(
                layout,
                Math.max(bottom, ...reached.map(({ r }) => r)),
                Math.max(right, ...reached.map(({ c }) => c)),
            ),
        },
        changes,
        folded: null,
    };
}
