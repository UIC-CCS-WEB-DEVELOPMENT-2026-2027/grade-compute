// What Simple view shows of a subject (spec/features.md F29): one grade, its
// status, and the one next step on Home. Pure functions over enrolments as the
// API returns them. The grades are Standard's own (grades.js); only which one
// shows is decided here.
import {
    calculateOfficialFinalGrade,
    calculateOfficialGrade,
    calculateUnofficialFinalGrade,
    calculateUnofficialGrade,
    getOfficialAssessments,
    toTaskList,
} from "./grades.js";
import { formatGrade } from "./format.js";
import { canPlan, getClosedMessage, getGradeStage, showsExpected } from "./gradeStatus.js";
import { taskLabel } from "./history.js";
import { getGradeStatus, getRuleSettings } from "./ruleSettings.js";
import { toNumber } from "./number.js";
import { getSandboxPlan, requiredScore, withoutPlanSettings } from "./sandbox.js";
import { countedOwnScore } from "./scores.js";
import { getClassTerms, getClassTermKeys } from "./terms.js";

// A grade as Simple view writes it: "72.4%".
export function showGrade(grade) {
    return formatGrade(grade, { decimals: 1 });
}

// Whether the teacher has entered a score, in one term or in any. A rule that
// counts empty tasks as zero gives an official grade before that, which would
// tell a student they need help before anything was marked.
function hasTeachersScore(enrolment, termKey) {
    const terms = termKey ? [termKey] : getClassTermKeys(enrolment.class?.gradingPeriods);
    return terms.some((term) => getOfficialAssessments(enrolment.grades?.[term]).length > 0);
}

// The grade to show, for a term or (without termKey) the final grade so far:
// the teacher's, or with none the one with the student's own scores, but never
// that once the term (or without termKey every term) is released.
// Returns { grade, source: "teacher" | "mine" | null }.
export function getShownGrade(enrolment, termKey = null) {
    const { rule } = enrolment;
    const isEntering = showsExpected(enrolment, termKey);
    if (!isEntering || hasTeachersScore(enrolment, termKey)) {
        const official = termKey
            ? calculateOfficialGrade(enrolment, termKey, rule)
            : calculateOfficialFinalGrade(enrolment, rule);
        if (official !== null) return { grade: official, source: "teacher" };
    }
    if (isEntering) {
        const mine = termKey
            ? calculateUnofficialGrade(enrolment, termKey, rule)
            : calculateUnofficialFinalGrade(enrolment, rule);
        if (mine !== null) return { grade: mine, source: "mine" };
    }
    return { grade: null, source: null };
}

// A term's grade with the student's own scores, for the small line beside the
// teacher's grade: null when it reads the same, when it is the grade shown
// already, or once the term is released.
export function getMyOtherGrade(enrolment, termKey) {
    const { grade, source } = getShownGrade(enrolment, termKey);
    if (source !== "teacher" || !showsExpected(enrolment, termKey)) return null;
    const mine = calculateUnofficialGrade(enrolment, termKey, enrolment.rule);
    return mine === null || showGrade(mine) === showGrade(grade) ? null : mine;
}

// Whether a term has a score of either kind.
function hasScore(enrolment, termKey) {
    return Object.values(enrolment.grades?.[termKey] ?? {})
        .flatMap(toTaskList)
        .some((task) => toNumber(task.officialScore) !== null || countedOwnScore(task) !== null);
}

// The term a subject opens on: the last one with a score of either kind, or
// the first. terms: the class's (getClassTerms).
export function getLatestTermKey(enrolment, terms) {
    return (terms.findLast(({ key }) => hasScore(enrolment, key)) ?? terms[0]).key;
}

// The term the sandbox and My Goal open on: the same, among the terms whose
// sandbox is open. With none open, the subject's own.
export function getPlanTermKey(enrolment, terms) {
    const open = terms.filter(({ key }) => canPlan(enrolment, key));
    return getLatestTermKey(enrolment, open.length ? open : terms);
}

// The status of the grade shown: key "passing", "below" or "none", and the
// school's own word for it when the rule has descriptors.
export function getShownStatus(enrolment, termKey = null) {
    const settings = getRuleSettings(enrolment.rule);
    const { key, label } = getGradeStatus(settings, getShownGrade(enrolment, termKey).grade);
    return { key, schoolLabel: key !== "none" && settings.descriptors.length ? label : null };
}

function toStep(kind, enrolment = null) {
    return {
        kind,
        enrolmentId: enrolment?.id ?? null,
        subjectName: enrolment?.class.subjectName ?? null,
    };
}

