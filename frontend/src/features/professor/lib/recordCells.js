// What each cell of a term's sheet shows (spec/roles/professor.md §11,
// T-JM-200): its text, why it was refused, and its marks. The grid draws a
// row again only when what these give for it changes, so a row's cells are
// made from that student's own changes. Pure functions.
//
// A cell: { text, error (a message, or ""), unsaved, changes (how many its
// score has), question (its student asked about it), present (a present mark,
// shown muted) }. A heading's also has menu (it has one), and a + column's has
// label (what it adds).
import {
    cellKey,
    formatSheetNumber,
    getCellText,
    EMPTY_EDITS,
} from "@/features/professor/lib/record";
import {
    formatSessionDate,
    getMarkStatus,
    getMarkText,
} from "@/features/professor/lib/recordAttendance";
import { nextTaskTitle } from "@/features/professor/lib/taskNames";
import { getRuleLeaves } from "@/lib/rules";

const NOTHING = { error: "", unsaved: false, changes: 0, question: false, present: false };

// Keeps a value for each key until something it's made from changes:
// keep(key, from, make).
export function createKeep() {
    const kept = new Map();
    return (key, from, make) => {
        const last = kept.get(key);
        if (last?.from.every((item, index) => Object.is(item, from[index]))) return last.value;
        const value = make();
        kept.set(key, { from, value });
        return value;
    };
}

// Each student's own cells in some maps by cell key (typed scores and marks,
// refused cells), as one text that changes only when one of them does:
// { enrolmentId: text }.
export function getOwnChanges(...maps) {
    const own = {};
    maps.forEach((map, place) => {
        for (const [key, value] of Object.entries(map)) {
            const id = key.slice(0, key.indexOf(":"));
            own[id] = `${own[id] ?? ""}${place}${JSON.stringify([key, value])}`;
        }
    });
    return own;
}

function taskCell(column, { student, edits, savedCells, errors, changeCounts, asked }) {
    const key = cellKey(student.id, column.ref);
    const text = getCellText(edits, savedCells, key);
    const question = asked.has(key);
    // A deleted task's score only shows what goes with it.
    if (column.deleted) return { ...NOTHING, text, question };
    return {
        ...NOTHING,
        text,
        question,
        error: errors.cells[key] ?? "",
        unsaved: key in edits.scores && text !== getCellText(EMPTY_EDITS, savedCells, key),
        changes: changeCounts.get(key) ?? 0,
    };
}

function markCell(column, { student, edits, savedMarks, settings, errors }) {
    const key = cellKey(student.id, column.ref);
    const text = getMarkText(edits, savedMarks, key, settings);
    if (column.deleted) return { ...NOTHING, text };
    const status = getMarkStatus(edits, savedMarks, key, settings);
    return {
        ...NOTHING,
        text,
        error: errors.marks[key] ?? "",
        unsaved: key in edits.marks && status !== (savedMarks[key] ?? null),
        present: status === "present",
    };
}

// One student's cells, by column key. student: { id, name }. values: the
// computed columns' (getComputedValues). attendance: { absences, status }, or
// null. columns: the grid's. changeCounts: a Map of each cell key's changes.
// asked: a Set of the cell keys with a question that waits.
export function getStudentCells(sheet) {
    const { student, values, attendance, columns } = sheet;
    const cells = {};
    for (const column of columns) {
        const { key, kind } = column;
        if (kind === "name") cells[key] = { ...NOTHING, text: student.name };
        else if (kind === "task") cells[key] = taskCell(column, sheet);
        else if (kind === "session") cells[key] = markCell(column, sheet);
        else if (kind === "computed") {
            cells[key] = { ...NOTHING, text: formatSheetNumber(values[column.index]) };
        } else if (kind === "absences") {
            cells[key] = { ...NOTHING, text: formatSheetNumber(attendance.absences) };
        } else if (kind === "status") cells[key] = { ...NOTHING, text: attendance.status };
    }
    return cells;
}

