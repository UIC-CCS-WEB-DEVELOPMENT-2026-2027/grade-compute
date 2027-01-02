// The widths a professor gave a class record's columns
// (spec/roles/professor.md §11, T-JM-203), by column ("name", or a task's
// "task:<id>"), in pixels. A width whose task is gone is never looked up. Pure
// functions.

// The smallest and largest. A task's holds a score such as 100; the names' has
// room for the buttons over them while the bar is hidden (RecordCorner).
const LIMITS = { name: [144, 480], task: [48, 480] };

// kind: "name" or "task".
export function clampWidth(px, kind) {
    const [min, max] = LIMITS[kind];
    return Math.round(Math.min(max, Math.max(min, px)));
}

const clampColumn = (px, column) => clampWidth(px, column === "name" ? "name" : "task");

// A class's widths as stored, without what isn't one: { column: px }.
export function parseWidths(stored) {
    let columns;
    try {
        columns = JSON.parse(stored);
    } catch {
        return {};
    }
    if (typeof columns !== "object" || columns === null || Array.isArray(columns)) return {};
    return Object.fromEntries(
        Object.entries(columns)
            .filter(([, px]) => typeof px === "number")
            .map(([column, px]) => [column, clampColumn(px, column)]),
    );
}

// The widths with one column's set, or with null forgotten.
export function withWidth(widths, column, px) {
    const next = { ...widths };
    if (px === null) delete next[column];
    else next[column] = clampColumn(px, column);
    return next;
}
