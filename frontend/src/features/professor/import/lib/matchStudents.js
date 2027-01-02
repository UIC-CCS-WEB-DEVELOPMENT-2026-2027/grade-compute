// Which student each row of a class record file is about (spec/roles/professor.md
// §12). Names are compared as pasting by name does; a close name, or one that
// two students share, asks the professor. Pure functions.
import { normalizeName } from "@/features/professor/lib/recordShortcuts";
import { formatList } from "@/lib/format";
import { getCloseness } from "./closeNames";

// More suggestions than this don't help; the others are in the list after them.
const MAX_SUGGESTIONS = 3;

// The file's students over all its sheets: [{ id, name, rows: { [part id]: row },
// isShared, hasScores }]. Of two with one name, the first in a sheet is the first
// in the others too.
function listStudents(parts, hasScores) {
    const students = new Map();
    for (const item of parts) {
        const { id, part } = item;
        const seen = new Map();
        for (const { row, name } of part.students) {
            const key = normalizeName(name);
            const count = (seen.get(key) ?? 0) + 1;
            seen.set(key, count);
            const studentId = `${key}#${count}`;
            const student = students.get(studentId) ?? { id: studentId, key, name, rows: {} };
            student.rows[id] = row;
            student.hasScores ||= hasScores(item, row);
            students.set(studentId, student);
        }
    }
    return [...students.values()].map((student) => ({
        ...student,
        isShared: students.has(`${student.key}#2`),
    }));
}

const byName = (a, b) => a.name.localeCompare(b.name);
const shareSheet = (a, b) => Object.keys(a.rows).some((part) => part in b.rows);
// Where a row is, when names don't tell two of them apart: "row 4 in Prelim and
// Midterm, row 6 in Finals".
const describeRows = (rows, parts) => {
    const sheets = new Map();
    for (const { id, name } of parts) {
        if (rows[id]) sheets.set(rows[id], [...(sheets.get(rows[id]) ?? []), name]);
    }
    return [...sheets].map(([row, names]) => `row ${row} in ${formatList(names)}`).join(", ");
};

// parts: the ones to import (matchTerms). roster: the class's students, { id
// (the enrolment's), name }. former: the ones who left, { name }. hasScores(part,
// row): whether a row has any. answers: the resolved conflicts. Returns:
//   students   [{ id, name, rows, state, entry }]. state is "matched" (entry is
//              the class's student), "notJoined", "left" (no longer in the
//              class), "unclear" (see conflicts), "skipped", or "blank" (not
//              clear, and no scores to import)
//   conflicts  for getConflicts (matchFile.js)
export function matchStudents(
    parts,
    { roster, former = [], hasScores = () => true },
    answers = {},
) {
    const inClass = new Map();
    for (const entry of roster) {
        const key = normalizeName(entry.name);
        inClass.set(key, [...(inClass.get(key) ?? []), entry]);
    }
    const leftNames = new Set(former.map(({ name }) => normalizeName(name)));
    const students = listStudents(parts, hasScores).map((student) => {
        const same = inClass.get(student.key) ?? [];
        const isMatched = same.length === 1 && !student.isShared;
        return { ...student, same, entry: isMatched ? same[0] : null };
    });
    // Two students with one name are told apart by their emails.
    const toOption = ({ id, name, email }) => {
        const isShared = inClass.get(normalizeName(name)).length > 1;
        return { value: id, name, detail: isShared ? email : undefined };
    };
    // A student of the class has one row in a sheet.
    const isFree = (student, entry) =>
        !students.some(
            (other) => other !== student && other.entry === entry && shareSheet(student, other),
        );

    const conflicts = [];
    for (const student of students) {
        if (student.entry) {
            student.state = "matched";
            continue;
        }
        const free = roster.filter((entry) => isFree(student, entry));
        const close = student.same.length
            ? student.same.filter((entry) => free.includes(entry))
            : free
                  .map((entry) => ({ entry, level: getCloseness(student.name, entry.name) }))
                  .filter(({ level }) => level !== null)
                  .sort((a, b) => a.level - b.level || byName(a.entry, b.entry))
                  .map(({ entry }) => entry);
        if (!close.length && !student.same.length) {
            student.state = leftNames.has(student.key) ? "left" : "notJoined";
            continue;
        }
        // A row with no scores has nothing to ask about.
        if (!student.hasScores) {
            student.state = "blank";
            continue;
        }
        const id = `student:${student.id}`;
        const given = answers[id];
        const picked = given?.action === "pick" && free.find((entry) => entry.id === given.value);
        const isAnswered = given?.action === "leave" || Boolean(picked);
        if (picked) student.entry = picked;
        student.state = picked ? "matched" : isAnswered ? "skipped" : "unclear";

        const suggested = close.slice(0, MAX_SUGGESTIONS);
        const isSharedInClass = student.same.length > 1;
        conflicts.push({
            id,
            kind: "students",
            type: "student",
            title: student.name,
            detail: describeRows(student.rows, parts),
            text: isSharedInClass
                ? "Two students in your class have this name."
                : student.isShared
                  ? "Your file has this name more than once."
                  : "No student in your class has exactly this name.",
            suggested: suggested.map(toOption),
            others: free
                .filter((entry) => !suggested.includes(entry))
                .sort(byName)
                .map(toOption),
            answer: isAnswered ? given : null,
        });
    }
    return {
        students: students.map(({ id, name, rows, state, entry }) => ({
            id,
            name,
            rows,
            state,
            entry,
        })),
        conflicts,
    };
}
