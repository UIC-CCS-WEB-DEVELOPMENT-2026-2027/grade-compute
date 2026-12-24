// Questions about a score, with evidence, through the API (spec/api.md §5.10,
// F28, T-JM-123). A question comes as { id, taskId, enrolmentId, studentName
// (for the professor only), details, includedScore, status ("sent", "seen",
// "answered" or "closed"), reply, repliedAt, createdAt, files: [{ id, name,
// type, size }] }. A file's content is read only when it's opened.
import { api, notifyDataChanged } from "@/services/api";

// Three files take a while on a slow connection.
const UPLOAD_TIMEOUT_MS = 90_000;

// What the professor's answer to a question changes: the class's questions,
// and the counts of them beside its final grades. The class's id isn't known
// here, and only one class is open at a time.
const CLASS_QUESTIONS = [["class-questions"], ["class-grades"]];

// GET /api/enrolments/{id}/questions: the student's own, newest first.
export async function fetchMyQuestions(enrolmentId, { signal } = {}) {
    const response = await api.get(`/enrolments/${enrolmentId}/questions`, { signal });
    return response.data.data;
}

// POST /api/enrolments/{id}/tasks/{taskId}/questions. values: details,
// includeScore, files ([{ name, dataUrl }]). 409 while the task has a
// question without a reply. Returns the question.
export async function askAboutScore(enrolmentId, taskId, values) {
    const response = await api.post(
        `/enrolments/${enrolmentId}/tasks/${taskId}/questions`,
        values,
        { timeout: UPLOAD_TIMEOUT_MS },
    );
    notifyDataChanged();
    return response.data.data;
}

// GET /api/classes/{id}/questions: the class's, those not acknowledged first.
export async function fetchClassQuestions(classId, { signal } = {}) {
    const response = await api.get(`/classes/${classId}/questions`, { signal });
    return response.data.data;
}

// POST /api/score-questions/{id}/acknowledge: the professor has read it.
export async function acknowledgeQuestion(id) {
    const response = await api.post(`/score-questions/${id}/acknowledge`);
    notifyDataChanged(CLASS_QUESTIONS);
    return response.data.data;
}

// POST /api/score-questions/{id}/reply: answers it, and acknowledges it too.
export async function replyToQuestion(id, reply) {
    const response = await api.post(`/score-questions/${id}/reply`, { reply });
    notifyDataChanged(CLASS_QUESTIONS);
    return response.data.data;
}

// GET /api/score-question-files/{id}: { name, dataUrl }.
export async function fetchQuestionFile(id) {
    const response = await api.get(`/score-question-files/${id}`);
    return response.data.data;
}
