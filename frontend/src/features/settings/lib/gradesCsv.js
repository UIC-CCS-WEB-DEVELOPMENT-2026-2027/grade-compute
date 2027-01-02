// Download your grades (F14, T-3): a student's scores and grades from every
// semester as rows, and as the text of a CSV file. Pure functions.
import { taskName } from "@/features/term-records/lib/taskText";
import { isFormulaText } from "@/lib/cellText";
import { calculateOfficialGrade, calculateUnofficialGrade, toTaskList } from "@/lib/grades";
import { showsExpected } from "@/lib/gradeStatus";
import { getRuleLeaves } from "@/lib/rules";
import { getClassTerms } from "@/lib/terms";
import { formatAcademicYear, getSemesterName } from "@/services/semesters";

const HEADINGS = [
    "Semester",
    "Academic year",
    "Subject code",
    "Subject",
    "Professor",
    "Term",
    "Criterion",
    "Task",
    "Added by",
    "Highest score",
    "Official score",
    "Your score",
    "Official term grade",
    "Expected term grade",
];

const toCell = (value) => (value === null || value === undefined ? "" : String(value));
const toGradeCell = (grade) => (grade === null ? "" : String(Number(grade.toFixed(2))));

// A term's criteria with their tasks, as the app shows them. A rule that can't be
// read names no criteria, so its scores have none.
function getTermCriteria(enrolment, termKey) {
    const termTasks = enrolment.grades?.[termKey] ?? {};
    if (!enrolment.rule) {
        return Object.values(termTasks).map((tasks) => ({
            name: "",
            label: "",
            tasks: toTaskList(tasks),
        }));
    }
    return getRuleLeaves(enrolment.rule).map(({ id, name, path }) => ({
        name,
        label: path.join(" › "),
        tasks: toTaskList(termTasks[id]),
    }));
}

function getTermRows(enrolment, { key, label }) {
    const official = calculateOfficialGrade(enrolment, key, enrolment.rule);
    const expected = showsExpected(enrolment, key)
        ? calculateUnofficialGrade(enrolment, key, enrolment.rule)
        : official;
    return getTermCriteria(enrolment, key).flatMap((criterion) =>
        criterion.tasks.map((task) => [
            label,
            criterion.label,
            taskName(task, criterion.name),
            task.isCustomTask ? "You" : "Professor",
            toCell(task.maxScore),
            toCell(task.officialScore),
            toCell(task.studentReportedScore),
            toGradeCell(official),
            toGradeCell(expected),
        ]),
    );
}

// The headings, then one row for each task the app shows, or one with only the
// subject's details when it has none.
// semesters: [{ semester, academicYear, enrolments }], in the order to write them.
export function getGradeRows(semesters) {
    const rows = semesters.flatMap(({ semester, academicYear, enrolments }) =>
        enrolments.flatMap((enrolment) => {
            const { subjectCode, subjectName, professorName, gradingPeriods } = enrolment.class;
            const subject = [
                getSemesterName(semester),
                formatAcademicYear(academicYear),
                toCell(subjectCode),
                toCell(subjectName),
                toCell(professorName),
            ];
            const tasks = getClassTerms(gradingPeriods).flatMap((term) =>
                getTermRows(enrolment, term),
            );
            const empty = Array(HEADINGS.length - subject.length).fill("");
            return (tasks.length ? tasks : [empty]).map((cells) => [...subject, ...cells]);
        }),
    );
    return [HEADINGS, ...rows];
}

// A text that a spreadsheet would run as a formula gets an apostrophe in front, as
// copying from the class record does.
function toCsvCell(text) {
    const safe = isFormulaText(text) ? `'${text}` : text;
    return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

// The byte order mark tells Excel the file is UTF-8, so ñ and accents open right.
export function toCsv(rows) {
    return `\uFEFF${rows.map((row) => `${row.map(toCsvCell).join(",")}\r\n`).join("")}`;
}
