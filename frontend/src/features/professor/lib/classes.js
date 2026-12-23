// A professor's class form (spec/roles/professor.md §2, T-JM-65): the checks
// the browser makes before it asks the API, with the API's words
// (backend StoreClassRequest), the semesters a class can be made for, and what
// an edit changed. Pure functions.
import { SEMESTER_KEYS, getSemesterName, formatAcademicYear } from "@/services/semesters";

// The settings' names and choices, on their forms and on a finalized class.
export const GRADING_PERIOD_LABELS = {
    "prelim-midterm-finals": "Prelim, Midterm and Finals",
    "whole-course": "One period for the whole course",
    "three-terms": "Term 1 to Term 3",
};
export const SCHOOL_LEVEL_LABELS = {
    "": "Not set",
    college: "College",
    "senior-high": "Senior high",
    "junior-high": "Junior high",
    elementary: "Elementary",
};
export const ATTENDANCE_LABELS = {
    absentWeight: "An absence counts",
    lateWeight: "A late counts",
    consultAfter: "Consult after (absences)",
    dropAfter: "Drop after (absences)",
};

// Each text field, its longest length and the form's name for it.
const TEXT_FIELDS = {
    subjectCode: [20, "subject code"],
    subjectName: [100, "subject name"],
    programSection: [30, "section"],
};

const YEAR_MESSAGE = "Enter the academic year as two years in a row, for example 2026-2027.";
const UNITS_MESSAGE = "Units must be a whole number from 1 to 10.";

function isAcademicYear(text) {
    const match = /^(\d{4})-(\d{4})$/.exec(text);
    return Boolean(match) && Number(match[2]) === Number(match[1]) + 1;
}

// values: the form's fields, as typed. Returns { ok, errors, fields }, where
// fields are the API's (trimmed, the code in capitals, units a number).
export function validateClassFields(values) {
    const errors = {};
    const fields = { ...values };
    for (const [name, [length, label]] of Object.entries(TEXT_FIELDS)) {
        const text = String(values[name] ?? "").trim();
        fields[name] = name === "subjectCode" ? text.toUpperCase() : text;
        if (!text) errors[name] = `Please enter the ${label}.`;
        else if (text.length > length) errors[name] = `Use ${length} characters or fewer.`;
    }
    if (!["first", "second", "summer"].includes(values.semester)) {
        errors.semester = "Choose a semester.";
    }
    fields.academicYear = String(values.academicYear ?? "").trim();
    if (!isAcademicYear(fields.academicYear)) errors.academicYear = YEAR_MESSAGE;
    const units = String(values.units ?? "").trim();
    fields.units = Number(units);
    if (!/^\d+$/.test(units) || fields.units < 1 || fields.units > 10) errors.units = UNITS_MESSAGE;
    if (!values.computationRuleId) errors.computationRuleId = "Please choose a grading rule.";
    return { ok: Object.keys(errors).length === 0, errors, fields };
}

function nextYear(academicYear) {
    const first = Number(academicYear.slice(0, 4)) + 1;
    return `${first}-${first + 1}`;
}

// The semesters a class can be made for: this academic year's and the next
// one's, the current semester first. Each { id, semester, academicYear, label }.
export function getSemesterChoices(current) {
    const years = [current.academicYear, nextYear(current.academicYear)];
    const all = years.flatMap((academicYear) =>
        SEMESTER_KEYS.map((semester) => ({
            id: `${semester}-${academicYear}`,
            semester,
            academicYear,
            label: `${getSemesterName(semester)} ${formatAcademicYear(academicYear)}`,
        })),
    );
    const currentId = `${current.semester}-${current.academicYear}`;
    return [
        ...all.filter((choice) => choice.id === currentId),
        ...all.filter((choice) => choice.id !== currentId),
    ];
}

// The API fields an edit changed, compared with the class as it was loaded.
export function getChangedClassFields(loaded, fields) {
    const before = {
        subjectCode: loaded.subjectCode,
        subjectName: loaded.subjectName,
        programSection: loaded.programSection,
        semester: loaded.semester,
        academicYear: loaded.academicYear,
        units: loaded.units,
        computationRuleId: loaded.rule?.id,
    };
    return Object.fromEntries(
        Object.entries(before)
            .filter(([name, value]) => fields[name] !== value)
            .map(([name]) => [name, fields[name]]),
    );
}
