// What a student or a parent sees of a subject by its class's grade status
// (spec/features.md F27, T-JM-121). Pure functions over an enrolment as the
// API returns it: `class.gradeStatus` is "entering", "under_review" or
// "finalized", and `canEdit` is false once the student can't change the
// subject. A student's own subject is always entering and always open.

// Why a subject is closed, in the API's words (spec/api.md §5.10).
export const SEMESTER_ENDED_MESSAGE = "This semester has ended, so this subject can't be changed.";
export const SUBJECT_FINALIZED_MESSAGE =
    "The grades of this subject are finalized, so it can't be changed.";

const STAGES = { under_review: "review", finalized: "final" };

// "entering", "review" (released, the student checks it) or "final".
export function getGradeStage(enrolment) {
    return STAGES[enrolment?.class?.gradeStatus] ?? "entering";
}

// The expected grade, the target and the plan are for a subject whose scores
// are still being entered; from release onward only official scores count.
export function showsExpected(enrolment) {
    return getGradeStage(enrolment) === "entering";
}

// Why the student can't change this subject, or null when they can.
export function getClosedMessage(enrolment) {
    if (enrolment?.canEdit !== false) return null;
    return getGradeStage(enrolment) === "final"
        ? SUBJECT_FINALIZED_MESSAGE
        : SEMESTER_ENDED_MESSAGE;
}

// Whether the subject's sandbox is open.
export function canPlan(enrolment) {
    return showsExpected(enrolment) && getClosedMessage(enrolment) === null;
}
