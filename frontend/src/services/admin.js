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
