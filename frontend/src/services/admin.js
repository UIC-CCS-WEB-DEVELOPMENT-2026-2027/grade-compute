// The administrator's calls (spec/api.md §5.8, T-JM-71 to T-JM-75). Lists are
// paginated: { data, meta: { current_page, last_page, total } } as Laravel
// sends them. Every action writes the activity log on the server.
import { api, notifyDataChanged } from "@/services/api";

// A paginated list as the screens use it: { items, page, lastPage, total }.
function toPage(body) {
    return {
        items: body.data,
        page: body.meta?.current_page ?? 1,
        lastPage: body.meta?.last_page ?? 1,
        total: body.meta?.total ?? body.data.length,
    };
}

// GET /api/admin/summary: { waitingProfessors, waitingRequests,
// waitingParentLinks, accountsByRole: { student, professor, admin, parent } }.
export async function fetchAdminSummary({ signal } = {}) {
    const response = await api.get("/admin/summary", { signal });
    return response.data.data;
}

// GET /api/admin/users: params { role, status, search, page }.
export async function fetchAdminUsers(params = {}, { signal } = {}) {
    const response = await api.get("/admin/users", { params, signal });
    return toPage(response.data);
}

// POST /api/admin/users/{id}/approve: a pending professor becomes active.
export async function approveProfessor(id) {
    const response = await api.post(`/admin/users/${id}/approve`);
    notifyDataChanged();
    return response.data.data;
}

// POST /api/admin/users/{id}/reject: a pending professor is deactivated.
export async function rejectProfessor(id) {
    const response = await api.post(`/admin/users/${id}/reject`);
    notifyDataChanged();
    return response.data.data;
}

// GET /api/admin/verification-requests: params { status, page }; waiting ones first.
export async function fetchVerificationRequests(params = {}, { signal } = {}) {
    const response = await api.get("/admin/verification-requests", { params, signal });
    return toPage(response.data);
}

// POST /api/admin/verification-requests/{id}/propose-link: { classId }, a professor's class.
export async function proposeLink(id, classId) {
    const response = await api.post(`/admin/verification-requests/${id}/propose-link`, {
        classId,
    });
    notifyDataChanged();
    return response.data.data;
}

// POST /api/admin/verification-requests/{id}/reject: { note }, up to 200 characters.
export async function rejectVerificationRequest(id, note) {
    const response = await api.post(`/admin/verification-requests/${id}/reject`, { note });
    notifyDataChanged();
    return response.data.data;
}

// GET /api/admin/classes: params { search, semester, kind, page }.
export async function fetchAdminClasses(params = {}, { signal } = {}) {
    const response = await api.get("/admin/classes", { params, signal });
    return toPage(response.data);
}

// GET /api/admin/users/{id}: one account, with its parentLinks.
export async function fetchAdminUser(id, { signal } = {}) {
    const response = await api.get(`/admin/users/${id}`, { signal });
    return response.data.data;
}

// POST /api/admin/users: { name, email, temporaryPassword }, a new administrator.
export async function createAdministrator(fields) {
    const response = await api.post("/admin/users", fields);
    notifyDataChanged();
    return response.data.data;
}

// PATCH /api/admin/users/{id}: status "active" or "deactivated".
export async function setAccountStatus(id, status) {
    const response = await api.patch(`/admin/users/${id}`, { status });
    notifyDataChanged();
    return response.data.data;
}

// PUT /api/admin/users/{id}/temporary-password: 204. The person must change it.
export async function setTemporaryPassword(id, password) {
    await api.put(`/admin/users/${id}/temporary-password`, { password });
    notifyDataChanged();
}

// GET /api/admin/classes/{id}: one class, with its ruleName and roster.
export async function fetchAdminClass(id, { signal } = {}) {
    const response = await api.get(`/admin/classes/${id}`, { signal });
    return response.data.data;
}

// GET /api/admin/subjects: params { search, page }.
export async function fetchAdminSubjects(params = {}, { signal } = {}) {
    const response = await api.get("/admin/subjects", { params, signal });
    return toPage(response.data);
}

// PATCH /api/admin/subjects/{id}: { subjectCode, subjectName }.
export async function updateSubject(id, fields) {
    const response = await api.patch(`/admin/subjects/${id}`, fields);
    notifyDataChanged();
    return response.data.data;
}

// GET /api/admin/parent-links: params { status, page }; waiting ones first,
// never one still waiting for the student.
export async function fetchParentLinkRequests(params = {}, { signal } = {}) {
    const response = await api.get("/admin/parent-links", { params, signal });
    return toPage(response.data);
}

// POST /api/admin/parent-links/{id}/approve: the parent sees the student.
export async function approveParentLink(id) {
    const response = await api.post(`/admin/parent-links/${id}/approve`);
    notifyDataChanged();
    return response.data.data;
}

// POST /api/admin/parent-links/{id}/reject: { note } for the parent.
export async function rejectParentLink(id, note) {
    const response = await api.post(`/admin/parent-links/${id}/reject`, { note });
    notifyDataChanged();
    return response.data.data;
}

// DELETE /api/admin/parent-links/{id}: 204.
export async function removeParentLink(id) {
    await api.delete(`/admin/parent-links/${id}`);
    notifyDataChanged();
}

// GET /api/admin/audit-logs: params { userId, action, from, to, page } (days, Y-m-d).
export async function fetchAuditLogs(params = {}, { signal } = {}) {
    const response = await api.get("/admin/audit-logs", { params, signal });
    return toPage(response.data);
}
