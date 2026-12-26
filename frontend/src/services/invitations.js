// Class invitations, through the API (T-JM-161): the ones a student got from
// professors (spec/api.md §5.3) and the ones a class's professor sent (§5.6).
import { withReadableRule } from "@/lib/rules";
import { api, notifyDataChanged } from "@/services/api";

// GET /api/invitations: those waiting for the student, newest first, each { id,
// subjectCode, subjectName, professorName, professorEmail, professorVerified, programSection,
// semester, academicYear, sentAt }.
export async function fetchInvitations({ signal } = {}) {
    const response = await api.get("/invitations", { signal });
    return response.data.data;
}

// GET /api/invitations/{id}: the class, as previewJoin gives it for a code.
export async function previewInvitation(id, { signal } = {}) {
    const response = await api.get(`/invitations/${id}`, { signal });
    return response.data.data;
}

// POST /api/invitations/{id}/accept: joins the class. link: { linkEnrolmentId,
// outcomes }, as joinClass's, or nothing. Returns the enrolment.
export async function acceptInvitation(id, link = {}) {
    const response = await api.post(`/invitations/${id}/accept`, link);
    notifyDataChanged();
    return withReadableRule(response.data.data);
}

// POST /api/invitations/{id}/decline: the professor isn't told.
export async function declineInvitation(id) {
    await api.post(`/invitations/${id}/decline`);
    notifyDataChanged([["invitations"]]);
}

// GET /api/classes/{id}/invitations: those not accepted yet, newest first, each
// { id, email, sentAt }. A declined one is among them.
export async function fetchClassInvitations(classId, { signal } = {}) {
    const response = await api.get(`/classes/${classId}/invitations`, { signal });
    return response.data.data;
}

// POST /api/classes/{id}/invitations: up to 100 emails. Returns { sent: the new
// invitations, skipped: [{ email, reason }] }, reason being "in_class",
// "invited" or "invalid".
export async function sendInvitations(classId, emails) {
    const response = await api.post(`/classes/${classId}/invitations`, { emails });
    notifyDataChanged([["class-invitations", classId]]);
    return response.data.data;
}

// DELETE /api/classes/{id}/invitations/{invitationId}
export async function cancelInvitation(classId, id) {
    await api.delete(`/classes/${classId}/invitations/${id}`);
    notifyDataChanged([["class-invitations", classId]]);
}

// DELETE /api/classes/{id}/invitations: every one that waits.
export async function cancelAllInvitations(classId) {
    await api.delete(`/classes/${classId}/invitations`);
    notifyDataChanged([["class-invitations", classId]]);
}
