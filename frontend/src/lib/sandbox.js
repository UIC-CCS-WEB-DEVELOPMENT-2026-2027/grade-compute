// Target Grade Sandbox math. Pure functions only (no React, no localStorage).
//
// Question it answers: "What percentage do I need on each remaining task
// this term to reach my target?"
//
// - Works with any grading rule: every deepest criterion of the rule
//   (getRuleLeaves) is planned separately, using effectiveMultipliers.
// - A task's score follows the 3-State rule: officialScore
//   if present, otherwise studentReportedScore. Scored tasks are fixed.
// - Remaining tasks ("slots") are the criterion's tasks without a score plus
//   the upcoming tasks the student expects (not saved as tasks).
// - The student may give a criterion an expected percentage (e.g. "I expect
//   80% on the exam"). Its slots then use that value. All other slots use
//   one shared value R, the required percentage this file solves for.
// - Each criterion's grade is the average of its task percentages, like
//   grades.js. Criteria with no tasks and no upcoming tasks are left out and
//   the rest are renormalized, like the "grade so far".
//
// Settings live on the student record, per term:
//   targetGradeSandbox.terms[term] = {
//     sandboxDesiredFinalGrade: 90,
//     criteria: { [leafId]: { upcoming: 2, expected: null } },
//     draftScores: { [taskId]: "75" },
//   }
// Draft scores are "what if" scores for tasks already added. They are used
// only inside the sandbox (withDraftScores) and never change the task's
// real studentReportedScore.
import { calculateOfficialGrade, calculateUnofficialGrade, toTaskList } from "./grades.js";
import { showsExpected } from "./gradeStatus.js";
import { clamp, toNumber } from "./number.js";
import { getRuleLeaves, TOTAL_SHARE } from "./rules.js";
import {
    convertPercent,
    finishFinalGrade,
    finishTermGrade,
    getRuleSettings,
    neededTermGrade,
} from "./ruleSettings.js";
import { countedOwnScore } from "./scores.js";
import { getSandboxTarget } from "./targets.js";

export const MAX_UPCOMING = 20;

// Round up to 2 decimals, so scoring the shown value always reaches the target.
export function roundUp2(value) {
    return Math.ceil(value * 100 - 1e-9) / 100;
}

// Round down to 2 decimals, so the shown value can always be reached.
function roundDown2(value) {
    return Math.floor(value * 100 + 1e-9) / 100;
}

// A task's percentage under the 3-State rule, or null if it has no score yet.
export function taskPercent(task) {
    const maxScore = toNumber(task?.maxScore);
    if (maxScore === null || maxScore <= 0) return null;
    const score = toNumber(task?.officialScore) ?? countedOwnScore(task);
    return score === null ? null : (score / maxScore) * 100;
}

// Upcoming count and expected % for one criterion of a term.
// Older sandbox data saved upcomingAT, upcomingTLA and expectedExamScore;
// those still apply to criteria with the ids AT, TLA and Exam.
export function getCriterionSettings(studentRecord, termKey, criterionId, taskCount) {
    const termConfig = studentRecord?.targetGradeSandbox?.terms?.[termKey] ?? {};
    const saved = termConfig.criteria?.[criterionId] ?? {};
    const legacyUpcoming = { AT: termConfig.upcomingAT, TLA: termConfig.upcomingTLA }[criterionId];
    const legacyExpected = criterionId === "Exam" ? termConfig.expectedExamScore : undefined;

    const upcoming = toNumber(saved.upcoming) ?? toNumber(legacyUpcoming);
    const expected = "expected" in saved ? toNumber(saved.expected) : toNumber(legacyExpected);
    return {
        // A criterion with no tasks yet starts with one upcoming task, so it
        // counts toward the plan (for example, the term exam).
        upcoming: clamp(Math.round(upcoming ?? (taskCount === 0 ? 1 : 0)), 0, MAX_UPCOMING),
        expected: expected === null ? null : clamp(expected, 0, 100),
    };
}

// The rule's settings in the plan (T-JM-63). A linear base lifts every
// percentage, lift(x) = base + slope·x, so the term grade stays a straight
// line in R. Empty tasks stay to come here, whatever the rule says for the
// official grade.
function getLift(settings) {
    if (settings.conversion !== "linear") return { lift: (value) => value, slope: 1 };
    const base = settings.conversionBase ?? 0;
    const slope = (100 - base) / 100;
    return { lift: (value) => base + slope * value, slope };
}

// A criterion's grade = fixedPart + requiredPart * R, as the mean of its task
// percentages (each lifted).
function meanParts({ scored, slots, total, usesRequired, expected }, { lift, slope }) {
    if (!total) return { fixedPart: 0, requiredPart: 0 };
    const scoredSum = scored.reduce((sum, item) => sum + lift(item.percent), 0);
    return {
        fixedPart:
            (scoredSum + (usesRequired ? slots * lift(0) : slots * lift(expected ?? 0))) / total,
        requiredPart: usesRequired ? (slots * slope) / total : 0,
    };
}

