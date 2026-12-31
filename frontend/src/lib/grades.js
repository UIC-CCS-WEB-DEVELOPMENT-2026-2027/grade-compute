// CompUGrade grading engine.
// All math uses the rule's effectiveMultipliers, and its settings
// (ruleSettings.js, T-JM-63): the defaults give today's behaviour.
// effectiveMultipliers is keyed by the id of each deepest criterion, and each
// term stores its tasks under those same ids:
//   rule.effectiveMultipliers = { AT: 0.49, TLA: 0.21, Exam: 0.3 }
//   studentRecord.grades.prelim = { AT: [tasks], TLA: [tasks], Exam: [tasks] }

import { showsExpected } from "./gradeStatus.js";
import { toNumber } from "./number.js";
import {
    convertPercent,
    finishFinalGrade,
    finishTermGrade,
    getRuleSettings,
} from "./ruleSettings.js";
import { countedOwnScore } from "./scores.js";
import { getClassTermKeys } from "./terms.js";

// Every criterion holds a list of tasks. Older data stored the exam as a
// single object; treat that as a one-task list. Entries that aren't task
// objects (damaged data, such as null) are dropped; an undamaged list is
// returned as it is.
const isTaskObject = (entry) =>
    entry !== null && typeof entry === "object" && !Array.isArray(entry);

export function toTaskList(value) {
    if (Array.isArray(value)) return value.every(isTaskObject) ? value : value.filter(isTaskObject);
    return value && typeof value === "object" && ("maxScore" in value || "id" in value)
        ? [value]
        : [];
}

// Which scores a grade counts:
//   ownScores    the student's own scores on the professor's tasks
//   customTasks  the student's custom tasks
//   preferOwn    the student's own score even where there is an official one
// The official grade counts neither. The expected one follows the 3-State
// logic: officialScore if present, otherwise studentReportedScore, otherwise
// the task is empty. The grade review (review.js) also uses the mixes between.
// An own score above its task's maximum never counts (countedOwnScore).
const OFFICIAL = { preferOwn: false, ownScores: false, customTasks: false };
const EXPECTED = { preferOwn: false, ownScores: true, customTasks: true };

function pickScore(task, counts) {
    if (task?.isCustomTask && !counts.customTasks) return null;

    const official = toNumber(task?.officialScore);
    const own = counts.ownScores || task?.isCustomTask ? countedOwnScore(task) : null;
    return counts.preferOwn ? (own ?? official) : (official ?? own);
}

function average(values) {
    return values.reduce((total, value) => total + value, 0) / values.length;
}

// The tasks of one criterion that count, each as { score, maxScore }. With
// "empty tasks counted as zero", the official grade counts a professor's task
// with no official score as 0; otherwise a task with no score doesn't count.
function countedTasks(tasks, counts, settings) {
    const zeroEmpty = !counts.ownScores && settings.emptyTasks === "zero";
    return toTaskList(tasks).flatMap((task) => {
        const maxScore = toNumber(task?.maxScore);
        if (maxScore === null || maxScore <= 0) return [];
        const score = pickScore(task, counts);
        if (score !== null) return [{ task, score, maxScore }];
        return zeroEmpty && !task?.isCustomTask ? [{ task, score: 0, maxScore }] : [];
    });
}

// A criterion's grade from its counted tasks: the mean of their percentages
// (every task counts equally, whatever its maxScore), or with component
// totals Σ score / Σ max. The linear base lifts each task's percentage, or the
// total's. Null when no task counts.
function criterionGrade(counted, settings) {
    if (counted.length === 0) return null;
    if (settings.componentTotals) {
        const score = counted.reduce((total, item) => total + item.score, 0);
        const max = counted.reduce((total, item) => total + item.maxScore, 0);
        return convertPercent(settings, (score / max) * 100);
    }
    return average(
        counted.map(({ score, maxScore }) => convertPercent(settings, (score / maxScore) * 100)),
    );
}

// Shared engine for both grade types.
// Each criterion's grade is the average of its task percentages, so every
// task counts equally regardless of its maxScore. Only criteria with at
// least one score are included, so the result is the grade so far. The
// rule's settings then convert the initial grade and round it.
function calculateTermGrade(studentRecord, term, computationRule, counts) {
    const termGrades = studentRecord?.grades?.[term?.toLowerCase()];
    const multipliers = computationRule?.effectiveMultipliers;
    if (!termGrades || !multipliers) return null;
    const settings = getRuleSettings(computationRule);

    const weightedGrades = [];
    for (const [criterionId, weightValue] of Object.entries(multipliers)) {
        const weight = toNumber(weightValue);
        const grade = criterionGrade(
            countedTasks(termGrades[criterionId], counts, settings),
            settings,
        );

        if (weight !== null && weight > 0 && grade !== null) {
            weightedGrades.push({ grade, weight });
        }
    }

    const totalWeight = weightedGrades.reduce((total, item) => total + item.weight, 0);
    if (totalWeight === 0) return null;

    const weightedTotal = weightedGrades.reduce(
        (total, item) => total + item.grade * item.weight,
        0,
    );
    return finishTermGrade(settings, weightedTotal / totalWeight);
}

// Grade from professor-entered scores only.
export function calculateOfficialGrade(studentRecord, term, computationRule) {
    return calculateTermGrade(studentRecord, term, computationRule, OFFICIAL);
}

