// Subject helpers shared by the Dashboard, My Subjects and the sidebar: the
// student's enrolled subjects and the rule the Add Subject form starts on.
// Pure functions only (no React, no storage). They read enrolments as
// GET /api/enrolments returns them (services/enrolments.js); adding and
// removing a subject is the API's job.
import { calculateOfficialFinalGrade, calculateUnofficialFinalGrade } from "./grades.js";
import { canPlan, getClosedMessage, getGradeStage, showsExpected } from "./gradeStatus.js";
import {
    DEFAULT_RULE_SETTINGS,
    getGradeScaleValue,
    getGradeStatus,
    getRuleSettings,
} from "./ruleSettings.js";
import { getCriteriaColor } from "./rules.js";

// The passing grade of a rule without settings (spec/grading-rules.md §4).
export const PASSING_GRADE = DEFAULT_RULE_SETTINGS.passingGrade;

// Strong colours first, so the first subjects read well on white.
const SUBJECT_COLOR_ORDER = [1, 4, 3, 5, 2, 8, 7, 6];

// The colour of the student's nth subject (from 0), in the order the API lists
// them: its chart line and its mark in the subjects table.
export function getSubjectColor(index) {
    return getCriteriaColor(SUBJECT_COLOR_ORDER[index % SUBJECT_COLOR_ORDER.length]);
}

// One row per enrolment (the API returns one semester's).
// grades: official = professor scores only; expected = official scores with
// the student's own scores filling the gaps. Both are the
// final grade so far, with the class's terms counting equally. Once the final
// grades are released there is no expected grade (F27).
export function getEnrolledSubjects(enrolments) {
    return (enrolments ?? []).map((enrolment) => {
        const officialGrade = calculateOfficialFinalGrade(enrolment, enrolment.rule);
        const isEntering = showsExpected(enrolment);
        const expectedGrade = isEntering
            ? calculateUnofficialFinalGrade(enrolment, enrolment.rule)
            : null;

        // Status follows the expected grade: it already prefers official
        // scores, so it is the most complete picture of where the student is.
        // A released subject's follows the official one.
        // The rule's passing grade and descriptors decide it (T-JM-63).
        const settings = getRuleSettings(enrolment.rule);
        const status = getGradeStatus(settings, isEntering ? expectedGrade : officialGrade);

        return {
            enrolmentId: enrolment.id,
            subjectCode: enrolment.class.subjectCode,
            subjectName: enrolment.class.subjectName,
            professor: enrolment.class.professorName || "Awaiting assignment",
            // Null for a subject of the student's own (T-JM-171).
            professorVerified: enrolment.class.professorVerified ?? null,
            // Added by the student (F4), not a professor's class.
            isOwnSubject: !enrolment.class.isProfessorsClass,
            stage: getGradeStage(enrolment),
            canEdit: getClosedMessage(enrolment) === null,
            canPlan: canPlan(enrolment),
            officialGrade,
            expectedGrade,
            // Its rule can't be read, so there is no grade to work out.
            ruleProblem: Boolean(enrolment.ruleProblem),
            // The grades on the rule's other scale, or null (T-JM-63).
            officialScale: getGradeScaleValue(settings, officialGrade),
            expectedScale: getGradeScaleValue(settings, expectedGrade),
            status: status.key,
            statusLabel: status.label,
        };
    });
}

// Of these rules, the one the student's most recently added subject uses
// (students usually add several subjects from the same school), or null.
// enrolments: GET /api/enrolments. rules: GET /api/rules.
export function getLastUsedRuleId(enrolments, rules) {
    const usable = new Set((rules ?? []).map((rule) => rule.id));
    const latest = [...(enrolments ?? [])]
        .sort((a, b) => b.id - a.id)
        .find((enrolment) => usable.has(enrolment.rule?.id));
    return latest?.rule.id ?? null;
}

// The rule the Add Subject form starts on: the last one used, or the first.
export function getInitialRuleId(enrolments, rules) {
    return getLastUsedRuleId(enrolments, rules) ?? rules?.[0]?.id ?? null;
}
