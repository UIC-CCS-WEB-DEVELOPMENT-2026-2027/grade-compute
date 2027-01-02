// How a sheet's formulas hang together for one student's row: which cells were
// typed, what each formula rests on, which row holds the highest scores, and
// which formula is the term's grade (spec/roles/professor.md §12).
import { cellKey } from "./cells.js";
import { createCalculator } from "./formulas.js";
import { UnknownFormula } from "./formulaValues.js";
import { isGradeLabel, isItemsLabel } from "./labels.js";
import { getReferences, parseFormula, walkFormula } from "./parseFormula.js";

// Full marks for a task whose highest score the file doesn't say.
export const MADE_UP_ITEMS = 20;
const ADDS_UP = new Set(["SUM", "AVERAGE", "SUMPRODUCT", "COUNT", "COUNTA", "SUMIF", "AVERAGEIF"]);

const columnOf = (key) => Number(key.split(":")[1]);

function tryParse(cell) {
    try {
        return cell?.formula ? parseFormula(cell.formula) : null;
    } catch {
        return null;
    }
}

// The formulas in a student's row. row: that row. firstColumn: the first column
// after the names.
export function readRowFormulas(workbook, view, row, firstColumn) {
    const { sheet } = view;
    const typed = [];
    const formulas = new Map();
    for (let column = firstColumn; column <= sheet.lastColumn; column += 1) {
        const tree = view.isCalculated(row, column) ? tryParse(view.getCell(row, column)) : null;
        if (tree) formulas.set(column, tree);
        else if (!view.isCalculated(row, column)) typed.push(column);
    }
    const calculator = createCalculator(
        workbook,
        sheet,
        typed.map((column) => cellKey(row, column)),
    );
    const restsOn = new Map(
        [...formulas.keys()].map((column) => [
            column,
            new Set([...calculator.restsOn(row, column)].map(columnOf)),
        ]),
    );

    // The formula columns a formula uses, its own and theirs in turn.
    const uses = new Map();
    function getUsed(column) {
        if (uses.has(column)) return uses.get(column);
        const found = new Set();
        uses.set(column, found);
        for (const reference of getReferences(formulas.get(column))) {
            if (reference.type !== "range" || reference.sheet !== null) continue;
            if (reference.top > row || reference.bottom < row) continue;
            const last = Math.min(reference.right, sheet.lastColumn);
            for (let at = reference.left; at <= last; at += 1) {
                if (!formulas.has(at) || at === column) continue;
                found.add(at);
                getUsed(at).forEach((other) => found.add(other));
            }
        }
        return found;
    }
    for (const column of formulas.keys()) getUsed(column);

    // What is added up or averaged together: { column, tasks }, with the formula's
    // column and the typed columns it takes together, two or more.
    const together = [];
    for (const [column, tree] of formulas) {
        walkFormula(tree, (node) => {
            const isSum = node.type === "call" && ADDS_UP.has(node.name);
            const isPart = node.type === "operator" && (node.sign === "*" || node.sign === "/");
            if (node !== tree && !isSum && !isPart) return;
            const tasks = new Set([...calculator.partRestsOn(node)].map(columnOf));
            if (tasks.size > 1) together.push({ column, tasks });
        });
    }
    return { row, typed, formulas, restsOn, uses, together };
}

