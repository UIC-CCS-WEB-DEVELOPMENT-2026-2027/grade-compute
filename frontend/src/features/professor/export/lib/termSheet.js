// A term's sheet of a downloaded class record (spec/roles/professor.md §12,
// "Download as Excel"), laid out as the record shows it (§5): the class, the
// rule's criteria over their tasks, the Number of items and task rows, the
// students, and who passed.
import {
    MAX_FORMULA,
    getAbsencesFormula,
    getAttainedFormula,
    getCriterionFormula,
    getFailedFormula,
    getLookFormula,
    getPassedFormula,
    getRateFormula,
    getStatusFormula,
    getTaskFormula,
    getTermFinish,
    getWeightedFormula,
} from "@/features/professor/export/lib/gradeFormulas";
import { getNamesWidth, makeSheet } from "@/features/professor/export/lib/makeSheet";
import {
    EMPTY_EDITS,
    cellKey,
    getComputedValues,
    getOutcomeFooters,
    getSheetColumns,
} from "@/features/professor/lib/record";
import { getMarkCount, getStudentAttendance } from "@/features/professor/lib/recordAttendance";
import { computedHeading } from "@/features/professor/lib/recordCells";
import { getPassSummary } from "@/lib/passSummary";
import { getRuleSettings } from "@/lib/ruleSettings";
import { cellName, columnName, dateToSerial } from "@/lib/spreadsheet/cells";

const NO_FORMULAS =
    "These grades are numbers, not formulas. They don't change when you edit a score.";

// Cells as a formula names them. In a heading row, "$" keeps the row when the
// formula is copied down.
const atHeading = (row, column) => `${columnName(column)}$${row}`;
const across = (name, row, from, to) => `${name(row, from)}:${name(row, to)}`;
const down = (column, from, to) => `${cellName(from, column)}:${cellName(to, column)}`;

// Where everything goes: rows and columns, and each criterion's place. The names
// are in column A, then the scores, the computed columns and the sessions.
function getPlaces({ columns, sessionCount, peopleCount, itemsBelow, hasNote }) {
    const { depth, groupRows, raw, computed } = columns;
    const groups = hasNote ? 3 : 2;
    const headings = groups + depth;
    const first = headings + 2;
    const scoreAt = new Map(raw.map(({ ref }, index) => [ref, index + 2]));
    const computedFrom = raw.length + 2;
    const gradeAt = new Map(
        computed.map(({ kind, ref, id }, index) => [
            `${kind}:${ref ?? id ?? ""}`,
            computedFrom + index,
        ]),
    );
    const criteria = new Map(groupRows.flat().map((cell) => [cell.id, cell]));
    const leaves = [...criteria.values()].filter(({ leaf }) => leaf);
    const sessionsFrom = computedFrom + computed.length;
    return {
        groups,
        items: itemsBelow ? headings + 1 : headings,
        titles: itemsBelow ? headings : headings + 1,
        first,
        last: first + peopleCount - 1,
        scoreAt,
        taskAt: (ref) => gradeAt.get(`task:${ref}`),
        criterionAt: (id) => gradeAt.get(`criterion:${id}`),
        term: gradeAt.get("term:"),
        computedFrom,
        sessionsFrom,
        absences: sessionsFrom + sessionCount,
        criteria,
        // The deepest criteria under one, or itself.
        leavesOf: ({ start, colSpan }) =>
            leaves.filter((leaf) => leaf.start >= start && leaf.start < start + colSpan),
        leaves,
    };
}

// What works out a computed column in a student's row: getFormula(column, row),
// or null for a criterion with no tasks.
function makeFormulas({ places, raw, settings, look }) {
    const weigh = (leaves, row, finish) =>
        getWeightedFormula(
            leaves.map(({ id }) => {
                const column = places.criterionAt(id);
                return { grade: cellName(row, column), weight: atHeading(places.items, column) };
            }),
            finish,
        );
    return ({ kind, ref, id }, row) => {
        if (kind === "task") {
            const column = places.scoreAt.get(ref);
            return getTaskFormula(
                { score: cellName(row, column), items: atHeading(places.items, column) },
                settings,
            );
        }
        if (kind === "term") return weigh(places.leaves, row, getTermFinish(settings, look));
        if (kind !== "criterion") return getLookFormula(cellName(row, places.term), look[kind]);
        const criterion = places.criteria.get(id);
        if (!criterion.leaf) return weigh(places.leavesOf(criterion), row);
        const refs = raw.filter((item) => item.leafId === id && !item.placeholder);
        if (!refs.length) return null;
        const over = (name, at, getColumn) =>
            across(name, at, getColumn(refs[0].ref), getColumn(refs.at(-1).ref));
        const scoreColumn = (each) => places.scoreAt.get(each);
        return getCriterionFormula(
            {
                scores: over(cellName, row, scoreColumn),
                items: over(atHeading, places.items, scoreColumn),
                percents: over(cellName, row, places.taskAt),
            },
            settings,
        );
    };
}