// The same with component totals: Σ score / Σ max. Open tasks keep their
// maximum; an upcoming task is assumed to have the mean maximum of the
// criterion's tasks (100 when it has none).
function totalsParts({ tasks, upcoming, usesRequired, expected }, { lift, slope }) {
    const maxOf = (item) => toNumber(item.task?.maxScore);
    const maxes = tasks.map(maxOf).filter((max) => max !== null && max > 0);
    const meanMax = maxes.length ? maxes.reduce((sum, max) => sum + max, 0) / maxes.length : 100;
    let scoredScore = 0;
    let scoredMax = 0;
    let slotMax = upcoming * meanMax;
    tasks.forEach((item) => {
        const max = maxOf(item) ?? meanMax;
        if (item.percent === null) slotMax += max;
        else {
            scoredScore += (item.percent * max) / 100;
            scoredMax += max;
        }
    });
    const totalMax = scoredMax + slotMax;
    if (!totalMax) return { fixedPart: 0, requiredPart: 0 };
    const share = (slope * slotMax) / totalMax;
    return {
        fixedPart:
            lift((scoredScore / totalMax) * 100) + (usesRequired ? 0 : share * (expected ?? 0)),
        requiredPart: usesRequired ? share : 0,
    };
}

// The full plan for one term.
// Returns {
//   target, status, required, requiredRaw, projected, best, worst,
//   requiredSlots, criteria: [...]
// }
// status:
//   "required"   - score `required`% on each remaining task to reach the target
//   "impossible" - even 100% on every remaining task stays below the target
//   "reached"    - the target is reached even with 0% on the remaining tasks
//   "complete"   - no task uses the required value (all scored or expected)
//   "empty"      - nothing to plan yet (no tasks and no upcoming tasks)
// With a conversion table or rounding, R is solved for the lowest initial
// grade that the rule turns into the target, and projected, best and worst
// are the term grades the rule gives.
export function getSandboxPlan(
    studentRecord,
    rule,
    termKey,
    target = getSandboxTarget(studentRecord, termKey),
) {
    const termGrades = studentRecord?.grades?.[termKey] ?? {};
    const ruleSettings = getRuleSettings(rule);
    const lift = getLift(ruleSettings);

    const criteria = getRuleLeaves(rule).map((leaf) => {
        const tasks = toTaskList(termGrades[leaf.id]).map((task) => ({
            task,
            percent: taskPercent(task),
        }));
        const scored = tasks.filter((item) => item.percent !== null);
        const settings = getCriterionSettings(studentRecord, termKey, leaf.id, tasks.length);
        const openTasks = tasks.length - scored.length;
        const slots = openTasks + settings.upcoming;
        const total = scored.length + slots;
        const weight = leaf.effectiveShare / TOTAL_SHARE;
        const scoredSum = scored.reduce((sum, item) => sum + item.percent, 0);
        const usesRequired = slots > 0 && settings.expected === null;
        const shape = {
            tasks,
            scored,
            slots,
            total,
            upcoming: settings.upcoming,
            usesRequired,
            expected: settings.expected,
        };
        const parts = ruleSettings.componentTotals
            ? totalsParts(shape, lift)
            : meanParts(shape, lift);

        return {
            id: leaf.id,
            name: leaf.name,
            path: leaf.path,
            weight,
            tasks,
            scoredCount: scored.length,
            scoredAverage: scored.length ? scoredSum / scored.length : null,
            openTasks,
            upcoming: settings.upcoming,
            expected: settings.expected,
            slots,
            usesRequired,
            counted: total > 0 && weight > 0,
            // grade = fixedPart + requiredPart * R (both over this criterion's tasks)
            ...parts,
        };
    });

    const counted = criteria.filter((criterion) => criterion.counted);
    const totalWeight = counted.reduce((sum, criterion) => sum + criterion.weight, 0);
    const base = { target, criteria, required: null, requiredRaw: null, requiredSlots: 0 };
    if (!totalWeight) {
        return { ...base, status: "empty", projected: null, best: null, worst: null };
    }

    // Term grade as a function of R: A + B * R, before the rule converts and
    // rounds it (finish).
    const A = counted.reduce((sum, c) => sum + c.weight * c.fixedPart, 0) / totalWeight;
    const B = counted.reduce((sum, c) => sum + c.weight * c.requiredPart, 0) / totalWeight;
    const finish = (grade) => finishTermGrade(ruleSettings, grade);
    const gradeAt = (r) => finish(A + B * r);
    const requiredSlots = counted
        .filter((criterion) => criterion.usesRequired)
        .reduce((sum, criterion) => sum + criterion.slots, 0);
    const shared = { ...base, requiredSlots, best: gradeAt(100), worst: gradeAt(0) };

    if (B <= 0) {
        return { ...shared, status: "complete", projected: finish(A) };
    }

    const requiredRaw = (neededTermGrade(ruleSettings, target) - A) / B;
    if (requiredRaw > 100 + 1e-9) {
        return { ...shared, status: "impossible", requiredRaw, projected: gradeAt(100) };
    }
    if (requiredRaw <= 0) {
        return { ...shared, status: "reached", requiredRaw, required: 0, projected: gradeAt(0) };
    }
    const required = Math.min(100, roundUp2(requiredRaw));
    return { ...shared, status: "required", requiredRaw, required, projected: gradeAt(required) };
}

