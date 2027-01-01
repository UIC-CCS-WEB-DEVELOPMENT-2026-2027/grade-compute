// Recent Updates and the bell, through the API (spec/api.md §5.3, F2a and F13).
import { api, notifyDataChanged } from "@/services/api";

// GET /api/updates: { updates, unseen }. updates: what happened in the student's
// professors' classes in the last 14 days, the newest first, at most 30, each
// { kind, at, enrolmentId, subjectCode, gradingPeriods, term, tasks: [{ id,
// title, score, maxScore }], from, to }. kind: "new_scores", "changed_score" (from
// and to), "released", "finalized" (with courseFinal: whether the final grade is
// final with it), "reopened" or "answered". The moves of a class's grades have
// their changeId. term is null for a move of the whole class. unseen: how many
// came since the student last opened the bell.
export async function fetchUpdates({ signal } = {}) {
    const response = await api.get("/updates", { signal });
    return response.data.data;
}

// POST /api/updates/seen: the updates so far aren't new any more.
export async function markUpdatesSeen() {
    await api.post("/updates/seen");
    notifyDataChanged([["updates"]]);
}
