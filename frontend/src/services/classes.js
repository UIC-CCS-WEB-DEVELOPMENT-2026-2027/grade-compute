// A professor's classes, through the API (spec/api.md §5.6, T-JM-65). A class
// comes as { id, subjectCode, subjectName, programSection, semester,
// academicYear, units, status, joinCode, studentCount, rule, gradeStatus
// ("entering", "under_review" or "finalized"), updatedAt }. A rule that can't be
// read comes as rule null with ruleProblem true (lib/rules.js).
import { withReadableRule } from "@/lib/rules";
import { api, notifyDataChanged } from "@/services/api";

// GET /api/classes: the professor's classes in one semester (default: the
// current one). semester: { semester, academicYear } or nothing.
export async function fetchClasses(semester = {}, { signal } = {}) {
    const response = await api.get("/classes", { params: semester, signal });
    return response.data.data.map(withReadableRule);
}

// GET /api/classes/{id}
export async function fetchClass(id, { signal } = {}) {
    const response = await api.get(`/classes/${id}`, { signal });
    return withReadableRule(response.data.data);
}

// POST /api/classes. fields: subjectCode, subjectName, programSection,
// semester, academicYear, units, computationRuleId. Returns the class.
export async function createClass(fields) {
    const response = await api.post("/classes", fields);
    notifyDataChanged();
    return withReadableRule(response.data.data);
}

// PATCH /api/classes/{id}: the fields that changed, with the updatedAt the
// class was loaded with. 409 (with the current class) when it changed since.
export async function updateClass(id, fields, updatedAt) {
    const response = await api.patch(`/classes/${id}`, { ...fields, updatedAt });
    notifyDataChanged();
    return withReadableRule(response.data.data);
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
    return withReadableRule(response.data.data);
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

// GET /api/classes/{id}/former-students (T-JM-161): { students: those who left
// or were removed, each a roster entry with endedAt, endedBy ("student",
// "professor", or "allowed" once the professor lets them rejoin), scoreChanges and attendance; deletedAccounts: when students
// deleted their accounts, newest first }.
export async function fetchFormerStudents(classId, { signal } = {}) {
    const response = await api.get(`/classes/${classId}/former-students`, { signal });
    return response.data.data;
}

// POST /api/classes/{id}/former-students/{studentId}/allow: the class code
// works again for a student the professor removed.
export async function allowToRejoin(classId, studentId) {
    await api.post(`/classes/${classId}/former-students/${studentId}/allow`);
    notifyDataChanged([["former-students", classId]]);
}

// DELETE /api/classes/{id}/students/{studentId}: the student is no longer in the
// class; what the professor recorded is kept.
export async function removeStudent(classId, studentId) {
    await api.delete(`/classes/${classId}/students/${studentId}`);
    notifyDataChanged();
}

// PUT /api/classes/{id}/record: the class record's one save (T-JM-86), all or
// nothing, task details and deleted tasks and sessions included (T-JM-96).
// payload: { tasks, deletedTasks, scores, sessions, deletedSessions, marks,
// reason } (features/professor/lib/record.js getRecordPayload and
// recordAttendance.js getAttendancePayload). 422 with errors by path; 409 with
// { tasks, scores, marks } as they are now in `current`. Returns { tasks (each new one
// with its key), scores, sessions, marks, deletedTasks, deletedSessions }.
export async function saveRecord(classId, payload) {
    const response = await api.put(`/classes/${classId}/record`, payload);
    notifyDataChanged();
    return response.data.data;
}

// GET /api/classes/{id}/score-changes: every change to a saved official
// score in the class, newest first.
export async function fetchClassScoreChanges(classId, { signal } = {}) {
    const response = await api.get(`/classes/${classId}/score-changes`, { signal });
    return response.data.data;
}

// GET /api/classes/{id}/attendance: the sessions, oldest first, each { id,
// term, heldOn, marks: { enrolmentId: "present" | "late" | "absent" } }.
export async function fetchAttendance(classId, { signal } = {}) {
    const response = await api.get(`/classes/${classId}/attendance`, { signal });
    return response.data.data;
}

// GET /api/classes/{id}/grades: the class's final grades (spec/api.md §5.10,
// T-JM-120, T-JM-211), { status, releasedAt, reviewUntil, finalizedAt,
// missingScores: [{ taskId, title, term, count }], history: [{ term, from, to,
// reason, changedBy, changedAt }], unacknowledgedQuestions,
// unansweredQuestions, terms: [{ term, status, releasedAt, reviewUntil,
// finalizedAt, missingScores, hasScores, unacknowledgedQuestions,
// unansweredQuestions }] }. The three moves below each move one term and answer
// the same, as it is after them; 409 when the grades have already moved on.
export async function fetchGradeStatus(classId, { signal } = {}) {
    const response = await api.get(`/classes/${classId}/grades`, { signal });
    return response.data.data;
}

// POST /api/classes/{id}/grades/{term}/release: entering scores to under review.
// reviewUntil: "2026-11-20" or null.
export async function releaseTerm(classId, term, reviewUntil) {
    const response = await api.post(`/classes/${classId}/grades/${term}/release`, { reviewUntil });
    notifyDataChanged();
    return response.data.data;
}

// POST /api/classes/{id}/grades/{term}/finalize: under review to finalized.
export async function finalizeTerm(classId, term) {
    const response = await api.post(`/classes/${classId}/grades/${term}/finalize`);
    notifyDataChanged();
    return response.data.data;
}

// POST /api/classes/{id}/grades/{term}/reopen: finalized back to under review,
// with the reason the students see.
export async function reopenTerm(classId, term, reason) {
    const response = await api.post(`/classes/${classId}/grades/${term}/reopen`, { reason });
    notifyDataChanged();
    return response.data.data;
}