// The raw score needed on a task of the given maxScore for `percent`.
export function requiredScore(percent, maxScore) {
    const max = toNumber(maxScore);
    if (percent === null || max === null || max <= 0) return null;
    return Math.min(max, roundUp2((percent * max) / 100));
}

// Saves sandbox settings for one term onto a student record (returns a copy).
// updates: { sandboxDesiredFinalGrade?, criteria?: { [leafId]: { upcoming?, expected? } } }
export function updateSandboxSettings(studentRecord, termKey, updates) {
    const config = studentRecord?.targetGradeSandbox ?? {};
    const termConfig = { ...config.terms?.[termKey] };
    // A new target stops following the course goal unless the update says it does
    // (spec/api.md §5.4, T-JM-214).
    if ("sandboxDesiredFinalGrade" in updates) delete termConfig.followsGoal;
    const criteria = { ...(termConfig.criteria ?? {}) };
    Object.entries(updates.criteria ?? {}).forEach(([id, values]) => {
        criteria[id] = { ...(criteria[id] ?? {}), ...values };
    });
    return {
        ...studentRecord,
        targetGradeSandbox: {
            ...config,
            terms: {
                ...(config.terms ?? {}),
                [termKey]: { ...termConfig, ...updates, criteria },
            },
        },
    };
}

function hasOfficialScore(task) {
    return (
        task?.officialScore !== null &&
        task?.officialScore !== undefined &&
        task?.officialScore !== ""
    );
}

// The record the sandbox calculates with: this term's tasks with the
// student's draft scores in place of their self-reported scores. A draft of
// "" means no score. Tasks with an official score keep everything as it is.
// Drafted tasks are marked isDraftScore, so the sandbox chart draws them after
// the real scores (owner decision, 2026-11-11). This record is never saved.
// Returns the same record when the term has no drafts.
export function withDraftScores(studentRecord, termKey) {
    const drafts = studentRecord?.targetGradeSandbox?.terms?.[termKey]?.draftScores;
    const termGrades = studentRecord?.grades?.[termKey];
    if (!drafts || !termGrades || Object.keys(drafts).length === 0) return studentRecord;

    const applyDraft = (task) =>
        task?.id !== null &&
        task?.id !== undefined &&
        Object.hasOwn(drafts, task.id) &&
        !hasOfficialScore(task)
            ? { ...task, studentReportedScore: drafts[task.id], isDraftScore: true }
            : task;
    const draftedTerm = Object.fromEntries(
        Object.entries(termGrades).map(([criterionId, tasks]) => [
            criterionId,
            Array.isArray(tasks)
                ? tasks.map(applyDraft)
                : tasks && typeof tasks === "object"
                  ? applyDraft(tasks)
                  : tasks,
        ]),
    );
    return { ...studentRecord, grades: { ...studentRecord.grades, [termKey]: draftedTerm } };
}

// Saves one draft score (the text typed, "" when cleared) for a task.
export function setDraftScore(studentRecord, termKey, taskId, value) {
    const config = studentRecord?.targetGradeSandbox ?? {};
    const termConfig = config.terms?.[termKey] ?? {};
    return {
        ...studentRecord,
        targetGradeSandbox: {
            ...config,
            terms: {
                ...(config.terms ?? {}),
                [termKey]: {
                    ...termConfig,
                    draftScores: { ...(termConfig.draftScores ?? {}), [taskId]: value },
                },
            },
        },
    };
}

// The "Upcoming tasks" box: a whole number from 0 to MAX_UPCOMING. Empty or
// invalid text counts as 0 (AUDIT B16: the box can't be left empty).
export function toUpcomingCount(value) {
    return clamp(Math.round(Number(value) || 0), 0, MAX_UPCOMING);
}

