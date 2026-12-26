// Who passed a term or the final grade, for the class record's footer rows
// (spec/roles/professor.md §5) and the sign-in hero's small class record
// (spec/features.md F1, T-12). Pure: grades come from grades.js.
import { calculateOfficialFinalGrade, calculateOfficialGrade } from "./grades.js";
import { getGradeStatus, getRuleSettings } from "./ruleSettings.js";

// Who passed a term ("prelim", …) or the final grade ("final"), at the rule's
// passing grade: { passed, failed, rate }, the rate in percent (1 decimal) of
// the students who have a grade, or null when none has. gradingPeriods: the
// class's, for the final grade.
export function getPassSummary(entries, rule, term, gradingPeriods) {
    const settings = getRuleSettings(rule);
    let passed = 0;
    let failed = 0;
    for (const entry of entries) {
        const grade =
            term === "final"
                ? calculateOfficialFinalGrade(entry, rule, gradingPeriods)
                : calculateOfficialGrade(entry, term, rule);
        const status = getGradeStatus(settings, grade).key;
        if (status === "passing") passed += 1;
        else if (status === "below") failed += 1;
    }
    const graded = passed + failed;
    return { passed, failed, rate: graded ? Math.round((passed / graded) * 1000) / 10 : null };
}
