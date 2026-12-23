// The student's subjects, through the API (spec/api.md §5.3). An enrolment
// comes in the shape frontend/src/lib/ reads: `grades.{term}.{criterionKey}`
// task lists and `targetGradeSandbox`, with its `class`, `rule` and
// `verificationRequest` alongside. Ids are numbers.
import { api, notifyDataChanged } from "@/services/api";

// GET /api/enrolments: one semester's enrolments, the current one unless
// semester and academicYear ("first", "2026-2027") are given.
export async function fetchEnrolments({ semester, academicYear } = {}, { signal } = {}) {
    const params = semester && academicYear ? { semester, academicYear } : undefined;
    const response = await api.get("/enrolments", { params, signal });
    return response.data.data;
}

// POST /api/enrolments, Add subject (F4): a student-made class in the current
// semester. values: subjectCode, subjectName, professorName, programSection,
// computationRuleId. Returns the new enrolment.
export async function addSubject(values) {
    const response = await api.post("/enrolments", values);
    notifyDataChanged();
    return response.data.data;
}

// GET /api/classes/join/{code}: the professor's class a join code opens
// (subjectCode, subjectName, professorName, programSection, semester,
// academicYear, ruleName) with its tasks, and ownSubjects: the student's own
// subjects this semester, each with the reason it may be the same class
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
    return response.data.data;
}

// POST /api/verification-requests/{id}/accept-link: the student accepts the
// professor's class an administrator proposed for their own subject, which is
// linked to it (spec/roles/admin.md §5). Returns the new enrolment.
export async function acceptLink(requestId) {
    const response = await api.post(`/verification-requests/${requestId}/accept-link`);
    notifyDataChanged();
    return response.data.data;
}

// POST /api/verification-requests/{id}/decline-link: the student declines it,
// and the request goes back to waiting, with no class proposed. Returns the
// request.
export async function declineLink(requestId) {
    const response = await api.post(`/verification-requests/${requestId}/decline-link`);
    notifyDataChanged();
    return response.data.data;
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
    return response.data.data;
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

// PUT /api/enrolments/{id}/scores/{taskId}: the student's own score for a
// task, as typed (whole-number digits), or "" to clear it. Returns the task.
export async function saveScore(enrolmentId, taskId, text) {
    const response = await api.put(`/enrolments/${enrolmentId}/scores/${taskId}`, {
        studentReportedScore: text,
    });
    notifyDataChanged();
    return response.data.data;
}

// POST /api/enrolments/{id}/tasks: a custom task. values: term,
// criterionKey, title, maxScore. Returns the task.
export async function addCustomTask(enrolmentId, values) {
    const response = await api.post(`/enrolments/${enrolmentId}/tasks`, values);
    notifyDataChanged();
    return response.data.data;
}

// PATCH /api/enrolments/{id}/terms/{term}: any of desiredFinalGrade,
// sandboxDesiredFinalGrade, criteria and draftScores for one term. Only the
// fields sent change. Returns the term plan.
export async function updateTermPlan(enrolmentId, term, fields) {
    const response = await api.patch(`/enrolments/${enrolmentId}/terms/${term}`, fields);
    notifyDataChanged();
    return response.data.data;
}