// The record without one term's plan settings (draft scores, upcoming counts,
// expected percentages), for a plan from the saved scores alone: My Goal in
// Simple view (F29). Both targets stay, and the record given isn't changed.
export function withoutPlanSettings(studentRecord, termKey) {
    const config = studentRecord?.targetGradeSandbox;
    if (!config?.terms?.[termKey]) return studentRecord;
    const kept = { ...config.terms[termKey] };
    ["criteria", "draftScores", "upcomingAT", "upcomingTLA", "expectedExamScore"].forEach(
        (setting) => delete kept[setting],
    );
    return {
        ...studentRecord,
        targetGradeSandbox: { ...config, terms: { ...config.terms, [termKey]: kept } },
    };
}

// For sums of term grades, which can miss a whole number by a tiny bit.
const TOLERANCE = 1e-9;

// Shares a sum of term grades between the open terms: the same grade for each,
// except that a term that can't reach it needs its best, and the others share
// what is left. That raises their share, so it repeats until each can reach it.
function shareBetween(open, sum) {
    const short = new Set();
    for (;;) {
        const able = open.filter((term) => !short.has(term.key));
        const shortSum = open
            .filter((term) => short.has(term.key))
            .reduce((total, term) => total + term.best, 0);
        const average = (sum - shortSum) / able.length;
        const unable = able.filter((term) => term.best < average - TOLERANCE);
        // The best terms can always reach it when the sum is possible at all.
        if (!unable.length || unable.length === able.length) return { average, short };
        for (const term of unable) short.add(term.key);
    }
}

// The plan for the whole course: what the open terms need for a final grade
// of `goal` (T-JM-193). terms: the class's own, from getClassTerms.
// Each term has its sandbox plan, as the student has set it, drafts included.
// It is done when nothing in that plan is left to score, and open otherwise. A
// released term is done with its official grade, whatever its plan says; one
// without an official grade is left out of the average.
// Returns {
//   goal, status,
//   required,  the average for the open terms that aren't short, or null when
//              not "required"
//   final,     the final grade when every term is done, or null
//   best,      the highest final grade still possible
//   terms: [{ key, label, done, grade, best, short, required }]
// }
// A term's grade is its official one once released, its projected one when
// done, otherwise the one so far (null without scores). short: an open term
// that can't reach the average. It needs its best instead, and the average is
// worked out again for the others.
// A term's required is what it needs itself, or null.
// status:
//   "complete"   - every term is done
//   "reached"    - the goal is reached with every open term at its lowest
//   "impossible" - it isn't reached with every open term at its highest
//   "required"   - the open terms need their `required`
export function getCoursePlan(studentRecord, rule, goal, terms) {
    const settings = getRuleSettings(rule);
    const planned = terms.map(({ key, label }) => {
        if (!showsExpected(studentRecord, key)) {
            const grade = calculateOfficialGrade(studentRecord, key, rule);
            return { key, label, done: true, grade, best: grade, worst: grade };
        }
        const record = withDraftScores(studentRecord, key);
        const plan = getSandboxPlan(record, rule, key);
        const done = plan.status === "complete";
        if (done) {
            const grade = plan.projected;
            return { key, label, done, grade, best: grade, worst: grade };
        }
        return {
            key,
            label,
            done,
            grade: calculateUnofficialGrade(record, key, rule),
            // A term with nothing to plan yet can still end anywhere.
            best: plan.best ?? finishTermGrade(settings, 100),
            worst: plan.worst ?? finishTermGrade(settings, convertPercent(settings, 0)),
        };
    });

    // Only a released term can be done without a grade.
    const counted = planned.filter((term) => !term.done || term.grade !== null);
    const sum = (pick) => counted.reduce((total, term) => total + pick(term), 0);
    const bestMean = sum((term) => term.best) / counted.length;
    const worstMean = sum((term) => term.worst) / counted.length;
    const finish = (mean) => (counted.length ? finishFinalGrade(settings, mean) : null);
    const open = planned.filter((term) => !term.done);
    const doneSum = sum((term) => (term.done ? term.grade : 0));
    // The lowest mean that finishes at the goal. A conversion table is for
    // term grades, so only the rounding counts here.
    const neededMean = neededTermGrade({ ...settings, conversion: "none" }, goal);

    let status = "required";
    if (!open.length) status = "complete";
    else if (worstMean >= neededMean - TOLERANCE) status = "reached";
    else if (bestMean < neededMean - TOLERANCE) status = "impossible";
    const share =
        status === "required" ? shareBetween(open, counted.length * neededMean - doneSum) : null;
    const required = share && Math.min(100, roundUp2(share.average));

    return {
        goal,
        status,
        required,
        final: status === "complete" ? finish(bestMean) : null,
        best: finish(bestMean),
        terms: planned.map(({ key, label, done, grade, best }) => {
            const short = share?.short.has(key) ?? false;
            const needed = short ? roundDown2(best) : required;
            return { key, label, done, grade, best, short, required: done ? null : needed };
        }),
    };
}