// How getNextStep reads a subject, as { grade, status }: by the grade Simple
// view shows, or by its row in Standard's subjects table (getEnrolledSubjects),
// whose status follows the expected grade, and the final one once released.
function readShown(enrolment) {
    return { grade: getShownGrade(enrolment).grade, status: getShownStatus(enrolment).key };
}

export function readTableRows(rows) {
    const byId = new Map(rows.map((row) => [row.enrolmentId, row]));
    return ({ id }) => {
        const { stage, expectedGrade, officialGrade, status } = byId.get(id);
        return { grade: stage === "entering" ? expectedGrade : officialGrade, status };
    };
}

// The step to check a subject's grade, for the latest of its terms under review
// (termLabel is null with one grading period), or null when none is.
function toReviewStep(enrolment) {
    const terms = getClassTerms(enrolment.class.gradingPeriods);
    const term = terms.findLast(({ key }) => getGradeStage(enrolment, key) === "review");
    if (!term) return null;
    const termLabel = terms.length > 1 ? term.label : null;
    return { ...toStep("checkGrade", enrolment), termKey: term.key, termLabel };
}

// The one thing to do next, the first that applies: on Simple view's Home (F29)
// and Standard's Dashboard (F2). enrolments: the current semester's.
export function getNextStep(enrolments, read = readShown) {
    if (enrolments.length === 0) return toStep("addSubject");

    const review = enrolments.map(toReviewStep).find(Boolean);
    if (review) return review;

    const open = enrolments.filter((item) => getClosedMessage(item) === null);
    const [lowest] = open
        .filter((item) => read(item).status === "below")
        .sort((a, b) => read(a).grade - read(b).grade);
    if (lowest) return toStep("needsHelp", lowest);

    // Nothing can be typed in a closed subject, or in one whose rule can't be
    // read, so only another one asks.
    const scorable = open.find((item) => !item.ruleProblem);
    if (scorable && enrolments.every((item) => read(item).grade === null)) {
        return toStep("addScore", scorable);
    }
    return toStep(open.length === 0 ? "done" : "planGoal");
}

// The goals My Goal offers: the rule's passing grade, 80, 85 and 90, without
// any below passing.
export function getGoalChoices(passingGrade) {
    return [...new Set([passingGrade, 80, 85, 90])]
        .filter((goal) => goal >= passingGrade)
        .sort((a, b) => a - b);
}

// Above this, a goal is a big one.
const BIG_GOAL = 90;

// Whole numbers, for the student to read: what is needed goes up, so scoring
// it always reaches the goal, and the most they can get goes down. The small
// amount keeps a sum such as 85.00000000001 at 85.
const roundUp = (value) => Math.ceil(value - 1e-9);
const roundDown = (value) => Math.floor(value + 1e-9);

const ANSWERS = {
    reached: "reached",
    impossible: "tooFar",
    complete: "complete",
    empty: "noPlan",
};

// My Goal's answer for a term (F29): the sandbox's plan from the saved scores
// alone, in whole numbers. kind: "needed", "big" (more than 90), "reached",
// "tooFar", "complete" (no tasks left) or "noPlan". needed: out of 100, on each
// of taskCount tasks. best: the most the term can still get. grade: the term's
// grade when no tasks are left. guessed: the criteria without a task yet, which
// count as one task each. tasks: the open tasks with their own number.
export function getGoalAnswer(enrolment, termKey, goal) {
    const record = withoutPlanSettings(enrolment, termKey);
    const plan = getSandboxPlan(record, enrolment.rule, termKey, goal);
    const isNeeded = plan.status === "required";
    const needed = isNeeded ? Math.min(100, roundUp(plan.requiredRaw)) : null;
    const counted = plan.criteria.filter((criterion) => criterion.counted);

    const toTask = (criterion) => (item, index) => {
        const { task, percent } = item;
        const score = percent === null ? requiredScore(needed, task.maxScore) : null;
        if (score === null) return [];
        return [
            {
                taskId: task.id,
                title: taskLabel(task, criterion.name, index),
                needed: Math.min(task.maxScore, roundUp(score)),
                maxScore: task.maxScore,
            },
        ];
    };

    return {
        kind: isNeeded ? (needed > BIG_GOAL ? "big" : "needed") : ANSWERS[plan.status],
        needed,
        taskCount: plan.requiredSlots,
        best: plan.best === null ? null : roundDown(plan.best),
        grade: plan.projected,
        guessed: counted
            .filter((criterion) => criterion.tasks.length === 0)
            .map(({ name }) => ({ name })),
        tasks: isNeeded
            ? counted.flatMap((criterion) => criterion.tasks.flatMap(toTask(criterion)))
            : [],
    };
}
