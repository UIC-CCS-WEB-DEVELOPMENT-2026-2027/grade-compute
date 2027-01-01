// Linking the student's own subject to a professor's class while joining it
// (spec/roles/professor.md §6), from the join preview (GET
// /api/classes/join/{code}), and where the student's tasks in a term the class
// doesn't show go, then or later (T-JM-147, lib/hiddenTasks.js). Pure functions
// only.
//
// outcomes: { [own task's id]: { action, taskId } }, one per task of the own
// subject. action is "pair" (with the professor's taskId), "keep", "remove" or,
// only for a task in a term the class doesn't show, "move" (to the class's one
// period). Such a task can't be kept: its action is null until the student
// chooses. terms: the class's own (getClassTerms).
import { TERMS } from "@/lib/terms";

export const CHOOSE_FIRST = "Choose where each task goes first.";

const NO_ANSWER = { action: null, taskId: null };

const isShown = (task, terms) => terms.some((term) => term.key === task.term);

// An own task in a term the class doesn't show, with no match there.
export function needsPlace(ownTask, terms) {
    return ownTask.matchId === null && !isShown(ownTask, terms);
}

// Whether a task still waits for an answer.
export function isUnanswered({ action, taskId }) {
    return action === null || (action === "pair" && taskId === null);
}

export function hasUnanswered(outcomes) {
    return Object.values(outcomes).some(isUnanswered);
}

// The own subject to link: the one with the class's code, or else its title.
export function getSuggestedSubject(ownSubjects) {
    return (
        ownSubjects.find((subject) => subject.reason === "code") ??
        ownSubjects.find((subject) => subject.reason === "title") ??
        null
    );
}

// Before the student chooses anything: matching tasks merge, the rest are kept,
// and one in a term the class doesn't show has no answer.
export function getStartingOutcomes(ownSubject, terms = TERMS) {
    return Object.fromEntries(
        ownSubject.tasks.map((task) => {
            if (task.matchId !== null) return [task.id, { action: "pair", taskId: task.matchId }];
            return [
                task.id,
                needsPlace(task, terms) ? NO_ANSWER : { action: "keep", taskId: null },
            ];
        }),
    );
}

// The professor's tasks an own task can be paired with, that no other own task
// is paired with: the same term's, or any the class shows for a task in a term
// it doesn't.
export function getPairOptions(tasks, outcomes, ownTask, terms = TERMS) {
    const taken = new Set(
        Object.entries(outcomes)
            .filter(([id, outcome]) => outcome.action === "pair" && Number(id) !== ownTask.id)
            .map(([, outcome]) => outcome.taskId),
    );
    const fits = isShown(ownTask, terms)
        ? (task) => task.term === ownTask.term
        : (task) => isShown(task, terms);
    return tasks.filter((task) => fits(task) && !taken.has(task.id));
}

// An own task's score beside its name.
export function formatOwnScore(task) {
    return task.score === null ? "no score" : `${task.score}/${task.maxScore}`;
}

// Said when pairing would drop the student's score, or null.
export function getPairWarning(ownTask, task) {
    if (!task || ownTask.score === null || ownTask.score <= task.maxScore) return null;
    return `Your score (${ownTask.score}) is more than this task's ${task.maxScore}, so it won't carry over.`;
}

function joinNames(names) {
    if (names.length < 2) return names.join("");
    return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

// Which of the student's own tasks won't count in the class, because its rule
// has no part for them, or null.
export function getNotCountedNote(ownTasks, outcomes, teacherWord = "professor") {
    const notCounted = ownTasks.filter(
        (task) => !task.countsIfKept && ["keep", "move"].includes(outcomes[task.id].action),
    );
    if (notCounted.length === 0) return null;
    const names = joinNames(notCounted.map((task) => task.title));
    const them = notCounted.length === 1 ? "it" : "them";
    return `${names} won't count: your ${teacherWord}'s class has no part for ${them}.`;
}

// What else linking changes, one sentence each. teacherWord: "professor" or, in
// Simple view, "teacher".
export function getLinkEffects(ruleTo, ownSubject, outcomes, teacherWord = "professor") {
    const lines = [
        // Two rules can share a name, such as a template and a copy of it.
        ownSubject.ruleFrom === ruleTo
            ? `The grading rule becomes your ${teacherWord}'s ${ruleTo}.`
            : `The grading rule changes from ${ownSubject.ruleFrom} to ${ruleTo}.`,
        "Your targets carry over.",
    ];
    if (ownSubject.draftScoresDropped) {
        lines.push(
            "Your sandbox draft scores are cleared, because they belonged to your old tasks.",
        );
    }
    const notCounted = getNotCountedNote(ownSubject.tasks, outcomes, teacherWord);
    return notCounted ? [...lines, notCounted] : lines;
}

// The refusal for tasks that changed since they were read, or null.
export function getOutcomesMessage(error) {
    const field = Object.keys(error?.fieldErrors ?? {}).find((key) => key.startsWith("outcomes"));
    return field ? error.fieldErrors[field] : null;
}

// The outcomes as POST /api/enrolments/join and .../hidden-tasks take them.
export function toOutcomePayload(outcomes) {
    return Object.entries(outcomes).map(([id, { action, taskId }]) => ({
        ownTaskId: Number(id),
        action,
        taskId,
    }));
}