// A task's official percentage (the class record's "base 40" columns,
// spec/roles/professor.md §5): its official score over its maximum, lifted by
// the rule's linear base. With "empty tasks counted as zero", a professor's
// task with no official score counts as 0. Null when it doesn't count.
export function calculateOfficialTaskPercentage(task, computationRule) {
    const settings = getRuleSettings(computationRule);
    const [counted] = countedTasks([task], OFFICIAL, settings);
    return counted ? convertPercent(settings, (counted.score / counted.maxScore) * 100) : null;
}

// The ids of a criterion's deepest criteria in the rule's tree, or the
// criterion itself when it is one of effectiveMultipliers' leaves.
function leafIdsOf(computationRule, criterionId) {
    const find = (nodes) => {
        for (const node of nodes ?? []) {
            if (node.id === criterionId) return node;
            const found = find(node.children);
            if (found) return found;
        }
        return null;
    };
    const leaves = (node) => (node.children?.length ? node.children.flatMap(leaves) : [node.id]);
    const node = find(computationRule?.criteria);
    if (node) return leaves(node);
    return criterionId in (computationRule?.effectiveMultipliers ?? {}) ? [criterionId] : [];
}

// A criterion's official grade in a term (the class record's computed
// columns and the course outcomes, spec/roles/professor.md §5, §9): a leaf's
// grade from its tasks, or a parent's from its leaves, weighed as the rule
// weighs them and renormalised over those that have a grade, with the rule's
// linear base but without its conversion table or rounding (those turn the
// term grade into a report grade). Null when nothing counts.
export function calculateOfficialCriterionGrade(studentRecord, term, computationRule, criterionId) {
    const ids = leafIdsOf(computationRule, criterionId);
    if (!ids.length) return null;
    const settings = getRuleSettings(computationRule);
    const reduced = {
        ...computationRule,
        effectiveMultipliers: Object.fromEntries(
            ids.map((id) => [id, computationRule.effectiveMultipliers?.[id] ?? 0]),
        ),
        settings: {
            ...settings,
            conversion: settings.conversion === "table" ? "none" : settings.conversion,
            rounding: "none",
        },
    };
    return calculateTermGrade(studentRecord, term, reduced, OFFICIAL);
}

// Grade including self-reported scores and custom tasks.
// Official scores still take priority over self-reported ones. A released term
// counts official scores only; a record without a class (a roster entry, a
// chart step) is still entering.
export function calculateUnofficialGrade(studentRecord, term, computationRule) {
    const isEntering = showsExpected(studentRecord, term?.toLowerCase());
    return calculateTermGrade(
        studentRecord,
        term,
        computationRule,
        isEntering ? EXPECTED : OFFICIAL,
    );
}

// Final grade: the terms the class shows count equally (T-JM-164).
// Only terms that have a grade are averaged, so this is the final grade so far.
// The class is the record's own; a professor's roster entry has none, so its
// callers pass the class's gradingPeriods.
function calculateFinalGrade(
    studentRecord,
    computationRule,
    gradeTerm,
    gradingPeriods = studentRecord?.class?.gradingPeriods,
) {
    const termGrades = getClassTermKeys(gradingPeriods)
        .map((term) => gradeTerm(term))
        .filter((grade) => grade !== null);
    return termGrades.length > 0
        ? finishFinalGrade(getRuleSettings(computationRule), average(termGrades))
        : null;
}

export function calculateOfficialFinalGrade(studentRecord, computationRule, gradingPeriods) {
    return calculateFinalGrade(
        studentRecord,
        computationRule,
        (term) => calculateOfficialGrade(studentRecord, term, computationRule),
        gradingPeriods,
    );
}

export function calculateUnofficialFinalGrade(studentRecord, computationRule) {
    return calculateFinalGrade(studentRecord, computationRule, (term) =>
        calculateUnofficialGrade(studentRecord, term, computationRule),
    );
}

// A term's grade and the final grade from a chosen mix of scores, for the grade
// review, released or not: counts is { preferOwn, ownScores, customTasks }, as
// above.
export function calculateComparedTermGrade(studentRecord, term, computationRule, counts) {
    return calculateTermGrade(studentRecord, term, computationRule, counts);
}

export function calculateComparedFinalGrade(studentRecord, computationRule, counts) {
    return calculateFinalGrade(studentRecord, computationRule, (term) =>
        calculateComparedTermGrade(studentRecord, term, computationRule, counts),
    );
}

// A task after the student saves their own score. studentScoredAt keeps
// when the task was first scored (the History chart orders tasks by it);
// clearing the score clears the time.
export function withStudentScore(task, value) {
    const cleared = value === null || value === undefined || value === "";
    return {
        ...task,
        studentReportedScore: value,
        studentScoredAt: cleared ? null : (task.studentScoredAt ?? new Date().toISOString()),
    };
}

// A copy of a record with one criterion's task list in one term replaced by
// update(tasks): a saved score, a new custom task. Everything else is kept.
export function updateTermTasks(record, termKey, criterionId, update) {
    const grades = record.grades ?? {};
    const term = grades[termKey] ?? {};
    return {
        ...record,
        grades: {
            ...grades,
            [termKey]: { ...term, [criterionId]: update(toTaskList(term[criterionId])) },
        },
    };
}

// Professor-entered (non-custom) tasks of a term that have an official score.
export function getOfficialAssessments(termGrades) {
    if (!termGrades) return [];

    return Object.values(termGrades)
        .flatMap(toTaskList)
        .filter(
            (task) =>
                !task.isCustomTask &&
                task.officialScore !== null &&
                task.officialScore !== undefined,
        );
}
