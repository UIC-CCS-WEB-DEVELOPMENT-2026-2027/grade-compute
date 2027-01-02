// Which columns have the students' names, and which rows are students
// (spec/roles/professor.md §12): the rows that repeat the same formulas, or the
// longest list of names.
import {
    isFirstNameLabel,
    isFooterLabel,
    isGroupLine,
    isItemsLabel,
    isLastNameLabel,
    isMiddleNameLabel,
    isNameLike,
    isNamesLabel,
} from "./labels.js";

// Names repeat now and then, but a column such as "BSIT-2A" nearly always does.
const MIN_DIFFERENT = 0.6;
const MAX_EMPTY_ROWS = 3;

function countNames(view, column, rows) {
    const names = rows
        .filter((row) => view.getTypedNumber(row, column) === null)
        .map((row) => view.getText(row, column))
        .filter(isNameLike);
    return {
        count: names.length,
        different: new Set(names.map((name) => name.toLowerCase())).size,
    };
}

const isListOfNames = ({ count, different }, rowCount) =>
    count > 0 && count >= rowCount / 2 && different >= count * MIN_DIFFERENT;

// The labels over the names, in the rows above one: { last, first, middle,
// names }, each { row, left, right }. The lowest label of a kind wins.
function findNameLabels(view, beforeRow) {
    const labels = {};
    for (let row = 1; row < beforeRow; row += 1) {
        for (let column = 1; column <= view.sheet.lastColumn; column += 1) {
            const text = view.getText(row, column);
            if (!text) continue;
            const { right } = view.getHeading(row, column);
            const place = { row, left: column, right };
            if (isLastNameLabel(text)) labels.last = place;
            else if (isFirstNameLabel(text)) labels.first = place;
            else if (isMiddleNameLabel(text)) labels.middle = place;
            else if (isNamesLabel(text) && (!labels.names || labels.names.left >= column)) {
                labels.names = place;
            }
        }
    }
    return labels;
}

function range(from, to) {
    return Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
}

// The columns the labels point at, or null without a label.
function readLabelledColumns(view, labels, rows) {
    if (labels.last && labels.first) {
        const columns = [labels.last.left, labels.first.left];
        if (labels.middle) columns.push(labels.middle.left);
        return columns;
    }
    if (!labels.names) return labels.last ? [labels.last.left] : null;
    const under = range(labels.names.left, labels.names.right).filter((column) =>
        isListOfNames(countNames(view, column, rows), rows.length),
    );
    // Last and first names may share one wide heading.
    return under.length ? under.slice(0, 3) : [labels.names.left];
}

// The names columns for rows we already know: { columns, isSure }.
function findNameColumns(view, rows) {
    const labelled = readLabelledColumns(view, findNameLabels(view, rows[0]), rows);
    if (labelled) return { columns: labelled, isSure: true };
    const found = range(1, view.sheet.lastColumn).filter((column) =>
        isListOfNames(countNames(view, column, rows), rows.length),
    );
    if (!found.length) return { columns: [], isSure: false };
    // Two lists side by side may be last and first names, or something else.
    const isPair = found[1] === found[0] + 1;
    return { columns: isPair ? found.slice(0, 2) : [found[0]], isSure: found.length === 1 };
}

// The longest list of names in a column, from a row on: { first, last, count },
// or null.
function findList(view, column, fromRow = 1) {
    let best = null;
    let current = null;
    let empty = 0;
    const close = () => {
        if (current && (!best || current.count > best.count)) best = current;
        current = null;
        empty = 0;
    };
    for (let row = fromRow; row <= view.sheet.lastRow; row += 1) {
        const text = view.getText(row, column);
        const isName = view.getTypedNumber(row, column) === null && isNameLike(text);
        if (isName && (!current || !empty || view.hasNumbers(row, column + 1))) {
            current ??= { first: row, count: 0 };
            current.last = row;
            current.count += 1;
            empty = 0;
        } else if (isName) {
            close();
            current = { first: row, last: row, count: 1 };
        } else if (current && !isGroupLine(text)) {
            empty += 1;
            if (text || empty > MAX_EMPTY_ROWS) close();
        }
    }
    close();
    return best;
}

// A heading row with a word of its own over the names looks like a name too.
// It gives itself away: it has words where the rows below have numbers.
function skipHeadingRows(view, list, column) {
    const rows = range(list.first, list.last);
    const numbered = range(column + 1, view.sheet.lastColumn).filter(
        (at) =>
            rows.filter((row) => view.getTypedNumber(row, at) !== null).length > rows.length / 2,
    );
    const headings = rows
        .slice(0, 15)
        .filter((row) => numbered.filter((at) => view.isTypedText(row, at)).length >= 2);
    return { ...list, first: headings.length ? headings.at(-1) + 1 : list.first };
}

// One name is a list only in a sheet that labels its rows as a class record does:
// the names, and the number of items.
function hasRecordLabels(view, column, firstRow) {
    const texts = range(1, view.sheet.lastRow).map((row) => view.getText(row, column));
    return texts.slice(0, firstRow - 1).some(isNamesLabel) && texts.some(isItemsLabel);
}

