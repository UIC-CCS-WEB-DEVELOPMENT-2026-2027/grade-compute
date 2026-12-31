// The students' rows of the class record (spec/roles/professor.md §11,
// T-JM-200), each kept until something it shows changes: typing one student's
// score works out only that student's grades, and the sheet draws only that
// row again.
import { useMemo, useState } from "react";
import { buildRecordEntry, getComputedValues } from "@/features/professor/lib/record";
import { getStudentAttendance } from "@/features/professor/lib/recordAttendance";
import { createKeep, getOwnChanges, getStudentCells } from "@/features/professor/lib/recordCells";

// roster: the class's students. rowIds: their ids in the order shown. layout
// (getGridLayout) and sheetColumns (getSheetColumns): the open term's sheet, or
// null on the Summary sheet. sessions: the term's. settings: the class's
// attendance, or null. errors: every refused cell. changeCounts and asked: as
// getStudentCells takes them. The rest is the record's.
//
// Returns { entries, rows }: entries, each student's record with what was typed
// (buildRecordEntry), in the roster's order; rows, in the order shown: { id,
// name, values, attendance, cells (getStudentCells), grade (the term's),
// absences }.
export function useRecordRows({
    roster,
    rowIds,
    layout,
    sheetColumns,
    term,
    rule,
    recordTasks,
    edits,
    errors,
    savedCells,
    savedMarks,
    sessions,
    settings,
    changeCounts,
    asked,
}) {
    const [keep] = useState(createKeep);
    const own = useMemo(
        () => getOwnChanges(edits.scores, edits.marks, errors.cells, errors.marks),
        [edits.scores, edits.marks, errors.cells, errors.marks],
    );

    const entries = useMemo(
        () =>
            roster.map((student) =>
                keep(
                    `entry:${student.id}`,
                    [student, recordTasks, savedCells, own[student.id]],
                    () => buildRecordEntry(student, recordTasks, edits, savedCells),
                ),
            ),
        [keep, roster, recordTasks, edits, savedCells, own],
    );

    const rows = useMemo(() => {
        if (!layout) return [];
        const termIndex = sheetColumns.computed.findIndex((column) => column.kind === "term");
        const makeRow = (entry) => {
            const values = getComputedValues(entry, rule, term, sheetColumns.computed);
            const attendance = settings
                ? getStudentAttendance(entry.id, sessions, edits, savedMarks, settings)
                : null;
            return {
                id: entry.id,
                name: entry.name,
                values,
                attendance,
                grade: values[termIndex],
                absences: attendance?.absences ?? null,
                cells: getStudentCells({
                    student: entry,
                    values,
                    attendance,
                    columns: layout.columns,
                    edits,
                    savedCells,
                    savedMarks,
                    settings,
                    errors,
                    changeCounts,
                    asked,
                }),
            };
        };
        const byId = new Map(entries.map((entry) => [entry.id, entry]));
        return rowIds.map((id) =>
            keep(
                `row:${id}`,
                [
                    byId.get(id),
                    own[id],
                    layout.columns,
                    sheetColumns,
                    rule,
                    term,
                    sessions,
                    savedCells,
                    savedMarks,
                    settings,
                    changeCounts,
                    asked,
                ],
                () => makeRow(byId.get(id)),
            ),
        );
    }, [
        keep,
        entries,
        rowIds,
        own,
        layout,
        sheetColumns,
        rule,
        term,
        edits,
        errors,
        sessions,
        savedCells,
        savedMarks,
        settings,
        changeCounts,
        asked,
    ]);

    return { entries, rows };
}
