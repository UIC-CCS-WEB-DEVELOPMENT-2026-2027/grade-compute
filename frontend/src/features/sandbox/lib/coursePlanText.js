// The whole-course plan in words (F9, T-JM-193). plan: from getCoursePlan.
import { formatGrade } from "@/lib/format";

const joinNames = (names) => new Intl.ListFormat("en").format(names);
const labels = (terms) => terms.map((term) => term.label);

// "96% in Finals" or "an average of 87.5% in Midterm and Finals".
function describeNeeded(required, terms) {
    const average = terms.length > 1 ? "an average of " : "";
    return `${average}${formatGrade(required)} in ${joinNames(labels(terms))}`;
}

export function describeCoursePlan({ status, goal, required, final, best, terms }) {
    if (status === "complete") {
        return `Every term is done. Your final grade is ${formatGrade(final)}.`;
    }
    if (status === "reached") {
        return `You've already reached ${formatGrade(goal)}, whatever you score next.`;
    }
    if (status === "impossible") {
        return `${formatGrade(goal)} is out of reach. The highest final grade you can still get is ${formatGrade(best)}.`;
    }
    const open = terms.filter((term) => !term.done);
    const short = open.filter((term) => term.short);
    const needed = describeNeeded(
        required,
        open.filter((term) => !term.short),
    );
    if (!short.length) return `You need ${needed}.`;
    // A term that can't reach the average needs all it can still get.
    const most = joinNames(short.map((term) => `${formatGrade(term.required)} in ${term.label}`));
    return `You need ${most}, the most you can still get there, and ${needed}.`;
}

// How a term stands: "80% done", "60% so far" or "No scores yet". Only a
// released term can be done without a grade.
export function describeCourseTerm({ done, grade }) {
    if (grade === null) return done ? "No official grade" : "No scores yet";
    return `${formatGrade(grade)} ${done ? "done" : "so far"}`;
}
