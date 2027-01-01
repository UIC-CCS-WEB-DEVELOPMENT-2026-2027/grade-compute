// A class record as an Excel file (spec/roles/professor.md §12, "Download as
// Excel"): a sheet for each term, the Summary, and the tables the grades look in,
// for writeWorkbook.js. Pure functions.
import { buildGradeTables } from "@/features/professor/export/lib/gradeTables";
import { buildSummarySheet } from "@/features/professor/export/lib/summarySheet";
import { buildTermSheet } from "@/features/professor/export/lib/termSheet";
import { EMPTY_EDITS, buildRecordEntry, getRecordTasks } from "@/features/professor/lib/record";
import { getRecordSessions } from "@/features/professor/lib/recordAttendance";
import { sortRows } from "@/features/professor/lib/recordShortcuts";
import { getRuleSettings } from "@/lib/ruleSettings";
import { getClassTerms } from "@/lib/terms";
import { formatAcademicYear, getSemesterName } from "@/services/semesters";

// "CS301 BSCS-3A Class Record.xlsx", without the characters that Windows, macOS
// or Android don't allow in a file's name.
export function getFileName({ subjectCode, programSection }) {
    const name = `${subjectCode} ${programSection} Class Record`
        // eslint-disable-next-line no-control-regex
        .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-")
        .replace(/\s+/g, " ")
        .trim();
    return `${name}.xlsx`;
}

const getTitle = ({ subjectCode, programSection, subjectName, semester, academicYear }) =>
    [
        `${subjectCode} ${programSection}`,
        subjectName,
        `${getSemesterName(semester)} ${formatAcademicYear(academicYear)}`,
    ].join(" · ");

// saved: the record as it is saved: { schoolClass, tasks, roster, savedCells
// (getSavedCells), sessions, savedMarks (getSavedMarks) }. term: the only term to
// write, by its key, or null for all of them and the Summary. itemsBelow: the
// Number of items row goes under the task names. Returns writeWorkbook's sheets.
export function buildRecordWorkbook(saved, { term = null, itemsBelow = false } = {}) {
    const { schoolClass, tasks, roster, savedCells, sessions, savedMarks } = saved;
    const { rule, gradingPeriods } = schoolClass;
    const recordTasks = getRecordTasks(tasks, EMPTY_EDITS);
    const recordSessions = schoolClass.attendance ? getRecordSessions(sessions, EMPTY_EDITS) : [];
    const tables = buildGradeTables(getRuleSettings(rule));
    const shared = {
        title: getTitle(schoolClass),
        rule,
        people: sortRows(roster, { by: "name", descending: false }).map((student) => ({
            student,
            entry: buildRecordEntry(student, recordTasks, EMPTY_EDITS, savedCells),
        })),
        look: tables.look,
        widths: tables.widths,
    };
    const terms = getClassTerms(gradingPeriods)
        .filter(({ key }) => term === null || key === term)
        .map((item) => ({
            ...item,
            ...buildTermSheet({
                ...shared,
                term: item,
                recordTasks,
                savedCells,
                outcomes: schoolClass.courseOutcomes ?? [],
                sessions: recordSessions.filter((session) => session.term === item.key),
                attendance: { settings: schoolClass.attendance, savedMarks },
                itemsBelow,
            }),
        }));
    return [
        ...terms.map(({ sheet }) => sheet),
        ...(term === null ? [buildSummarySheet({ ...shared, terms, gradingPeriods })] : []),
        ...(tables.sheet ? [tables.sheet] : []),
    ];
}
