// Finds the class record in a sheet, whatever its layout
// (spec/roles/professor.md §12). It looks at how the sheet is built before it
// looks at words: the students are the rows that repeat the same formulas, the
// highest scores are what those formulas divide by, the tasks are the typed
// columns the grade rests on. What it isn't sure of it says, in `unsure`.
import {
    createGrader,
    findGradeColumn,
    findItemsRow,
    hasItemsLabel,
    readItemsInFormulas,
    readRowFormulas,
} from "./findGrade.js";
import { readDay, readHeadingRows, readTaskHeadings, readTermSpans } from "./findHeadings.js";
import { findStudentRows, readStudents } from "./findStudents.js";
import {
    cleanHeading,
    getLetters,
    isComputedLabel,
    isDayText,
    isGradeLabel,
    isTaskLabel,
    readItemsInTitle,
    readPercent,
    readTerm,
} from "./labels.js";
import { getRepeatedRows } from "./repeatedRows.js";
import { viewSheet } from "./viewSheet.js";

const MAX_ITEMS = 1000;
// What an attendance mark looks like when it isn't a number: "P", "x", "Late".
const MARK = /^(?:.{1,2}|present|late|absent|excused)$/i;

function range(from, to) {
    return Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
}

// The first column after the names, which may be merged over several.
function getFirstColumn(view, row, nameColumns) {
    const last = Math.max(...nameColumns);
    return Math.max(last, view.getHeading(row, last)?.right ?? last) + 1;
}

// The lowest heading over a column, or "".
function findTitle(headingRows, column) {
    return (
        headingRows
            .flatMap(({ spans }) => spans)
            .findLast((span) => span.left <= column && span.right >= column)?.text ?? ""
    );
}

// The number of items a cell gives: 20, "20 pts" or "/20". Null otherwise.
function readItems(view, row, column) {
    const heading = row === null ? null : view.getHeading(row, column);
    if (!heading || heading.isDate) return null;
    const match = /^\W*(\d+(?:\.\d+)?)\s*(?:pts?\.?|points?|items?)?\W*$/i.exec(heading.text);
    const items = match ? Number(match[1]) : 0;
    return items >= 1 && items <= MAX_ITEMS ? items : null;
}

// Without formulas to follow: the row of whole numbers near the students that
// no score goes over. { row, isSure }, or null.
function lookForItemsRow(view, columns, scoresIn, { first, last }) {
    if (!columns.length) return null;
    const near = [...range(Math.max(1, first - 12), first - 1), ...range(last + 1, last + 3)];
    const found = near.flatMap((row) => {
        const items = columns.map((column) => readItems(view, row, column));
        const given = items.filter((value) => value !== null && Number.isInteger(value));
        const hasLabel = hasItemsLabel(view, row);
        if (given.length < (hasLabel ? 1 : Math.max(1, columns.length / 2))) return [];
        let scores = 0;
        let over = 0;
        columns.forEach((column, index) => {
            if (items[index] === null) return;
            const typed = scoresIn(column);
            scores += typed.length;
            over += typed.filter((score) => score > items[index]).length;
        });
        if (!hasLabel && (over > 0 || !scores)) return [];
        // 1, 2, 3, … are the tasks' names.
        const isCounting = given.every(
            (value, index) => index === 0 || value === given[index - 1] + 1,
        );
        return [{ row, hasLabel, isCounting: isCounting && given.length > 2, scores }];
    });
    const labelled = found.filter((item) => item.hasLabel);
    if (labelled.length) return { row: labelled.at(-1).row, isSure: labelled.length === 1 };
    const plain = found.filter((item) => !item.isCounting);
    if (!plain.length) return null;
    return {
        row: plain.at(-1).row,
        isSure: plain.length === 1 && plain[0].scores >= columns.length * 3,
    };
}

// Whether typed numbers look worked out somewhere else: with odd decimals, or
// always the same multiple of the scores before them, added up.
function looksWorkedOut(view, column, before, rows) {
    const values = rows.map((row) => view.getTypedNumber(row, column));
    const given = values.filter((value) => value !== null);
    const odd = given.filter((value) => !Number.isInteger(value * 4)).length;
    if (odd > given.length / 5) return true;
    for (let count = 1; count <= before.length; count += 1) {
        const source = before.slice(-count);
        const points = rows.flatMap((row, index) => {
            if (values[index] === null) return [];
            const total = source.reduce((sum, at) => sum + (view.getTypedNumber(row, at) ?? 0), 0);
            return [[total, values[index]]];
        });
        const [low] = points;
        const high = points.find(([total]) => total !== low?.[0]);
        if (!high || new Set(points.map(([total]) => total)).size < 4) continue;
        const slope = (high[1] - low[1]) / (high[0] - low[0]);
        const fits = ([total, value]) => Math.abs(low[1] + slope * (total - low[0]) - value) < 0.51;
        if (slope > 0 && (count > 1 || slope !== 1) && points.every(fits)) return true;
    }
    return false;
}

