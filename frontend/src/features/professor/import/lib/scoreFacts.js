// What a professor needs to know to choose between a saved score and the one in
// their file (spec/roles/professor.md §12): when the saved one changed and why,
// when the file was saved, and the term grade each gives.
import { buildImport } from "@/features/professor/import/lib/buildImport";
import { buildRecordEntry, cellKey, getRecordTasks } from "@/features/professor/lib/record";
import { formatDate, formatGrade } from "@/lib/format";
import { calculateOfficialGrade } from "@/lib/grades";

const describeGrade = (grade, gradeBefore, name) =>
    grade === gradeBefore
        ? `${name} stays ${formatGrade(grade)}`
        : `${name} becomes ${formatGrade(grade)}`;

// conflict: one about a saved score. match: matchFile's. classData: matchFile's,
// with the class's rule and tasks. changes: the class's score changes, newest
// first. savedAt: when the file was last saved, or null. Returns the lines under
// each choice, and a note when the file is older than the saved score:
// { keep: [text], use: [text], note }.
export function getScoreFacts(conflict, { match, classData, changes, savedAt }) {
    const { entryId, ref, term, saved, given } = conflict;
    const { rule, tasks, savedCells, terms, roster } = classData;
    const { edits } = buildImport(match, { isPreview: true });
    const recordTasks = getRecordTasks(tasks, edits);
    const key = cellKey(entryId, ref);
    const student = roster.find(({ id }) => id === entryId);
    const gradeWith = (score) => {
        const scores = { ...edits.scores, [key]: String(score) };
        const entry = buildRecordEntry(student, recordTasks, { ...edits, scores }, savedCells);
        return calculateOfficialGrade(entry, term, rule);
    };
    const label = terms.find((item) => item.key === term).label;
    const gradeName = terms.length > 1 ? `${label} grade` : "The grade";
    const kept = gradeWith(saved);

    const change = changes.find((item) => item.enrolmentId === entryId && item.taskId === ref);
    const changed = change && `Changed on ${formatDate(change.changedAt)}`;
    return {
        keep: [
            "Saved in CompUGrade",
            change && (change.reason ? `${changed}: “${change.reason}”` : changed),
            describeGrade(kept, kept, gradeName),
        ].filter(Boolean),
        use: [
            "In your file",
            savedAt && `File last saved on ${formatDate(savedAt)}`,
            describeGrade(gradeWith(given), kept, gradeName),
        ].filter(Boolean),
        note:
            change && savedAt && Date.parse(change.changedAt) > Date.parse(savedAt)
                ? "The saved score changed after this file was last saved, so the file may be an old copy."
                : "",
    };
}
