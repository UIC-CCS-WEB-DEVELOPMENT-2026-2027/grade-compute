// The student's subjects, through the API (spec/api.md §5.3). An enrolment
// comes in the shape frontend/src/lib/ reads: `grades.{term}.{criterionKey}`
// task lists and `targetGradeSandbox`, with its `class` and `rule`
// alongside. Ids are numbers. A rule that can't be read comes as rule null
// with ruleProblem true (lib/rules.js withReadableRule).
import { withReadableRule } from "@/lib/rules";
import { api, notifyDataChanged } from "@/services/api";

// GET /api/enrolments: one semester's enrolments, the current one unless
// semester and academicYear ("first", "2026-2027") are given.
export async function fetchEnrolments({ semester, academicYear } = {}, { signal } = {}) {
    const params = semester && academicYear ? { semester, academicYear } : undefined;
    const response = await api.get("/enrolments", { params, signal });
    return response.data.data.map(withReadableRule);
}

// POST /api/enrolments, Add subject (F4): a student-made class in the current
// semester. values: subjectCode, subjectName, professorName, programSection,
// computationRuleId. Returns the new enrolment.
export async function addSubject(values) {
    const response = await api.post("/enrolments", values);
    notifyDataChanged();
    return withReadableRule(response.data.data);
}

// GET /api/classes/join/{code}: the professor's class a join code opens
// (subjectCode, subjectName, professorName, programSection, semester,
// academicYear, ruleName, gradingPeriods) with its tasks, and ownSubjects: the
// student's own subjects this semester, each with the reason it may be the same class
// ("code", "title" or null) and which of its tasks match (spec/api.md §5.3).
// 5 a minute (§3).
export async function previewJoin(code, { signal } = {}) {
    const response = await api.get(`/classes/join/${encodeURIComponent(code)}`, { signal });
    return response.data.data;
}

// POST /api/enrolments/join: joins a professor's class with its code. With
// linkEnrolmentId, the student's own subject is linked to it, and outcomes
// says what happens to each of its tasks: { ownTaskId, action, taskId }
// (spec/roles/professor.md §6). Returns the new enrolment.
export async function joinClass({ joinCode, linkEnrolmentId, outcomes }) {
    const body = linkEnrolmentId ? { joinCode, linkEnrolmentId, outcomes } : { joinCode };
    const response = await api.post("/enrolments/join", body);
    notifyDataChanged();
    return withReadableRule(response.data.data);
}

// DELETE /api/enrolments/{id}, Remove subject (F5).
export async function removeEnrolment(id) {
    await api.delete(`/enrolments/${id}`);
    notifyDataChanged();
}

// GET /api/enrolments/{id}: one of the student's subjects (404 for anyone
// else's, or none).
export async function fetchEnrolment(id, { signal } = {}) {
    const response = await api.get(`/enrolments/${id}`, { signal });
    return withReadableRule(response.data.data);
}

// GET /api/enrolments/{id}/score-changes: the history of the official scores
// in the student's enrolment, newest first. Each change: id, taskId,
// taskTitle, oldScore, newScore, changedBy, changedAt, reason.
export async function fetchScoreChanges(enrolmentId, { signal } = {}) {
    const response = await api.get(`/enrolments/${enrolmentId}/score-changes`, { signal });
    return response.data.data;
}

// GET /api/enrolments/{id}/attendance: the student's own attendance (T-JM-69):
// { settings, sessions: [{ heldOn, status }] }; settings is null when the
// class doesn't take attendance.
export async function fetchMyAttendance(enrolmentId, { signal } = {}) {
    const response = await api.get(`/enrolments/${enrolmentId}/attendance`, { signal });
    return response.data.data;
}

// PATCH /api/enrolments/{id}/rule, Change rule (F7): the student's own subject
// moves to another rule. change: computationRuleId, and moves, the new
// criterion's id or null (not counted) for each criterion that has tasks.
// Returns the enrolment. The rules' lists of subjects change too.
export async function changeRule(id, change) {
    const response = await api.patch(`/enrolments/${id}/rule`, change);
    notifyDataChanged();
    return withReadableRule(response.data.data);
}

// POST /api/enrolments/{id}/hidden-tasks (F7): where the student's own tasks in a
// term the class doesn't show go. outcomes: [{ ownTaskId, action, taskId }], one
// for each. Returns the enrolment.
export async function placeHiddenTasks(id, outcomes) {
    const response = await api.post(`/enrolments/${id}/hidden-tasks`, { outcomes });
    notifyDataChanged(records(id));
    return withReadableRule(response.data.data);
}

// What a change to one of the student's subjects shows on: the subject, and
// the lists of subjects.
const records = (enrolmentId) => [["enrolment", enrolmentId], ["enrolments"]];

// PUT /api/enrolments/{id}/scores/{taskId}: the student's own score for a
// task, as typed (whole-number digits), or "" to clear it. Returns the task.
export async function saveScore(enrolmentId, taskId, text) {
    const response = await api.put(`/enrolments/${enrolmentId}/scores/${taskId}`, {
        studentReportedScore: text,
    });
    notifyDataChanged(records(enrolmentId));
    return response.data.data;
}

// POST /api/enrolments/{id}/tasks: a custom task. values: term,
// criterionKey, title, maxScore. Returns the task.
export async function addCustomTask(enrolmentId, values) {
    const response = await api.post(`/enrolments/${enrolmentId}/tasks`, values);
    notifyDataChanged(records(enrolmentId));
    return response.data.data;
}

// PATCH /api/enrolments/{id}: the final grade the student wants for the course
// (F9, T-JM-214).
export async function saveCourseGoal(enrolmentId, courseGoal) {
    await api.patch(`/enrolments/${enrolmentId}`, { courseGoal });
    notifyDataChanged(records(enrolmentId));
}

// PATCH /api/enrolments/{id}/terms/{term}: any of desiredFinalGrade,
// sandboxDesiredFinalGrade, followsGoal, goalChange, criteria and draftScores
// for one term. Only the fields sent change, but a sandbox target sent without
// followsGoal stops following the course goal. Returns the term plan.
export async function updateTermPlan(enrolmentId, term, fields) {
    const response = await api.patch(`/enrolments/${enrolmentId}/terms/${term}`, fields);
    notifyDataChanged(records(enrolmentId));
    return response.data.data;
}
