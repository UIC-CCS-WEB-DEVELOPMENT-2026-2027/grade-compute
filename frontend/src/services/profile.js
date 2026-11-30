// The signed-in user's Settings profile (spec/api.md §5.2).
import { api, notifyDataChanged } from "@/services/api";

// GET /api/profile: name, email, username, phone, studentNumber, program,
// yearLevel, programSection, bio, hasPhoto and the notification toggles.
export async function fetchProfile({ signal } = {}) {
    const response = await api.get("/profile", { signal });
    return response.data.data;
}

// PATCH /api/profile: any of name, username, phone, studentNumber, program,
// yearLevel, programSection, bio. Returns the profile.
export async function saveProfile(changes) {
    const response = await api.patch("/profile", changes);
    notifyDataChanged();
    return response.data.data;
}

// One notification switch (emailNotifications, systemNotifications or
// gradeNotifications), saved at once. Returns the profile.
export async function saveNotification(field, value) {
    const response = await api.patch("/profile", { [field]: value });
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
