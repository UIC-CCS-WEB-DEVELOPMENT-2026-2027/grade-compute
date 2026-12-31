// Questions about a score (F28): what their status is called, and which ones
// a task or a cell has. A question's status comes from the API.

import { getClassTermKeys } from "./terms.js";

const STUDENT_STATUS = {
    sent: "Sent",
    seen: "Seen by your professor",
    answered: "Answered",
    closed: "Closed when grades were finalized",
};

// The student's words, on the task's row and in the question. teacherWord:
// what the screen calls the professor (useTeacherWord).
export function describeStudentStatus(status, teacherWord = "professor") {
    return STUDENT_STATUS[status].replace("professor", teacherWord);
}

// The professor's words, on the Final grades tab.
export const PROFESSOR_STATUS = {
    sent: "New",
    seen: "Acknowledged",
    answered: "Answered",
    closed: "Closed when grades were finalized",
};

// "1 question", "2 questions".
export function countQuestions(count) {
    return `${count} ${count === 1 ? "question" : "questions"}`;
}

// A task's questions, in the order given (the API's: newest first).
export function questionsAbout(questions, taskId) {
    return (questions ?? []).filter((question) => question.taskId === taskId);
}

// Whether the student can send a (new) question about a task: only once the
// last one has a reply, and not once the class's grades are final.
export function canAsk(taskQuestions, gradeStatus) {
    return (
        gradeStatus !== "finalized" && taskQuestions.every(({ status }) => status === "answered")
    );
}

// A class's final grades (the API's counts of its questions, for the class and
// each of its `terms`) after one of them was acknowledged or answered. term: its
// task's; before and after: its statuses. The API leaves a hidden term's
// questions out of the counts, and those of a task that is gone.
export function countAnswer(grades, term, before, after) {
    if (!grades.terms?.some((each) => each.term === term)) return grades;
    const waits = (status) => ["sent", "seen"].includes(status);
    const count = (counted) => ({
        ...counted,
        unacknowledgedQuestions:
            counted.unacknowledgedQuestions - (before === "sent" && after !== "sent" ? 1 : 0),
        unansweredQuestions: counted.unansweredQuestions - (waits(before) && !waits(after) ? 1 : 0),
    });
    return {
        ...count(grades),
        terms: grades.terms.map((each) => (each.term === term ? count(each) : each)),
    };
}

// How many of a class's questions its professor hasn't acknowledged, counted as
// the API does: not one on a task that is gone or in a term the class doesn't
// show. schoolClass: with its gradingPeriods and tasks. formerIds: the
// enrolments (a Set) of the students who left the class; theirs don't wait.
export function countUnacknowledged(questions, schoolClass, formerIds) {
    const shown = getClassTermKeys(schoolClass?.gradingPeriods);
    const taskIds = new Set(
        (schoolClass?.tasks ?? []).filter(({ term }) => shown.includes(term)).map(({ id }) => id),
    );
    return (questions ?? []).filter(
        ({ status, taskId, enrolmentId }) =>
            status === "sent" && taskIds.has(taskId) && !formerIds?.has(enrolmentId),
    ).length;
}
