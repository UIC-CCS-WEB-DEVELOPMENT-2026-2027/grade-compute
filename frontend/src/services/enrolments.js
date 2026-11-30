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
