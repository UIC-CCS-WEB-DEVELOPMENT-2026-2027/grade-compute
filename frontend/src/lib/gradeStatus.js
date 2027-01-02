// What a student or a parent sees of a subject by its class's grade statuses
// (spec/features.md F27, T-JM-121, T-JM-210). Pure functions over an enrolment
// as the API returns it: `class.gradeStatus` is "entering", "under_review" or
// "finalized", `class.termGrades` says the same for each shown term, and
// `canEdit` is false once the student can't change the subject. A student's own
// subject is always entering and always open. Without a termKey, each function
// answers for the whole class.
import { getClassTerms, getClassTermKeys, getTermLabel } from "./terms.js";

// Why a subject is closed, in the API's words (spec/api.md §5.10).
export const SEMESTER_ENDED_MESSAGE = "This semester has ended, so this subject can't be changed.";
export const SUBJECT_FINALIZED_MESSAGE =
    "The grades of this subject are finalized, so it can't be changed.";

const STAGES = { under_review: "review", finalized: "final" };
const STAGE_LABELS = { review: "Under review", final: "Finalized" };

// { gradeStatus, releasedAt, reviewUntil, finalizedAt, reopened } of a term. An
// answer without termGrades (kept by the browser, or from an API that is behind)
// gives every term the class's own.
export function getTermGrade(enrolment, termKey) {
    const { termGrades, gradeStatus, releasedAt, reviewUntil, finalizedAt, reopened } =
        enrolment?.class ?? {};
    return termGrades?.[termKey] ?? { gradeStatus, releasedAt, reviewUntil, finalizedAt, reopened };
}

// "entering", "review" (released, the student checks it) or "final".
export function getGradeStage(enrolment, termKey) {
    return STAGES[getTermGrade(enrolment, termKey).gradeStatus] ?? "entering";
}

// A released stage in words (a tab, a badge), or null while entering.
export function getStageLabel(stage) {
    return STAGE_LABELS[stage] ?? null;
}

// Each shown term's stage, for the term buttons: {prelim: "final"}. Nothing
// with one period, which names no term.
export function getTermStages(enrolment, terms) {
    if (terms.length < 2) return undefined;
    return Object.fromEntries(terms.map(({ key }) => [key, getGradeStage(enrolment, key)]));
}

// The expected grade, the target and the plan are for scores that are still
// being entered; from release onward only official scores count.
export function showsExpected(enrolment, termKey) {
    return getGradeStage(enrolment, termKey) === "entering";
}

// Why the student can't change this subject or term, or null when they can, in
// the API's order: the whole class, then the term, then the semester.
export function getClosedMessage(enrolment, termKey) {
    if (getGradeStage(enrolment) === "final") return SUBJECT_FINALIZED_MESSAGE;
    if (termKey && getGradeStage(enrolment, termKey) === "final") {
        const terms = getClassTerms(enrolment.class.gradingPeriods);
        return `${getTermLabel(termKey, terms)} is finalized, so it can't be changed.`;
    }
    return enrolment?.canEdit === false ? SEMESTER_ENDED_MESSAGE : null;
}

// Whether a term's sandbox is open, or without a termKey any shown term's.
export function canPlan(enrolment, termKey) {
    if (!termKey) return getPlanTerms(enrolment).length > 0;
    return showsExpected(enrolment, termKey) && getClosedMessage(enrolment, termKey) === null;
}

// The class's terms whose sandbox is open, as { key, label }.
export function getPlanTerms(enrolment) {
    return getClassTerms(enrolment?.class?.gradingPeriods).filter(({ key }) =>
        canPlan(enrolment, key),
    );
}

export function isAnyTermReleased(enrolment) {
    return getClassTermKeys(enrolment?.class?.gradingPeriods).some(
        (key) => !showsExpected(enrolment, key),
    );
}