// Without repeated formulas: the best list of names on the sheet.
function findListedStudents(view) {
    const lists = range(1, Math.min(view.sheet.lastColumn, 40)).flatMap((column) => {
        const found = findList(view, column);
        if (!found) return [];
        const list = skipHeadingRows(view, found, column);
        const rows = range(list.first, list.last);
        const names = countNames(view, column, rows);
        if (names.count < 2 && !hasRecordLabels(view, column, list.first)) return [];
        if (!names.count || names.different < names.count * MIN_DIFFERENT) return [];
        // Only a list beside numbers can be a class record's.
        const beside = rows.filter((row) => view.hasNumbers(row, column + 1)).length;
        return beside ? [{ column, rows, score: beside }] : [];
    });
    if (!lists.length) return null;
    const best = lists.reduce((top, list) => (list.score > top.score * 1.1 ? list : top));
    const { columns, isSure } = findNameColumns(view, best.rows);
    return {
        first: best.rows[0],
        last: best.rows.at(-1),
        nameColumns: columns.length ? columns : [best.column],
        isSure: isSure || lists.filter((list) => list.rows[0] === best.rows[0]).length === 1,
    };
}

// The rows of a column that may not look like names, such as student numbers:
// the filled ones with numbers beside them, from the first one down to a gap or
// a footer. { first, last, count }, or null.
function findFilledRows(view, column, fromRow = 1) {
    let found = null;
    let empty = 0;
    for (let row = fromRow; row <= view.sheet.lastRow && empty <= MAX_EMPTY_ROWS; row += 1) {
        const text = view.getText(row, column);
        if (found && isFooterLabel(text)) break;
        if (text && !isItemsLabel(text) && view.hasNumbers(row, column + 1)) {
            found ??= { first: row, count: 0 };
            found.last = row;
            found.count += 1;
            empty = 0;
        } else if (found && !text) {
            empty += 1;
        }
    }
    return found;
}

// What the professor showed (Show where things are), with the rows they haven't
// shown yet looked for in their columns.
function readShownStudents(view, repeated, { nameColumns, firstRow, lastRow }) {
    const labels = findNameLabels(view, firstRow ?? view.sheet.lastRow);
    const isTurned =
        nameColumns.length === 2 &&
        labels.first?.left === nameColumns[0] &&
        labels.last?.left === nameColumns[1];
    const [column] = nameColumns;
    const inFormulas = repeated.rows.filter((row) => row >= (firstRow ?? 1));
    const names = findList(view, column, firstRow);
    const filled = findFilledRows(view, column, firstRow);
    const list = (filled?.count ?? 0) > (names?.count ?? 0) ? filled : names;
    let first = firstRow ?? inFormulas[0];
    if (!first && list) first = skipHeadingRows(view, list, column).first;
    first ??= 1;
    const last = lastRow ?? inFormulas.at(-1) ?? list?.last ?? first;
    return {
        first,
        last: Math.max(first, last),
        nameColumns: isTurned ? nameColumns.toReversed() : nameColumns,
        isSure: true,
    };
}

// Where the students are: { first, last, nameColumns, isSure }, or null.
// repeated: the rows that repeat the formulas (getRepeatedRows). answers: what
// the professor showed, which always wins, or null.
export function findStudentRows(view, repeated, answers) {
    if (answers?.nameColumns) return readShownStudents(view, repeated, answers);
    if (repeated.rows.length) {
        const { columns, isSure } = findNameColumns(view, repeated.rows);
        if (columns.length) {
            let last = repeated.rows.at(-1);
            // Names added under the last formula are students as well.
            while (isNameLike(view.getText(last + 1, columns[0]))) last += 1;
            return { first: repeated.rows[0], last, nameColumns: columns, isSure };
        }
    }
    return findListedStudents(view);
}

// The students themselves: { students: [{ row, name }], nameless: [row] }.
// nameless rows have scores but no name. taskColumns: where the scores are.
export function readStudents(view, { first, last, nameColumns }, repeated, taskColumns) {
    const formulaRows = new Set(repeated.rows);
    const students = [];
    const nameless = [];
    for (let row = first; row <= last; row += 1) {
        const texts = nameColumns.map((column) => view.getText(row, column)).filter(Boolean);
        const [surname = "", ...others] = texts;
        const name = others.length ? `${surname}, ${others.join(" ")}` : surname;
        const hasScores = taskColumns.some((column) => view.getTypedNumber(row, column) !== null);
        if (isGroupLine(surname) || isNamesLabel(surname)) continue;
        if (!name) {
            if (hasScores) nameless.push(row);
            continue;
        }
        if (isFooterLabel(surname) && !formulaRows.has(row)) continue;
        // A line such as "Group A" has neither the formulas nor any score.
        if (formulaRows.size && !formulaRows.has(row) && !hasScores) continue;
        students.push({ row, name });
    }
    return { students, nameless };
}