function putHeadings({ put, putOver }, { places, columns, rule, term, title, hasNote }) {
    put(1, 1, { value: title, style: "title" });
    if (hasNote) put(2, 1, { value: NO_FORMULAS });
    put(places.items, 1, { value: "Number of items", style: "title" });
    put(places.titles, 1, { value: "Name of students", style: "title" });
    columns.groupRows.forEach((cells, level) =>
        cells.forEach(({ name, start, colSpan, rowSpan }) => {
            const top = places.groups + level;
            const left = start + 2;
            putOver({ top, left, bottom: top + rowSpan - 1, right: left + colSpan - 1 }, name);
        }),
    );
    for (const { ref, recordTask } of columns.raw) {
        if (!recordTask) continue;
        const column = places.scoreAt.get(ref);
        put(places.items, column, { value: recordTask.maxScore, style: "heading" });
        put(places.titles, column, { value: recordTask.title, style: "heading" });
    }
    putOver(
        {
            top: places.groups,
            left: places.computedFrom,
            bottom: places.groups + columns.depth - 1,
            right: places.computedFrom + columns.computed.length - 1,
        },
        "Computed",
    );
    columns.computed.forEach((source, index) => {
        const column = places.computedFrom + index;
        put(places.titles, column, {
            value: computedHeading(source, term.label),
            style: "heading",
        });
        if (source.kind !== "criterion") return;
        // Its weight in the term grade, which the formulas use.
        const criterion = places.criteria.get(source.id);
        const leaves = places.leavesOf(criterion);
        const value = leaves.reduce((sum, { id }) => sum + rule.effectiveMultipliers[id], 0);
        const cells = leaves.map(({ id }) => cellName(places.items, places.criterionAt(id)));
        put(places.items, column, {
            value,
            style: "weight",
            formula: criterion.leaf ? undefined : `SUM(${cells.join(",")})`,
        });
    });
}

// Who passed, under the term grade, and each course outcome's attainment, under
// its criterion.
function putCounts({ sheet, put }, { places, rule, settings, term, entries, outcomes }) {
    const from = places.last + 2;
    const [passed, failed, rate, attained] = [from, from + 1, from + 2, from + 3];
    const putColumn = (column, mark, summary, styles) => {
        const grades = down(column, places.first, places.last);
        const cells = [passed, failed].map((row) => cellName(row, column));
        put(passed, column, {
            value: summary.passed,
            style: styles.passed,
            formula: getPassedFormula(grades, mark),
        });
        put(failed, column, {
            value: summary.failed,
            style: styles.failed,
            formula: getFailedFormula(grades, cells[0]),
        });
        put(rate, column, {
            value: summary.rate === null ? "" : summary.rate / 100,
            style: "rate",
            formula: getRateFormula(...cells),
        });
    };

    ["Passed", "Failed", "Pass rate", ...(outcomes.length ? ["Attainment"] : [])].forEach(
        (value, index) => put(from + index, 1, { value, style: "title" }),
    );
    putColumn(places.term, settings.passingGrade, getPassSummary(entries, rule, term.key), {});
    const footers = getOutcomeFooters(entries, rule, outcomes, term.key);
    for (const outcome of outcomes) {
        const column = places.criterionAt(outcome.criterionKey);
        if (!column) continue;
        const summary = footers[outcome.criterionKey];
        putColumn(
            column,
            outcome.passingMark,
            { ...summary, failed: summary.below },
            { passed: "atOrAbove", failed: "below" },
        );
        const words = summary.attained ? "Attained" : "Not attained";
        const value = summary.rate === null ? "" : `${outcome.label}: ${words}`;
        put(attained, column, {
            value,
            formula: getAttainedFormula(cellName(rate, column), outcome),
        });
        sheet.widths[column] = Math.max(16, outcome.label.length + 15);
    }
}