// Reads one sheet: { parts, missing }. There is a part for each term on it:
//   term          { name, order }, or null when nothing says
//   nameColumns, firstRow, lastRow, itemsRow (null: the sheet has none)
//   sampleRow     a student's row with all the formulas
//   tasks         [{ column, title, letters, percent, groups, items }]. items is
//                 null when the file doesn't say
//   withoutScores the columns the grade rests on that have neither a number of
//                 items nor a score, like tasks
//   leftOut       [{ column, title }] typed numbers the grade doesn't count
//   dates         [{ column, day, text }], for attendance
//   students      [{ row, name }], and nameless: rows with scores but no name
//   grade         { column, title }, or null
//   hasFormulas   whether the grade is worked out in the sheet
//   percents      [{ name, percent }], the headings that give a percentage
//   unsure        what the professor should look at: "names", "items", "tasks",
//                 "grade"
// missing says what wasn't found: "students" or "tasks", and place where the
// students are, also without tasks: { nameColumns, firstRow, lastRow, itemsRow },
// or null. answers: what the professor showed (Show where things are), which
// always wins: { nameColumns, firstRow, lastRow, itemsRow, taskColumns,
// gradeColumns, items: { [column]: number } }. What isn't in it is looked for.
// itemsRow null and gradeColumns [] say there is none.
export function findClassRecord(workbook, sheet, answers = null) {
    const view = viewSheet(sheet);
    const repeated = getRepeatedRows(sheet);
    const place = findStudentRows(view, repeated, answers);
    if (!place) return { parts: [], missing: ["students"], place: null };
    const { nameColumns } = place;
    const shownTasks = answers?.taskColumns ?? null;
    while (!answers?.firstRow && place.first < place.last && hasItemsLabel(view, place.first)) {
        place.first += 1;
    }
    const { first, last } = place;
    const rows = range(first, last);
    const isStudentRow = (row) => row >= first && row <= last;
    const firstColumn = getFirstColumn(view, first, nameColumns);
    const columns = range(firstColumn, sheet.lastColumn);

    const countFormulas = (row) => columns.filter((at) => view.isCalculated(row, at)).length;
    const sampleRow = isStudentRow(repeated.sample ?? 0)
        ? repeated.sample
        : rows
              .slice(0, 60)
              .reduce(
                  (best, row) => (countFormulas(row) > countFormulas(best) ? row : best),
                  first,
              );
    const rowFormulas = readRowFormulas(workbook, view, sampleRow, firstColumn);

    const scoresIn = (column) =>
        rows.map((row) => view.getTypedNumber(row, column)).filter((value) => value !== null);
    const hasMostlyWords = (column) =>
        rows.filter((row) => view.isTypedText(row, column)).length > scoresIn(column).length;
    const isTyped = (column) =>
        rowFormulas.typed.includes(column) &&
        rows.filter((row) => view.isCalculated(row, column)).length <= scoresIn(column).length;

    // The row of highest scores, with the typed columns as they are for now.
    const typed = columns.filter((column) => isTyped(column) && !hasMostlyWords(column));
    const rested = new Set([...rowFormulas.restsOn.values()].flatMap((set) => [...set]));
    const headingsBefore = readHeadingRows(view, {
        lastRow: first - 1,
        firstColumn,
        itemsRow: null,
    });
    const isDated = (column, itemsRow) =>
        Boolean(readDay(view, headingsBefore, column, itemsRow)) &&
        readItems(view, itemsRow, column) === null;
    let itemsRow = answers?.itemsRow ?? null;
    let isItemsSure = true;
    if (answers?.itemsRow === undefined) {
        itemsRow = findItemsRow(
            view,
            rowFormulas,
            typed.filter((column) => rested.has(column)),
            isStudentRow,
        );
        if (itemsRow === null) {
            const isWorkedOut = (column) => {
                const title = findTitle(headingsBefore, column);
                return isComputedLabel(title) || isGradeLabel(title);
            };
            const scored = typed.filter(
                (column) =>
                    scoresIn(column).length && !isDated(column, null) && !isWorkedOut(column),
            );
            const looked = lookForItemsRow(view, scored, scoresIn, { first, last });
            itemsRow = looked?.row ?? null;
            isItemsSure = looked?.isSure ?? false;
        }
    }

    const headingRows = readHeadingRows(view, { lastRow: first - 1, firstColumn, itemsRow });
    const getTitle = (column) => findTitle(headingRows, column);
    const hasTaskTitle = (column) => {
        const title = getTitle(column);
        return isTaskLabel(readItemsInTitle(title)?.title ?? title);
    };
    // Attendance can be marked in letters, so a column of words is a date's too,
    // under a day or when its words look like marks.
    const isDateOfWords = (column, { day, text }) => {
        const words = rows.filter((row) => view.isTypedText(row, column));
        const marks = words.filter((row) => MARK.test(view.getCell(row, column).value.trim()));
        return day !== null || isDayText(text) || marks.length > words.length / 2;
    };
    const dated = new Map(
        columns.filter(isTyped).flatMap((column) => {
            const day = isDated(column, itemsRow)
                ? readDay(view, headingRows, column, itemsRow)
                : null;
            if (!day || shownTasks?.includes(column)) return [];
            return typed.includes(column) || isDateOfWords(column, day) ? [[column, day]] : [];
        }),
    );

    const spans = readTermSpans(headingRows, sheet.lastColumn);
    const sheetTerm = readTerm(sheet.name);
    const places = spans.length
        ? spans
        : [{ term: sheetTerm, left: firstColumn, right: sheet.lastColumn }];

    const parts = places.flatMap(({ term, left, right }) => {
        const inPart = typed.filter((at) => at >= left && at <= right && !dated.has(at));
        const calculated = [...rowFormulas.formulas.keys()].filter(
            (at) => at >= left && at <= right,
        );
        const counted = inPart.filter((column) =>
            calculated.some((at) => rowFormulas.restsOn.get(at).has(column)),
        );
        // A grade may add up columns of scores without showing what each rests on.
        const hasFormulas = counted.length > 0;
        const inFormulas =
            itemsRow === null ? readItemsInFormulas(workbook, view, rowFormulas).own : new Map();
        const withItems = (column) => ({
            column,
            items:
                answers?.items?.[column] ??
                readItems(view, itemsRow, column) ??
                inFormulas.get(column) ??
                null,
        });

        let taskColumns;
        let grade = null;
        let isGradeSure;
        let isTasksSure = true;
        const inPlace = (columns) => columns.filter((at) => at >= left && at <= right);
        if (hasFormulas) {
            grade = findGradeColumn(
                workbook,
                view,
                rowFormulas,
                (shownTasks ? inPlace(shownTasks) : counted).map(withItems),
                itemsRow,
                calculated,
                getTitle,
            );
            isGradeSure = grade?.isSure ?? false;
            const rests = grade ? rowFormulas.restsOn.get(grade.column) : new Set(counted);
            taskColumns = counted.filter(
                (column) => rests.has(column) || readItems(view, itemsRow, column) !== null,
            );
        } else {
            // A task may have its highest score and no scores yet.
            const scored = inPart.filter(
                (column) =>
                    scoresIn(column).length ||
                    (readItems(view, itemsRow, column) !== null && hasTaskTitle(column)),
            );
            taskColumns = [];
            const workedOut = [];
            for (const column of scored) {
                const isWorkedOut =
                    isComputedLabel(getTitle(column)) ||
                    isGradeLabel(getTitle(column)) ||
                    (!hasTaskTitle(column) && looksWorkedOut(view, column, taskColumns, rows));
                (isWorkedOut ? workedOut : taskColumns).push(column);
            }
            const graded = workedOut.find((column) => isGradeLabel(getTitle(column)));
            grade = graded ? { column: graded } : null;
            isTasksSure = taskColumns.every(hasTaskTitle);
            isGradeSure = Boolean(graded) || !workedOut.length;
            // A list with a number or two beside it isn't a class record.
            if (!answers && !isItemsSure && taskColumns.length < 3 && !grade) taskColumns = [];
            // Nor is one where hardly anyone has a number, such as a table of
            // grades that happens to stand beside the names.
            const most = Math.max(...taskColumns.map((column) => scoresIn(column).length), 0);
            if (!answers && most < rows.length / 3) taskColumns = [];
        }
        if (shownTasks) {
            taskColumns = inPlace(shownTasks);
            isTasksSure = true;
        }
        if (answers?.gradeColumns) {
            const [column] = inPlace(answers.gradeColumns);
            grade = column ? { column } : null;
            isGradeSure = true;
        }
        if (!taskColumns.length) return [];

        const headings = readTaskHeadings(
            headingRows,
            taskColumns,
            rowFormulas.together.map(({ tasks: set }) => set),
        );
        let tasks = taskColumns.map((column) => ({
            ...withItems(column),
            ...headings.get(column),
        }));
        if (itemsRow === null && !answers?.items) {
            const named = tasks.map((task) => readItemsInTitle(getTitle(task.column)));
            const fits = named.every(
                (found, index) =>
                    found && scoresIn(tasks[index].column).every((score) => score <= found.items),
            );
            if (fits) {
                tasks = tasks.map((task, index) => {
                    const { title, items } = named[index];
                    return { ...task, title, items, letters: getLetters(title) || title };
                });
            }
        }
        const isEmpty = (task) => task.items === null && !scoresIn(task.column).length;
        const isBlankForm = tasks.every(isEmpty);
        const used = isBlankForm ? tasks : tasks.filter((task) => !isEmpty(task));
        const { students, nameless } = readStudents(view, place, repeated, taskColumns);

        const unsure = [];
        if (!place.isSure) unsure.push("names");
        if (itemsRow === null ? used.some((task) => task.items === null) : !isItemsSure) {
            unsure.push("items");
        }
        const isNameless = (task) => !task.hasOwnName && !task.groups.length;
        if (!isTasksSure || (!shownTasks && used.some(isNameless))) {
            unsure.push("tasks");
        }
        if (!isGradeSure) unsure.push("grade");
        // Nothing in it looks like a class record: a form, or a plain list.
        if (!answers && unsure.length >= 3) return [];

        return [
            {
                term,
                nameColumns,
                firstRow: first,
                lastRow: last,
                itemsRow,
                sampleRow,
                tasks: used,
                withoutScores: isBlankForm ? [] : tasks.filter(isEmpty),
                leftOut: inPart
                    .filter(
                        (at) =>
                            !taskColumns.includes(at) &&
                            at !== grade?.column &&
                            scoresIn(at).length,
                    )
                    .map((column) => ({ column, title: getTitle(column) })),
                dates: [...dated]
                    .filter(([column]) => column >= left && column <= right)
                    .map(([column, day]) => ({ column, ...day })),
                students,
                nameless,
                grade: grade ? { column: grade.column, title: getTitle(grade.column) } : null,
                hasFormulas: Boolean(grade && rowFormulas.formulas.has(grade.column)),
                percents: headingRows
                    .flatMap(({ spans: all }) => all)
                    .filter((span) => span.right >= left && span.left <= right)
                    .flatMap((span) => {
                        const percent = readPercent(span.text);
                        return percent ? [{ name: cleanHeading(span.text), percent }] : [];
                    }),
                unsure,
            },
        ];
    });
    return {
        parts,
        missing: parts.length ? [] : ["tasks"],
        place: { nameColumns, firstRow: first, lastRow: last, itemsRow },
    };
}

// Every class record in a file, hidden sheets left out:
// [{ sheet, parts, missing, place }]. answers: { [sheet name]: the sheet's answers }.
export function findClassRecords(workbook, answers = {}) {
    return workbook.sheets
        .filter((sheet) => !sheet.isHidden)
        .map((sheet) => ({
            sheet,
            ...findClassRecord(workbook, sheet, answers[sheet.name] ?? null),
        }));
}

// What a found part's formulas give for made-up scores: see createGrader. Its
// tasks are all the columns the grade rests on, used or not.
export function openPart(workbook, sheet, part) {
    const view = viewSheet(sheet);
    const firstColumn = getFirstColumn(view, part.firstRow, part.nameColumns);
    const rowFormulas = readRowFormulas(workbook, view, part.sampleRow, firstColumn);
    const tasks = [...part.tasks, ...part.withoutScores].sort((a, b) => a.column - b.column);
    return {
        view,
        rowFormulas,
        tasks,
        ...createGrader(workbook, view, rowFormulas, tasks, part.itemsRow),
    };
}