const sessionLabel = (session) =>
    session.heldOn ? formatSessionDate(session.heldOn) : "the new session";

// A computed column's heading. termLabel: "Prelim".
export function computedHeading(column, termLabel) {
    if (column.kind === "term") return `${termLabel} grade`;
    if (column.kind === "scale") return "Scale";
    if (column.kind === "descriptor") return "Descriptor";
    return column.label;
}

// The task row's cell of a column, and the Number of items row's.
function headingOf(column, { errors, readOnly, termLabel, addLabel }) {
    const { kind, source, deleted } = column;
    if (kind === "name") return [{ text: "", menu: true }, { text: "" }];
    if (kind === "task") {
        const { task, title, maxText } = source.recordTask;
        const found = errors.tasks[column.ref] ?? {};
        return [
            {
                text: title,
                error: found.title ?? "",
                unsaved: !task || deleted || title !== task.title,
                // A new task has nothing to edit or delete in a menu yet.
                menu: readOnly || Boolean(task),
            },
            {
                text: maxText,
                error: deleted ? "" : (found.maxScore ?? ""),
                unsaved: !deleted && (!task || String(maxText) !== String(task.maxScore)),
            },
        ];
    }
    if (kind === "session") {
        if (column.isNew) {
            const error = errors.sessions[column.ref] ?? "";
            return [{ text: source.heldOn, error, unsaved: true }, { text: "" }];
        }
        return [{ text: sessionLabel(source), menu: !readOnly }, { text: "" }];
    }
    if (kind === "computed") {
        const share = source.kind === "criterion" ? `${source.share / 100}%` : "";
        return [{ text: computedHeading(source, termLabel), menu: true }, { text: share }];
    }
    if (kind === "absences") return [{ text: "Absences", menu: true }, { text: "" }];
    if (kind === "status") return [{ text: "Status" }, { text: "" }];
    if (kind === "add") return [{ text: "", label: addLabel(column) }, { text: "" }];
    return [
        { text: "", label: `Show the ${source?.leafName ?? "computed"} columns`, menu: true },
        { text: "" },
    ];
}

// The headings' cells, by row then column key: { title, items }. termLabel:
// "Prelim". addLabel(column): what a + column adds.
export function getHeadingCells(sheet) {
    const title = {};
    const items = {};
    for (const column of sheet.columns) {
        const [name, below] = headingOf(column, sheet);
        title[column.key] = { ...NOTHING, menu: false, ...name };
        items[column.key] = { ...NOTHING, menu: false, ...below };
    }
    return { title, items };
}

// The name the next task of a + column's group gets (§11): past every number
// the term uses, and for an empty group from the groups whose criterion has
// the same name. column: the sheet's (getSheetColumns).
export function getNextTitle(column, { recordTasks, rule, term }) {
    const termTasks = recordTasks.filter((item) => item.term === term);
    const sameName = new Set(
        getRuleLeaves(rule)
            .filter((leaf) => leaf.name === column.leafName)
            .map((leaf) => leaf.id),
    );
    const titlesOf = (tasks) => tasks.map((item) => item.title);
    return nextTaskTitle(
        titlesOf(termTasks.filter((item) => item.criterionKey === column.leafId)),
        column.leafName,
        {
            alike: titlesOf(termTasks.filter((item) => sameName.has(item.criterionKey))),
            taken: titlesOf(termTasks),
        },
    );
}

// What a + column of the grid adds: "Add TLA.4", or the next session. meeting:
// nextMeeting's, with attendance on.
export function getAddLabel(column, { recordTasks, rule, term, meeting }) {
    if (column.key === "add-session") {
        const date = formatSessionDate(meeting.date);
        return meeting.kind === "today" ? `Add today, ${date}` : `Add the next meeting, ${date}`;
    }
    return `Add ${getNextTitle(column.source, { recordTasks, rule, term })}`;
}
