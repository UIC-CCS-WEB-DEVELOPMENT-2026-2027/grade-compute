// The parent's calls (spec/api.md §5.7, spec/roles/parent.md §2). The list of
// links and requests is the same call a student's Settings makes
// (fetchParentLinks in services/profile.js).
import { withReadableRule } from "@/lib/rules";
import { api, notifyDataChanged, sendWithNewToken } from "@/services/api";

// POST /api/parent-links: relationship and the chosen way's (method) fields
// (code: code; details: studentNumber, name, email). Returns the link or request.
export async function requestParentLink(values) {
    const response = await api.post("/parent-links", values);
    notifyDataChanged();
    return response.data.data;
}

// POST /api/parent-emails/stop: turns off the weekly email of the parent whose email
// the key came from (spec/roles/parent.md §8). It works without an account, so a refusal
// says nothing about who is signed in on this browser, and a page left open for hours
// still stops them.
export async function stopWeeklyEmails(token) {
    await sendWithNewToken(() =>
        api.post("/parent-emails/stop", { token }, { skipSessionRedirect: true }),
    );
    // The same parent may be signed in here, with Settings kept from before.
    notifyDataChanged([["profile"]]);
}

// GET /api/parent/students/{studentId}/enrolments: a linked student's official
// subjects in one semester (the current one when none is given), with their
// rule and the class's tasks with official scores only. 404 when the parent
// isn't linked to the student.
export async function fetchStudentSubjects(studentId, semester = {}, { signal } = {}) {
    const response = await api.get(`/parent/students/${studentId}/enrolments`, {
        params: semester,
        signal,
    });
    return response.data.data.map(withReadableRule);
}
