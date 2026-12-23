// Subject helpers shared by the Dashboard, My Subjects and the sidebar: the
// student's enrolled subjects and the rule the Add Subject form starts on.
// Pure functions only (no React, no storage). They read enrolments as
// GET /api/enrolments returns them (services/enrolments.js); adding and
// removing a subject is the API's job.
import { calculateOfficialFinalGrade, calculateUnofficialFinalGrade } from "./grades.js";
import {
    DEFAULT_RULE_SETTINGS,
    getGradeScaleValue,
    getGradeStatus,
    getRuleSettings,
} from "./ruleSettings.js";

// The passing grade of a rule without settings (spec/grading-rules.md §4).
export const PASSING_GRADE = DEFAULT_RULE_SETTINGS.passingGrade;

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
        // The rule's passing grade and descriptors decide it (T-JM-63).
        const settings = getRuleSettings(enrolment.rule);
        const status = getGradeStatus(settings, expectedGrade);

        return {
            enrolmentId: enrolment.id,
            subjectCode: enrolment.class.subjectCode,
            subjectName: enrolment.class.subjectName,
            professor: enrolment.class.professorName || "Awaiting assignment",
            officialGrade,
            expectedGrade,
            // The grades on the rule's other scale, or null (T-JM-63).
            officialScale: getGradeScaleValue(settings, officialGrade),
            expectedScale: getGradeScaleValue(settings, expectedGrade),
            status: status.key,
            statusLabel: status.label,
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

// The verification requests My Subjects lists (F3; spec/roles/admin.md §5):
// one row per enrolment whose request waits for the school (`pending`), for
// the student's answer to a proposed link (`link_proposed`, listed first) or
// was rejected. Linked requests are done and aren't listed.
const REQUEST_ORDER = ["link_proposed", "pending", "rejected"];

export function getVerificationRequests(enrolments) {
    return (enrolments ?? [])
        .filter((enrolment) => REQUEST_ORDER.includes(enrolment.verificationRequest?.status))
        .map((enrolment) => ({
            requestId: enrolment.verificationRequest.id,
            enrolmentId: enrolment.id,
            subjectCode: enrolment.class.subjectCode,
            subjectName: enrolment.class.subjectName,
            professor: enrolment.class.professorName,
            status: enrolment.verificationRequest.status,
            note: enrolment.verificationRequest.note ?? null,
        }))
        .sort((a, b) => REQUEST_ORDER.indexOf(a.status) - REQUEST_ORDER.indexOf(b.status));
}