// The term's sessions with the class's counts, and each student's absences and status.
function putAttendance(
    { sheet, put, putOver },
    { places, groupRow, sessions, people, attendance },
) {
    const { settings, savedMarks } = attendance;
    const { sessionsFrom, absences } = places;
    putOver(
        {
            top: places.groups,
            left: sessionsFrom,
            bottom: groupRow,
            right: absences + 1,
        },
        "Attendance",
    );
    sessions.forEach(({ heldOn }, index) => {
        put(places.titles, sessionsFrom + index, { value: dateToSerial(heldOn), style: "day" });
        sheet.widths[sessionsFrom + index] = 8;
    });
    put(places.titles, absences, { value: "Absences", style: "heading" });
    put(places.titles, absences + 1, { value: "Status", style: "heading" });
    people.forEach(({ student }, index) => {
        const row = places.first + index;
        sessions.forEach(({ ref }, at) => {
            const status = savedMarks[cellKey(student.id, ref)];
            put(row, sessionsFrom + at, { value: getMarkCount(status, settings) });
        });
        const summary = getStudentAttendance(
            student.id,
            sessions,
            EMPTY_EDITS,
            savedMarks,
            settings,
        );
        put(row, absences, {
            value: summary.absences,
            formula: getAbsencesFormula(across(cellName, row, sessionsFrom, absences - 1)),
        });
        put(row, absences + 1, {
            value: summary.status,
            formula: getStatusFormula(cellName(row, absences), settings),
        });
    });
}

// title: the class's. term: { key, label }. recordTasks: every task of the class
// (getRecordTasks). people: [{ student, entry (buildRecordEntry's) }], in order.
// savedCells: getSavedCells'. outcomes: the class's course outcomes. sessions:
// the term's (getRecordSessions), none with attendance off. attendance: {
// settings, savedMarks }. look, widths: buildGradeTables'. Returns { sheet, gradeColumn,
// firstRow }, the last two for the Summary.
export function buildTermSheet({
    title,
    term,
    rule,
    recordTasks,
    people,
    savedCells,
    outcomes,
    sessions,
    attendance,
    itemsBelow,
    look,
    widths,
}) {
    const settings = getRuleSettings(rule);
    const columns = getSheetColumns(rule, recordTasks, term.key, new Set(), { readOnly: true });
    const { raw, computed } = columns;
    const plan = (hasNote) => {
        const places = getPlaces({
            columns,
            sessionCount: sessions.length,
            peopleCount: people.length,
            itemsBelow,
            hasNote,
        });
        return { places, getFormula: makeFormulas({ places, raw, settings, look }) };
    };
    // A rule with so many criteria that the term grade's formula would be too
    // long for Excel: its grades are plain numbers, and the sheet says so.
    const withNote = plan(true);
    const isPlain =
        withNote.getFormula({ kind: "term" }, withNote.places.last).length > MAX_FORMULA;
    const { places, getFormula } = isPlain ? withNote : plan(false);

    const builder = makeSheet(term.label);
    const { sheet, put } = builder;
    putHeadings(builder, { places, columns, rule, term, title, hasNote: isPlain });
    people.forEach(({ student, entry }, index) => {
        const row = places.first + index;
        put(row, 1, { value: student.name });
        for (const { ref } of raw) {
            const score = savedCells[cellKey(student.id, ref)]?.saved ?? null;
            if (score !== null) put(row, places.scoreAt.get(ref), { value: Number(score) });
        }
        getComputedValues(entry, rule, term.key, computed).forEach((value, at) => {
            const source = computed[at];
            const isWhole = source.kind === "term" && settings.rounding === "whole";
            put(row, places.computedFrom + at, {
                value: value ?? "",
                style: isWhole ? "whole" : "oneDecimal",
                formula: isPlain ? undefined : (getFormula(source, row) ?? undefined),
            });
        });
    });

    sheet.widths[1] = getNamesWidth(people);
    [
        ...raw.map(({ recordTask }) => recordTask?.title ?? ""),
        ...computed.map((source) => computedHeading(source, term.label)),
    ].forEach((text, index) => {
        sheet.widths[index + 2] = Math.min(16, Math.max(9, text.length + 2));
    });
    computed.forEach(({ kind }, at) => {
        if (widths[kind]) sheet.widths[places.computedFrom + at] = widths[kind];
    });
    if (people.length) {
        const entries = people.map(({ entry }) => entry);
        putCounts(builder, { places, rule, settings, term, entries, outcomes });
    }
    if (sessions.length) {
        const groupRow = places.groups + columns.depth - 1;
        putAttendance(builder, { places, groupRow, sessions, people, attendance });
    }
    sheet.frozen = { row: places.first - 1, column: 1 };
    return { sheet, gradeColumn: places.term, firstRow: places.first };
}
