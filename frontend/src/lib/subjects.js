// Subject helpers shared by the Dashboard, My Subjects and the sidebar: the
// student's enrolled subjects and the rule the Add Subject form starts on.
// Pure functions only (no React, no storage). They read enrolments as
// GET /api/enrolments returns them (services/enrolments.js); adding and
// removing a subject is the API's job.
import { calculateOfficialFinalGrade, calculateUnofficialFinalGrade } from "./grades.js";

export const PASSING_GRADE = 75;

// One row per enrolment (the API returns one semester's).
// grades: official = professor scores only; expected = official scores with
// the student's own scores filling the gaps. Both are the
// final grade so far, with the three terms counting equally.
export function getEnrolledSubjects(enrolments) {
    return (enrolments ?? []).map((enrolment) => {
        const officialGrade = calculateOfficialFinalGrade(enrolment, enrolment.rule);
        const expectedGrade = calculateUnofficialFinalGrade(enrolment, enrolment.rule);

        // Status follows the expected grade: it already prefers official
        // scores, so it is the most complete picture of where the student is.
        const statusGrade = expectedGrade;
        const status =
            statusGrade === null ? "none" : statusGrade >= PASSING_GRADE ? "passing" : "below";

        return {
            enrolmentId: enrolment.id,
            subjectCode: enrolment.class.subjectCode,
            subjectName: enrolment.class.subjectName,
            professor: enrolment.class.professorName || "Awaiting assignment",
            officialGrade,
            expectedGrade,
            status,
        };
    });
}

// The rule the Add Subject form starts on: the rule of the student's most
// recently added subject (students usually add several subjects from the
// same school), if they can still use it, or the first rule.
// enrolments: GET /api/enrolments. rules: GET /api/rules.
export function getInitialRuleId(enrolments, rules) {
    const usable = new Set((rules ?? []).map((rule) => rule.id));
    const lastUsed = [...(enrolments ?? [])]
        .sort((a, b) => b.id - a.id)
        .find((enrolment) => usable.has(enrolment.rule?.id))?.rule.id;
    return lastUsed ?? rules?.[0]?.id ?? null;
}
