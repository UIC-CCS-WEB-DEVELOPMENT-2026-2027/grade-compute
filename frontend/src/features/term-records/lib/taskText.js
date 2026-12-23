// What Current Term Records calls a task, and which scores it has.
export function taskName(task, category) {
    const title = task.title ?? `${category} ${task.sequenceNumber ?? ""}`.trim();
    return task.description ? `${title} - ${task.description}` : title;
}

export function hasOfficialScore(task) {
    return task?.officialScore !== null && task?.officialScore !== undefined;
}

export function hasOwnScore(task) {
    const score = task?.studentReportedScore;
    return score !== null && score !== undefined && score !== "";
}
