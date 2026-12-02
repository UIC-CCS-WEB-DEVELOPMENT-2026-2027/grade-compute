// The parent's calls (spec/api.md §5.7, spec/roles/parent.md §2). The list of
// links and requests is the same call a student's Settings makes
// (fetchParentLinks in services/profile.js).
import { api, notifyDataChanged } from "@/services/api";

// POST /api/parent-links: relationship and the parent's variant's fields
// (A code; B studentNumber, name, email; C studentName, studentNumber).
// Returns the new request (A and B), or null when the API answers 202 with
// no body (C, whether or not a student matched).
export async function requestParentLink(values) {
    const response = await api.post("/parent-links", values);
    notifyDataChanged();
    return response.status === 202 ? null : response.data.data;
}
