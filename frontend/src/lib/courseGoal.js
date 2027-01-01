// The final grade the student wants for a course, the sandbox targets that
// follow it, and what a term that has become final changes for them (F2a, F9,
// T-JM-214). Pure functions over an enrolment as the API returns it:
// `targetGradeSandbox.courseGoal`, and in each of its terms `followsGoal` and
// `goalChange`, what the last final term did to that term's target:
// { changeId, from, to, answer }.
import { getRuleSettings } from "./ruleSettings.js";
import { getCoursePlan } from "./sandbox.js";
import { getSandboxTarget } from "./targets.js";
import { getClassTerms } from "./terms.js";

const termPlan = (enrolment, termKey) => enrolment?.targetGradeSandbox?.terms?.[termKey] ?? {};

// The saved goal, or the rule's passing grade until there is one.
export function getCourseGoal(enrolment) {
    return enrolment.targetGradeSandbox?.courseGoal ?? getRuleSettings(enrolment.rule).passingGrade;
}

// Whether the term's sandbox target follows the goal. One the student typed,
// or hasn't set, doesn't.
export function followsGoal(enrolment, termKey) {
    return termPlan(enrolment, termKey).followsGoal === true;
}

export function hasTypedTarget(enrolment, termKey) {
    const target = termPlan(enrolment, termKey).sandboxDesiredFinalGrade;
    return target !== null && target !== undefined && !followsGoal(enrolment, termKey);
}

// The terms the goal still needs something from, each with its target and what
// it needs: none when the goal is reached or out of reach, so targets stay.
function getNeeds(enrolment, plan) {
    if (plan.status !== "required") return [];
    return plan.terms
        .filter((term) => !term.done)
        .map(({ key, label, required }) => ({
            term: key,
            label,
            from: getSandboxTarget(enrolment, key),
            to: required,
        }));
}

// The targets that follow, with what this goal needs there: [{ term, label,
// from, to }].
export function getFollowedTargets(enrolment, goal) {
    const terms = getClassTerms(enrolment.class.gradingPeriods);
    const plan = getCoursePlan(enrolment, enrolment.rule, goal, terms);
    return getNeeds(enrolment, plan).filter(({ term }) => followsGoal(enrolment, term));
}

// What one term's target has to do with this final term, or null for nothing.
function getChange(enrolment, { term, label, from, to }, changeId) {
    const saved = termPlan(enrolment, term).goalChange;
    if (saved?.changeId === changeId) {
        // Once the student has set another target, what happened then is old.
        const isOld = from !== (saved.answer === "kept" ? saved.from : saved.to);
        if (isOld || saved.from === saved.to) return null;
        return { term, label, from: saved.from, to: saved.to, answer: saved.answer, isSaved: true };
    }
    if (followsGoal(enrolment, term)) {
        return { term, label, from, to, answer: "followed", isSaved: false };
    }
    if (!hasTypedTarget(enrolment, term) || from >= to) return null;
    return { term, label, from, to, answer: null, isSaved: false };
}

// What a final term means for the student's goal. changeId: that move of the
// class's grades. Returns null when there is nothing to say (no saved goal, or
// nothing left to plan), otherwise {
//   plan,     from getCoursePlan, for the saved goal
//   changes:  [{ term, label, from, to, answer, isSaved }]
// }
// answer: "followed" (the target follows the goal; not isSaved means it still
// has to be changed), "changed" or "kept" (the student's answer about a target
// they typed), or null, which asks them.
export function getGoalUpdate(enrolment, changeId) {
    const goal = enrolment?.targetGradeSandbox?.courseGoal ?? null;
    if (goal === null || !enrolment.rule || !enrolment.canEdit) return null;
    const terms = getClassTerms(enrolment.class.gradingPeriods);
    if (terms.length < 2) return null;
    const plan = getCoursePlan(enrolment, enrolment.rule, goal, terms);
    return {
        plan,
        changes: getNeeds(enrolment, plan)
            .map((need) => getChange(enrolment, need, changeId))
            .filter(Boolean),
    };
}
