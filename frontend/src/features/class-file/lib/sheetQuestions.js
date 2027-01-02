// "Show where things are" (spec/roles/professor.md §12): the questions about one
// sheet of a class record file, what each starts from, what choosing a cell
// answers, and what is marked on the sheet. Pure functions.
import { formatDay, formatList } from "@/lib/format";
import { columnName } from "@/lib/spreadsheet/cells";
import { findClassRecord } from "@/lib/spreadsheet/findClassRecord";
import { viewSheet } from "@/lib/spreadsheet/viewSheet";

export const MAX_ITEMS = 1000;

// Each question by the answer it gives (findClassRecord's answers).
//   picks  what choosing a cell chooses: its "row", its "column", or "columns"
//   none   what to press when the sheet doesn't have it
export const QUESTIONS = {
    nameColumns: {
        ask: "Which column has the students' names?",
        hint: "Choose any cell in it.",
        picks: "columns",
    },
    firstRow: { ask: "Who is the first student?", hint: "Choose their row.", picks: "row" },
    lastRow: { ask: "Who is the last student?", hint: "Choose their row.", picks: "row" },
    itemsRow: {
        ask: "Which row has the highest possible scores?",
        hint: "Choose any cell in it.",
        picks: "row",
        none: "There isn't one",
    },
    taskColumns: {
        ask: "Which columns are scores?",
        hint: "Choose each column where you type scores, or hold Shift to take all between two. Choose one again to take it away.",
        picks: "columns",
    },
    items: {
        ask: "What is the highest possible score of each task?",
        hint: "The sheet doesn't say it for these.",
        picks: null,
    },
    gradeColumns: {
        ask: "Which column is the term's grade?",
        hint: "Choose the grade itself, not a scale or remark beside it, such as 1.25 or Passed.",
        hintForTerms:
            "Choose one for each term: the grade itself, not a scale or remark beside it.",
        picks: "column",
        none: "There isn't one",
    },
};

const byNumber = (a, b) => a - b;
const unique = (list) => [...new Set(list)].sort(byNumber);

// What is known about a sheet: everything the professor has shown, and for the
// rest what the app finds from it. undefined: not found. given: the answers so
// far. Also tasks, as found, and hasTerms: several terms side by side.
export function readShown(workbook, sheet, given) {
    const hasAnswers = Object.keys(given).length > 0;
    const { parts, place } = findClassRecord(workbook, sheet, hasAnswers ? given : null);
    const tasks = parts.flatMap((part) => part.tasks);
    const grades = unique(parts.flatMap(({ grade }) => (grade ? [grade.column] : [])));
    const found = {
        nameColumns: place?.nameColumns ?? [],
        firstRow: place?.firstRow,
        lastRow: place?.lastRow,
        itemsRow: place?.itemsRow ?? undefined,
        taskColumns: unique(
            parts
                .flatMap((part) => [...part.tasks, ...part.withoutScores])
                .map(({ column }) => column),
        ),
        gradeColumns: grades.length ? grades : undefined,
    };
    return { ...found, ...given, items: given.items ?? {}, tasks, hasTerms: parts.length > 1 };
}

// The tasks whose highest score isn't in the sheet.
export function getTasksWithoutItems(shown) {
    return shown.tasks.filter(({ column, items }) => items === null || column in shown.items);
}

// The questions for a sheet, in order.
export function getQuestions(shown) {
    return Object.keys(QUESTIONS).filter(
        (name) => name !== "items" || getTasksWithoutItems(shown).length > 0,
    );
}

// What an answer is after a cell is chosen. isPair: last and first names are in
// two columns. from: the column chosen before, when everything between is
// chosen too.
export function chooseCell(name, answer, { row, column }, { isPair, hasTerms, from } = {}) {
    const { picks } = QUESTIONS[name];
    if (picks === "row") return row;
    const isOne =
        (name === "nameColumns" && !isPair) || (name === "gradeColumns" && !hasTerms) || !picks;
    if (isOne) return [column];
    const list = answer ?? [];
    if (from) {
        const [low, high] = [from, column].sort(byNumber);
        return unique([...list, ...Array.from({ length: high - low + 1 }, (_, at) => low + at)]);
    }
    if (list.includes(column)) return list.filter((at) => at !== column);
    return unique(name === "nameColumns" ? [...list.slice(-1), column] : [...list, column]);
}

