// The whole-course plan in words (F9, T-JM-193). plan: from getCoursePlan.
import { formatGrade } from "./format.js";

const joinNames = (names) => new Intl.ListFormat("en").format(names);
const labels = (terms) => terms.map((term) => term.label);

// "96% in Finals" or "an average of 87.5% in Midterm and Finals".
function describeNeeded(required, terms) {
    const average = terms.length > 1 ? "an average of " : "";
    return `${average}${formatGrade(required)} in ${joinNames(labels(terms))}`;
}

// What a plan that is "required" needs: "96% in Finals", or with two terms left
// an average for both, or a number for each.
export function describeNeeds({ required, terms }) {
    const open = terms.filter((term) => !term.done);
    const short = open.filter((term) => term.short);
    const needed = describeNeeded(
        required,
        open.filter((term) => !term.short),
    );
    if (!short.length) return needed;
    // A term that can't reach the average needs all it can still get.
    const most = joinNames(short.map((term) => `${formatGrade(term.required)} in ${term.label}`));
    return `${most}, the most you can still get there, and ${needed}`;
}

export function describeCoursePlan(plan) {
    const { status, goal, final, best } = plan;
    if (status === "complete") {
        return `Every term is done. Your final grade is ${formatGrade(final)}.`;
    }
    if (status === "reached") {
        return `You've already reached ${formatGrade(goal)}, whatever you score next.`;
    }
    if (status === "impossible") {
        return `${formatGrade(goal)} is out of reach. The highest final grade you can still get is ${formatGrade(best)}.`;
    }
    return `You need ${describeNeeds(plan)}.`;
}

// How a term stands: "80% done", "60% so far" or "No scores yet". Only a
// released term can be done without a grade.
export function describeCourseTerm({ done, grade }) {
    if (grade === null) return done ? "No official grade" : "No scores yet";
    return `${formatGrade(grade)} ${done ? "done" : "so far"}`;
}

// What "Use as my Finals target" does, or how that target stands (T-JM-214).
// needed: what the goal needs in the term. target: the term's sandbox target.
// isFollowing: it follows the goal. isTyped: the student typed it, with a goal
// saved. Only a professor's class has final terms, so in the student's own
// subject nothing changes by itself.
export function describeCourseTarget({
    label,
    goal,
    needed,
    target,
    isProfessorsClass,
    isFollowing,
    isTyped,
}) {
    const current = `Your ${label} target is ${formatGrade(target)}.`;
    const sets = `Sets your ${label} target to ${formatGrade(needed)}, to reach your goal of ${formatGrade(goal)} for the course.`;
    if (!isProfessorsClass) return target === needed ? current : sets;
    if (isFollowing)
        return `${current} It changes by itself to fit your goal of ${formatGrade(goal)}.`;
    if (isTyped) {
        return "You set this target yourself, so it won't change by itself. We'll ask you first if you need a different one.";
    }
    return `${sets} It changes by itself when a term's grade becomes final, and we'll tell you.`;
}
