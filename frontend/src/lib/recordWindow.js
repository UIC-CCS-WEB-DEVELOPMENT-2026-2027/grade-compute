// Which part of the class record's sheet is drawn (spec/roles/professor.md
// §11, T-JM-200): only the rows and columns in view and a few beyond them, so
// a large class stays fast. Pure functions: the window, from where the sheet
// is scrolled to, and what is drawn and skipped, in order.

// Rows and columns drawn past each edge of the view, and the steps the window
// moves in, so a small scroll doesn't draw the sheet again.
const ROWS_BEYOND = 3;
const COLUMNS_BEYOND = 1;
const ROW_STEP = 4;
const COLUMN_STEP = 3;

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
const stepDown = (value, step) => Math.floor(value / step) * step;
const stepUp = (value, step) => Math.ceil(value / step) * step;

// The students' rows and the columns to draw, by index, both ends included.
// The headings (headingsHeight) and the names (column 0) stay in view, so the
// window is what shows past them. columnStarts: where each column starts, then
// where the last one ends. Without a width (nothing is laid out, as in the
// unit tests) everything is drawn.
export function getWindow({
    scrollTop,
    scrollLeft,
    height,
    width,
    rowHeight,
    headingsHeight,
    rowCount,
    columnStarts,
}) {
    const lastRow = rowCount - 1;
    const lastColumn = columnStarts.length - 2;
    if (!width) return { firstRow: 0, lastRow, firstColumn: 1, lastColumn };

    const top = scrollTop / rowHeight;
    const bottom = top + Math.max(height - headingsHeight, 0) / rowHeight;

    const left = scrollLeft + columnStarts[1];
    const right = scrollLeft + width;
    let from = 1;
    while (from < lastColumn && columnStarts[from + 1] <= left) from += 1;
    let to = from;
    while (to < lastColumn && columnStarts[to + 1] < right) to += 1;

    return {
        firstRow: clamp(stepDown(top - ROWS_BEYOND, ROW_STEP), 0, Math.max(lastRow, 0)),
        lastRow: Math.min(stepUp(bottom + ROWS_BEYOND, ROW_STEP), lastRow),
        firstColumn: Math.max(stepDown(from - COLUMNS_BEYOND, COLUMN_STEP), 1),
        lastColumn: Math.min(stepUp(to + COLUMNS_BEYOND, COLUMN_STEP), lastColumn),
    };
}

// What is drawn from first to last of total, and the gaps around it, in
// order: { index } for each one drawn, { from, to } (to not included) for each
// gap. extra: one more that is always drawn (the chosen cell's), or -1.
export function getSegments(first, last, total, extra) {
    const drawn = [];
    for (let index = first; index <= last; index += 1) drawn.push(index);
    if (extra >= 0 && extra < first) drawn.unshift(extra);
    if (extra > last) drawn.push(extra);

    const parts = [];
    let next = 0;
    for (const index of drawn) {
        if (index > next) parts.push({ from: next, to: index });
        parts.push({ index });
        next = index + 1;
    }
    if (next < total) parts.push({ from: next, to: total });
    return parts;
}

// The same for a row's columns, whose first (the names) is always drawn.
// chosen: the chosen cell's column, or -1.
export function getColumnSegments({ firstColumn, lastColumn }, total, chosen) {
    const rest = getSegments(firstColumn - 1, lastColumn - 1, total - 1, chosen - 1);
    return [
        { index: 0 },
        ...rest.map((part) =>
            "index" in part ? { index: part.index + 1 } : { from: part.from + 1, to: part.to + 1 },
        ),
    ];
}

// How far past a box's edges ({ left, top, right, bottom }) a point is, each
// way: 0 inside, negative to the left or above (T-JM-202).
export function getOvershoot({ x, y }, { left, top, right, bottom }) {
    const past = (at, low, high) => (at < low ? at - low : at > high ? at - high : 0);
    return { x: past(x, left, right), y: past(y, top, bottom) };
}

// How fast the sheet scrolls while something is dragged past its edge, in
// pixels a frame, by how far past it the mouse is: about eight rows a second
// just outside, and up to about 45.
const SLOWEST = 3;
const FASTEST = 24;

export function dragScrollSpeed(distance) {
    if (!distance) return 0;
    return Math.sign(distance) * Math.min(SLOWEST + Math.abs(distance) / 4, FASTEST);
}
