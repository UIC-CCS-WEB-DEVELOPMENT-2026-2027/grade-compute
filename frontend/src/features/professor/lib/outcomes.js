// Course outcomes and their attainment (spec/roles/professor.md §9, T-JM-68).
// An outcome is any criterion of the class's rule, a leaf or a parent. A
// student's grade on it is the official grade of that criterion's leaves,
// weighed as the rule weighs them, with the rule's linear base but without
// its conversion table or rounding (those turn a term grade into a report
// grade). The class attains an outcome when the share of graded students at or
// above its passing mark reaches its target. Pure functions.
import { calculateOfficialGrade } from "@/lib/grades";
import { getRuleSettings } from "@/lib/ruleSettings";
import { findCriterion, getLeaves, ruleToTree } from "@/lib/rules";
import { TERM_KEYS } from "@/lib/terms";

// Every criterion of the rule, at any level, in order, named with its path
// ("CO1 › AT"): the outcomes a class can have.
export function getCriterionChoices(rule) {
    const choices = [];
    const visit = (node, path) =>
        (node.children ?? []).forEach((child) => {
            const names = [...path, child.name];
            choices.push({ id: child.id, name: names.join(" › ") });
            visit(child, names);
        });
    visit(ruleToTree(rule), []);
    return choices;
}

// The rule reduced to one criterion's leaves.
function ruleFor(rule, criterionId) {
    const node = findCriterion(ruleToTree(rule), criterionId);
    if (!node) return null;
    const leafIds = getLeaves(node).map((leaf) => leaf.id);
    const settings = getRuleSettings(rule);
    return {
        ...rule,
        effectiveMultipliers: Object.fromEntries(
            leafIds.map((id) => [id, rule.effectiveMultipliers?.[id] ?? 0]),
        ),
        settings: {
            ...settings,
            conversion: settings.conversion === "table" ? "none" : settings.conversion,
            rounding: "none",
        },
    };
}

// A student's grade on an outcome in a term, or for the course ("course":
// the mean of the terms that have one), or null.
export function getOutcomeGrade(entry, rule, criterionId, term, termKeys = TERM_KEYS) {
    const reduced = ruleFor(rule, criterionId);
    if (!reduced) return null;
    if (term !== "course") return calculateOfficialGrade(entry, term, reduced);
    const grades = termKeys
        .map((key) => calculateOfficialGrade(entry, key, reduced))
        .filter((grade) => grade !== null);
    return grades.length ? grades.reduce((sum, grade) => sum + grade, 0) / grades.length : null;
}

// Each outcome's attainment in a term or for the course: { label,
// criterionName, passed, below, rate, attained }, the rate in percent (1
// decimal) of the graded students, null when none is.
export function getAttainment(roster, rule, outcomes, term, termKeys = TERM_KEYS) {
    const names = Object.fromEntries(
        getCriterionChoices(rule).map((choice) => [choice.id, choice.name]),
    );
    return (outcomes ?? []).map((outcome) => {
        let passed = 0;
        let below = 0;
        for (const entry of roster) {
            const grade = getOutcomeGrade(entry, rule, outcome.criterionKey, term, termKeys);
            if (grade === null) continue;
            if (grade >= outcome.passingMark) passed += 1;
            else below += 1;
        }
        const graded = passed + below;
        const rate = graded ? Math.round((passed / graded) * 1000) / 10 : null;
        return {
            label: outcome.label,
            criterionName: names[outcome.criterionKey] ?? outcome.criterionKey,
            passed,
            below,
            rate,
            attained: rate !== null && rate >= outcome.target,
        };
    });
}
