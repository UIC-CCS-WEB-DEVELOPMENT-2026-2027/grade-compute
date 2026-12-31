// The signed-in user's Settings profile (spec/api.md §5.2).
import { api, notifyDataChanged } from "@/services/api";

// GET /api/profile: name, email, username, phone, studentNumber, program,
// yearLevel, programSection, bio, hasPhoto and the saved notification choices. Only
// gradeNotifications is used: a parent's weekly email (F14).
export async function fetchProfile({ signal } = {}) {
    const response = await api.get("/profile", { signal });
    return response.data.data;
}

// PATCH /api/profile: any of name, username, phone, studentNumber, program,
// yearLevel, programSection, bio, displayPreferences, gradeNotifications. Returns the
// profile.
export async function saveProfile(changes) {
    const response = await api.patch("/profile", changes);
    notifyDataChanged();
    return response.data.data;
}

// GET /api/profile/photo: the photo as a data URL.
export async function fetchPhoto({ signal } = {}) {
    const response = await api.get("/profile/photo", { signal });
    return response.data.data.photo;
}

// PUT /api/profile/photo: a JPEG data URL of at most 300 KB.
export async function savePhoto(photo) {
    await api.put("/profile/photo", { photo });
    notifyDataChanged();
}

// PUT /api/user/password. Every other session is signed out.
export async function changePassword({ currentPassword, password, passwordConfirmation }) {
    await api.put("/user/password", { currentPassword, password, passwordConfirmation });
}

// GET /api/sessions: id (a hash), browser, device, lastActiveAt, current.
export async function fetchSessions({ signal } = {}) {
    const response = await api.get("/sessions", { signal });
    return response.data.data;
}

// DELETE /api/sessions/{id}: signs out one other session.
export async function endSession(id) {
    await api.delete(`/sessions/${id}`);
}

// DELETE /api/sessions: signs out every other session.
export async function endOtherSessions() {
    await api.delete("/sessions");
}

// GET /api/user/export, saved as a JSON file.
export async function downloadAccountData() {
    const response = await api.get("/user/export");
    const blob = new Blob([JSON.stringify(response.data, null, 4)], {
        type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "compugrade-data.json";
    link.click();
    URL.revokeObjectURL(url);
}

// DELETE /api/user: the account and everything it owns (students only).
export async function deleteAccount(password) {
    await api.delete("/user", { data: { password } });
}

// Parents and guardians (spec/api.md §5.2, §5.7; spec/roles/parent.md §2).

// GET /api/guardians: the student's guardian details, each with id, name,
// relationship and email.
export async function fetchGuardians({ signal } = {}) {
    const response = await api.get("/guardians", { signal });
    return response.data.data;
}

// POST /api/guardians: name, relationship, email. Returns the details.
export async function addGuardian(values) {
    const response = await api.post("/guardians", values);
    notifyDataChanged();
    return response.data.data;
}

// PATCH /api/guardians/{id}: any of name, relationship, email.
export async function updateGuardian(id, values) {
    const response = await api.patch(`/guardians/${id}`, values);
    notifyDataChanged();
    return response.data.data;
}

// DELETE /api/guardians/{id}.
export async function removeGuardian(id) {
    await api.delete(`/guardians/${id}`);
    notifyDataChanged();
}

// POST /api/parent-link-codes: a new link code, { code, expiresAt }, shown
// once. It replaces any earlier one. answer: { weeklyEmail }, whether the parent also
// gets the weekly email; not asked where the site can't send emails.
export async function createParentLinkCode(answer) {
    const response = await api.post("/parent-link-codes", answer);
    return response.data.data;
}

// GET /api/parent-links: the user's links and requests, newest first, each
// with id, relationship, status (waiting_for_student, approved,
// rejected), note, createdAt, weeklyEmail once approved, and parent { name, email } for a student or
// student { name, programSection } for a parent (the parent's landing page).
export async function fetchParentLinks({ signal } = {}) {
    const response = await api.get("/parent-links", { signal });
    return response.data.data;
}

// POST /api/parent-links/{id}/allow: the student agrees, and the parent is
// linked. answer: as for a link code. Returns the link.
export async function allowParentLink(id, answer) {
    const response = await api.post(`/parent-links/${id}/allow`, answer);
    notifyDataChanged();
    return response.data.data;
}

// POST /api/parent-links/{id}/decline: the request ends. Returns the link.
export async function declineParentLink(id) {
    const response = await api.post(`/parent-links/${id}/decline`);
    notifyDataChanged();
    return response.data.data;
}

// PATCH /api/parent-links/{id}: the student turns a linked parent's weekly email on or
// off. Returns the link.
export async function saveWeeklyEmail(id, weeklyEmail) {
    const response = await api.patch(`/parent-links/${id}`, { weeklyEmail });
    notifyDataChanged([["parent-links"]]);
    return response.data.data;
}

// DELETE /api/parent-links/{id}: removes a link or a waiting request.
export async function removeParentLink(id) {
    await api.delete(`/parent-links/${id}`);
    notifyDataChanged();
}
