// Linking the student's own subject to a professor's class while joining it
// (spec/roles/professor.md §6), from the join preview (GET
// /api/classes/join/{code}). Pure functions only.
//
// outcomes: { [own task's id]: { action, taskId } }, one per task of the own
// subject. action is "pair" (with the professor's taskId), "keep" or "remove".

// The own subject to link: the one with the class's code, or else its title.
export function getSuggestedSubject(ownSubjects) {
    return (
        ownSubjects.find((subject) => subject.reason === "code") ??
        ownSubjects.find((subject) => subject.reason === "title") ??
        null
    );
}

// Before the student chooses anything: matching tasks merge, the rest are kept.
export function getStartingOutcomes(ownSubject) {
    return Object.fromEntries(
        ownSubject.tasks.map((task) => [
            task.id,
            task.matchId === null
                ? { action: "keep", taskId: null }
                : { action: "pair", taskId: task.matchId },
        ]),
    );
}

// The professor's tasks an own task can be paired with: the same term's that
// no other own task is paired with.
export function getPairOptions(tasks, outcomes, ownTask) {
    const taken = new Set(
        Object.entries(outcomes)
            .filter(([id, outcome]) => outcome.action === "pair" && Number(id) !== ownTask.id)
            .map(([, outcome]) => outcome.taskId),
    );
    return tasks.filter((task) => task.term === ownTask.term && !taken.has(task.id));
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
    const notCounted = ownSubject.tasks.filter(
        (task) => !task.countsIfKept && outcomes[task.id].action === "keep",
    );
    if (notCounted.length > 0) {
        const names = joinNames(notCounted.map((task) => task.title));
        const them = notCounted.length === 1 ? "it" : "them";
        lines.push(`${names} won't count: your ${teacherWord}'s class has no part for ${them}.`);
    }
    return lines;
}

// The outcomes as POST /api/enrolments/join takes them.
export function toOutcomePayload(outcomes) {
    return Object.entries(outcomes).map(([id, { action, taskId }]) => ({
        ownTaskId: Number(id),
        action,
        taskId,
    }));
}
