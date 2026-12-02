// The QA task panel's calls (F25, spec/api.md §5.9), on the test site only.
// Each answers the tester's state: { task, remaining, opensAt }, where task is
// null or { key, title, goal, roles, stepsShown, steps?, parts?, part? }, and
// opensAt (with no task open) is when a next task that waits for the next day
// opens, or null. The expected result is never sent. An account that isn't a
// QA tester's gets a 404.
import { api } from "@/services/api";

// GET /api/qa/task
export async function fetchQaTask({ signal } = {}) {
    const response = await api.get("/qa/task", { signal });
    return response.data.data;
}

// POST /api/qa/task/next: opens the next task in order (409 if one is open).
export async function askNextQaTask() {
    const response = await api.post("/qa/task/next");
    return response.data.data;
}

// POST /api/qa/task/part: moves a task in parts on to its next part.
export async function askNextQaPart() {
    const response = await api.post("/qa/task/part");
    return response.data.data;
}

// POST /api/qa/task/steps: shows the open task's steps, and records it.
export async function showQaSteps() {
    const response = await api.post("/qa/task/steps");
    return response.data.data;
}

// POST /api/qa/task/done: what was hard, confusing or missing.
export async function finishQaTask(feedback) {
    const response = await api.post("/qa/task/done", { feedback });
    return response.data.data;
}

// POST /api/qa/task/skip: why the task is skipped.
export async function skipQaTask(reason) {
    const response = await api.post("/qa/task/skip", { reason });
    return response.data.data;
}
