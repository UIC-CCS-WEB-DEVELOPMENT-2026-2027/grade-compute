// The sign-in page's try-it hero (spec/features.md F1, T-12): its example
// numbers and the maths behind its student and professor sides. Pure: both
// sides grade with the app's own engine (spec/grading-rules.md §4), and
// nothing is saved or sent anywhere.
import { calculateOfficialGrade } from "@/lib/grades";
import { toNumber } from "@/lib/number";
import { getPassSummary } from "@/lib/passSummary";
import { getGradeStatus, getRuleSettings } from "@/lib/ruleSettings";
import { roundUp2 } from "@/lib/sandbox";

// The one term both sides grade in.
const TERM = "prelim";

// The smallest weight that counts: a weight must be above 0.
export const WEIGHT_MIN = Number.MIN_VALUE;

// ---------------------------------------------------------------------------
// Typed values
// ---------------------------------------------------------------------------

// A typed number from min to max, or null when it is blank, not a number or
// out of range (such a value doesn't count).
export function readEntry(value, min, max) {
    const number = toNumber(typeof value === "string" ? value.trim() : value);
    return number !== null && number >= min && number <= max ? number : null;
}

// Whether something was typed that can't count: shown as an invalid field.
export function isEntryInvalid(value, min, max) {
    return String(value ?? "").trim() !== "" && readEntry(value, min, max) === null;
}

// ---------------------------------------------------------------------------
// Student: the grade so far and what the blank criteria need
// ---------------------------------------------------------------------------

export const STUDENT_EXAMPLE = {
    criteria: [
        { id: "quizzes", name: "Quizzes", weight: "30", score: "88" },
        { id: "activities", name: "Activities", weight: "20", score: "92" },
        { id: "exam", name: "Major exam", weight: "50", score: "" },
    ],
    target: "90",
};

// The grade so far (§4's weighted term grade over the criteria that have a
// score and a weight above 0) and what the blank ones need to reach the
// target: { gradeSoFar, status, required }. status is "required" (with the
// average needed, rounded up to 2 decimals, as the sandbox rounds it),
// "reached", "impossible" (over 100%), or "none" when there is no blank
// criterion or no target.
export function getStudentResult(criteria, target) {
    const rows = criteria.flatMap((criterion) => {
        const weight = readEntry(criterion.weight, WEIGHT_MIN, 100);
        return weight === null
            ? []
            : [{ id: criterion.id, weight, score: readEntry(criterion.score, 0, 100) }];
    });
    const rule = {
        effectiveMultipliers: Object.fromEntries(rows.map((row) => [row.id, row.weight])),
    };
    const record = {
        grades: {
            [TERM]: Object.fromEntries(
                rows.map((row) => [
                    row.id,
                    row.score === null ? [] : [{ maxScore: 100, officialScore: row.score }],
                ]),
            ),
        },
    };
    const gradeSoFar = calculateOfficialGrade(record, TERM, rule);

    const sumOf = (list) => list.reduce((total, row) => total + row.weight, 0);
    const scoredWeight = sumOf(rows.filter((row) => row.score !== null));
    const blankWeight = sumOf(rows.filter((row) => row.score === null));
    const goal = readEntry(target, 0, 100);
    if (blankWeight === 0 || goal === null) return { gradeSoFar, status: "none", required: null };

    const scoredTotal = gradeSoFar === null ? 0 : gradeSoFar * scoredWeight;
    const raw = (goal * (scoredWeight + blankWeight) - scoredTotal) / blankWeight;
    if (raw > 100 + 1e-9) return { gradeSoFar, status: "impossible", required: null };
    if (raw <= 0) return { gradeSoFar, status: "reached", required: null };
    return { gradeSoFar, status: "required", required: Math.min(100, roundUp2(raw)) };
}

// ---------------------------------------------------------------------------
// Professor: a small class record
// ---------------------------------------------------------------------------

export const PROFESSOR_RULE = { effectiveMultipliers: { quizzes: 0.4, exam: 0.6 } };

export const PROFESSOR_GROUPS = [
    { id: "quizzes", name: "Quizzes", weight: 40 },
    { id: "exam", name: "Exam", weight: 60 },
];

export const PROFESSOR_TASKS = [
    { id: "quiz1", title: "Quiz 1", maxScore: 20, criterionId: "quizzes" },
    { id: "quiz2", title: "Quiz 2", maxScore: 20, criterionId: "quizzes" },
    { id: "exam", title: "Exam", maxScore: 50, criterionId: "exam" },
];

export const PROFESSOR_EXAMPLE = [
    { id: "a", name: "Student A", scores: { quiz1: "18", quiz2: "17", exam: "44" } },
    { id: "b", name: "Student B", scores: { quiz1: "12", quiz2: "10", exam: "30" } },
    { id: "c", name: "Student C", scores: { quiz1: "16", quiz2: "19", exam: "" } },
];

// A student of the example as lib/grades.js reads them: each task with a
// score that counts, under its criterion, in the one term.
function toEntry(student) {
    const grades = {};
    for (const task of PROFESSOR_TASKS) {
        const score = readEntry(student.scores[task.id], 0, task.maxScore);
        const list = grades[task.criterionId] ?? [];
        grades[task.criterionId] =
            score === null ? list : [...list, { maxScore: task.maxScore, officialScore: score }];
    }
    return { grades: { [TERM]: grades } };
}

// The class record as typed: rows, each student's term grade (null with no
// score that counts) and status ("passing", "below" or "none", at the rule's
// passing grade, 75), and footer, the class record's own pass summary
// ({ passed, failed, rate }, lib/passSummary.js).
export function getProfessorSheet(students) {
    const settings = getRuleSettings(PROFESSOR_RULE);
    const entries = students.map(toEntry);
    const rows = entries.map((entry) => {
        const grade = calculateOfficialGrade(entry, TERM, PROFESSOR_RULE);
        return { grade, status: getGradeStatus(settings, grade).key };
    });
    return { rows, footer: getPassSummary(entries, PROFESSOR_RULE, TERM) };
}
