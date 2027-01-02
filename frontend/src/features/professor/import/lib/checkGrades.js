// The file's own term grades beside the ones the class's rule gives
// (spec/roles/professor.md §12, "The grade check"). It catches a wrong rule or a
// misplaced column before anything is saved. The file's grades are never saved.
import { buildRecordEntry, getRecordTasks } from "@/features/professor/lib/record";
import { calculateOfficialGrade } from "@/lib/grades";
import { getRuleSettings } from "@/lib/ruleSettings";
import { cellKey } from "@/lib/spreadsheet/cells";

// Grades this far apart are different.
const ROOM = 0.1 - 1e-9;

// A student's grades in the file: the term's, and what it is rounded or looked
// up to. isFraction: 0.85 is 85%.
function readGrades({ part, sheet }, row, isFraction) {
    return part.gradeColumns.flatMap((column) => {
        const cell = sheet.cells.get(cellKey(row, column));
        if (!cell || cell.isError || cell.isDate || typeof cell.value !== "number") return [];
        return [isFraction ? cell.value * 100 : cell.value];
    });
}

// The part's students with a grade in the file: [{ student, grades }].
function listGraded(item, students) {
    const rows = students.filter(
        ({ state, rows: places }) => state === "matched" && item.id in places,
    );
    const first = rows.flatMap((student) =>
        readGrades(item, student.rows[item.id], false).slice(0, 1),
    );
    const isFraction = first.length > 0 && first.every((grade) => grade <= 1);
    return rows.flatMap((student) => {
        const grades = readGrades(item, student.rows[item.id], isFraction);
        return grades.length ? [{ student, grades }] : [];
    });
}

// The edits with the tasks that have no scores added, as if they were ticked.
function addEmptyTasks(edits, { term, tasks }) {
    const empty = tasks.filter((task) => task.state === "empty" && task.leaf);
    if (!empty.length) return null;
    const keyOf = (task) => `new-empty-${task.id}`;
    return {
        ...edits,
        newTasks: [
            ...edits.newTasks,
            ...empty.map((task) => ({ key: keyOf(task), term, criterionKey: task.leaf.id })),
        ],
        tasks: {
            ...edits.tasks,
            ...Object.fromEntries(
                empty.map((task) => [
                    keyOf(task),
                    { title: task.title, maxScore: String(task.items) },
                ]),
            ),
        },
    };
}

// match: matchFile's. edits: buildImport's. classData: matchFile's, with the
// class's rule and tasks. Returns:
//   terms  [{ id, term, compared, same, different: [{ name, file, grade }] }], one
//          for each sheet whose grades can be compared. grade is null when the
//          class's rule gives none
//   cause  why they differ, when one thing explains all of it: "fileCountsEmpty"
//          (the file counts empty scores as 0 and the rule doesn't),
//          "ruleCountsEmpty" (the other way round), "emptyTasks" (the file counts
//          its tasks without scores), or null
export function checkGrades(match, edits, classData) {
    const { rule, tasks, savedCells } = classData;
    const settings = getRuleSettings(rule);
    const other = {
        ...rule,
        settings: { ...settings, emptyTasks: settings.emptyTasks === "zero" ? "skip" : "zero" },
    };
    const parts = match.parts
        .filter(({ state, part }) => state === "ready" && part.gradeColumns.length)
        .map((item) => ({ item, graded: listGraded(item, match.students) }))
        .filter(({ graded }) => graded.length);

    const compare = ({ item, graded }, usedEdits, usedRule) => {
        const recordTasks = getRecordTasks(tasks, usedEdits);
        const different = [];
        for (const { student, grades } of graded) {
            const entry = buildRecordEntry(student.entry, recordTasks, usedEdits, savedCells);
            const grade = calculateOfficialGrade(entry, item.term, usedRule);
            const isSame = grade !== null && grades.some((each) => Math.abs(each - grade) < ROOM);
            if (!isSame) different.push({ name: student.entry.name, file: grades[0], grade });
        }
        return different;
    };
    const terms = parts.map((part) => {
        const different = compare(part, edits, rule);
        return {
            id: part.item.id,
            term: part.item.term,
            compared: part.graded.length,
            same: part.graded.length - different.length,
            different,
        };
    });

    const differing = parts.filter((_, index) => terms[index].different.length);
    const explains = (usedRule, withEmpty) =>
        differing.every((part) => {
            const used = withEmpty ? addEmptyTasks(edits, part.item) : edits;
            return used && compare(part, used, usedRule).length === 0;
        });
    let cause = null;
    if (differing.length) {
        if (explains(other, false) || explains(other, true)) {
            cause = settings.emptyTasks === "zero" ? "ruleCountsEmpty" : "fileCountsEmpty";
        } else if (settings.emptyTasks === "zero" && explains(rule, true)) cause = "emptyTasks";
    }
    return { terms, cause };
}