const columnText = (column) => `Column ${columnName(column)}`;

// What is wrong with an answer, or "".
export function checkAnswer(name, answer, shown) {
    if (name === "nameColumns") {
        return answer?.length ? "" : "Choose the column with the names.";
    }
    if (name === "firstRow") return answer ? "" : "Choose the first student's row.";
    if (name === "lastRow") {
        if (!answer) return "Choose the last student's row.";
        return answer < shown.firstRow ? "The last student can't be above the first one." : "";
    }
    if (name === "itemsRow") {
        if (answer === undefined) return "Choose the row, or There isn't one.";
        return answer >= shown.firstRow && answer <= shown.lastRow
            ? "That row is one of the students. Choose another one, or There isn't one."
            : "";
    }
    if (name === "taskColumns") {
        if (!answer?.length) return "Choose at least one column of scores.";
        const taken = answer.find((column) => shown.nameColumns.includes(column));
        return taken ? `${columnText(taken)} has the names, so it can't be a score too.` : "";
    }
    if (name === "items") {
        const isRight = getTasksWithoutItems(shown).every(({ column }) => {
            const items = Number(answer[column]);
            return Number.isFinite(items) && items >= 1 && items <= MAX_ITEMS;
        });
        return isRight ? "" : `Type a number from 1 to ${MAX_ITEMS} for every task.`;
    }
    if (!answer) return "Choose the column, or There isn't one.";
    const taken = answer.find((column) => shown.taskColumns.includes(column));
    return taken ? `${columnText(taken)} is one of the scores. Choose another one.` : "";
}

// The answers after one more: what it makes wrong is asked again.
export function addAnswer(given, name, answer) {
    const next = { ...given, [name]: answer };
    if (JSON.stringify(given[name]) === JSON.stringify(answer)) return next;
    if (name === "nameColumns") return { nameColumns: answer };
    if (name === "firstRow" && next.lastRow < answer) delete next.lastRow;
    if (name === "itemsRow" || name === "taskColumns") delete next.items;
    return next;
}

// "A, C, and F to K": three or more side by side are said as one.
function listColumns(columns) {
    const runs = [];
    for (const column of columns) {
        if (runs.at(-1)?.at(-1) === column - 1) runs.at(-1).push(column);
        else runs.push([column]);
    }
    return formatList(
        runs.flatMap((run) =>
            run.length > 2
                ? [`${columnName(run[0])} to ${columnName(run.at(-1))}`]
                : run.map(columnName),
        ),
    );
}

// An answer in words, or "" without one: "Column B", "Row 4: Abad, Ana".
export function describeAnswer(name, answer, sheet, shown) {
    const { picks, none } = QUESTIONS[name];
    if (answer === undefined || !picks) return "";
    if (answer === null) return none;
    if (picks !== "row") {
        if (!answer.length) return none ?? "";
        return `${answer.length === 1 ? "Column" : "Columns"} ${listColumns(answer)}`;
    }
    const [column] = shown.nameColumns;
    const text = column ? getCellText(viewSheet(sheet).getCell(answer, column)) : "";
    return text ? `Row ${answer}: ${text}` : `Row ${answer}`;
}

// What to mark on the sheet: { columns, rows }, each Map(number -> { name,
// word, more }). word shows; more is read out after it.
export function getMarks(shown) {
    const columns = new Map();
    const rows = new Map();
    for (const column of shown.taskColumns)
        columns.set(column, { name: "taskColumns", word: "Score" });
    for (const column of shown.gradeColumns ?? []) {
        columns.set(column, { name: "gradeColumns", word: "Grade" });
    }
    for (const column of shown.nameColumns) {
        columns.set(column, { name: "nameColumns", word: "Names" });
    }
    if (shown.itemsRow) {
        rows.set(shown.itemsRow, { name: "itemsRow", word: "Highest", more: " scores" });
    }
    if (shown.lastRow) rows.set(shown.lastRow, { name: "lastRow", word: "Last", more: " student" });
    if (shown.firstRow) {
        rows.set(shown.firstRow, { name: "firstRow", word: "First", more: " student" });
    }
    return { columns, rows };
}

