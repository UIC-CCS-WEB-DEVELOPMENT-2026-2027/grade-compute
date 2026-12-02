// A professor's classes, through the API (spec/api.md §5.6, T-JM-65). A class
// comes as { id, subjectCode, subjectName, programSection, semester,
// academicYear, units, status, joinCode, studentCount, rule, updatedAt }.
import { api, notifyDataChanged } from "@/services/api";

// GET /api/classes: the professor's classes in one semester (default: the
// current one). semester: { semester, academicYear } or nothing.
export async function fetchClasses(semester = {}, { signal } = {}) {
    const response = await api.get("/classes", { params: semester, signal });
    return response.data.data;
}

// GET /api/classes/{id}
export async function fetchClass(id, { signal } = {}) {
    const response = await api.get(`/classes/${id}`, { signal });
    return response.data.data;
}

// POST /api/classes. fields: subjectCode, subjectName, programSection,
// semester, academicYear, units, computationRuleId. Returns the class.
export async function createClass(fields) {
    const response = await api.post("/classes", fields);
    notifyDataChanged();
    return response.data.data;
}

// PATCH /api/classes/{id}: the fields that changed, with the updatedAt the
// class was loaded with. 409 (with the current class) when it changed since.
export async function updateClass(id, fields, updatedAt) {
    const response = await api.patch(`/classes/${id}`, { ...fields, updatedAt });
    notifyDataChanged();
    return response.data.data;
}

// DELETE /api/classes/{id}: 422 while students are enrolled.
export async function deleteClass(id) {
    await api.delete(`/classes/${id}`);
    notifyDataChanged();
}

// POST /api/classes/{id}/join-code: a new code; the old one stops working.
export async function makeJoinCode(id) {
    const response = await api.post(`/classes/${id}/join-code`);
    notifyDataChanged();
    return response.data.data;
}

// DELETE /api/classes/{id}/join-code: nobody can join until a new code is made.
export async function turnOffJoinCode(id) {
    await api.delete(`/classes/${id}/join-code`);
    notifyDataChanged();
}

// GET /api/classes/{id}/students: the roster, each { id (the enrolment),
// studentId, name, email, programSection, grades } with official scores only.
export async function fetchRoster(classId, { signal } = {}) {
    const response = await api.get(`/classes/${classId}/students`, { signal });
    return response.data.data;
}

// POST /api/classes/{id}/students: a registered student, by email. 404 when
// no student has it; 409 when they're in the class or made the subject
// themselves. Returns their roster entry.
export async function addStudent(classId, email) {
    const response = await api.post(`/classes/${classId}/students`, { email });
    notifyDataChanged();
    return response.data.data;
}

// DELETE /api/classes/{id}/students/{studentId}: their enrolment and
// everything in it.
export async function removeStudent(classId, studentId) {
    await api.delete(`/classes/${classId}/students/${studentId}`);
    notifyDataChanged();
}
