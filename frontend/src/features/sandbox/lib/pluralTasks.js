// "1 task", "3 tasks": how the sandbox counts them.
export function pluralTasks(count) {
    return `${count} ${count === 1 ? "task" : "tasks"}`;
}
