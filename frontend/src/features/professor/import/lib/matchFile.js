// Everything an import finds in a class record file, matched with the class
// (spec/roles/professor.md §12, "Import tasks and scores" and "Import attendance"):
// terms, tasks, students, scores, dates and marks, with a conflict wherever the
// professor must choose. Pure: it is worked out again after every choice, as one
// answer decides the next.
import { cellKey as recordCellKey } from "@/features/professor/lib/record";
import { cellKey } from "@/lib/spreadsheet/cells";
import { matchAttendance } from "./matchAttendance";
import { matchStudents } from "./matchStudents";
import { matchTasks } from "./matchTasks";
import { matchTerms } from "./matchTerms";
import { readMark } from "./readMark";
import { describeScore, isWholeScore, readScore } from "./readScore";

export const NO_CHOICES = { terms: {}, added: [], answers: {} };

// The saved scores of each task: Map(ref -> [scores]).
function listSavedScores(savedCells) {
    const scores = new Map();
    for (const [key, { saved }] of Object.entries(savedCells)) {
        if (saved === null) continue;
        const ref = key.slice(key.indexOf(":") + 1);
        scores.set(ref, [...(scores.get(ref) ?? []), saved]);
    }
    return scores;
}

// One score of the file beside the class's: { cell, conflict }. conflict is null
// when there is nothing to choose.
function matchScore({ item, task, student, given, saved }, answers) {
    const id = `score:${task.id}:${student.id}`;
    const answer = answers[id];
    const cell = {
        id,
        term: item.term,
        taskId: task.id,
        ref: task.ref,
        entryId: student.entry.id,
        saved,
        score: given.score ?? null,
    };
    const about = {
        id,
        kind: "scores",
        title: student.entry.name,
        taskName: task.name,
        taskId: task.id,
        ref: task.ref,
        term: item.term,
        entryId: student.entry.id,
        maxScore: task.maxScore,
        saved,
        given: describeScore(given),
    };
    if (!isWholeScore(given, task.maxScore)) {
        const typed =
            answer?.action === "type" && /^\s*\d+\s*$/.test(answer.value)
                ? Number(answer.value)
                : null;
        const isTyped = typed !== null && typed <= task.maxScore;
        const isLeft = answer?.action === "leave";
        return {
            cell: {
                ...cell,
                score: isTyped ? typed : null,
                state: isTyped ? "typed" : isLeft ? "left" : "unusable",
            },
            conflict: { ...about, type: "badScore", answer: isTyped || isLeft ? answer : null },
        };
    }
    if (saved === null) return { cell: { ...cell, state: "new" }, conflict: null };
    if (saved === given.score) return { cell: { ...cell, state: "same" }, conflict: null };
    const action = ["keep", "use"].includes(answer?.action) ? answer.action : null;
    return {
        cell: { ...cell, state: { keep: "kept", use: "used" }[action] ?? "different" },
        conflict: { ...about, type: "score", answer: action ? answer : null },
    };
}

// records: readRecords'. classData: { terms, closedTerms, leaves, recordTasks,
// roster, former, savedCells, attendance, sessions, savedMarks }, the last three as
// matchAttendance takes them. choices: { terms, added, answers }, what the
// professor chose so far. Returns:
//   parts      matchTerms', the ones that are imported with their tasks
//   unused     the names of the sheets nothing was found in
//   students   matchStudents'
//   nameless   [{ name, rows }], rows with scores but no name, by sheet
//   cells      [{ id, term, taskId, ref, entryId, saved, score, state }]. state is
//              "new", "same", "used", "typed", "kept", "left", and "different" or
//              "unusable" while it waits for the professor
//   attendance matchAttendance's
//   conflicts  tasks, then students, scores, dates, values and marks, resolved ones
//              too: { id, kind, type, title, text, answer (null while it waits), … }
export function matchFile(records, classData, { terms, added, answers } = NO_CHOICES) {
    const { parts, unused } = matchTerms(records, classData, terms);
    const ready = parts.filter(({ state }) => state === "ready");
    const hasScores = ({ part, sheet }, row) =>
        part.tasks.some(({ column }) => readScore(sheet.cells.get(cellKey(row, column)))) ||
        (Boolean(classData.attendance) &&
            part.dates.some(({ column }) => readMark(sheet.cells.get(cellKey(row, column)))));
    const people = matchStudents(ready, { ...classData, hasScores }, answers);
    const asked = new Set(people.conflicts.map(({ id }) => id));
    const matched = people.students.filter(({ state }) => state === "matched");
    const byName = matched.filter(({ id }) => !asked.has(`student:${id}`));

    const scoresOf = listSavedScores(classData.savedCells);
    const getSaved = (entryId, ref) =>
        classData.savedCells[recordCellKey(entryId, ref)]?.saved ?? null;
    const countSaved = (ref, above = -1) =>
        (scoresOf.get(String(ref)) ?? []).filter((score) => score > above).length;

    const conflicts = { tasks: [], scores: [] };
    const cells = [];
    const withTasks = parts.map((item) => {
        if (item.state !== "ready") return item;
        const { part, sheet } = item;
        const readCell = (row, column) => readScore(sheet.cells.get(cellKey(row, column)));
        const rows = [...part.students.map(({ row }) => row), ...part.nameless];
        const found = matchTasks(
            item,
            {
                ...classData,
                rows: byName.flatMap((student) =>
                    item.id in student.rows
                        ? [{ entryId: student.entry.id, row: student.rows[item.id] }]
                        : [],
                ),
                readCell,
                readColumn: (column) =>
                    rows.map((row) => readCell(row, column)).filter((score) => score !== null),
                getSaved,
                countSaved,
            },
            { answers, added },
        );
        conflicts.tasks.push(...found.conflicts);
        for (const task of found.tasks) {
            if (!["existing", "new"].includes(task.state) || task.maxScore === null) continue;
            for (const student of matched) {
                if (!(item.id in student.rows)) continue;
                const given = readCell(student.rows[item.id], task.column);
                if (!given) continue;
                const saved = task.ref === null ? null : getSaved(student.entry.id, task.ref);
                const { cell, conflict } = matchScore(
                    { item, task, student, given, saved },
                    answers,
                );
                cells.push(cell);
                if (conflict) conflicts.scores.push(conflict);
            }
        }
        return { ...item, tasks: found.tasks, hidden: found.hidden };
    });
    const { attendance, conflicts: ofAttendance } = matchAttendance(
        ready,
        classData,
        people.students,
        answers,
    );
    return {
        parts: withTasks,
        unused,
        students: people.students,
        nameless: ready
            .filter(({ part }) => part.nameless.length)
            .map(({ name, part }) => ({ name, rows: part.nameless })),
        cells,
        attendance,
        conflicts: [...conflicts.tasks, ...people.conflicts, ...conflicts.scores, ...ofAttendance],
    };
}
