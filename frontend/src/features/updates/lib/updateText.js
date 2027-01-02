// What each Recent Update says (F2a) and where it leads. An update comes as
// services/updates.js describes it.
import { getClassTerms, getTermLabel } from "@/lib/terms";

// "Quiz 1", "Quiz 1 and Exam", "Quiz 1, Quiz 2 and Exam".
function joinNames(names) {
    return names.length < 2
        ? (names[0] ?? "")
        : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

// teacher: "professor", or "teacher" in Simple view (useTeacherWord).
export function describeUpdate(update, teacher = "professor") {
    const { kind, subjectCode: code, term, tasks, from, to } = update;
    const label = term && getTermLabel(term, getClassTerms(update.gradingPeriods));
    const grade = `Your ${label ?? "final"} grade in ${code}`;
    switch (kind) {
        case "new_scores":
            return tasks.length === 1
                ? `New score in ${code}: ${tasks[0].title}, ${tasks[0].score} out of ${tasks[0].maxScore}.`
                : `${tasks.length} new scores in ${code}: ${joinNames(tasks.map((task) => task.title))}.`;
        case "changed_score":
            return to === null
                ? `Your score was removed in ${code}: ${tasks[0].title}.`
                : `Your score changed in ${code}: ${tasks[0].title}, from ${from} to ${to}.`;
        case "released":
            return `${grade} is ready to check.`;
        case "finalized":
            return label && update.courseFinal
                ? `${grade} is final, and so is your final grade.`
                : `${grade} is final.`;
        case "reopened":
            return `Your ${teacher} reopened the ${label ? `${label} ` : ""}grades in ${code}.`;
        default:
            return `Your ${teacher} answered your question about ${tasks[0].title} in ${code}.`;
    }
}

// The subject at the task (the first of several), or at that term's grade.
export function getUpdateLink({ enrolmentId, term, tasks }) {
    const params = new URLSearchParams();
    if (term) params.set("term", term);
    if (tasks.length > 0) params.set("task", tasks[0].id);
    const query = params.toString();
    return `/student/subject/${enrolmentId}${query && `?${query}`}`;
}
