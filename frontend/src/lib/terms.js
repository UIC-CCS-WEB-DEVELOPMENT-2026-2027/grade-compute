// The three grading terms and how they appear in URLs (?term=midterm).
export const TERMS = [
    { key: "prelim", label: "Prelim" },
    { key: "midterm", label: "Midterm" },
    { key: "finals", label: "Finals" },
];

export const TERM_KEYS = TERMS.map((term) => term.key);
export const TERM_LABELS = Object.fromEntries(TERMS.map((term) => [term.key, term.label]));

// A class's grading periods (spec/roles/professor.md §8, T-JM-68): which of the
// three terms it uses, and their names. The keys stay the same, so stored
// tasks and plans keep working; one period is the whole course.
export const GRADING_PERIODS = {
    "prelim-midterm-finals": TERMS,
    "whole-course": [{ key: "prelim", label: "Whole course" }],
    "three-terms": [
        { key: "prelim", label: "Term 1" },
        { key: "midterm", label: "Term 2" },
        { key: "finals", label: "Term 3" },
    ],
};

// A class's terms, from its gradingPeriods (Prelim, Midterm and Finals by default).
export function getClassTerms(gradingPeriods) {
    return GRADING_PERIODS[gradingPeriods] ?? TERMS;
}

// The keys of the terms a class shows. Only these count in a grade: tasks saved
// under another term stay saved but count nowhere (T-JM-164).
export function getClassTermKeys(gradingPeriods) {
    return getClassTerms(gradingPeriods).map((term) => term.key);
}

// "Midterm", "midterm" or null -> "midterm". Unknown values, and terms the
// class doesn't use, fall back to its first term.
export function toTermKey(value, terms = TERMS) {
    const key = String(value ?? "").toLowerCase();
    return terms.some((term) => term.key === key) ? key : terms[0].key;
}

export function getTermLabel(termKey, terms = TERMS) {
    return terms.find((term) => term.key === termKey)?.label ?? terms[0].label;
}
