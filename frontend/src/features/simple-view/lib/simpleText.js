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

// Where the points between a term's two grades, with my scores and the
// teacher's, come from (GapTable).
export const GAP_WORDS = {
    own: "Grade with my scores",
    differences: "Scores my teacher and I don't agree on",
    missing: "Scores my teacher doesn't have",
    ownTasks: "My own tasks",
    official: "Teacher's final grade",
};

// Home's next step (getNextStep): what it says, and its one button.
export function getNextStepText({ kind, enrolmentId, subjectName, termKey, termLabel }) {
    const open = { button: `Open ${subjectName}`, to: `/student/subject/${enrolmentId}` };
    switch (kind) {
        case "addSubject":
            return {
                title: "Add your first subject.",
                button: "Add a subject",
                to: "/student/subject?add=subject",
            };
        case "checkGrade":
            // With one period the step names no term.
            if (!termLabel) return { title: `Check your grade in ${subjectName}.`, ...open };
            return {
                title: `Check your ${termLabel} grade in ${subjectName}.`,
                ...open,
                to: `${open.to}?term=${termKey}`,
            };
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

// My Goal's answer (getGoalAnswer): the sentence, and what is said under it.
export function getGoalText({ kind, needed, taskCount, best, grade }) {
    switch (kind) {
        case "needed":
        case "big": {
            const score = needed === 100 ? "100 out of 100" : `${needed} or more out of 100`;
            const tasks = taskCount === 1 ? "task" : `${taskCount} tasks`;
            return {
                title: `You need ${score} on your next ${tasks}.`,
                note:
                    kind === "big"
                        ? "That's a big goal. You can try a smaller one too."
                        : "You can do this!",
            };
        }
        case "reached":
            return { title: "You already reached your goal!", note: null };
        case "tooFar":
            return {
                title: "This goal is too far for this term.",
                note: `The highest you can get is ${best}.`,
            };
        case "complete":
            return {
                title: "All your tasks have scores.",
                note: `Your grade is ${Number(grade.toFixed(1))}.`,
            };
        default:
            return {
                title: "There is nothing to plan yet.",
                note: "Come back when this subject has tasks.",
            };
    }
}

// The criteria My Goal counted a task for, though none is there yet, or null:
// "This counts 1 Quiz and 1 Exam your teacher hasn't added yet."
export function getGuessedText(guessed, { isOwnSubject }) {
    if (guessed.length === 0) return null;
    const names = new Intl.ListFormat("en").format(guessed.map(({ name }) => `1 ${name}`));
    return `This counts ${names} ${isOwnSubject ? "you haven't" : "your teacher hasn't"} added yet.`;
}