// The cell a question starts on: where its answer is, or where it most likely is.
export function getStart(name, shown, sheet) {
    const { nameColumns, firstRow = 1, lastRow, itemsRow, taskColumns, gradeColumns } = shown;
    const [firstTask] = taskColumns;
    const row = { lastRow, itemsRow: itemsRow ?? Math.max(firstRow - 1, 1) }[name];
    const column = {
        itemsRow: firstTask,
        taskColumns: firstTask,
        // Grades are usually right after the scores.
        gradeColumns:
            gradeColumns?.[0] ?? (firstTask && Math.min(taskColumns.at(-1) + 1, sheet.lastColumn)),
    }[name];
    return { row: row ?? firstRow, column: column ?? nameColumns[0] ?? 1 };
}

// What a cell shows, as plain text.
export function getCellText(cell) {
    if (!cell || cell.value === null || cell.value === undefined) return "";
    if (cell.isDate) return /^\d{4}-\d{2}-\d{2}$/.test(cell.value) ? formatDay(cell.value) : "";
    if (typeof cell.value === "number") return String(Math.round(cell.value * 100) / 100);
    return String(cell.value);
}

const kindOf = (cell) => {
    if (!cell || cell.value === null || cell.value === "") return "empty";
    return cell.formula ? "formula" : typeof cell.value === "number" ? "number" : "text";
};

// How much of the headings must be of the same kind.
const SAME_SHARE = 0.8;

// The sheets that can be shown: every one that isn't hidden or empty.
export const getSheetsToShow = (workbook) =>
    workbook.sheets.filter(({ isHidden, cells }) => !isHidden && cells.size > 0);

// A list of students has numbers in at least this many rows.
const ENOUGH_ROWS = 3;

// Whether a sheet could be a class record with scores in it.
export const hasEnoughNumbers = ({ cells }) => {
    const rows = new Set();
    for (const [key, { value }] of cells) {
        if (typeof value === "number") rows.add(key.split(":")[0]);
        if (rows.size >= ENOUGH_ROWS) return true;
    }
    return false;
};

// The sheet to ask about first: the first that was read with doubts, or the first
// that was read. Without any, the first that could be a list of students.
export function getSheetToAsk(sheets, records) {
    const read = records.filter(({ sheet, parts }) => parts.length && sheets.includes(sheet));
    const unsure = read.find(({ parts }) => parts.some((part) => part.unsure.length));
    return (unsure ?? read[0])?.sheet ?? sheets.find(hasEnoughNumbers) ?? sheets[0];
}

// The file's other sheets that are laid out like one the professor has shown:
// [{ sheet, answers }], with the last student looked for again in each.
export function findSameLayouts(workbook, sheet, given) {
    const columns = [...given.nameColumns, ...given.taskColumns, ...given.gradeColumns];
    const [name] = given.nameColumns;
    const view = viewSheet(sheet);
    return getSheetsToShow(workbook).flatMap((other) => {
        if (other === sheet) return [];
        const otherView = viewSheet(other);
        if (!otherView.getText(given.firstRow, name)) return [];
        let total = 0;
        let same = 0;
        for (let row = 1; row <= given.firstRow; row += 1) {
            for (const column of columns) {
                const kinds = [view, otherView].map((item) => kindOf(item.getCell(row, column)));
                if (kinds.every((kind) => kind === "empty")) continue;
                total += 1;
                if (kinds[0] === kinds[1]) same += 1;
            }
        }
        if (same < total * SAME_SHARE) return [];
        const { lastRow, ...rest } = given;
        const isSameEnd = otherView.getText(lastRow, name) && !otherView.getText(lastRow + 1, name);
        return [{ sheet: other, answers: isSameEnd ? given : rest }];
    });
}
