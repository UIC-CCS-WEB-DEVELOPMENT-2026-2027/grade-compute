// Simple view's words (spec/features.md F29), for the screens that share them.
// A grade's status, by its key (getShownStatus).
export const STATUS_WORDS = {
    passing: "Doing well",
    below: "Needs help",
    none: "No scores yet",
};

// Whose grade it is, by its source (getShownGrade).
export const GRADE_WORDS = {
    teacher: "Teacher's grade",
    mine: "Grade with my scores",
};

// Home's next step (getNextStep): what it says, and its one button.
export function getNextStepText({ kind, enrolmentId, subjectName }) {
    const open = { button: `Open ${subjectName}`, to: `/student/subject/${enrolmentId}` };
    switch (kind) {
        case "addSubject":
            return {
                title: "Add your first subject.",
                button: "Add a subject",
                to: "/student/subject?add=subject",
            };
        case "checkGrade":
            return { title: `Check your grade in ${subjectName}.`, ...open };
        case "needsHelp":
            return { title: `${subjectName} needs a little help.`, ...open };
        case "addScore":
            return { title: "Add your first score.", ...open };
        case "done":
            return {
                title: "You're all done for this semester!",
                button: "See my subjects",
                to: "/student/subject",
            };
        default:
            return {
                title: "You're doing well! See what you need for your goal.",
                button: "Plan my goal",
                to: "/student/goal",
            };
    }
}
