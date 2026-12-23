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

// The message when a grade reaches my goal (lib/celebration.js).
export const CELEBRATION_WORDS = {
    both: "Your teacher's grade and your own both reached your goal!",
    official: "Your teacher's grade reached your goal!",
    expected: "Your grade with your scores reached your goal!",
};

// Where the points between the two final grades come from (GapTable).
export const GAP_WORDS = {
    own: "Grade with my scores",
    differences: "Scores my teacher and I don't agree on",
    missing: "Scores my teacher doesn't have",
    ownTasks: "My own tasks",
    official: "Teacher's final grade",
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