// The row of highest scores: the one the students' formulas divide by, or null.
// taskColumns: the typed columns. isStudentRow(row): whether it is one.
export function findItemsRow(view, rowFormulas, taskColumns, isStudentRow) {
    const { sheet } = view;
    const tasks = new Set(taskColumns);
    const divided = new Map();
    const used = new Map();
    const seen = new Set();

    function collect(node, counts, depth) {
        for (const reference of getReferences(node)) {
            if (reference.type !== "range" || reference.sheet !== null) continue;
            if (!Number.isFinite(reference.bottom) || reference.bottom - reference.top > 2)
                continue;
            for (let row = reference.top; row <= reference.bottom; row += 1) {
                if (row === rowFormulas.row || isStudentRow(row)) continue;
                const last = Math.min(reference.right, sheet.lastColumn);
                for (let column = reference.left; column <= last; column += 1) {
                    if (tasks.has(column)) {
                        if (!counts.has(row)) counts.set(row, new Set());
                        counts.get(row).add(column);
                    }
                    // The highest possible total is often a sum of its own row.
                    const id = `${counts === divided}|${row}:${column}`;
                    const tree = depth < 5 ? tryParse(view.getCell(row, column)) : null;
                    if (!tree || seen.has(id)) continue;
                    seen.add(id);
                    collect(tree, counts, depth + 1);
                }
            }
        }
    }
    for (const tree of rowFormulas.formulas.values()) {
        collect(tree, used, 0);
        walkFormula(tree, (node) => {
            if (node.type === "operator" && node.sign === "/") collect(node.right, divided, 0);
        });
    }

    const pick = (counts) => {
        const rows = [...counts].sort(
            ([rowA, a], [rowB, b]) =>
                b.size - a.size ||
                Number(hasItemsLabel(view, rowB)) - Number(hasItemsLabel(view, rowA)),
        );
        return rows[0]?.[1].size >= Math.min(2, tasks.size) ? rows[0][0] : null;
    };
    return pick(divided) ?? (used.size === 1 ? pick(used) : null);
}

// Whether a row starts with a label such as "Number of Items".
export function hasItemsLabel(view, row) {
    for (let column = 1; column <= Math.min(12, view.sheet.lastColumn); column += 1) {
        const text = view.getText(row, column);
        if (text) return isItemsLabel(text);
    }
    return false;
}

// The highest scores typed into the formulas themselves, as in "=B5/20*60+40":
// { own: Map(column -> items), totals: [{ columns, items }] }. totals are for
// several scores added up and divided at once, as in "=SUM(B5:D5)/60".
export function readItemsInFormulas(workbook, view, rowFormulas) {
    const { row, typed, formulas } = rowFormulas;
    const calculator = createCalculator(
        workbook,
        view.sheet,
        typed.map((column) => cellKey(row, column)),
    );
    const own = new Map();
    const totals = [];
    for (const tree of formulas.values()) {
        walkFormula(tree, (node) => {
            if (node.type !== "operator" || node.sign !== "/") return;
            if (node.right.type !== "value" || !(node.right.value > 1)) return;
            // "(B5/20+C5/30)/2" is divided by how many there are.
            let isOnlyAdded = true;
            walkFormula(node.left, (part) => {
                const isMultiplied =
                    part.type === "operator" && (part.sign === "/" || part.sign === "*");
                if (isMultiplied || (part.type === "call" && part.name.startsWith("AVERAGE"))) {
                    isOnlyAdded = false;
                }
            });
            if (!isOnlyAdded) return;
            // Only scores themselves, not grades worked out from them.
            const isDirect = getReferences(node.left).every(
                ({ type, top, bottom, left, right }) =>
                    type === "range" && top === row && bottom === row && left <= right,
            );
            const columns = [...calculator.partRestsOn(node.left)].map(columnOf);
            if (!isDirect || columns.some((column) => !typed.includes(column))) return;
            if (getReferences(node.left).some(({ left }) => formulas.has(left))) return;
            if (columns.length === 1) own.set(columns[0], node.right.value);
            else if (columns.length > 1) totals.push({ columns, items: node.right.value });
        });
    }
    return { own, totals };
}

