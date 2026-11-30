// The signed-in user's Settings profile (spec/api.md §5.2).
import { api } from "@/services/api";

// GET /api/profile: name, email, username, phone, studentNumber, program,
// yearLevel, programSection, bio, hasPhoto and the notification toggles.
export async function fetchProfile({ signal } = {}) {
    const response = await api.get("/profile", { signal });
    return response.data.data;
}
