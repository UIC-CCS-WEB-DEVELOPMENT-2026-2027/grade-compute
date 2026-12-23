// What Current Term Records calls a task, and whether it is locked.
export function taskName(task, category) {
    const title = task.title ?? `${category} ${task.sequenceNumber ?? ""}`.trim();
    return task.description ? `${title} - ${task.description}` : title;
}

export function hasOfficialScore(task) {
    return task?.officialScore !== null && task?.officialScore !== undefined;
}