// What each of a student's formulas gives for scores of our choosing. tasks:
// [{ column, items }]. itemsRow: where the highest scores are, or null. A
// column with something else there, such as a weight, holds a percentage, so
// its full marks are 100 and that cell stays as it is.
export function createGrader(workbook, view, rowFormulas, tasks, itemsRow) {
    const { row, typed } = rowFormulas;
    const canSetItems = tasks.map(
        ({ column, items }) =>
            itemsRow !== null && (items !== null || view.getText(itemsRow, column) === ""),
    );
    const itemKeys = tasks
        .filter((task, index) => canSetItems[index])
        .map(({ column }) => cellKey(itemsRow, column));
    const { totals } = readItemsInFormulas(workbook, view, rowFormulas);
    const shared = new Map(
        totals.flatMap(({ columns, items }) =>
            columns.map((column) => [column, items / columns.length]),
        ),
    );
    const full = tasks.map(
        ({ column, items }, index) =>
            items ??
            shared.get(column) ??
            (itemsRow !== null && !canSetItems[index] && view.getText(itemsRow, column)
                ? 100
                : MADE_UP_ITEMS),
    );
    const nameKeys = [];
    for (let column = 1; column < (typed[0] ?? 1); column += 1) nameKeys.push(cellKey(row, column));
    const calculator = createCalculator(workbook, view.sheet, [
        ...typed.map((column) => cellKey(row, column)),
        ...itemKeys,
        ...nameKeys,
    ]);

    // scores: one for each task, null for an empty cell. items: other highest
    // scores to try, one for each task.
    function makeValues(scores, items) {
        const values = new Map(typed.map((column) => [cellKey(row, column), null]));
        nameKeys.forEach((key) => values.set(key, "Made Up"));
        tasks.forEach((task, index) => {
            values.set(cellKey(row, task.column), scores[index]);
            if (canSetItems[index]) {
                values.set(cellKey(itemsRow, task.column), (items ?? full)[index]);
            }
        });
        return values;
    }

    return {
        calculator,
        makeValues,
        canSetItems,
        full,
        hasTotals: totals.length > 0,
        gradeIn: (column, scores, items = null) =>
            calculator.calculate(row, column, makeValues(scores, items)),
    };
}

// The columns after a grade that rest on it and on nothing else, such as the
// rounded grade and the status, in the order they are worked out.
export function findStepsAfter(workbook, sheet, rowFormulas, gradeColumn) {
    const { row, formulas, typed, uses } = rowFormulas;
    const gradeKey = cellKey(row, gradeColumn);
    const calculator = createCalculator(workbook, sheet, [
        ...typed.map((column) => cellKey(row, column)),
        gradeKey,
    ]);
    const columns = [...formulas.keys()]
        .filter((column) => {
            const rests = calculator.restsOn(row, column);
            return column !== gradeColumn && rests.size === 1 && rests.has(gradeKey);
        })
        .sort((a, b) => (uses.get(a).has(b) ? 1 : uses.get(b).has(a) ? -1 : a - b));
    return { calculator, gradeKey, columns };
}

// The term's grade: the first formula that rests on every task and is 100, or
// 1, for full marks. { column, isSure }, or null. columns: where it may be.
export function findGradeColumn(workbook, view, rowFormulas, tasks, itemsRow, columns, getTitle) {
    const wanted = new Set(tasks.map((task) => task.column));
    const counted = (column) =>
        [...rowFormulas.restsOn.get(column)].filter((at) => wanted.has(at)).length;
    const possible = columns.filter((column) => rowFormulas.formulas.has(column));
    const most = Math.max(0, ...possible.map(counted));
    if (!most) return null;
    const widest = possible
        .filter((column) => counted(column) === most)
        .sort((a, b) => {
            if (rowFormulas.uses.get(a).has(b)) return 1;
            if (rowFormulas.uses.get(b).has(a)) return -1;
            return a - b;
        });

    const grader = createGrader(workbook, view, rowFormulas, tasks, itemsRow);
    const zeros = tasks.map(() => 0);
    const read = (column) => {
        try {
            const full = grader.gradeIn(column, grader.full);
            const none = grader.gradeIn(column, zeros);
            return typeof full === "number" && typeof none === "number" && full !== none
                ? { column, full, none }
                : null;
        } catch (problem) {
            // Not one we can work out: it can still be the grade.
            if (problem instanceof UnknownFormula) return { column, full: null, none: null };
            throw problem;
        }
    };
    const graded = widest.map(read).filter(Boolean);
    const isNear = (value, wantedValue, room) =>
        value !== null && Math.abs(value - wantedValue) <= room;
    const exact = graded.find(
        ({ full, none }) => isNear(full, 100, 0.5) || (isNear(full, 1, 0.005) && none < 1),
    );
    const named = graded.find(({ column }) => isGradeLabel(getTitle(column)));
    const found = exact ?? named ?? graded[0];
    return found ? { column: found.column, isSure: Boolean(exact || named), rests: most } : null;
}
