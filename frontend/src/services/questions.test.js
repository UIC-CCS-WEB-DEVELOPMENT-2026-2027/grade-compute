// @vitest-environment jsdom
// The calls about questions on a score (F28, spec/api.md §5.10).
import { describe, expect, it, vi } from "vitest";
import { fakeApi } from "@/test/api";
import { DATA_CHANGED_EVENT } from "./api";
import {
    acknowledgeQuestion,
    askAboutScore,
    fetchClassQuestions,
    fetchMyQuestions,
    fetchQuestionFile,
    replyToQuestion,
} from "./questions";

const QUESTION = { id: 5, taskId: 7 };

describe("questions", () => {
    it("reads the student's, the class's and one file", async () => {
        const file = { name: "quiz.jpg", dataUrl: "data:image/jpeg;base64,AAAA" };
        fakeApi({
            "GET /enrolments/:id/questions": () => ({ data: [QUESTION] }),
            "GET /classes/:id/questions": () => ({ data: [QUESTION, QUESTION] }),
            "GET /score-question-files/9": () => ({ data: file }),
        });

        await expect(fetchMyQuestions(101)).resolves.toEqual([QUESTION]);
        await expect(fetchClassQuestions(4)).resolves.toHaveLength(2);
        await expect(fetchQuestionFile(9)).resolves.toEqual(file);
    });

    it("sends each write, then has the screens read again", async () => {
        const answer = () => ({ data: QUESTION });
        const server = fakeApi({
            "POST /enrolments/101/tasks/7/questions": answer,
            "POST /score-questions/5/acknowledge": answer,
            "POST /score-questions/5/reply": answer,
        });
        const changed = vi.fn();
        window.addEventListener(DATA_CHANGED_EVENT, changed);
        const values = { details: "Item 4.", includeScore: true, files: [] };

        await expect(askAboutScore(101, 7, values)).resolves.toEqual(QUESTION);
        await acknowledgeQuestion(5);
        await replyToQuestion(5, "Fixed.");
        window.removeEventListener(DATA_CHANGED_EVENT, changed);

        const [sent] = server.callsTo("POST", "/enrolments/101/tasks/7/questions");
        expect(sent.body).toEqual(values);
        // Three files take longer than the usual 20 seconds on a slow connection.
        expect(sent.config.timeout).toBe(90_000);
        expect(server.callsTo("POST", "/score-questions/5/reply")[0].body).toEqual({
            reply: "Fixed.",
        });
        expect(changed).toHaveBeenCalledTimes(3);
    });
});
