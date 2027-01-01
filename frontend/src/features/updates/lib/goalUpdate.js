// What a term that became final means for a student with a goal for the course
// (F2a, T-JM-214): its grade, what the goal needs now, and what happened to
// their targets, or the question about one they typed.
import { getGoalUpdate } from "@/lib/courseGoal";
import { describeCoursePlan, describeNeeds } from "@/lib/coursePlanText";
import { formatGrade } from "@/lib/format";
import { calculateOfficialGrade } from "@/lib/grades";
import { getClassTerms, getTermLabel } from "@/lib/terms";

const joinNames = (names) => new Intl.ListFormat("en").format(names);

// The last term that became final in each subject: a Map from the enrolment's
// id to that update. Only that one tells what the goal needs, so a
// subject has none once it was reopened, or when the whole course is final.
// updates: the newest first.
export function getNewestFinals(updates) {
    const newest = new Map();
    const reopened = new Map();
    for (const update of updates) {
        const { kind, enrolmentId, term } = update;
        if (newest.has(enrolmentId)) continue;
        if (kind === "reopened") {
            reopened.set(enrolmentId, [...(reopened.get(enrolmentId) ?? []), term]);
        }
        if (kind !== "finalized") continue;
        const isUndone = reopened
            .get(enrolmentId)
            ?.some((reopenedTerm) => reopenedTerm === null || reopenedTerm === term);
        newest.set(enrolmentId, isUndone || update.courseFinal ? null : update);
    }
    return new Map([...newest].filter(([, update]) => update !== null));
}

function describePlan(plan) {
    if (plan.status === "complete") return "";
    if (plan.status !== "required") return describeCoursePlan(plan);
    return `To reach ${formatGrade(plan.goal)}, you now need ${describeNeeds(plan)}.`;
}

// What already happened to the targets.
function describeDone(changes) {
    const moved = changes
        .filter(({ isSaved, answer }) => isSaved && answer !== "kept")
        .map(
            ({ label, from, to }) =>
                `Your ${label} target changed from ${formatGrade(from)} to ${formatGrade(to)}.`,
        );
    const kept = changes
        .filter(({ answer }) => answer === "kept")
        .map(({ label, from }) => `${formatGrade(from)} for ${label}`);
    return [...moved, ...(kept.length ? [`You kept ${joinNames(kept)}.`] : [])];
}

// The question about the targets that are too low, and its two buttons.
function getQuestion(changes) {
    const asked = changes.filter(({ answer }) => answer === null);
    if (!asked.length) return null;
    const [{ from, to }] = asked;
    const isOne = asked.length === 1;
    const targets = asked.map(
        (change) =>
            `your ${change.label} target from ${formatGrade(change.from)} to ${formatGrade(change.to)}`,
    );
    return {
        text: `Change ${joinNames(targets)}?`,
        change: isOne ? `Change to ${formatGrade(to)}` : "Change both",
        keep: isOne ? `Keep ${formatGrade(from)}` : "Keep both",
        changes: asked,
    };
}

// enrolment: the subject, or undefined when it couldn't be read. newestFinal:
// from getNewestFinals. Returns { text, question }, or null when the update has
// nothing to add to its usual sentence.
export function describeFinal(update, enrolment, newestFinal) {
    const { kind, term, courseFinal, subjectCode } = update;
    if (kind !== "finalized" || !term || courseFinal) return null;
    const goal = getGoalUpdate(enrolment, update);
    if (!goal) return null;

    const label = getTermLabel(term, getClassTerms(update.gradingPeriods));
    const grade = calculateOfficialGrade(enrolment, term, enrolment.rule);
    const isFinal = `Your ${label} grade in ${subjectCode} is final`;
    const text = grade === null ? `${isFinal}.` : `${isFinal}: ${formatGrade(grade)}.`;
    if (update.changeId !== newestFinal?.changeId) return { text, question: null };
    return {
        text: [text, describePlan(goal.plan), ...describeDone(goal.changes)]
            .filter(Boolean)
            .join(" "),
        question: getQuestion(goal.changes),
    };
}
