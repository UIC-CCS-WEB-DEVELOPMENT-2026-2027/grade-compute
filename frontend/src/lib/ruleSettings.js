// A rule's settings for every school level (spec/grading-rules.md §4, "Rule
// settings", T-JM-63). Each has a default that gives today's behaviour, so a
// rule without settings grades exactly as before. Pure functions.
//
// settings = {
//   conversion: "none" | "linear" | "table"   how a score becomes a percentage
//   conversionBase: 0–99                       linear: score/max × (100 − base) + base
//   conversionTable: [{ min, grade }]          table: the term's initial grade, looked up
//   componentTotals: boolean                   a criterion is Σ score / Σ max, not a mean
//   emptyTasks: "skip" | "zero"                official grade: an unscored task counts 0
//   rounding: "none" | "whole"                 the term and final grades, to a whole number
//   passingGrade: 0–100                        the status, the passing line, who passed
//   gradeScale: [{ min, value }]               another scale shown beside the grade
//   descriptors: [{ min, label }]              the status's words
// }
// Tables are rows in ascending `min`, the first at 0: a grade takes the last
// row whose `min` it reaches.

export const DEFAULT_RULE_SETTINGS = {
    conversion: "none",
    conversionBase: null,
    conversionTable: [],
    componentTotals: false,
    emptyTasks: "skip",
    rounding: "none",
    passingGrade: 75,
    gradeScale: [],
    descriptors: [],
};

export const CONVERSIONS = ["none", "linear", "table"];
export const EMPTY_TASKS = ["skip", "zero"];
export const ROUNDINGS = ["none", "whole"];

// The status words without descriptors (spec/grading-rules.md §4, Status).
const STATUS_LABELS = { passing: "Passing", below: "Below passing", none: "No grades yet" };

// The rule's settings, with the defaults for what it doesn't set.
export function getRuleSettings(rule) {
    return { ...DEFAULT_RULE_SETTINGS, ...(rule?.settings ?? {}) };
}

// The row of a table (ascending min) that a grade falls in, or null.
function rowFor(rows, grade) {
    let found = null;
    for (const row of rows ?? []) {
        if (grade >= row.min) found = row;
        else break;
    }
    return found ?? rows?.[0] ?? null;
}

// A task's (or, with component totals, a criterion's) percentage after the
// linear base; other conversions leave it as it is.
export function convertPercent(settings, percent) {
    if (percent === null || settings.conversion !== "linear") return percent;
    const base = settings.conversionBase ?? 0;
    return (percent * (100 - base)) / 100 + base;
}

// A grade without the computer's own error: an exact 83.5 can be held as
// 83.49999999999999, which would round down or miss its row (T-JM-222).
export function cleanGrade(grade) {
    return Math.round(grade * 1e9) / 1e9;
}

function round(settings, grade) {
    return settings.rounding === "whole" ? Math.round(grade) : grade;
}

// The term grade from its initial grade: cleaned, then the conversion table,
// then rounding.
export function finishTermGrade(settings, initial) {
    if (initial === null) return null;
    const grade = cleanGrade(initial);
    const converted =
        settings.conversion === "table"
            ? (rowFor(settings.conversionTable, grade)?.grade ?? grade)
            : grade;
    return round(settings, converted);
}

// The final grade from the mean of the term grades: cleaned, then rounding.
export function finishFinalGrade(settings, mean) {
    return mean === null ? null : round(settings, cleanGrade(mean));
}

// The status of a grade: key "passing", "below" or "none", and its words
// (the rule's descriptor for the grade, if it has descriptors).
export function getGradeStatus(settings, grade) {
    if (grade === null || grade === undefined) return { key: "none", label: STATUS_LABELS.none };
    const key = grade >= settings.passingGrade ? "passing" : "below";
    const descriptor = settings.descriptors.length ? rowFor(settings.descriptors, grade) : null;
    return { key, label: descriptor?.label ?? STATUS_LABELS[key] };
}

// The grade on the rule's other scale (for example "1.25"), or null.
export function getGradeScaleValue(settings, grade) {
    if (grade === null || grade === undefined || !settings.gradeScale.length) return null;
    return rowFor(settings.gradeScale, grade)?.value ?? null;
}

// The lowest initial term grade that finishes at or above the target, for the
// sandbox: the target itself by default; Infinity when it can't be reached.
export function neededTermGrade(settings, target) {
    if (settings.conversion === "table") {
        const rows = settings.conversionTable;
        const row = rows.find((item) => round(settings, item.grade) >= target);
        return row ? row.min : Infinity;
    }
    return settings.rounding === "whole" ? Math.ceil(target) - 0.5 : target;
}

const isNumberIn = (value, low, high) =>
    typeof value === "number" && Number.isFinite(value) && value >= low && value <= high;

// Rows that start at 0 and go up, each within 0–100.
function rowsInOrder(rows) {
    return (
        rows.length > 0 &&
        rows[0].min === 0 &&
        rows.every(
            (row, index) =>
                isNumberIn(row.min, 0, 100) && (index === 0 || row.min > rows[index - 1].min),
        )
    );
}

// The browser's checks, with the API's messages (spec/api.md §5.5): one
// message per setting that isn't valid.
export function validateRuleSettings(settings) {
    const errors = {};
    if (!CONVERSIONS.includes(settings.conversion)) errors.conversion = "Choose a conversion.";
    if (settings.conversion === "linear" && !isNumberIn(settings.conversionBase, 0, 99)) {
        errors.conversionBase = "Enter a base from 0 to 99.";
    }
    if (settings.conversion === "table") {
        const rows = settings.conversionTable ?? [];
        if (!rows.length) errors.conversionTable = "Add the table's rows, starting from 0.";
        else if (!rowsInOrder(rows) || !rows.every((row) => isNumberIn(row.grade, 0, 100))) {
            errors.conversionTable = "Each row starts above the one before it, from 0 to 100.";
        }
    }
    if (!EMPTY_TASKS.includes(settings.emptyTasks))
        errors.emptyTasks = "Choose how empty tasks count.";
    if (!ROUNDINGS.includes(settings.rounding)) errors.rounding = "Choose a rounding.";
    if (!isNumberIn(settings.passingGrade, 0, 100)) {
        errors.passingGrade = "Enter a passing grade from 0 to 100.";
    }
    const scale = settings.gradeScale ?? [];
    if (
        scale.length &&
        (!rowsInOrder(scale) || scale.some((row) => !String(row.value ?? "").trim()))
    ) {
        errors.gradeScale = "Give each row a value, and start the first row at 0.";
    }
    const descriptors = settings.descriptors ?? [];
    if (
        descriptors.length &&
        (!rowsInOrder(descriptors) || descriptors.some((row) => !String(row.label ?? "").trim()))
    ) {
        errors.descriptors = "Give each row a word, and start the first row at 0.";
    }
    return errors;
}
