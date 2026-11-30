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
