// A class for the tests of importing a class record file, and what saving an
// import does to it. Pure data, in the shapes the API gives.
import {
    EMPTY_EDITS,
    cellKey,
    getRecordTasks,
    getSavedCells,
} from "@/features/professor/lib/record";
import { getSavedMarks, parseMark } from "@/features/professor/lib/recordAttendance";
import { getRuleLeaves } from "@/lib/rules";
import { getClassTerms } from "@/lib/terms";

// tasks: [{ id, title, term, criterionKey, maxScore }]. scores: { "student id:task
// id": number }. students: names, or [{ id, name }]. attendance: the class's settings,
// or null. sessions: as the API gives them, [{ id, term, heldOn, marks }].
export function makeImportClass({
    rule,
    tasks = [],
    scores = {},
    students = [],
    former = [],
    closedTerms = [],
    gradingPeriods = "prelim-midterm-finals",
    attendance = null,
    sessions = [],
}) {
    const saved = tasks.map((task, index) => ({
        sequenceNumber: index + 1,
        description: null,
        updatedAt: "2026-11-01T00:00:00Z",
        ...task,
    }));
    const roster = students.map((student, index) => {
        const { id, name } =
            typeof student === "string" ? { id: 901 + index, name: student } : student;
        const grades = {};
        for (const task of saved) {
            const term = (grades[task.term] ??= {});
            (term[task.criterionKey] ??= []).push({
                id: task.id,
                title: task.title,
                maxScore: task.maxScore,
                officialScore: scores[cellKey(id, task.id)] ?? null,
                scoreUpdatedAt: null,
            });
        }
        return { id, name, grades };
    });
    return {
        rule,
        tasks: saved,
        scores,
        gradingPeriods,
        terms: getClassTerms(gradingPeriods),
        closedTerms,
        leaves: getRuleLeaves(rule),
        recordTasks: getRecordTasks(saved, EMPTY_EDITS),
        roster,
        former,
        savedCells: getSavedCells(roster),
        attendance,
        sessions,
        savedMarks: getSavedMarks(sessions),
        academicYear: "2026-2027",
    };
}

// The class after an import's edits are saved.
export function saveImport(classData, edits) {
    const ids = new Map(edits.newTasks.map(({ key }, index) => [key, 5001 + index]));
    const tasks = [
        ...classData.tasks.map((task) => ({
            ...task,
            maxScore: Number(edits.tasks[task.id]?.maxScore ?? task.maxScore),
        })),
        ...edits.newTasks.map(({ key, term, criterionKey }) => ({
            id: ids.get(key) + classData.tasks.length,
            term,
            criterionKey,
            title: edits.tasks[key].title,
            maxScore: Number(edits.tasks[key].maxScore),
        })),
    ];
    const scores = { ...classData.scores };
    for (const [key, text] of Object.entries(edits.scores)) {
        const [student, ref] = key.split(":");
        const id = ids.has(ref) ? ids.get(ref) + classData.tasks.length : ref;
        scores[cellKey(student, id)] = Number(text);
    }
    const sessions = [
        ...classData.sessions.map((session) => ({ ...session, marks: { ...session.marks } })),
        ...edits.newSessions.map(({ key, term, heldOn }, index) => ({
            id: 7001 + classData.sessions.length + index,
            key,
            term,
            heldOn,
            marks: {},
        })),
    ];
    for (const [key, text] of Object.entries(edits.marks)) {
        const [student, ref] = key.split(":");
        const session = sessions.find(({ id, key: added }) => added === ref || String(id) === ref);
        session.marks[student] = parseMark(text, classData.attendance).status;
    }
    return makeImportClass({
        ...classData,
        students: classData.roster.map(({ id, name }) => ({ id, name })),
        tasks: tasks.map((task, index) => ({ ...task, sequenceNumber: index + 1 })),
        scores,
        sessions,
    });
}
