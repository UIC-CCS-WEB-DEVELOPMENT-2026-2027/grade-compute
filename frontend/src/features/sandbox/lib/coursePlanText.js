// The whole-course plan in words (F9, T-JM-193). plan: from getCoursePlan.
import { formatGrade } from "@/lib/format";

const joinNames = (names) => new Intl.ListFormat("en").format(names);
const labels = (terms) => terms.map((term) => term.label);

// "The most you can still get in Midterm is 80%, so Finals needs more.", or
// "" when every open term can reach the average.
function describeShortTerms(open) {
    const short = open.filter((term) => term.short);
    if (!short.length) return "";
    const most = joinNames(short.map((term) => `in ${term.label} is ${formatGrade(term.best)}`));
    const others = labels(open.filter((term) => !term.short));
    const need = others.length > 1 ? "need" : "needs";
    return ` The most you can still get ${most}, so ${joinNames(others)} ${need} more.`;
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
    if (open.length === 1) return `You need ${formatGrade(required)} in ${open[0].label}.`;
    return `You need an average of ${formatGrade(required)} in ${joinNames(labels(open))}.${describeShortTerms(open)}`;
}

// How a term stands: "80% done", "60% so far" or "No scores yet".
export function describeCourseTerm({ done, grade }) {
    if (grade === null) return "No scores yet";
    return `${formatGrade(grade)} ${done ? "done" : "so far"}`;
}
